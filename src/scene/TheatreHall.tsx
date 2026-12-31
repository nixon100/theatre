import { memo, useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import {
  HALL_CONFIG,
  HALL_THEMES,
  ROW_CONFIGS,
  SCREEN_CONFIG,
  type HallThemeId,
  type MovieInfo,
} from '../shared/theatreConfig';
import {
  createAcousticCeilingTexture,
  createAtmosWaveWallMaps,
  createDynamicScreenRenderer,
  createExitSignTexture,
  createImaxCarpetTexture,
  createImaxWallMaps,
  createRowBadgeTexture,
  createSolidColorTexture,
  createSpeckledCarpetTexture,
  createSwirlVelvetCarpetTexture,
  createVelvetFacetedWallMaps,
  detectLowPowerDevice,
  detectSoftwareGl,
} from './proceduralTextures';

interface TheatreHallProps {
  hallTheme: HallThemeId;
  movie: MovieInfo;
  houseLights: 'dim' | 'bright';
  trailerPlaying: boolean;
  hideCeiling: boolean;
}

const _dummy = new THREE.Object3D();

const PORTAL_Z = [-10.4, -7.1, -3.8, -0.5, 2.8, 6.1, 9.4, 12.7];
const ATMOS_SCONCE_Z = [-8.75, -5.45, -2.15, 1.15, 4.45, 7.75, 11.05];
const VELVET_SCONCE_Z = [-9.2, -4.3, 0.5, 5.3, 10.1];
const VELVET_GRAZE_SPOT_Z = [-10.2, -6.6, -3.0, 0.6, 4.2, 7.8, 11.4];

function buildCurvedScreenGeometry(
  width: number,
  height: number,
  curveRadius: number,
  segmentsX = 40
): THREE.BufferGeometry {
  const geo = new THREE.PlaneGeometry(width, height, segmentsX, 1);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const theta = x / curveRadius;
    const curvedX = Math.sin(theta) * curveRadius;
    const curvedZ = (1 - Math.cos(theta)) * curveRadius;
    pos.setX(i, curvedX);
    pos.setZ(i, curvedZ);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

/**
 * Always-mounted 2-part composite instanced surround speakers (cabinet + metallic grille = 2 draw calls!)
 */
function InstancedSpeakers({
  placements,
  visible,
}: {
  placements: Array<{ pos: [number, number, number]; rot: [number, number, number] }>;
  visible: boolean;
}) {
  const cabinetRef = useRef<THREE.InstancedMesh>(null);
  const grilleRef = useRef<THREE.InstancedMesh>(null);

  useEffect(() => {
    const cab = cabinetRef.current;
    const grille = grilleRef.current;
    if (!cab || !grille) return;
    placements.forEach((p, idx) => {
      _dummy.position.set(p.pos[0], p.pos[1], p.pos[2]);
      _dummy.rotation.set(p.rot[0], p.rot[1], p.rot[2]);
      _dummy.scale.set(1, 1, 1);
      _dummy.updateMatrix();
      cab.setMatrixAt(idx, _dummy.matrix);
      grille.setMatrixAt(idx, _dummy.matrix);
    });
    cab.instanceMatrix.needsUpdate = true;
    grille.instanceMatrix.needsUpdate = true;
    cab.computeBoundingSphere();
    grille.computeBoundingSphere();
  }, [placements]);

  const grilleGeo = useMemo(() => {
    const g = new THREE.BoxGeometry(0.44, 0.62, 0.04);
    g.translate(0, 0, 0.168);
    return g;
  }, []);

  useEffect(() => () => grilleGeo.dispose(), [grilleGeo]);

  return (
    <group visible={visible}>
      <instancedMesh
        ref={cabinetRef}
        args={[undefined, undefined, placements.length]}
        frustumCulled={false}
      >
        <boxGeometry args={[0.52, 0.72, 0.34]} />
        <meshStandardMaterial color="#101015" roughness={0.55} metalness={0.35} />
      </instancedMesh>
      <instancedMesh
        ref={grilleRef}
        args={[grilleGeo, undefined, placements.length]}
        frustumCulled={false}
      >
        <meshStandardMaterial color="#232530" roughness={0.36} metalness={0.68} />
      </instancedMesh>
    </group>
  );
}

/**
 * Reference Photos 1 & 3 — Stepped 3D Ceiling-to-Wall Architectural Portal Ribs & Continuous Recessed LED Arches
 * Batched into only 4 instanced draw calls for razor-sharp architectural depth at 60 FPS!
 */
function InstancedPortalRibs({
  hallTheme,
  isBright,
  hideCeiling,
}: {
  hallTheme: HallThemeId;
  isBright: boolean;
  hideCeiling: boolean;
}) {
  const ceilRibRef = useRef<THREE.InstancedMesh>(null);
  const ceilLedRef = useRef<THREE.InstancedMesh>(null);
  const wallRibRef = useRef<THREE.InstancedMesh>(null);
  const wallLedRef = useRef<THREE.InstancedMesh>(null);

  const ribCount = PORTAL_Z.length;
  const wallRibCount = ribCount * 2;
  const visible = hallTheme === 'atmos' || hallTheme === 'imax';

  useEffect(() => {
    const cRib = ceilRibRef.current;
    const cLed = ceilLedRef.current;
    const wRib = wallRibRef.current;
    const wLed = wallLedRef.current;
    if (!cRib || !cLed || !wRib || !wLed) return;

    const wallHeight = HALL_CONFIG.ceilingY - 1.25;
    const wallCenterY = HALL_CONFIG.ceilingY - wallHeight / 2;

    PORTAL_Z.forEach((z, idx) => {
      // Stepped architectural ceiling beam spanning hall width
      _dummy.position.set(0, HALL_CONFIG.ceilingY - 0.17, z);
      _dummy.rotation.set(0, 0, 0);
      _dummy.scale.set(1, 1, 1);
      _dummy.updateMatrix();
      cRib.setMatrixAt(idx, _dummy.matrix);

      // Continuous concealed recessed ceiling LED channel tucked along the rib front lip
      _dummy.position.set(0, HALL_CONFIG.ceilingY - 0.31, z - 0.21);
      _dummy.updateMatrix();
      cLed.setMatrixAt(idx, _dummy.matrix);

      // Matching left & right vertical stepped wall pilasters + 90-degree vertical LED return strips
      ([-1, 1] as const).forEach((side, sideIdx) => {
        const wIdx = idx * 2 + sideIdx;
        _dummy.position.set(side * (HALL_CONFIG.halfWidth - 0.12), wallCenterY, z);
        _dummy.updateMatrix();
        wRib.setMatrixAt(wIdx, _dummy.matrix);

        _dummy.position.set(side * (HALL_CONFIG.halfWidth - 0.245), wallCenterY - 0.08, z - 0.21);
        _dummy.updateMatrix();
        wLed.setMatrixAt(wIdx, _dummy.matrix);
      });
    });

    cRib.instanceMatrix.needsUpdate = true;
    cLed.instanceMatrix.needsUpdate = true;
    wRib.instanceMatrix.needsUpdate = true;
    wLed.instanceMatrix.needsUpdate = true;
    cRib.computeBoundingSphere();
    cLed.computeBoundingSphere();
    wRib.computeBoundingSphere();
    wLed.computeBoundingSphere();
  }, []);

  const ribColor = hallTheme === 'imax' ? '#0b142d' : '#3a080e';
  const ledCoreColor = hallTheme === 'imax' ? '#dbeafe' : '#ffe4e6';
  const ledEmissiveColor = hallTheme === 'imax' ? '#3b82f6' : '#ff2a3c';
  const ledIntensity = isBright ? 1.55 : hallTheme === 'atmos' ? 3.25 : 3.0;

  return (
    <group name="InstancedPortalRibs" visible={visible}>
      {/* Ceiling Portal Beams (hidden in Top View so overhead sightline stays unobstructed) */}
      <group visible={!hideCeiling}>
        <instancedMesh ref={ceilRibRef} args={[undefined, undefined, ribCount]} frustumCulled={false}>
          <boxGeometry args={[HALL_CONFIG.width - 0.08, 0.34, 0.42]} />
          <meshStandardMaterial color={ribColor} roughness={0.78} metalness={0.14} />
        </instancedMesh>
        <instancedMesh ref={ceilLedRef} args={[undefined, undefined, ribCount]} frustumCulled={false}>
          <boxGeometry args={[HALL_CONFIG.width - 0.44, 0.054, 0.056]} />
          <meshStandardMaterial
            color={ledCoreColor}
            emissive={ledEmissiveColor}
            emissiveIntensity={ledIntensity}
            toneMapped={false}
          />
        </instancedMesh>
      </group>

      {/* Side Wall Raised Vertical Architectural Pilasters & Vertical Continuous LED Channels */}
      <instancedMesh ref={wallRibRef} args={[undefined, undefined, wallRibCount]} frustumCulled={false}>
        <boxGeometry args={[0.25, HALL_CONFIG.ceilingY - 1.25, 0.42]} />
        <meshStandardMaterial color={ribColor} roughness={0.76} metalness={0.12} />
      </instancedMesh>
      <instancedMesh ref={wallLedRef} args={[undefined, undefined, wallRibCount]} frustumCulled={false}>
        <boxGeometry args={[0.054, HALL_CONFIG.ceilingY - 1.48, 0.056]} />
        <meshStandardMaterial
          color={ledCoreColor}
          emissive={ledEmissiveColor}
          emissiveIntensity={ledIntensity}
          toneMapped={false}
        />
      </instancedMesh>
    </group>
  );
}

/**
 * Reference Photos 3 & 4 — Architectural Warm Crystal Wall Sconces (Crimson Atmos)
 * & Dual-Beam Up/Down Matte-Black Cylindrical Wall Sconces (Royal Velvet)
 */
function InstancedWallSconces({
  hallTheme,
  isBright,
}: {
  hallTheme: HallThemeId;
  isBright: boolean;
}) {
  const atmosFrameRef = useRef<THREE.InstancedMesh>(null);
  const atmosGlassRef = useRef<THREE.InstancedMesh>(null);
  const velvetBodyRef = useRef<THREE.InstancedMesh>(null);
  const velvetLensRef = useRef<THREE.InstancedMesh>(null);

  const atmosCount = ATMOS_SCONCE_Z.length * 2;
  const velvetCount = VELVET_SCONCE_Z.length * 2;

  useEffect(() => {
    const aFrame = atmosFrameRef.current;
    const aGlass = atmosGlassRef.current;
    if (aFrame && aGlass) {
      let idx = 0;
      for (const z of ATMOS_SCONCE_Z) {
        for (const side of [-1, 1] as const) {
          _dummy.position.set(side * (HALL_CONFIG.halfWidth - 0.12), 4.1, z);
          _dummy.rotation.set(0, side === -1 ? Math.PI / 2 : -Math.PI / 2, 0);
          _dummy.scale.set(1, 1, 1);
          _dummy.updateMatrix();
          aFrame.setMatrixAt(idx, _dummy.matrix);

          _dummy.position.set(side * (HALL_CONFIG.halfWidth - 0.18), 4.1, z);
          _dummy.updateMatrix();
          aGlass.setMatrixAt(idx, _dummy.matrix);
          idx += 1;
        }
      }
      aFrame.instanceMatrix.needsUpdate = true;
      aGlass.instanceMatrix.needsUpdate = true;
      aFrame.computeBoundingSphere();
      aGlass.computeBoundingSphere();
    }

    const vBody = velvetBodyRef.current;
    const vLens = velvetLensRef.current;
    if (vBody && vLens) {
      let bodyIdx = 0;
      let lensIdx = 0;
      for (const z of VELVET_SCONCE_Z) {
        for (const side of [-1, 1] as const) {
          const x = side * (HALL_CONFIG.halfWidth - 0.16);
          const y = 4.45;
          _dummy.position.set(x, y, z);
          _dummy.rotation.set(0, 0, 0);
          _dummy.scale.set(1, 1, 1);
          _dummy.updateMatrix();
          vBody.setMatrixAt(bodyIdx, _dummy.matrix);
          bodyIdx += 1;

          // Glowing top & bottom dual-beam incandescent lenses (Reference Photo 4!)
          for (const dy of [-0.21, 0.21]) {
            _dummy.position.set(x, y + dy, z);
            _dummy.scale.set(1, 1, 1);
            _dummy.updateMatrix();
            vLens.setMatrixAt(lensIdx, _dummy.matrix);
            lensIdx += 1;
          }
        }
      }
      vBody.instanceMatrix.needsUpdate = true;
      vLens.instanceMatrix.needsUpdate = true;
      vBody.computeBoundingSphere();
      vLens.computeBoundingSphere();
    }
  }, []);

  return (
    <group name="InstancedWallSconces">
      {/* Crimson Atmos — Warm Illuminated Crystal Sconces (Reference Photo 3) */}
      <group visible={hallTheme === 'atmos'}>
        <instancedMesh ref={atmosFrameRef} args={[undefined, undefined, atmosCount]} frustumCulled={false}>
          <boxGeometry args={[0.38, 0.56, 0.1]} />
          <meshStandardMaterial color="#1f1410" roughness={0.35} metalness={0.78} />
        </instancedMesh>
        <instancedMesh ref={atmosGlassRef} args={[undefined, undefined, atmosCount]} frustumCulled={false}>
          <boxGeometry args={[0.3, 0.44, 0.14]} />
          <meshStandardMaterial
            color="#fff6e0"
            emissive="#ffca80"
            emissiveIntensity={isBright ? 1.8 : 2.6}
            toneMapped={false}
          />
        </instancedMesh>
      </group>

      {/* Royal Velvet — Dual-Beam Up/Down Warm Cylindrical Wall Sconces (Reference Photo 4) */}
      <group visible={hallTheme === 'velvet'}>
        <instancedMesh ref={velvetBodyRef} args={[undefined, undefined, velvetCount]} frustumCulled={false}>
          <cylinderGeometry args={[0.1, 0.1, 0.4, 14]} />
          <meshStandardMaterial color="#141418" roughness={0.34} metalness={0.68} />
        </instancedMesh>
        <instancedMesh ref={velvetLensRef} args={[undefined, undefined, velvetCount * 2]} frustumCulled={false}>
          <sphereGeometry args={[0.108, 12, 10]} />
          <meshStandardMaterial
            color="#fff9eb"
            emissive="#ffe0a6"
            emissiveIntensity={isBright ? 1.9 : 2.9}
            toneMapped={false}
          />
        </instancedMesh>
      </group>
    </group>
  );
}

/**
 * Always-mounted batched stadium riser trims (4 draw calls total, zero remount stutter on theme switch!)
 */
function InstancedRiserTrim({
  hallTheme,
  aisleLightHex,
  aisleEmissiveHex,
}: {
  hallTheme: HallThemeId;
  aisleLightHex: string;
  aisleEmissiveHex: string;
}) {
  const floorRows = useMemo(() => ROW_CONFIGS.filter((r) => !r.isBalcony), []);
  const pairCount = floorRows.length * 2;

  const nosingRef = useRef<THREE.InstancedMesh>(null);
  const ledRef = useRef<THREE.InstancedMesh>(null);
  const beaconRef = useRef<THREE.InstancedMesh>(null);
  const atmosStairRef = useRef<THREE.InstancedMesh>(null);

  useEffect(() => {
    const nosing = nosingRef.current;
    const led = ledRef.current;
    const beacon = beaconRef.current;
    const stairs = atmosStairRef.current;
    if (!nosing || !led || !beacon || !stairs) return;

    let idx = 0;
    for (const row of floorRows) {
      const leftAisleX = -((row.centerCount * row.seatPitch) / 2 + row.aisleWidth / 2);
      const rightAisleX = -leftAisleX;
      const riserFrontZ = row.z - row.riserDepth / 2 + 0.02;

      for (const side of [-1, 1] as const) {
        const aisleX = side === -1 ? leftAisleX : rightAisleX;

        _dummy.position.set(aisleX, row.y + 0.01, riserFrontZ);
        _dummy.rotation.set(0, 0, 0);
        _dummy.scale.set(row.aisleWidth * 0.94, 1, 1);
        _dummy.updateMatrix();
        nosing.setMatrixAt(idx, _dummy.matrix);

        _dummy.position.set(aisleX, row.y + 0.018, riserFrontZ + 0.012);
        _dummy.scale.set(row.aisleWidth * 0.86, 1, 1);
        _dummy.updateMatrix();
        led.setMatrixAt(idx, _dummy.matrix);

        const beaconX =
          side === -1 ? leftAisleX + row.aisleWidth * 0.44 : rightAisleX - row.aisleWidth * 0.44;
        _dummy.position.set(beaconX, row.y + 0.028, riserFrontZ + 0.02);
        _dummy.scale.set(1, 1, 1);
        _dummy.updateMatrix();
        beacon.setMatrixAt(idx, _dummy.matrix);

        _dummy.position.set(side * (HALL_CONFIG.halfWidth - 0.85), row.y + 0.02, riserFrontZ);
        _dummy.scale.set(1, 1, 1);
        _dummy.updateMatrix();
        stairs.setMatrixAt(idx, _dummy.matrix);

        idx += 1;
      }
    }

    nosing.instanceMatrix.needsUpdate = true;
    led.instanceMatrix.needsUpdate = true;
    beacon.instanceMatrix.needsUpdate = true;
    stairs.instanceMatrix.needsUpdate = true;
    nosing.computeBoundingSphere();
    led.computeBoundingSphere();
    beacon.computeBoundingSphere();
    stairs.computeBoundingSphere();
  }, [floorRows]);

  return (
    <group name="InstancedRiserTrim">
      <instancedMesh ref={nosingRef} args={[undefined, undefined, pairCount]} frustumCulled={false}>
        <boxGeometry args={[1, 0.024, 0.06]} />
        <meshStandardMaterial color="#9aa1ad" roughness={0.24} metalness={0.85} envMapIntensity={1.2} />
      </instancedMesh>

      <instancedMesh ref={ledRef} args={[undefined, undefined, pairCount]} frustumCulled={false}>
        <boxGeometry args={[1, 0.022, 0.036]} />
        <meshStandardMaterial
          color={aisleLightHex}
          emissive={aisleEmissiveHex}
          emissiveIntensity={2.1}
          toneMapped={false}
        />
      </instancedMesh>

      <instancedMesh ref={beaconRef} args={[undefined, undefined, pairCount]} frustumCulled={false}>
        <boxGeometry args={[0.075, 0.026, 0.035]} />
        <meshBasicMaterial color="#fff8e8" toneMapped={false} />
      </instancedMesh>

      <instancedMesh
        ref={atmosStairRef}
        visible={hallTheme === 'atmos'}
        args={[undefined, undefined, pairCount]}
        frustumCulled={false}
      >
        <boxGeometry args={[1.45, 0.028, 0.042]} />
        <meshBasicMaterial color="#ffdfb0" toneMapped={false} />
      </instancedMesh>
    </group>
  );
}

const ATMOS_SPEAKERS: Array<{ pos: [number, number, number]; rot: [number, number, number] }> = [
  ...([-1, 1] as const).flatMap((side) =>
    [-8.75, -5.45, -2.15, 1.15, 4.45, 7.75].map((sz) => ({
      pos: [side * (HALL_CONFIG.halfWidth - 0.34), 6.6, sz] as [number, number, number],
      rot: [0.24, side === -1 ? Math.PI / 2 - 0.14 : -Math.PI / 2 + 0.14, 0] as [number, number, number],
    }))
  ),
  ...[-6.5, -2.5, 2.5, 6.5].map((rx) => ({
    pos: [rx, 7.6, HALL_CONFIG.backZ - 0.28] as [number, number, number],
    rot: [0.25, Math.PI, 0] as [number, number, number],
  })),
];

const VELVET_SPEAKERS: Array<{ pos: [number, number, number]; rot: [number, number, number] }> = (
  [-1, 1] as const
).flatMap((side) =>
  [-8.4, -3.0, 2.4, 7.8].map((sz) => ({
    pos: [side * (HALL_CONFIG.halfWidth - 0.32), 6.5, sz] as [number, number, number],
    rot: [0.24, side === -1 ? Math.PI / 2 - 0.15 : -Math.PI / 2 + 0.15, 0] as [number, number, number],
  }))
);

export const TheatreHall = memo(function TheatreHall({
  hallTheme,
  movie,
  houseLights,
  trailerPlaying,
  hideCeiling,
}: TheatreHallProps) {
  const { gl, scene } = useThree();
  const isSoftwareGl = useMemo(() => detectSoftwareGl(), []);
  const isLowPower = useMemo(() => detectLowPowerDevice(), []);
  const screenBounceRef = useRef<THREE.PointLight>(null);
  const screenRectLightRef = useRef<THREE.RectAreaLight>(null);
  const beamMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const lastScreenDrawRef = useRef(0);

  const theme = HALL_THEMES[hallTheme];
  const isBright = houseLights === 'bright';
  const maxAniso = useMemo(() => gl.capabilities.getMaxAnisotropy(), [gl]);

  // Initialize PMREM RoomEnvironment + RectAreaLightUniformsLib once behind RoomLoader
  useEffect(() => {
    if (!isSoftwareGl) {
      RectAreaLightUniformsLib.init();
    }
    const pmremGenerator = new THREE.PMREMGenerator(gl);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmremGenerator.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    roomEnv.dispose();
    pmremGenerator.dispose();

    return () => {
      if (scene.environment === envTarget.texture) {
        scene.environment = null;
      }
      envTarget.dispose();
    };
  }, [gl, scene, isSoftwareGl]);

  // Keep studio reflection intensity moody & cinematic in dimmed mode, bright when house lights on
  useEffect(() => {
    scene.environmentIntensity = isBright ? 0.72 : hallTheme === 'imax' ? 0.44 : 0.38;
  }, [scene, isBright, hallTheme]);

  // Pre-build high-resolution mipmapped anisotropic textures once (zero null-map glitches!)
  const textures = useMemo(() => {
    const ceilingGrid = createAcousticCeilingTexture(maxAniso);
    const imaxWall = createImaxWallMaps(maxAniso);
    const atmosWall = createAtmosWaveWallMaps(maxAniso);
    const velvetWall = createVelvetFacetedWallMaps(maxAniso);
    const imaxRear = createSolidColorTexture('#070b18');
    const velvetRear = createSolidColorTexture('#240609');
    const blackEmissive = createSolidColorTexture('#000000');
    const imaxCarpet = createImaxCarpetTexture(maxAniso);
    const atmosCarpet = createSpeckledCarpetTexture(maxAniso);
    const velvetCarpet = createSwirlVelvetCarpetTexture(maxAniso);
    const exitSign = createExitSignTexture(maxAniso);
    const rowBadges = ROW_CONFIGS.map((r) => createRowBadgeTexture(r.label, '#f8d28c', maxAniso));
    return {
      ceilingGrid,
      imaxWall,
      atmosWall,
      velvetWall,
      imaxRear,
      velvetRear,
      blackEmissive,
      imaxCarpet,
      atmosCarpet,
      velvetCarpet,
      exitSign,
      rowBadges,
    };
  }, [maxAniso]);

  const screenRenderer = useMemo(
    () => createDynamicScreenRenderer(maxAniso),
    [maxAniso]
  );

  const curvedScreenGeo = useMemo(
    () =>
      buildCurvedScreenGeometry(
        SCREEN_CONFIG.width,
        SCREEN_CONFIG.height,
        SCREEN_CONFIG.curveRadius
      ),
    []
  );
  const screenFrameGeo = useMemo(
    () =>
      buildCurvedScreenGeometry(
        SCREEN_CONFIG.width + 0.72,
        SCREEN_CONFIG.height + 0.62,
        SCREEN_CONFIG.curveRadius + 0.08
      ),
    []
  );

  // Volumetric projector beam geometry aimed from rear booth window down to curved screen center
  const projectorBeamGeo = useMemo(() => {
    const g = new THREE.CylinderGeometry(0.22, 4.8, 27.8, 24, 1, true);
    g.translate(0, -13.9, 0);
    g.rotateX(Math.PI / 2);
    return g;
  }, []);

  useEffect(() => {
    screenRenderer.setImage(
      movie.stillUrl,
      movie.title,
      movie.format,
      movie.accentHex
    );
  }, [movie, screenRenderer]);

  useEffect(() => {
    return () => {
      textures.ceilingGrid.dispose();
      textures.imaxWall.map.dispose();
      textures.imaxWall.emissiveMap.dispose();
      textures.imaxWall.bumpMap.dispose();
      textures.atmosWall.map.dispose();
      textures.atmosWall.emissiveMap.dispose();
      textures.atmosWall.bumpMap.dispose();
      textures.velvetWall.map.dispose();
      textures.velvetWall.emissiveMap.dispose();
      textures.velvetWall.bumpMap.dispose();
      textures.imaxRear.dispose();
      textures.velvetRear.dispose();
      textures.blackEmissive.dispose();
      textures.imaxCarpet.dispose();
      textures.atmosCarpet.dispose();
      textures.velvetCarpet.dispose();
      textures.exitSign.dispose();
      textures.rowBadges.forEach((b) => b.dispose());
      screenRenderer.dispose();
      curvedScreenGeo.dispose();
      screenFrameGeo.dispose();
      projectorBeamGeo.dispose();
    };
  }, [textures, screenRenderer, curvedScreenGeo, screenFrameGeo, projectorBeamGeo]);

  // Smooth cinema screen projection update (~4fps drift while playing, 0 uploads when paused)
  useFrame((state) => {
    const t = state.clock.elapsedTime;
    const minInterval = isSoftwareGl ? 0.5 : 0.22;
    if (t - lastScreenDrawRef.current >= minInterval) {
      lastScreenDrawRef.current = t;
      screenRenderer.updateFrame(t, trailerPlaying);
    }

    const flicker = trailerPlaying
      ? 1 + Math.sin(t * 2.1) * 0.055 + Math.cos(t * 3.4) * 0.03
      : 0.94;

    if (screenBounceRef.current) {
      const base = isBright ? 24 : 68;
      screenBounceRef.current.intensity = base * flicker;
    }
    if (screenRectLightRef.current) {
      const baseArea = isBright ? 3.2 : 8.5;
      screenRectLightRef.current.intensity = baseArea * flicker;
    }
    if (beamMatRef.current) {
      beamMatRef.current.opacity = (isBright ? 0.0 : 0.05) * flicker;
    }
  });

  const activeCarpet =
    hallTheme === 'imax'
      ? textures.imaxCarpet
      : hallTheme === 'atmos'
        ? textures.atmosCarpet
        : textures.velvetCarpet;

  const activeWall =
    hallTheme === 'imax'
      ? textures.imaxWall
      : hallTheme === 'atmos'
        ? textures.atmosWall
        : textures.velvetWall;

  const activeRearMap =
    hallTheme === 'atmos'
      ? textures.atmosWall.map
      : hallTheme === 'velvet'
        ? textures.velvetRear
        : textures.imaxRear;

  const activeRearEmissiveMap =
    hallTheme === 'atmos'
      ? textures.atmosWall.emissiveMap
      : textures.blackEmissive;

  const wallEmissiveColor =
    hallTheme === 'imax'
      ? '#3b82f6'
      : hallTheme === 'atmos'
        ? '#ffd2a8'
        : '#ffd0a6';

  const wallEmissiveIntensity =
    hallTheme === 'imax'
      ? isBright ? 1.45 : 2.45
      : hallTheme === 'atmos'
        ? isBright ? 1.0 : 1.75
        : isBright ? 1.05 : 1.85;

  const wallWashColor =
    hallTheme === 'imax'
      ? '#3b82f6'
      : hallTheme === 'atmos'
        ? '#f43f5e'
        : '#e11d48';

  const downlightZ = [-9.4, -5.6, -1.8, 2.0, 5.8, 9.6, 12.6];
  const floorRows = useMemo(() => ROW_CONFIGS.filter((r) => !r.isBalcony), []);
  const enableShadows = !isSoftwareGl && !isLowPower;

  return (
    <group name="TheatreHall">
      {/* Deep immersive theatrical background & atmospheric haze */}
      <color attach="background" args={[theme.backgroundHex]} />
      <fogExp2
        attach="fog"
        args={[theme.fogHex, isBright ? 0.0052 : 0.011]}
      />

      {/* === IMMERSIVE CINEMA LIGHTING RIG (Static Baked Crisp Shadows + Screen Area Softbox + Wall Wash) === */}
      <hemisphereLight
        args={[
          hallTheme === 'imax'
            ? '#6c9eff'
            : hallTheme === 'atmos'
              ? '#ffd0b0'
              : '#ff9a88',
          hallTheme === 'imax' ? '#080e20' : '#1b080a',
          isBright ? 1.45 : hallTheme === 'imax' ? 0.44 : 0.42,
        ]}
      />

      <directionalLight
        position={[3.2, 10.8, 2.8]}
        intensity={isBright ? 1.65 : hallTheme === 'imax' ? 0.62 : 0.7}
        color={hallTheme === 'imax' ? '#cfe2ff' : '#ffe6c7'}
        castShadow={enableShadows}
        shadow-mapSize-width={1536}
        shadow-mapSize-height={1536}
        shadow-camera-near={1}
        shadow-camera-far={34}
        shadow-camera-left={-14}
        shadow-camera-right={14}
        shadow-camera-top={15}
        shadow-camera-bottom={-15}
        shadow-bias={-0.0004}
        shadow-normalBias={0.022}
      />

      {/* Giant Curved Screen Softbox RectAreaLight (Elongated Specular Highlights on Curved Seats & Rims!) */}
      {!isSoftwareGl && (
        <rectAreaLight
          ref={screenRectLightRef}
          position={[0, SCREEN_CONFIG.centerY, SCREEN_CONFIG.z + 0.65]}
          rotation={[0, Math.PI, 0]}
          width={17.6}
          height={7.4}
          intensity={isBright ? 3.2 : 8.5}
          color={hallTheme === 'imax' ? '#92bcff' : movie.screenGlowHex}
        />
      )}

      {/* Dynamic Screen Bounce onto Front & Mid Stadium Rows */}
      <pointLight
        ref={screenBounceRef}
        position={[0, SCREEN_CONFIG.centerY, SCREEN_CONFIG.z + 4.4]}
        color={hallTheme === 'imax' ? '#79adff' : movie.screenGlowHex}
        intensity={isBright ? 24 : 68}
        distance={36}
        decay={1.65}
      />

      {/* Architectural Left & Right Colored Wall-Wash Accent Lights */}
      <pointLight
        position={[-(HALL_CONFIG.halfWidth - 1.9), 5.6, 0.5]}
        color={wallWashColor}
        intensity={isBright ? 14 : 36}
        distance={24}
        decay={1.75}
      />
      <pointLight
        position={[HALL_CONFIG.halfWidth - 1.9, 5.6, 0.5]}
        color={wallWashColor}
        intensity={isBright ? 14 : 36}
        distance={24}
        decay={1.75}
      />

      {/* Warm VIP Balcony & Rear Architectural Fill */}
      <pointLight
        position={[0, 7.6, 11.4]}
        color={hallTheme === 'imax' ? '#93beff' : '#ffcf99'}
        intensity={isBright ? 18 : 13}
        distance={20}
        decay={1.75}
      />

      {/* === WALL-TO-WALL GIANT CURVED CINEMA SCREEN & MATTE-BLACK PROSCENIUM MASKING === */}
      <group position={[0, SCREEN_CONFIG.centerY, SCREEN_CONFIG.z]}>
        <mesh geometry={screenFrameGeo} position={[0, 0, -0.09]}>
          <meshStandardMaterial color="#050508" roughness={0.94} metalness={0.08} />
        </mesh>
        <mesh geometry={curvedScreenGeo}>
          <meshBasicMaterial map={screenRenderer.texture} toneMapped={false} />
        </mesh>
      </group>

      {/* Architectural Proscenium Side Acoustic Pilasters & Vertical Glow Reveal Trim */}
      {([-1, 1] as const).map((side) => (
        <group key={`proscenium-${side}`}>
          <mesh position={[side * 10.55, HALL_CONFIG.ceilingY / 2, -12.65]}>
            <boxGeometry args={[1.65, HALL_CONFIG.ceilingY, 1.5]} />
            <meshStandardMaterial
              color={hallTheme === 'velvet' ? '#140608' : '#07080d'}
              roughness={0.88}
              metalness={0.1}
            />
          </mesh>
          <mesh position={[side * 9.72, HALL_CONFIG.ceilingY / 2, -11.9]}>
            <boxGeometry args={[0.045, HALL_CONFIG.ceilingY - 0.6, 0.045]} />
            <meshStandardMaterial
              color={theme.aisleLightHex}
              emissive={theme.aisleEmissiveHex}
              emissiveIntensity={isBright ? 1.0 : 2.3}
              toneMapped={false}
            />
          </mesh>
        </group>
      ))}

      {/* Subtle Volumetric Projector Beam aimed downward from Rear Booth onto Curved Screen */}
      {!hideCeiling && !isBright && (
        <mesh
          geometry={projectorBeamGeo}
          position={[0, 8.32, HALL_CONFIG.backZ - 0.25]}
          rotation={[-0.112, 0, 0]}
          renderOrder={2}
        >
          <meshBasicMaterial
            ref={beamMatRef}
            color={hallTheme === 'imax' ? '#9bc5ff' : movie.screenGlowHex}
            transparent
            opacity={0.042}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
            side={THREE.DoubleSide}
          />
        </mesh>
      )}

      {/* Front Stage Deck, Recessed Acoustic Subwoofers & Reference Stage Safety Accent Cabinet */}
      <mesh position={[0, 0.42, -12.3]}>
        <boxGeometry args={[22.6, 0.84, 3.2]} />
        <meshStandardMaterial color="#0b0b10" roughness={0.84} metalness={0.12} />
      </mesh>
      {([-5.8, 0, 5.8] as const).map((sx) => (
        <mesh key={`sub-${sx}`} position={[sx, 0.42, -10.68]}>
          <boxGeometry args={[2.6, 0.52, 0.06]} />
          <meshStandardMaterial color="#171920" roughness={0.44} metalness={0.56} />
        </mesh>
      ))}
      <mesh position={[9.4, 0.72, -11.45]}>
        <boxGeometry args={[0.72, 1.02, 0.14]} />
        <meshStandardMaterial color="#9e141c" roughness={0.42} metalness={0.28} />
      </mesh>
      <mesh position={[0, 0.85, -10.68]}>
        <boxGeometry args={[19.2, 0.032, 0.04]} />
        <meshBasicMaterial color={theme.aisleLightHex} toneMapped={false} />
      </mesh>

      {/* === FLOOR & STADIUM RAKED TIERS (ROWS A–K) === */}
      <mesh position={[0, -0.02, -8.8]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[HALL_CONFIG.width, 6.4]} />
        <meshStandardMaterial
          map={activeCarpet}
          roughness={hallTheme === 'imax' ? 0.58 : 0.86}
          metalness={hallTheme === 'imax' ? 0.18 : 0.04}
        />
      </mesh>

      {floorRows.map((row, idx) => {
        const stepCenterZ = row.z + 0.05;
        const stepDepth = row.riserDepth + 0.14;
        const boxHeight = Math.max(0.22, row.y + 0.24);
        const boxCenterY = row.y - boxHeight / 2;
        const leftAisleX = -((row.centerCount * row.seatPitch) / 2 + row.aisleWidth / 2);
        const rightAisleX = -leftAisleX;

        return (
          <group key={row.label}>
            <mesh position={[0, boxCenterY, stepCenterZ]} receiveShadow>
              <boxGeometry args={[HALL_CONFIG.width - 0.08, boxHeight, stepDepth]} />
              <meshStandardMaterial map={activeCarpet} roughness={0.88} metalness={0.04} />
            </mesh>
            <mesh position={[leftAisleX, row.y + 0.022, row.z]} rotation={[-Math.PI / 2, 0, 0]}>
              <planeGeometry args={[0.34, 0.34]} />
              <meshBasicMaterial
                map={textures.rowBadges[idx]}
                polygonOffset
                polygonOffsetFactor={-1}
                polygonOffsetUnits={-1}
              />
            </mesh>
            <mesh position={[rightAisleX, row.y + 0.022, row.z]} rotation={[-Math.PI / 2, 0, 0]}>
              <planeGeometry args={[0.34, 0.34]} />
              <meshBasicMaterial
                map={textures.rowBadges[idx]}
                polygonOffset
                polygonOffsetFactor={-1}
                polygonOffsetUnits={-1}
              />
            </mesh>
          </group>
        );
      })}

      {/* Batched Instanced Nosing Bars, LED Strips, Corner Beacons & Atmos Stair Lights */}
      <InstancedRiserTrim
        hallTheme={hallTheme}
        aisleLightHex={theme.aisleLightHex}
        aisleEmissiveHex={theme.aisleEmissiveHex}
      />

      {/* Cross-aisle walkway between Row D and Row E */}
      <mesh position={[0, 0.42, -1.56]} receiveShadow>
        <boxGeometry args={[HALL_CONFIG.width - 0.08, 0.84, 1.1]} />
        <meshStandardMaterial map={activeCarpet} roughness={0.88} />
      </mesh>

      {/* === ELEVATED ROYAL VIP BALCONY (ROW L) === */}
      <group name="VIPBalcony">
        <mesh position={[0, 2.325, 12.55]} receiveShadow>
          <boxGeometry args={[HALL_CONFIG.width - 0.08, 4.65, 5.1]} />
          <meshStandardMaterial map={activeCarpet} roughness={0.86} />
        </mesh>

        {/* Architectural Balcony Support Columns */}
        {([-10.75, 10.75] as const).map((cx) => (
          <mesh key={`balc-col-${cx}`} position={[cx, 2.325, 10.12]}>
            <boxGeometry args={[0.55, 4.65, 0.45]} />
            <meshStandardMaterial color="#12131a" roughness={0.42} metalness={0.5} />
          </mesh>
        ))}

        <mesh position={[0, 4.35, 9.98]}>
          <boxGeometry args={[HALL_CONFIG.width - 0.14, 0.65, 0.16]} />
          <meshStandardMaterial color="#14141b" roughness={0.35} metalness={0.55} envMapIntensity={1.1} />
        </mesh>

        <mesh position={[0, 4.66, 9.94]}>
          <boxGeometry args={[HALL_CONFIG.width - 0.4, 0.036, 0.055]} />
          <meshBasicMaterial color={theme.aisleLightHex} toneMapped={false} />
        </mesh>

        <mesh position={[0, 5.12, 10.02]}>
          <boxGeometry args={[19.0, 0.86, 0.04]} />
          <meshStandardMaterial
            color="#a7c4e4"
            transparent
            opacity={0.2}
            roughness={0.12}
            metalness={0.25}
            depthWrite={false}
          />
        </mesh>

        {/* Brushed Brass / Chrome VIP Balcony Handrail & Glass Balustrade Stanchion Posts */}
        <mesh position={[0, 5.58, 10.02]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.04, 0.04, 19.2, 16]} />
          <meshStandardMaterial
            color={hallTheme === 'imax' ? '#adc4e6' : '#e0b364'}
            roughness={0.18}
            metalness={0.9}
            envMapIntensity={1.4}
          />
        </mesh>
        {([-9.3, -6.2, -3.1, 0, 3.1, 6.2, 9.3] as const).map((px) => (
          <mesh key={`rail-post-${px}`} position={[px, 5.12, 10.02]}>
            <cylinderGeometry args={[0.024, 0.028, 0.92, 12]} />
            <meshStandardMaterial
              color={hallTheme === 'imax' ? '#8ea5c7' : '#c99c52'}
              roughness={0.24}
              metalness={0.86}
              envMapIntensity={1.25}
            />
          </mesh>
        ))}

        <mesh position={[-5.1, 4.668, 11.75]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[0.4, 0.4]} />
          <meshBasicMaterial
            map={textures.rowBadges[11]}
            polygonOffset
            polygonOffsetFactor={-1}
            polygonOffsetUnits={-1}
          />
        </mesh>
        <mesh position={[5.1, 4.668, 11.75]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[0.4, 0.4]} />
          <meshBasicMaterial
            map={textures.rowBadges[11]}
            polygonOffset
            polygonOffsetFactor={-1}
            polygonOffsetUnits={-1}
          />
        </mesh>
      </group>

      {/* === UNIFIED ARCHITECTURAL ACOUSTIC WALLS WITH PHYSICAL BUMP RELIEF === */}
      <mesh
        position={[-HALL_CONFIG.halfWidth, HALL_CONFIG.ceilingY / 2, 0.5]}
        rotation={[0, Math.PI / 2, 0]}
      >
        <planeGeometry args={[29.4, HALL_CONFIG.ceilingY]} />
        <meshStandardMaterial
          map={activeWall.map}
          bumpMap={activeWall.bumpMap}
          bumpScale={hallTheme === 'velvet' ? 0.045 : 0.016}
          emissive={wallEmissiveColor}
          emissiveMap={activeWall.emissiveMap}
          emissiveIntensity={wallEmissiveIntensity}
          roughness={hallTheme === 'imax' ? 0.56 : 0.76}
          metalness={hallTheme === 'imax' ? 0.24 : 0.06}
        />
      </mesh>
      <mesh
        position={[HALL_CONFIG.halfWidth, HALL_CONFIG.ceilingY / 2, 0.5]}
        rotation={[0, -Math.PI / 2, 0]}
      >
        <planeGeometry args={[29.4, HALL_CONFIG.ceilingY]} />
        <meshStandardMaterial
          map={activeWall.map}
          bumpMap={activeWall.bumpMap}
          bumpScale={hallTheme === 'velvet' ? 0.045 : 0.016}
          emissive={wallEmissiveColor}
          emissiveMap={activeWall.emissiveMap}
          emissiveIntensity={wallEmissiveIntensity}
          roughness={hallTheme === 'imax' ? 0.56 : 0.76}
          metalness={hallTheme === 'imax' ? 0.24 : 0.06}
        />
      </mesh>
      <mesh
        position={[0, HALL_CONFIG.ceilingY / 2, HALL_CONFIG.backZ]}
        rotation={[0, Math.PI, 0]}
      >
        <planeGeometry args={[HALL_CONFIG.width, HALL_CONFIG.ceilingY]} />
        <meshStandardMaterial
          map={activeRearMap}
          color="#ffffff"
          emissive={hallTheme === 'atmos' ? '#ff7085' : '#000000'}
          emissiveMap={activeRearEmissiveMap}
          emissiveIntensity={hallTheme === 'atmos' ? (isBright ? 0.8 : 1.25) : 0}
          roughness={0.8}
          metalness={0.08}
        />
      </mesh>

      {/* Reference Photos 1 & 3 — Stepped 3D Ceiling-to-Wall Architectural Portal Ribs & LED Arches */}
      <InstancedPortalRibs
        hallTheme={hallTheme}
        isBright={isBright}
        hideCeiling={hideCeiling}
      />

      {/* Reference Photos 3 & 4 — Warm Crystal & Dual-Beam Cylindrical Architectural Wall Sconces */}
      <InstancedWallSconces hallTheme={hallTheme} isBright={isBright} />

      {/* Always-mounted 2-part Composite Surround Speakers (instant visibility toggle!) */}
      <InstancedSpeakers placements={ATMOS_SPEAKERS} visible={hallTheme === 'atmos'} />
      <InstancedSpeakers placements={VELVET_SPEAKERS} visible={hallTheme === 'velvet'} />

      {/* Front Proscenium Wall behind screen */}
      <mesh position={[0, HALL_CONFIG.ceilingY / 2, HALL_CONFIG.frontZ]}>
        <planeGeometry args={[HALL_CONFIG.width, HALL_CONFIG.ceilingY]} />
        <meshStandardMaterial color="#050508" roughness={0.95} metalness={0.04} />
      </mesh>

      {/* Rear Projection Booth Window */}
      <group position={[0, 8.35, HALL_CONFIG.backZ - 0.08]}>
        <mesh>
          <boxGeometry args={[3.4, 1.05, 0.14]} />
          <meshStandardMaterial color="#14141a" roughness={0.28} metalness={0.72} envMapIntensity={1.2} />
        </mesh>
        <mesh position={[0, 0, -0.08]}>
          <planeGeometry args={[3.0, 0.72]} />
          <meshBasicMaterial color="#a8d1ff" toneMapped={false} />
        </mesh>
      </group>

      {/* Side Emergency EXIT Doors & Crisp Glowing Emerald EXIT Signs (Reference Photos 2 & 4!) */}
      {([-1, 1] as const).map((side) => (
        <group
          key={`exit-${side}`}
          position={[side * (HALL_CONFIG.halfWidth - 0.06), 1.35, -10.2]}
          rotation={[0, -side * (Math.PI / 2), 0]}
        >
          <mesh>
            <boxGeometry args={[1.35, 2.5, 0.1]} />
            <meshStandardMaterial color="#101016" roughness={0.68} metalness={0.28} />
          </mesh>
          <mesh position={[0, 1.56, 0.08]}>
            <boxGeometry args={[0.78, 0.28, 0.08]} />
            <meshStandardMaterial color="#0b1512" roughness={0.38} metalness={0.45} />
          </mesh>
          <mesh position={[0, 1.56, 0.125]}>
            <planeGeometry args={[0.72, 0.24]} />
            <meshBasicMaterial map={textures.exitSign} toneMapped={false} />
          </mesh>
        </group>
      ))}

      {/* === ACOUSTIC CEILING & RECESSED DOWNLIGHT ARRAYS === */}
      <group name="CeilingArchitecture" visible={!hideCeiling}>
        <mesh position={[0, HALL_CONFIG.ceilingY, 0.5]} rotation={[Math.PI / 2, 0, 0]}>
          <planeGeometry args={[HALL_CONFIG.width, 29.4]} />
          <meshStandardMaterial
            map={textures.ceilingGrid}
            color={hallTheme === 'imax' ? '#0c1429' : '#09070a'}
            roughness={0.86}
            metalness={0.1}
            side={THREE.FrontSide}
          />
        </mesh>

        {/* Central Recessed Ceiling Downlights with Brushed Bezel + Luminous Bloom Core */}
        {downlightZ.map((z) =>
          ([-4.8, 4.8] as const).map((dx) => (
            <group
              key={`dl-${z}-${dx}`}
              position={[dx, HALL_CONFIG.ceilingY - 0.04, z]}
              rotation={[Math.PI / 2, 0, 0]}
            >
              <mesh>
                <ringGeometry args={[0.095, 0.145, 18]} />
                <meshStandardMaterial color="#2a2d38" roughness={0.3} metalness={0.8} />
              </mesh>
              <mesh position={[0, 0, 0.004]}>
                <circleGeometry args={[0.095, 18]} />
                <meshStandardMaterial
                  color="#fff8e8"
                  emissive={hallTheme === 'imax' ? '#ffd9a8' : '#fff0cc'}
                  emissiveIntensity={isBright ? 2.8 : 2.2}
                  toneMapped={false}
                />
              </mesh>
            </group>
          ))
        )}

        {/* Royal Velvet — Perimeter Grazing Ceiling Pin-Spotlights over Fluted Side Walls (Reference Photo 2!) */}
        <group visible={hallTheme === 'velvet'}>
          {VELVET_GRAZE_SPOT_Z.map((z) =>
            ([-1, 1] as const).map((side) => (
              <group
                key={`vspot-${z}-${side}`}
                position={[side * (HALL_CONFIG.halfWidth - 0.9), HALL_CONFIG.ceilingY - 0.04, z]}
                rotation={[Math.PI / 2, 0, 0]}
              >
                <mesh>
                  <ringGeometry args={[0.1, 0.16, 16]} />
                  <meshStandardMaterial color="#1e1a1b" roughness={0.35} metalness={0.75} />
                </mesh>
                <mesh position={[0, 0, 0.004]}>
                  <circleGeometry args={[0.1, 16]} />
                  <meshStandardMaterial
                    color="#fff6e6"
                    emissive="#ffca94"
                    emissiveIntensity={isBright ? 2.9 : 2.5}
                    toneMapped={false}
                  />
                </mesh>
              </group>
            ))
          )}
        </group>
      </group>
    </group>
  );
});
