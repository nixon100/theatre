import { memo, useEffect, useMemo, useRef } from 'react';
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
 * Projects clean 0..1 UVs onto sculpted upholstery so quilted stitching channels & leather grain align accurately
 */
function applyPlanarUpholsteryUVs(
  geo: THREE.BufferGeometry,
  vAxis: 'y' | 'z'
): void {
  geo.computeBoundingBox();
  const box = geo.boundingBox;
  if (!box) return;
  const pos = geo.attributes.position;
  const uvs = new Float32Array(pos.count * 2);
  const spanX = Math.max(0.001, box.max.x - box.min.x);
  const spanV =
    vAxis === 'y'
      ? Math.max(0.001, box.max.y - box.min.y)
      : Math.max(0.001, box.max.z - box.min.z);

  for (let i = 0; i < pos.count; i++) {
    const u = (pos.getX(i) - box.min.x) / spanX;
    const v =
      vAxis === 'y'
        ? (pos.getY(i) - box.min.y) / spanV
        : (pos.getZ(i) - box.min.z) / spanV;
    uvs[i * 2] = u;
    uvs[i * 2 + 1] = v;
  }

  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
}

/**
 * Photorealistic sculpted ergonomic cinema seat cushion facing -Z (screen),
 * including plush upholstered top armrest pads (exact reference look at zero extra draw calls!)
 * Note: rotateY(-Math.PI / 2) maps 2D shape +X -> +Z (rear) and -X -> -Z (front waterfall thigh roll)
 */
function createWaterfallCushionGeometry(): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(-0.245, 0.28);
  shape.quadraticCurveTo(-0.295, 0.365, -0.255, 0.44);
  shape.quadraticCurveTo(-0.14, 0.47, 0.04, 0.45);
  shape.quadraticCurveTo(0.16, 0.43, 0.22, 0.402);
  shape.lineTo(0.22, 0.29);
  shape.closePath();

  const mainCushion = new THREE.ExtrudeGeometry(shape, {
    depth: 0.49,
    bevelEnabled: true,
    bevelThickness: 0.034,
    bevelSize: 0.025,
    bevelSegments: 3,
    curveSegments: 10,
  });

  mainCushion.translate(0, 0, -0.245);
  mainCushion.rotateY(-Math.PI / 2);
  mainCushion.computeVertexNormals();
  applyPlanarUpholsteryUVs(mainCushion, 'z');

  // Matching upholstered plush top armrest pads resting on the matte-black armrest frames (Photo 4!)
  const parts: THREE.BufferGeometry[] = [mainCushion];
  for (const side of [-1, 1]) {
    const x = side * 0.345;
    const armPad = new THREE.CapsuleGeometry(0.052, 0.36, 4, 10);
    armPad.rotateX(Math.PI / 2);
    armPad.scale(1.12, 0.48, 1.0);
    armPad.translate(x, 0.642, 0.045);
    applyPlanarUpholsteryUVs(armPad, 'z');
    parts.push(armPad);
  }

  return safeMergeGeometries(parts);
}

/**
 * Photorealistic S-curved ergonomic high-back cinema backrest at +Z (rear) with lumbar contour & flush headrest bolster
 * Note: rotateY(-Math.PI / 2) maps 2D shape +X -> +Z so backrest sits cleanly behind the cushion
 */
function createSculptedBackrestGeometry(): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  // Front lumbar face curving ergonomically back from cushion rear (z = +0.16) to shoulders (z = +0.26)
  shape.moveTo(0.16, 0.38);
  shape.quadraticCurveTo(0.135, 0.56, 0.185, 0.78);
  shape.quadraticCurveTo(0.225, 0.94, 0.26, 1.07);
  shape.quadraticCurveTo(0.32, 1.11, 0.362, 1.045);
  // Contoured rear shell descending down behind the seat
  shape.quadraticCurveTo(0.352, 0.82, 0.32, 0.6);
  shape.quadraticCurveTo(0.3, 0.42, 0.25, 0.34);
  shape.closePath();

  const mainBack = new THREE.ExtrudeGeometry(shape, {
    depth: 0.485,
    bevelEnabled: true,
    bevelThickness: 0.038,
    bevelSize: 0.028,
    bevelSegments: 3,
    curveSegments: 10,
  });
  mainBack.translate(0, 0, -0.2425);
  mainBack.rotateY(-Math.PI / 2);
  mainBack.computeVertexNormals();
  applyPlanarUpholsteryUVs(mainBack, 'y');

  // Plush rounded capsule headrest bolster pillow resting flush atop the backrest crown (Photo 1 & 4!)
  const headrest = new THREE.CapsuleGeometry(0.082, 0.37, 6, 12);
  headrest.rotateZ(Math.PI / 2);
  headrest.scale(1, 0.9, 0.92);
  headrest.translate(0, 1.085, 0.295);
  applyPlanarUpholsteryUVs(headrest, 'y');

  return safeMergeGeometries([mainBack, headrest]);
}

/**
 * Sleek matte-black contoured cinema armrests with side cheek panels & recessed circular cupholders facing -Z
 */
function createCupholderArmrestsGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];

  for (const side of [-1, 1]) {
    const x = side * 0.345;

    // Side structural cheek panel spanning from cushion front to backrest shell
    const cheek = new THREE.BoxGeometry(0.09, 0.54, 0.56);
    cheek.translate(x, 0.31, 0.05);
    parts.push(cheek);

    // Sleek matte-black armrest housing supporting the upholstered top pad & cupholder nose
    const frame = new THREE.BoxGeometry(0.122, 0.064, 0.54);
    frame.translate(x, 0.598, 0.015);
    parts.push(frame);

    const frameFront = new THREE.CylinderGeometry(0.061, 0.061, 0.064, 16);
    frameFront.translate(x, 0.598, -0.255);
    parts.push(frameFront);

    // Hollow-wall cupholder outer housing (open top so recessed well reads cleanly)
    const cupOuter = new THREE.CylinderGeometry(0.067, 0.058, 0.135, 18, 1, true);
    cupOuter.translate(x, 0.565, -0.312);
    parts.push(cupOuter);

    // Recessed inner cupwell floor sitting below the rim
    const cupFloor = new THREE.CylinderGeometry(0.055, 0.055, 0.014, 14);
    cupFloor.translate(x, 0.514, -0.312);
    parts.push(cupFloor);
  }

  return safeMergeGeometries(parts);
}

/**
 * Floor mounting pedestal stanchions & gleaming metallic torus cupholder rim collars
 */
function createMetalHardwareGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];

  const basePlate = new THREE.BoxGeometry(0.46, 0.036, 0.44);
  basePlate.translate(0, 0.018, 0.06);
  parts.push(basePlate);

  const stanchionL = new THREE.BoxGeometry(0.058, 0.26, 0.18);
  stanchionL.translate(-0.22, 0.15, 0.08);
  parts.push(stanchionL);

  const stanchionR = new THREE.BoxGeometry(0.058, 0.26, 0.18);
  stanchionR.translate(0.22, 0.15, 0.08);
  parts.push(stanchionR);

  for (const side of [-1, 1]) {
    const rim = new THREE.TorusGeometry(0.056, 0.011, 10, 20);
    rim.rotateX(Math.PI / 2);
    rim.translate(side * 0.345, 0.635, -0.312);
    parts.push(rim);
  }

  return safeMergeGeometries(parts);
}

export const SeatGrid = memo(function SeatGrid({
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

  // Build accurately aligned sculpted multi-part ergonomic cinema chair geometries once
  const geometries = useMemo(() => {
    const hardware = createMetalHardwareGeometry();
    const cushion = createWaterfallCushionGeometry();
    const backrest = createSculptedBackrestGeometry();
    const armrests = createCupholderArmrestsGeometry();

    const halo = new THREE.CapsuleGeometry(0.016, 0.35, 5, 10);
    halo.rotateZ(Math.PI / 2);
    halo.translate(0, 1.168, 0.305);

    const hitBox = new THREE.BoxGeometry(0.8, 1.2, 0.8);
    hitBox.translate(0, 0.6, 0.04);

    return { hardware, cushion, backrest, armrests, halo, hitBox };
  }, []);

  useEffect(() => {
    return () => {
      Object.values(geometries).forEach((g) => g?.dispose());
      upholsteryMaps.stitchMap.dispose();
      upholsteryMaps.bumpMap.dispose();
    };
  }, [geometries, upholsteryMaps]);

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
              ? 1.02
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

  useEffect(() => {
    if (!cushionRef.current || !backrestRef.current || !haloRef.current) return;

    const bookedTone = new THREE.Color(
      hallTheme === 'velvet' || hallTheme === 'atmos' ? '#2c1417' : '#12141c'
    );
    const defaultHalo = new THREE.Color(
      hallTheme === 'imax'
        ? '#264385'
        : hallTheme === 'atmos'
          ? '#241418'
          : '#2b1014'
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
        _haloColor.copy(isHovered ? HALO_HOVER : bookedHalo);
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
          _color.set(
            seat.tier === 'vip' || seat.tier === 'recliner'
              ? theme.seatVipHex
              : theme.seatBaseHex
          );
          if (seat.tier === 'premium') {
            _color.offsetHSL(0, 0.03, 0.03);
          }
        }

        if (isHovered) {
          _color.lerp(COLOR_HOVER_TINT, 0.48);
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

  const emitHover = (e: ThreeEvent<PointerEvent>) => {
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

  const upholsteryEnvIntensity = hallTheme === 'velvet' ? 0.65 : 1.08;
  const sheenColor = hallTheme === 'velvet' ? '#ff6f78' : '#a8bddb';

  return (
    <group name="PhotorealisticSeatGrid">
      {/* 1. Brushed Metallic Cupholder Rim Rings & Pedestal Hardware */}
      <instancedMesh
        ref={hardwareRef}
        args={[geometries.hardware, undefined, count]}
        frustumCulled={false}
      >
        <meshStandardMaterial
          color={hallTheme === 'velvet' ? '#c2a67d' : '#65708a'}
          roughness={0.2}
          metalness={0.88}
          envMapIntensity={1.4}
        />
      </instancedMesh>

      {/* 2. Sculpted Curved Waterfall Seat Cushion (MeshPhysicalMaterial: Leather Clearcoat / Royal Velvet Sheen) */}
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
          bumpScale={hallTheme === 'velvet' ? 0.014 : 0.02}
          roughness={theme.seatRoughness}
          metalness={hallTheme === 'velvet' ? 0.03 : 0.1}
          clearcoat={theme.seatClearcoat}
          clearcoatRoughness={0.34}
          sheen={theme.seatSheen}
          sheenRoughness={0.5}
          sheenColor={sheenColor}
          envMapIntensity={upholsteryEnvIntensity}
        />
      </instancedMesh>

      {/* 3. Sculpted Ergonomic S-Curved Backrest & Plush Headrest Bolster */}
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
          bumpScale={hallTheme === 'velvet' ? 0.014 : 0.02}
          roughness={theme.seatRoughness}
          metalness={hallTheme === 'velvet' ? 0.03 : 0.1}
          clearcoat={theme.seatClearcoat}
          clearcoatRoughness={0.34}
          sheen={theme.seatSheen}
          sheenRoughness={0.5}
          sheenColor={sheenColor}
          envMapIntensity={upholsteryEnvIntensity}
        />
      </instancedMesh>

      {/* 4. Sleek Matte-Black Contoured Side Cheek Panels & Hollow Cupholder Armrests */}
      <instancedMesh
        ref={armrestsRef}
        args={[geometries.armrests, undefined, count]}
        castShadow
        receiveShadow
        frustumCulled={false}
      >
        <meshStandardMaterial
          color={hallTheme === 'imax' ? '#141824' : '#121116'}
          roughness={0.32}
          metalness={0.26}
          envMapIntensity={1.05}
          side={THREE.DoubleSide}
        />
      </instancedMesh>

      {/* 5. Headrest Accent Bolster / Selection & Hover Halo */}
      <instancedMesh
        ref={haloRef}
        args={[geometries.halo, undefined, count]}
        frustumCulled={false}
      >
        <meshStandardMaterial
          color="#ffffff"
          roughness={0.24}
          metalness={0.38}
          emissive="#24201b"
          envMapIntensity={1.2}
        />
      </instancedMesh>

      {/* 6. Crisp Invisible Raycasting Volume */}
      <instancedMesh
        ref={hitMeshRef}
        args={[geometries.hitBox, undefined, count]}
        frustumCulled={false}
        onPointerOver={emitHover}
        onPointerMove={emitHover}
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
          <ringGeometry args={[0.42, 0.5, 24]} />
          <meshBasicMaterial
            color={theme.aisleLightHex}
            transparent
            opacity={0.92}
            side={THREE.DoubleSide}
            toneMapped={false}
          />
        </mesh>
      )}
    </group>
  );
});
