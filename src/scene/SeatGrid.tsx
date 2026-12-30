import { useEffect, useMemo, useRef } from 'react';
import { type ThreeEvent, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import {
  HALL_THEMES,
  THEATRE_SEATS,
  TIER_SPECS,
  type HallThemeId,
  type SeatDefinition,
  type SeatStatus,
} from '../shared/theatreConfig';
import { createSeatUpholsteryMaps } from './proceduralTextures';

interface SeatGridProps {
  hallTheme: HallThemeId;
  colorMode: 'realistic' | 'tiers';
  bookedSet: Set<string>;
  lockedOthersSet: Set<string>;
  selectedSet: Set<string>;
  hoveredSeatId: string | null;
  povSeatId: string | null;
  onHoverSeat: (
    seat: SeatDefinition | null,
    screenPos: { x: number; y: number } | null
  ) => void;
  onSelectSeat: (seat: SeatDefinition) => void;
}

// Pre-allocated color & math helpers (zero GC inside animation loop)
const _color = new THREE.Color();
const _haloColor = new THREE.Color();
const _dummy = new THREE.Object3D();
const _projVec = new THREE.Vector3();

const COLOR_SELECTED = new THREE.Color('#10b981');
const COLOR_SELECTED_HOVER = new THREE.Color('#34d399');
const COLOR_LOCKED_OTHER = new THREE.Color('#b45309');
const COLOR_HOVER_TINT = new THREE.Color('#f6d796');

const HALO_SELECTED = new THREE.Color('#34d399');
const HALO_HOVER = new THREE.Color('#fffbeb');
const HALO_VIP = new THREE.Color('#d4a84f');
const HALO_LOCKED = new THREE.Color('#f59e0b');

/**
 * Ergonomic curved cinema seat cushion with rolled waterfall front edge
 */
function createWaterfallCushionGeometry(): THREE.BufferGeometry {
  // Side profile in YZ plane, extruded along X
  const shape = new THREE.Shape();
  shape.moveTo(-0.26, 0.0);
  shape.lineTo(0.22, 0.0);
  shape.quadraticCurveTo(0.28, 0.02, 0.28, 0.09);
  shape.quadraticCurveTo(0.27, 0.17, 0.19, 0.175);
  shape.lineTo(-0.21, 0.145);
  shape.quadraticCurveTo(-0.28, 0.135, -0.28, 0.06);
  shape.quadraticCurveTo(-0.28, 0.0, -0.26, 0.0);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.52,
    bevelEnabled: true,
    bevelThickness: 0.032,
    bevelSize: 0.026,
    bevelSegments: 3,
    curveSegments: 8,
  });
  geo.center();
  // Rotate so extrusion width runs along X and rolled waterfall front faces -Z
  geo.rotateY(Math.PI / 2);
  geo.translate(0, 0.37, -0.02);
  return geo;
}

/**
 * Normalizes geometries to non-indexed with matching (position, normal, uv) attributes
 * before calling mergeGeometries, preventing index/attribute mismatch errors.
 */
function safeMergeGeometries(geometries: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const normalized = geometries.map((raw) => {
    const g = raw.index ? raw.toNonIndexed() : raw.clone();
    if (!g.attributes.normal) {
      g.computeVertexNormals();
    }
    if (!g.attributes.uv) {
      const count = g.attributes.position.count;
      g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
    }
    // Strip any extra attributes so all geometries share identical attribute keys
    for (const key of Object.keys(g.attributes)) {
      if (key !== 'position' && key !== 'normal' && key !== 'uv') {
        g.deleteAttribute(key);
      }
    }
    raw.dispose();
    return g;
  });

  const merged = mergeGeometries(normalized, false);
  normalized.forEach((g) => g.dispose());
  if (!merged) {
    throw new Error('Failed to merge normalized seat geometries.');
  }
  return merged;
}

/**
 * Sculpted S-curved ergonomic cinema backrest + thick rounded headrest pillow bolster
 */
function createSculptedBackrestGeometry(): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(-0.06, 0.0);
  shape.lineTo(0.06, 0.0);
  shape.quadraticCurveTo(0.08, 0.24, 0.045, 0.45);
  shape.quadraticCurveTo(0.025, 0.62, 0.07, 0.72);
  shape.quadraticCurveTo(0.06, 0.81, -0.02, 0.81);
  shape.quadraticCurveTo(-0.1, 0.79, -0.095, 0.66);
  shape.quadraticCurveTo(-0.065, 0.46, -0.08, 0.22);
  shape.quadraticCurveTo(-0.085, 0.05, -0.06, 0.0);

  const mainBack = new THREE.ExtrudeGeometry(shape, {
    depth: 0.51,
    bevelEnabled: true,
    bevelThickness: 0.036,
    bevelSize: 0.028,
    bevelSegments: 3,
    curveSegments: 8,
  });
  mainBack.center();
  mainBack.rotateY(Math.PI / 2);
  mainBack.rotateX(-0.18);
  mainBack.translate(0, 0.77, 0.24);

  // Prominent plush rounded headrest bolster pillow across top shoulders (Photos 1 & 2!)
  const headrest = new THREE.CapsuleGeometry(0.088, 0.39, 6, 12);
  headrest.rotateZ(Math.PI / 2);
  headrest.scale(1, 0.88, 0.84);
  headrest.translate(0, 1.07, 0.27);

  return safeMergeGeometries([mainBack, headrest]);
}

/**
 * Thick upholstered cinema armrests with solid side cheek panels & recessed circular cupholders
 */
function createCupholderArmrestsGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];

  for (const side of [-1, 1]) {
    const x = side * 0.345;
    // Solid lower side cheek panel running to riser floor
    const cheek = new THREE.BoxGeometry(0.095, 0.54, 0.54);
    cheek.translate(x, 0.31, 0.05);
    parts.push(cheek);

    // Padded contoured top armrest bar
    const pad = new THREE.BoxGeometry(0.125, 0.072, 0.58);
    pad.translate(x, 0.61, -0.02);
    parts.push(pad);

    // Front cylindrical cupholder housing & rim (Photos 1, 2 & 3!)
    const cupOuter = new THREE.CylinderGeometry(0.068, 0.062, 0.13, 14);
    cupOuter.translate(x, 0.57, -0.32);
    parts.push(cupOuter);
  }

  return safeMergeGeometries(parts);
}

/**
 * Cupholder metallic rim rings & floor stanchion base
 */
function createMetalHardwareGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];

  // Heavy floor mounting base & stanchions
  const basePlate = new THREE.BoxGeometry(0.46, 0.036, 0.42);
  basePlate.translate(0, 0.018, 0.06);
  parts.push(basePlate);

  // Glossy rim rings atop both front cupholders
  for (const side of [-1, 1]) {
    const rim = new THREE.TorusGeometry(0.056, 0.011, 8, 16);
    rim.rotateX(Math.PI / 2);
    rim.translate(side * 0.345, 0.638, -0.32);
    parts.push(rim);
  }

  return safeMergeGeometries(parts);
}

export function SeatGrid({
  hallTheme,
  colorMode,
  bookedSet,
  lockedOthersSet,
  selectedSet,
  hoveredSeatId,
  povSeatId,
  onHoverSeat,
  onSelectSeat,
}: SeatGridProps) {
  const { camera, size, gl } = useThree();
  const count = THEATRE_SEATS.length;
  const theme = HALL_THEMES[hallTheme];

  const hardwareRef = useRef<THREE.InstancedMesh>(null);
  const cushionRef = useRef<THREE.InstancedMesh>(null);
  const backrestRef = useRef<THREE.InstancedMesh>(null);
  const armrestsRef = useRef<THREE.InstancedMesh>(null);
  const haloRef = useRef<THREE.InstancedMesh>(null);
  const hitMeshRef = useRef<THREE.InstancedMesh>(null);
  const povRingRef = useRef<THREE.Mesh>(null);

  const pointerDownRef = useRef<{ x: number; y: number } | null>(null);

  const maxAniso = useMemo(() => gl.capabilities.getMaxAnisotropy(), [gl]);
  const upholsteryMaps = useMemo(
    () => createSeatUpholsteryMaps(maxAniso),
    [maxAniso]
  );

  // Build sculpted multi-part ergonomic cinema chair geometries once
  const geometries = useMemo(() => {
    const hardware = createMetalHardwareGeometry();
    const cushion = createWaterfallCushionGeometry();
    const backrest = createSculptedBackrestGeometry();
    const armrests = createCupholderArmrestsGeometry();

    // Sleek slim headrest status bar tucked neatly along top edge
    const halo = new THREE.BoxGeometry(0.38, 0.032, 0.042);
    halo.translate(0, 1.155, 0.28);

    // Simplified bounding box for ultra-fast raycast picking
    const hitBox = new THREE.BoxGeometry(0.78, 1.18, 0.78);
    hitBox.translate(0, 0.59, 0.04);

    return { hardware, cushion, backrest, armrests, halo, hitBox };
  }, []);

  useEffect(() => {
    return () => {
      Object.values(geometries).forEach((g) => g?.dispose());
      upholsteryMaps.stitchMap.dispose();
      upholsteryMaps.bumpMap.dispose();
    };
  }, [geometries, upholsteryMaps]);

  // Populate instance transforms with authentic tier proportions (wide Recliners & Royal VIP pods)
  useEffect(() => {
    const meshes = [
      hardwareRef.current,
      cushionRef.current,
      backrestRef.current,
      armrestsRef.current,
      haloRef.current,
      hitMeshRef.current,
    ];
    if (meshes.some((m) => !m || !m.geometry)) return;

    for (let i = 0; i < count; i++) {
      const seat = THEATRE_SEATS[i];
      const scaleX =
        seat.tier === 'vip'
          ? 1.32
          : seat.tier === 'recliner'
            ? 1.18
            : seat.tier === 'premium'
              ? 1.03
              : 0.96;
      const scaleY =
        seat.tier === 'vip' ? 1.1 : seat.tier === 'recliner' ? 1.05 : 1.0;
      const scaleZ =
        seat.tier === 'vip' ? 1.15 : seat.tier === 'recliner' ? 1.1 : 1.0;

      _dummy.position.set(seat.x, seat.y, seat.z);
      _dummy.rotation.set(0, seat.rotationY, 0);
      _dummy.scale.set(scaleX, scaleY, scaleZ);
      _dummy.updateMatrix();

      hardwareRef.current!.setMatrixAt(i, _dummy.matrix);
      cushionRef.current!.setMatrixAt(i, _dummy.matrix);
      backrestRef.current!.setMatrixAt(i, _dummy.matrix);
      armrestsRef.current!.setMatrixAt(i, _dummy.matrix);
      haloRef.current!.setMatrixAt(i, _dummy.matrix);
      hitMeshRef.current!.setMatrixAt(i, _dummy.matrix);
    }

    meshes.forEach((mesh) => {
      if (!mesh || !mesh.geometry) return;
      mesh.instanceMatrix.needsUpdate = true;
      mesh.computeBoundingSphere();
    });
  }, [count]);

  // Update per-instance upholstery colors reactively (supports Realistic Hall Finish OR Tier Color Map)
  useEffect(() => {
    if (!cushionRef.current || !backrestRef.current || !haloRef.current) return;

    const bookedTone = new THREE.Color(
      hallTheme === 'velvet' ? '#361a1d' : '#0f1015'
    );
    const defaultHalo = new THREE.Color(
      hallTheme === 'imax'
        ? '#1d3263'
        : hallTheme === 'atmos'
          ? '#2a2220'
          : '#7d1518'
    );
    const bookedHalo = new THREE.Color('#0a0a0e');

    for (let i = 0; i < count; i++) {
      const seat = THEATRE_SEATS[i];
      const isBooked = bookedSet.has(seat.id);
      const isLockedOther = lockedOthersSet.has(seat.id);
      const isSelected = selectedSet.has(seat.id);
      const isHovered = hoveredSeatId === seat.id;

      if (isBooked) {
        _color.copy(bookedTone);
        _haloColor.copy(bookedHalo);
      } else if (isLockedOther) {
        _color.copy(COLOR_LOCKED_OTHER);
        _haloColor.copy(HALO_LOCKED);
      } else if (isSelected) {
        _color.copy(isHovered ? COLOR_SELECTED_HOVER : COLOR_SELECTED);
        _haloColor.copy(HALO_SELECTED);
      } else {
        if (colorMode === 'tiers') {
          _color.set(TIER_SPECS[seat.tier].threeColor);
        } else {
          // Photorealistic hall finish with subtle organic tonal depth per tier
          _color.set(
            seat.tier === 'vip' || seat.tier === 'recliner'
              ? theme.seatVipHex
              : theme.seatBaseHex
          );
          if (seat.tier === 'premium') {
            _color.offsetHSL(0, 0.03, 0.025);
          }
        }

        if (isHovered) {
          _color.lerp(COLOR_HOVER_TINT, 0.45);
          _haloColor.copy(HALO_HOVER);
        } else if (seat.tier === 'vip') {
          _haloColor.copy(HALO_VIP);
        } else {
          _haloColor.copy(defaultHalo);
        }
      }

      cushionRef.current.setColorAt(i, _color);
      backrestRef.current.setColorAt(i, _color);
      haloRef.current.setColorAt(i, _haloColor);
    }

    if (cushionRef.current.instanceColor) cushionRef.current.instanceColor.needsUpdate = true;
    if (backrestRef.current.instanceColor) backrestRef.current.instanceColor.needsUpdate = true;
    if (haloRef.current.instanceColor) haloRef.current.instanceColor.needsUpdate = true;
  }, [
    count,
    hallTheme,
    colorMode,
    theme.seatBaseHex,
    theme.seatVipHex,
    bookedSet,
    lockedOthersSet,
    selectedSet,
    hoveredSeatId,
  ]);

  const povSeat = useMemo(
    () => (povSeatId ? THEATRE_SEATS.find((s) => s.id === povSeatId) ?? null : null),
    [povSeatId]
  );

  useFrame((state) => {
    if (povRingRef.current) {
      povRingRef.current.rotation.z = state.clock.elapsedTime * 0.6;
    }
  });

  const getSeatStatus = (seatId: string): SeatStatus => {
    if (bookedSet.has(seatId)) return 'booked';
    if (lockedOthersSet.has(seatId)) return 'locked';
    if (selectedSet.has(seatId)) return 'selected';
    return 'available';
  };

  const projectSeatTooltip = (seat: SeatDefinition) => {
    _projVec.set(seat.x, seat.y + 1.38, seat.z);
    _projVec.project(camera);
    const x = ((_projVec.x + 1) / 2) * size.width;
    const y = ((-_projVec.y + 1) / 2) * size.height;
    return { x, y };
  };

  const handlePointerMove = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    const id = e.instanceId;
    if (id === undefined || id < 0 || id >= count) return;
    const seat = THEATRE_SEATS[id];
    const status = getSeatStatus(seat.id);
    document.body.style.cursor =
      status === 'booked' || status === 'locked' ? 'not-allowed' : 'pointer';
    onHoverSeat(seat, projectSeatTooltip(seat));
  };

  const handlePointerOut = () => {
    document.body.style.cursor = 'default';
    onHoverSeat(null, null);
  };

  const handlePointerDown = (e: ThreeEvent<PointerEvent>) => {
    pointerDownRef.current = { x: e.clientX, y: e.clientY };
  };

  const handleClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    if (pointerDownRef.current) {
      const dx = e.clientX - pointerDownRef.current.x;
      const dy = e.clientY - pointerDownRef.current.y;
      if (Math.hypot(dx, dy) > 7) return;
    }
    const id = e.instanceId;
    if (id === undefined || id < 0 || id >= count) return;
    const seat = THEATRE_SEATS[id];
    onSelectSeat(seat);
  };

  const sheenColor = hallTheme === 'velvet' ? '#ff9185' : '#8da9d8';

  return (
    <group name="PhotorealisticSeatGrid">
      {/* 1. Metallic Cupholder Rim Rings & Pedestal Base */}
      <instancedMesh
        ref={hardwareRef}
        args={[geometries.hardware, undefined, count]}
        frustumCulled={false}
      >
        <meshStandardMaterial
          color={hallTheme === 'velvet' ? '#8c7d6b' : '#2d313d'}
          roughness={0.28}
          metalness={0.82}
        />
      </instancedMesh>

      {/* 2. Waterfall Rolled Seat Cushion (MeshPhysicalMaterial + Leather/Velvet Bump) */}
      <instancedMesh
        ref={cushionRef}
        args={[geometries.cushion, undefined, count]}
        castShadow
        receiveShadow
        frustumCulled={false}
      >
        <meshPhysicalMaterial
          color="#ffffff"
          map={upholsteryMaps.stitchMap}
          bumpMap={upholsteryMaps.bumpMap}
          bumpScale={0.014}
          roughness={theme.seatRoughness}
          metalness={0.04}
          clearcoat={theme.seatClearcoat}
          clearcoatRoughness={0.42}
          sheen={theme.seatSheen}
          sheenRoughness={0.55}
          sheenColor={sheenColor}
        />
      </instancedMesh>

      {/* 3. Sculpted Curved Backrest & Tufted Headrest Pillow */}
      <instancedMesh
        ref={backrestRef}
        args={[geometries.backrest, undefined, count]}
        castShadow
        receiveShadow
        frustumCulled={false}
      >
        <meshPhysicalMaterial
          color="#ffffff"
          map={upholsteryMaps.stitchMap}
          bumpMap={upholsteryMaps.bumpMap}
          bumpScale={0.016}
          roughness={theme.seatRoughness}
          metalness={0.04}
          clearcoat={theme.seatClearcoat}
          clearcoatRoughness={0.42}
          sheen={theme.seatSheen}
          sheenRoughness={0.55}
          sheenColor={sheenColor}
        />
      </instancedMesh>

      {/* 4. Sculpted Side Cheek Panels & Cupholder Armrests */}
      <instancedMesh
        ref={armrestsRef}
        args={[geometries.armrests, undefined, count]}
        frustumCulled={false}
      >
        <meshPhysicalMaterial
          color={hallTheme === 'velvet' ? '#241416' : '#14151c'}
          bumpMap={upholsteryMaps.bumpMap}
          bumpScale={0.008}
          roughness={0.48}
          metalness={0.14}
          clearcoat={0.22}
          clearcoatRoughness={0.38}
        />
      </instancedMesh>

      {/* 5. Headrest Accent Bolster / Selection Halo */}
      <instancedMesh
        ref={haloRef}
        args={[geometries.halo, undefined, count]}
        frustumCulled={false}
      >
        <meshStandardMaterial
          color="#ffffff"
          roughness={0.3}
          metalness={0.35}
          emissive="#0f0f12"
        />
      </instancedMesh>

      {/* 6. Simplified Invisible Raycasting Volume */}
      <instancedMesh
        ref={hitMeshRef}
        args={[geometries.hitBox, undefined, count]}
        frustumCulled={false}
        onPointerMove={handlePointerMove}
        onPointerOut={handlePointerOut}
        onPointerDown={handlePointerDown}
        onClick={handleClick}
      >
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </instancedMesh>

      {/* Subtle Ground Ring beneath POV-inspected seat */}
      {povSeat && (
        <mesh
          ref={povRingRef}
          position={[povSeat.x, povSeat.y + 0.032, povSeat.z]}
          rotation={[-Math.PI / 2, 0, 0]}
        >
          <ringGeometry args={[0.42, 0.5, 28]} />
          <meshBasicMaterial
            color={theme.aisleLightHex}
            transparent
            opacity={0.9}
            side={THREE.DoubleSide}
            toneMapped={false}
          />
        </mesh>
      )}
    </group>
  );
}
