import { memo, useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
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

function buildCurvedScreenGeometry(
  width: number,
  height: number,
  curveRadius: number,
  segmentsX = 36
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
        <meshStandardMaterial color="#14141a" roughness={0.55} metalness={0.35} />
      </instancedMesh>
      <instancedMesh
        ref={grilleRef}
        args={[grilleGeo, undefined, placements.length]}
        frustumCulled={false}
      >
        <meshStandardMaterial color="#252732" roughness={0.38} metalness={0.65} />
      </instancedMesh>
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
        <meshBasicMaterial color="#ffe8b5" toneMapped={false} />
      </instancedMesh>
    </group>
  );
}

const ATMOS_SPEAKERS: Array<{ pos: [number, number, number]; rot: [number, number, number] }> = [
  ...([-1, 1] as const).flatMap((side) =>
    [-8.4, -3.6, 1.2, 6.0, 10.6].map((sz) => ({
      pos: [side * (HALL_CONFIG.halfWidth - 0.28), 6.5, sz] as [number, number, number],
      rot: [0.25, side === -1 ? Math.PI / 2 - 0.14 : -Math.PI / 2 + 0.14, 0] as [number, number, number],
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
  [-7.2, -1.8, 3.6, 8.8].map((sz) => ({
    pos: [side * (HALL_CONFIG.halfWidth - 0.3), 6.2, sz] as [number, number, number],
    rot: [0.22, side === -1 ? Math.PI / 2 - 0.16 : -Math.PI / 2 + 0.16, 0] as [number, number, number],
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
  const screenBounceRef = useRef<THREE.PointLight>(null);
  const beamMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const lastScreenDrawRef = useRef(0);

  const theme = HALL_THEMES[hallTheme];
  const isBright = houseLights === 'bright';
  const maxAniso = useMemo(() => gl.capabilities.getMaxAnisotropy(), [gl]);

  // Mandatory Studio PBR Environment Reflections (RoomEnvironment + PMREM generated once behind loader)
  useEffect(() => {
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
  }, [gl, scene]);

  // Keep studio reflection intensity balanced between Dimmed & Lights On modes
  useEffect(() => {
    scene.environmentIntensity = isBright ? 0.78 : hallTheme === 'imax' ? 0.52 : 0.46;
  }, [scene, isBright, hallTheme]);

  // Pre-build high-resolution procedural textures once (always-valid textures prevent null-to-map shader glitches)
  const textures = useMemo(() => {
    const ceilingGrid = createAcousticCeilingTexture(maxAniso);
    const imaxWall = createImaxWallMaps(maxAniso);
    const atmosWall = createAtmosWaveWallMaps(maxAniso);
    const velvetWall = createVelvetFacetedWallMaps(maxAniso);
    const imaxRear = createSolidColorTexture('#070b18');
    const velvetRear = createSolidColorTexture('#2a0b0e');
    const blackEmissive = createSolidColorTexture('#000000');
    const imaxCarpet = createImaxCarpetTexture(maxAniso);
    const atmosCarpet = createSpeckledCarpetTexture(maxAniso);
    const velvetCarpet = createSwirlVelvetCarpetTexture(maxAniso);
    const exitSign = createExitSignTexture();
    const rowBadges = ROW_CONFIGS.map((r) => createRowBadgeTexture(r.label));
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
      textures.atmosWall.map.dispose();
      textures.atmosWall.emissiveMap.dispose();
      textures.velvetWall.map.dispose();
      textures.velvetWall.emissiveMap.dispose();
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
      ? 1 + Math.sin(t * 2.1) * 0.045 + Math.cos(t * 3.4) * 0.025
      : 0.94;

    if (screenBounceRef.current) {
      const base = isBright ? 26 : 56;
      screenBounceRef.current.intensity = base * flicker;
    }
    if (beamMatRef.current) {
      beamMatRef.current.opacity = (isBright ? 0.0 : 0.042) * flicker;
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
        ? '#ff7085'
        : '#ff3648';

  const wallEmissiveIntensity =
    hallTheme === 'imax'
      ? isBright ? 1.4 : 2.25
      : hallTheme === 'atmos'
        ? isBright ? 0.95 : 1.6
        : isBright ? 1.2 : 1.95;

  const wallWashColor =
    hallTheme === 'imax'
      ? '#3b82f6'
      : hallTheme === 'atmos'
        ? '#f43f5e'
        : '#e11d48';

  const imaxCeilingStripZ = [-10.8, -8.0, -5.2, -2.4, 0.4, 3.2, 6.0, 8.8, 11.6];
  const downlightZ = [-9.4, -5.6, -1.8, 2.0, 5.8, 9.6, 12.6];
  const floorRows = useMemo(() => ROW_CONFIGS.filter((r) => !r.isBalcony), []);

  return (
    <group name="TheatreHall">
      {/* Deep architectural background & atmospheric haze */}
      <color attach="background" args={[theme.backgroundHex]} />
      <fogExp2
        attach="fog"
        args={[theme.fogHex, isBright ? 0.005 : 0.0088]}
      />

      {/* === CINEMATIC STUDIO LIGHTING RIG (PMREM + Warm/Cool Key + Wall Wash + Screen Bounce) === */}
      <hemisphereLight
        args={[
          hallTheme === 'imax'
            ? '#8ab4ff'
            : hallTheme === 'atmos'
              ? '#ffe2c7'
              : '#ffb1a0',
          hallTheme === 'imax' ? '#0e1730' : '#261311',
          isBright ? 1.55 : hallTheme === 'imax' ? 0.88 : 0.85,
        ]}
      />

      <directionalLight
        position={[3.0, 10.8, 2.6]}
        intensity={isBright ? 1.7 : hallTheme === 'imax' ? 0.98 : 1.05}
        color={hallTheme === 'imax' ? '#dceaff' : '#ffefd9'}
      />

      {/* Dynamic Screen Bounce onto Front & Mid Stadium Rows */}
      <pointLight
        ref={screenBounceRef}
        position={[0, SCREEN_CONFIG.centerY, SCREEN_CONFIG.z + 4.4]}
        color={hallTheme === 'imax' ? '#80b1ff' : movie.screenGlowHex}
        intensity={isBright ? 26 : 56}
        distance={34}
        decay={1.65}
      />

      {/* Architectural Left & Right Colored Wall-Wash Accent Lights */}
      <pointLight
        position={[-(HALL_CONFIG.halfWidth - 2.0), 5.6, 0.5]}
        color={wallWashColor}
        intensity={isBright ? 14 : 26}
        distance={22}
        decay={1.8}
      />
      <pointLight
        position={[HALL_CONFIG.halfWidth - 2.0, 5.6, 0.5]}
        color={wallWashColor}
        intensity={isBright ? 14 : 26}
        distance={22}
        decay={1.8}
      />

      {/* Warm VIP Balcony & Rear Architectural Fill */}
      <pointLight
        position={[0, 7.6, 11.4]}
        color={hallTheme === 'imax' ? '#a5c8ff' : '#ffd5a8'}
        intensity={isBright ? 18 : 11}
        distance={18}
        decay={1.8}
      />

      {/* === WALL-TO-WALL GIANT CURVED CINEMA SCREEN & PROSCENIUM MASKING === */}
      <group position={[0, SCREEN_CONFIG.centerY, SCREEN_CONFIG.z]}>
        <mesh geometry={screenFrameGeo} position={[0, 0, -0.09]}>
          <meshStandardMaterial color="#050508" roughness={0.94} metalness={0.08} />
        </mesh>
        <mesh geometry={curvedScreenGeo}>
          <meshBasicMaterial map={screenRenderer.texture} toneMapped={false} />
        </mesh>
      </group>

      {/* Architectural Proscenium Side Acoustic Pilasters framing the Curved Screen */}
      {([-1, 1] as const).map((side) => (
        <mesh
          key={`proscenium-${side}`}
          position={[side * 10.55, HALL_CONFIG.ceilingY / 2, -12.65]}
        >
          <boxGeometry args={[1.65, HALL_CONFIG.ceilingY, 1.5]} />
          <meshStandardMaterial
            color={hallTheme === 'velvet' ? '#1c090c' : '#090a10'}
            roughness={0.86}
            metalness={0.1}
          />
        </mesh>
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

      {/* Front Stage Deck, Recessed Acoustic Subwoofers & Edge Accent Trim */}
      <mesh position={[0, 0.42, -12.3]}>
        <boxGeometry args={[22.6, 0.84, 3.2]} />
        <meshStandardMaterial color="#0d0d12" roughness={0.82} metalness={0.12} />
      </mesh>
      {([-5.8, 0, 5.8] as const).map((sx) => (
        <mesh key={`sub-${sx}`} position={[sx, 0.42, -10.68]}>
          <boxGeometry args={[2.6, 0.52, 0.06]} />
          <meshStandardMaterial color="#181a22" roughness={0.45} metalness={0.55} />
        </mesh>
      ))}
      <mesh position={[0, 0.85, -10.68]}>
        <boxGeometry args={[19.2, 0.032, 0.04]} />
        <meshBasicMaterial color={theme.aisleLightHex} toneMapped={false} />
      </mesh>

      {/* === FLOOR & STADIUM RAKED TIERS (ROWS A–K) === */}
      <mesh position={[0, -0.02, -8.8]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[HALL_CONFIG.width, 6.4]} />
        <meshStandardMaterial
          map={activeCarpet}
          roughness={hallTheme === 'imax' ? 0.62 : 0.86}
          metalness={hallTheme === 'imax' ? 0.16 : 0.04}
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
            <mesh position={[0, boxCenterY, stepCenterZ]}>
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
      <mesh position={[0, 0.42, -1.56]}>
        <boxGeometry args={[HALL_CONFIG.width - 0.08, 0.84, 1.1]} />
        <meshStandardMaterial map={activeCarpet} roughness={0.88} />
      </mesh>

      {/* === ELEVATED ROYAL VIP BALCONY (ROW L) === */}
      <group name="VIPBalcony">
        <mesh position={[0, 2.325, 12.55]}>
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
          <cylinderGeometry args={[0.04, 0.04, 19.2, 14]} />
          <meshStandardMaterial
            color={hallTheme === 'imax' ? '#adc4e6' : '#e0b364'}
            roughness={0.18}
            metalness={0.9}
            envMapIntensity={1.4}
          />
        </mesh>
        {([-9.3, -6.2, -3.1, 0, 3.1, 6.2, 9.3] as const).map((px) => (
          <mesh key={`rail-post-${px}`} position={[px, 5.12, 10.02]}>
            <cylinderGeometry args={[0.024, 0.028, 0.92, 10]} />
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

      {/* === UNIFIED ARCHITECTURAL ACOUSTIC WALLS (ALWAYS VALID TEXTURES — ZERO WHITE WALL OR RECOMPILE!) === */}
      <mesh
        position={[-HALL_CONFIG.halfWidth, HALL_CONFIG.ceilingY / 2, 0.5]}
        rotation={[0, Math.PI / 2, 0]}
      >
        <planeGeometry args={[29.4, HALL_CONFIG.ceilingY]} />
        <meshStandardMaterial
          map={activeWall.map}
          emissive={wallEmissiveColor}
          emissiveMap={activeWall.emissiveMap}
          emissiveIntensity={wallEmissiveIntensity}
          roughness={hallTheme === 'imax' ? 0.56 : 0.74}
          metalness={hallTheme === 'imax' ? 0.24 : 0.08}
        />
      </mesh>
      <mesh
        position={[HALL_CONFIG.halfWidth, HALL_CONFIG.ceilingY / 2, 0.5]}
        rotation={[0, -Math.PI / 2, 0]}
      >
        <planeGeometry args={[29.4, HALL_CONFIG.ceilingY]} />
        <meshStandardMaterial
          map={activeWall.map}
          emissive={wallEmissiveColor}
          emissiveMap={activeWall.emissiveMap}
          emissiveIntensity={wallEmissiveIntensity}
          roughness={hallTheme === 'imax' ? 0.56 : 0.74}
          metalness={hallTheme === 'imax' ? 0.24 : 0.08}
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
          emissiveIntensity={hallTheme === 'atmos' ? (isBright ? 0.95 : 1.45) : 0}
          roughness={0.78}
          metalness={0.1}
        />
      </mesh>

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

      {/* Side Emergency EXIT Doors & Illuminated Signs */}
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

      {/* === ACOUSTIC CEILING & SIGNATURE LED LIGHTING ARRAYS === */}
      <group name="CeilingArchitecture" visible={!hideCeiling}>
        <mesh position={[0, HALL_CONFIG.ceilingY, 0.5]} rotation={[Math.PI / 2, 0, 0]}>
          <planeGeometry args={[HALL_CONFIG.width, 29.4]} />
          <meshStandardMaterial
            map={textures.ceilingGrid}
            color={hallTheme === 'imax' ? '#0e162e' : '#0b0a0e'}
            roughness={0.84}
            metalness={0.12}
            side={THREE.FrontSide}
          />
        </mesh>

        {/* Cobalt IMAX — Linear Ceiling LED Strips */}
        <group visible={hallTheme === 'imax'}>
          {imaxCeilingStripZ.map((z) => (
            <mesh key={`imax-ceil-${z}`} position={[0, HALL_CONFIG.ceilingY - 0.06, z]}>
              <boxGeometry args={[HALL_CONFIG.width - 0.3, 0.038, 0.072]} />
              <meshBasicMaterial color="#93c5fd" toneMapped={false} />
            </mesh>
          ))}
        </group>

        {/* Recessed Ceiling Downlights with Brushed Bezel + Optical Halo */}
        {downlightZ.map((z) =>
          ([-4.6, 4.6] as const).map((dx) => (
            <group
              key={`dl-${z}-${dx}`}
              position={[dx, HALL_CONFIG.ceilingY - 0.04, z]}
              rotation={[Math.PI / 2, 0, 0]}
            >
              <mesh>
                <ringGeometry args={[hallTheme === 'imax' ? 0.085 : 0.14, hallTheme === 'imax' ? 0.13 : 0.2, 16]} />
                <meshStandardMaterial color="#2a2d38" roughness={0.3} metalness={0.8} />
              </mesh>
              <mesh position={[0, 0, 0.004]}>
                <circleGeometry args={[hallTheme === 'imax' ? 0.085 : 0.14, 16]} />
                <meshBasicMaterial
                  color={hallTheme === 'imax' ? '#ffe2b8' : '#fff8e6'}
                  toneMapped={false}
                />
              </mesh>
            </group>
          ))
        )}

        {/* Crimson Atmos — Perimeter Ceiling Cove Strips */}
        <group visible={hallTheme === 'atmos'}>
          {([-1, 1] as const).map((side) => (
            <mesh
              key={`atmos-cove-${side}`}
              position={[side * (HALL_CONFIG.halfWidth - 0.4), HALL_CONFIG.ceilingY - 0.07, 0.5]}
            >
              <boxGeometry args={[0.16, 0.045, 28.2]} />
              <meshBasicMaterial color="#fb7185" toneMapped={false} />
            </mesh>
          ))}
        </group>
      </group>
    </group>
  );
});
