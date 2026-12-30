import { useEffect, useMemo, useRef } from 'react';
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
  createOpticalStarburstTexture,
  createRowBadgeTexture,
  createSpeckledCarpetTexture,
  createSwirlVelvetCarpetTexture,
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

function buildCurvedScreenGeometry(
  width: number,
  height: number,
  curveRadius: number,
  segmentsX = 56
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
 * Physical angled matte-black cinema surround sound speaker (Photos 2 & 3)
 */
function SurroundSpeaker({
  position,
  rotation,
}: {
  position: [number, number, number];
  rotation: [number, number, number];
}) {
  return (
    <group position={position} rotation={rotation}>
      {/* Trapezoid-like acoustic cabinet */}
      <mesh>
        <boxGeometry args={[0.52, 0.72, 0.34]} />
        <meshStandardMaterial color="#111115" roughness={0.62} metalness={0.22} />
      </mesh>
      {/* Front perforated acoustic grille */}
      <mesh position={[0, 0, 0.175]}>
        <planeGeometry args={[0.44, 0.62]} />
        <meshStandardMaterial color="#1a1a20" roughness={0.78} metalness={0.45} />
      </mesh>
      {/* Wall mounting bracket */}
      <mesh position={[0, 0, -0.22]}>
        <boxGeometry args={[0.14, 0.24, 0.12]} />
        <meshStandardMaterial color="#25252d" roughness={0.4} metalness={0.7} />
      </mesh>
    </group>
  );
}

/**
 * Photo 3 — Faceted Geometric Triangular Acoustic Wall Panels + Ruby Starburst LEDs
 */
function RoyalVelvetFacetedWalls({
  starburstTex,
  isBright,
}: {
  starburstTex: THREE.CanvasTexture;
  isBright: boolean;
}) {
  // Build tilted large architectural acoustic diamond/panel bays along both walls
  const bayCentersZ = [-9.6, -4.4, 0.8, 6.0, 11.2];

  return (
    <group name="RoyalVelvetFacetedWalls">
      {([-1, 1] as const).map((side) => {
        const wallX = side * (HALL_CONFIG.halfWidth - 0.12);
        const inward = -side;
        return (
          <group key={side}>
            {bayCentersZ.map((z, idx) => (
              <group key={z} position={[wallX, 5.4, z]}>
                {/* Slanted matte-crimson faceted acoustic panels */}
                <mesh
                  position={[inward * 0.08, 0.2, 0]}
                  rotation={[0, 0, side * 0.015]}
                >
                  <boxGeometry args={[0.14, 8.8, 4.75]} />
                  <meshStandardMaterial
                    color={idx % 2 === 0 ? '#681b20' : '#5a161b'}
                    roughness={0.86}
                    metalness={0.05}
                  />
                </mesh>

                {/* Crisp diagonal black recessed shadow channels crisscrossing the facets */}
                <mesh
                  position={[inward * 0.16, 0.2, 0]}
                  rotation={[0.58, 0, 0]}
                >
                  <boxGeometry args={[0.04, 10.6, 0.065]} />
                  <meshStandardMaterial color="#090608" roughness={0.95} />
                </mesh>
                <mesh
                  position={[inward * 0.16, 0.2, 0]}
                  rotation={[-0.64, 0, 0]}
                >
                  <boxGeometry args={[0.04, 10.6, 0.065]} />
                  <meshStandardMaterial color="#090608" roughness={0.95} />
                </mesh>

                {/* Pinpoint Ruby-Red LED Starburst Nodes at panel intersections (Photo 3!) */}
                {[
                  [0, 2.35, -1.2],
                  [0, 0.2, 0],
                  [0, -1.9, 1.35],
                  [0, 1.65, 1.5],
                  [0, -1.35, -1.45],
                ].map(([, ny, nz], nIdx) => (
                  <group
                    key={nIdx}
                    position={[inward * 0.19, ny, nz]}
                  >
                    <mesh>
                      <sphereGeometry args={[0.048, 10, 10]} />
                      <meshBasicMaterial color="#ff2a3c" toneMapped={false} />
                    </mesh>
                    <sprite scale={[isBright ? 0.55 : 0.92, isBright ? 0.55 : 0.92, 1]}>
                      <spriteMaterial
                        map={starburstTex}
                        color="#ff2e3d"
                        transparent
                        opacity={isBright ? 0.65 : 0.95}
                        blending={THREE.AdditiveBlending}
                        depthWrite={false}
                      />
                    </sprite>
                  </group>
                ))}
              </group>
            ))}

            {/* Matte-black wall surround speakers mounted on facets */}
            {[-7.2, -1.8, 3.6, 8.8].map((sz) => (
              <SurroundSpeaker
                key={`rv-spk-${side}-${sz}`}
                position={[side * (HALL_CONFIG.halfWidth - 0.36), 6.2, sz]}
                rotation={[0.22, side === -1 ? Math.PI / 2 - 0.16 : -Math.PI / 2 + 0.16, 0]}
              />
            ))}
          </group>
        );
      })}
    </group>
  );
}

export function TheatreHall({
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
  const lastScreenDrawRef = useRef(0);

  const theme = HALL_THEMES[hallTheme];
  const isBright = houseLights === 'bright';

  // Initialize PMREM RoomEnvironment + RectAreaLightUniformsLib once
  useEffect(() => {
    if (!isSoftwareGl) {
      RectAreaLightUniformsLib.init();
    }
    const pmrem = new THREE.PMREMGenerator(gl);
    const env = new RoomEnvironment();
    const envRT = pmrem.fromScene(env, 0.04);
    scene.environment = envRT.texture;
    env.dispose();
    pmrem.dispose();
    return () => {
      envRT.dispose();
    };
  }, [gl, scene, isSoftwareGl]);

  const maxAniso = useMemo(() => gl.capabilities.getMaxAnisotropy(), [gl]);

  // Pre-build high-res procedural PBR textures for all 3 halls
  const textures = useMemo(() => {
    const ceilingGrid = createAcousticCeilingTexture(maxAniso);
    const imaxWall = createImaxWallMaps(maxAniso);
    const atmosWall = createAtmosWaveWallMaps(maxAniso);
    const imaxCarpet = createImaxCarpetTexture(maxAniso);
    const atmosCarpet = createSpeckledCarpetTexture(maxAniso);
    const velvetCarpet = createSwirlVelvetCarpetTexture(maxAniso);
    const exitSign = createExitSignTexture();
    const starburst = createOpticalStarburstTexture();
    const rowBadges = ROW_CONFIGS.map((r) => createRowBadgeTexture(r.label));
    return {
      ceilingGrid,
      imaxWall,
      atmosWall,
      imaxCarpet,
      atmosCarpet,
      velvetCarpet,
      exitSign,
      starburst,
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
        SCREEN_CONFIG.width + 0.68,
        SCREEN_CONFIG.height + 0.6,
        SCREEN_CONFIG.curveRadius + 0.08
      ),
    []
  );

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
      textures.imaxCarpet.dispose();
      textures.atmosCarpet.dispose();
      textures.velvetCarpet.dispose();
      textures.exitSign.dispose();
      textures.starburst.dispose();
      textures.rowBadges.forEach((b) => b.dispose());
      screenRenderer.dispose();
      curvedScreenGeo.dispose();
      screenFrameGeo.dispose();
    };
  }, [textures, screenRenderer, curvedScreenGeo, screenFrameGeo]);

  // Animate dynamic cinema screen & realistic screen bounce flicker
  useFrame((state) => {
    const t = state.clock.elapsedTime;
    const minInterval = isSoftwareGl ? 0.35 : isLowPower ? 0.1 : 0.05;
    if (t - lastScreenDrawRef.current >= minInterval) {
      lastScreenDrawRef.current = t;
      screenRenderer.updateFrame(t, trailerPlaying);
    }

    const flicker = trailerPlaying
      ? 1 + Math.sin(t * 2.1) * 0.05 + Math.cos(t * 3.4) * 0.035
      : 0.94;

    if (screenBounceRef.current) {
      const base = isBright ? 24 : 46;
      screenBounceRef.current.intensity = base * flicker;
    }
    if (screenRectLightRef.current) {
      screenRectLightRef.current.intensity = (isBright ? 1.8 : 3.6) * flicker;
    }
  });

  const activeCarpet =
    hallTheme === 'imax'
      ? textures.imaxCarpet
      : hallTheme === 'atmos'
        ? textures.atmosCarpet
        : textures.velvetCarpet;

  const imaxCeilingStripZ = [-10.8, -8.0, -5.2, -2.4, 0.4, 3.2, 6.0, 8.8, 11.6];
  const downlightZ = [-9.4, -5.6, -1.8, 2.0, 5.8, 9.6, 12.6];

  return (
    <group name="TheatreHall">
      {/* Deep architectural background & atmospheric haze */}
      <color attach="background" args={[theme.backgroundHex]} />
      <fogExp2
        attach="fog"
        args={[theme.fogHex, isBright ? 0.0065 : 0.0115]}
      />

      {/* === PHOTOREALISTIC THEME-CALIBRATED LIGHTING RIG === */}
      <hemisphereLight
        args={[
          hallTheme === 'imax'
            ? '#4c7be8'
            : hallTheme === 'atmos'
              ? '#ffd9b8'
              : '#ff9e8a',
          hallTheme === 'imax' ? '#070b18' : '#1c0f0e',
          isBright ? 1.45 : hallTheme === 'imax' ? 0.62 : 0.54,
        ]}
      />

      {/* Overhead Soft Key Light (tight shadow bounds on desktop GPU) */}
      <directionalLight
        position={[2.5, 10.6, 2.2]}
        intensity={isBright ? 1.55 : hallTheme === 'imax' ? 0.48 : 0.62}
        color={hallTheme === 'imax' ? '#bcd6ff' : '#ffebd2'}
        castShadow={!isLowPower}
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
        shadow-camera-left={-13}
        shadow-camera-right={13}
        shadow-camera-top={15}
        shadow-camera-bottom={-14}
        shadow-camera-near={1}
        shadow-camera-far={26}
        shadow-bias={-0.0005}
        shadow-normalBias={0.025}
      />

      {/* Real Area Light on Cinema Screen (desktop GPU — creates true leather/velvet rim sheen) */}
      {!isLowPower && (
        <rectAreaLight
          ref={screenRectLightRef}
          position={[0, SCREEN_CONFIG.centerY, SCREEN_CONFIG.z + 0.65]}
          rotation={[0, Math.PI, 0]}
          width={SCREEN_CONFIG.width}
          height={SCREEN_CONFIG.height}
          color={hallTheme === 'imax' ? '#8ab4ff' : movie.screenGlowHex}
          intensity={isBright ? 1.8 : 3.6}
        />
      )}

      {/* Dynamic Screen Bounce PointLight */}
      <pointLight
        ref={screenBounceRef}
        position={[0, SCREEN_CONFIG.centerY, SCREEN_CONFIG.z + 3.6]}
        color={hallTheme === 'imax' ? '#7ba8ff' : movie.screenGlowHex}
        intensity={isBright ? 24 : 46}
        distance={28}
        decay={1.8}
      />

      {/* Architectural Wall Wash & Ceiling Rim Accent Lights */}
      <pointLight
        position={[-7.8, 7.6, 0.5]}
        color={
          hallTheme === 'imax'
            ? '#2563eb'
            : hallTheme === 'atmos'
              ? '#e11d48'
              : '#ff5247'
        }
        intensity={isBright ? 22 : hallTheme === 'imax' ? 28 : 16}
        distance={22}
        decay={1.8}
      />
      <pointLight
        position={[7.8, 7.6, 0.5]}
        color={
          hallTheme === 'imax'
            ? '#2563eb'
            : hallTheme === 'atmos'
              ? '#e11d48'
              : '#ff5247'
        }
        intensity={isBright ? 22 : hallTheme === 'imax' ? 28 : 16}
        distance={22}
        decay={1.8}
      />
      <pointLight
        position={[0, 8.8, 9.6]}
        color={hallTheme === 'imax' ? '#60a5fa' : '#ffd8a8'}
        intensity={isBright ? 22 : 12}
        distance={20}
        decay={1.9}
      />

      {/* === WALL-TO-WALL GIANT CURVED CINEMA SCREEN === */}
      <group position={[0, SCREEN_CONFIG.centerY, SCREEN_CONFIG.z]}>
        {/* Matte-black light-absorbing velvet masking bezel */}
        <mesh geometry={screenFrameGeo} position={[0, 0, -0.09]}>
          <meshStandardMaterial color="#050508" roughness={0.96} metalness={0.04} />
        </mesh>

        {/* Active Illuminated Curved Cinema Screen */}
        <mesh geometry={curvedScreenGeo}>
          <meshBasicMaterial map={screenRenderer.texture} toneMapped={false} />
        </mesh>
      </group>

      {/* Front Stage Deck & Acoustic Apron */}
      <mesh position={[0, 0.42, -12.3]} receiveShadow>
        <boxGeometry args={[22.6, 0.84, 3.2]} />
        <meshStandardMaterial color="#0d0d12" roughness={0.85} metalness={0.08} />
      </mesh>
      <mesh position={[0, 0.85, -10.68]}>
        <boxGeometry args={[19.2, 0.032, 0.04]} />
        <meshStandardMaterial
          color={theme.aisleLightHex}
          emissive={theme.aisleEmissiveHex}
          emissiveIntensity={isBright ? 1.1 : 2.1}
          toneMapped={false}
        />
      </mesh>

      {/* === FLOOR & STADIUM RAKED TIERS (ROWS A–K) === */}
      <mesh
        position={[0, -0.02, -8.8]}
        rotation={[-Math.PI / 2, 0, 0]}
        receiveShadow
      >
        <planeGeometry args={[HALL_CONFIG.width, 6.4]} />
        <meshStandardMaterial
          map={activeCarpet}
          roughness={hallTheme === 'imax' ? 0.65 : 0.88}
          metalness={hallTheme === 'imax' ? 0.14 : 0.03}
        />
      </mesh>

      {ROW_CONFIGS.filter((r) => !r.isBalcony).map((row, idx) => {
        const stepCenterZ = row.z + 0.05;
        const stepDepth = row.riserDepth + 0.14;
        const boxHeight = Math.max(0.22, row.y + 0.24);
        const boxCenterY = row.y - boxHeight / 2;
        const leftAisleX = -((row.centerCount * row.seatPitch) / 2 + row.aisleWidth / 2);
        const rightAisleX = -leftAisleX;
        const riserFrontZ = row.z - row.riserDepth / 2 + 0.02;

        return (
          <group key={row.label}>
            {/* Carpeted Stadium Riser Deck */}
            <mesh position={[0, boxCenterY, stepCenterZ]} receiveShadow>
              <boxGeometry args={[HALL_CONFIG.width - 0.08, boxHeight, stepDepth]} />
              <meshStandardMaterial
                map={activeCarpet}
                roughness={0.9}
                metalness={0.04}
              />
            </mesh>

            {/* Brushed Metallic Step-Edge Nosing Bar (across both aisles) */}
            <mesh position={[leftAisleX, row.y + 0.01, riserFrontZ]}>
              <boxGeometry args={[row.aisleWidth * 0.94, 0.024, 0.06]} />
              <meshStandardMaterial color="#8c929c" roughness={0.28} metalness={0.82} />
            </mesh>
            <mesh position={[rightAisleX, row.y + 0.01, riserFrontZ]}>
              <boxGeometry args={[row.aisleWidth * 0.94, 0.024, 0.06]} />
              <meshStandardMaterial color="#8c929c" roughness={0.28} metalness={0.82} />
            </mesh>

            {/* Illuminated Step LED Strip along Left & Right Aisles (Photos 1 & 2!) */}
            <mesh position={[leftAisleX, row.y + 0.018, riserFrontZ + 0.012]}>
              <boxGeometry args={[row.aisleWidth * 0.86, 0.022, 0.036]} />
              <meshStandardMaterial
                color={theme.aisleLightHex}
                emissive={theme.aisleEmissiveHex}
                emissiveIntensity={hallTheme === 'atmos' ? 2.8 : 2.6}
                toneMapped={false}
              />
            </mesh>
            <mesh position={[rightAisleX, row.y + 0.018, riserFrontZ + 0.012]}>
              <boxGeometry args={[row.aisleWidth * 0.86, 0.022, 0.036]} />
              <meshStandardMaterial
                color={theme.aisleLightHex}
                emissive={theme.aisleEmissiveHex}
                emissiveIntensity={hallTheme === 'atmos' ? 2.8 : 2.6}
                toneMapped={false}
              />
            </mesh>

            {/* Crisp Step-Corner Safety Beacon Dots (Photo 1!) */}
            <mesh position={[leftAisleX + row.aisleWidth * 0.44, row.y + 0.028, riserFrontZ + 0.02]}>
              <boxGeometry args={[0.075, 0.026, 0.035]} />
              <meshBasicMaterial color="#fff8e8" toneMapped={false} />
            </mesh>
            <mesh position={[rightAisleX - row.aisleWidth * 0.44, row.y + 0.028, riserFrontZ + 0.02]}>
              <boxGeometry args={[0.075, 0.026, 0.035]} />
              <meshBasicMaterial color="#fff8e8" toneMapped={false} />
            </mesh>

            {/* Outer Wing Illuminated Staircase Steps for Crimson Atmos (Photo 2!) */}
            {hallTheme === 'atmos' && (
              <>
                <mesh position={[-HALL_CONFIG.halfWidth + 0.85, row.y + 0.02, riserFrontZ]}>
                  <boxGeometry args={[1.45, 0.028, 0.042]} />
                  <meshStandardMaterial
                    color="#fff6de"
                    emissive="#ffd180"
                    emissiveIntensity={3.2}
                    toneMapped={false}
                  />
                </mesh>
                <mesh position={[HALL_CONFIG.halfWidth - 0.85, row.y + 0.02, riserFrontZ]}>
                  <boxGeometry args={[1.45, 0.028, 0.042]} />
                  <meshStandardMaterial
                    color="#fff6de"
                    emissive="#ffd180"
                    emissiveIntensity={3.2}
                    toneMapped={false}
                  />
                </mesh>
              </>
            )}

            {/* Illuminated Row Marker Floor Badges */}
            <mesh
              position={[leftAisleX, row.y + 0.022, row.z]}
              rotation={[-Math.PI / 2, 0, 0]}
            >
              <planeGeometry args={[0.34, 0.34]} />
              <meshBasicMaterial map={textures.rowBadges[idx]} />
            </mesh>
            <mesh
              position={[rightAisleX, row.y + 0.022, row.z]}
              rotation={[-Math.PI / 2, 0, 0]}
            >
              <planeGeometry args={[0.34, 0.34]} />
              <meshBasicMaterial map={textures.rowBadges[idx]} />
            </mesh>
          </group>
        );
      })}

      {/* Cross-aisle walkway between Row D and Row E */}
      <mesh position={[0, 0.42, -1.56]} receiveShadow>
        <boxGeometry args={[HALL_CONFIG.width - 0.08, 0.84, 1.1]} />
        <meshStandardMaterial map={activeCarpet} roughness={0.9} />
      </mesh>

      {/* === ELEVATED ROYAL VIP BALCONY (ROW L) === */}
      <group name="VIPBalcony">
        <mesh position={[0, 2.325, 12.55]} receiveShadow>
          <boxGeometry args={[HALL_CONFIG.width - 0.08, 4.65, 5.1]} />
          <meshStandardMaterial map={activeCarpet} roughness={0.88} />
        </mesh>

        {/* Architectural Fascia */}
        <mesh position={[0, 4.35, 9.98]}>
          <boxGeometry args={[HALL_CONFIG.width - 0.14, 0.65, 0.16]} />
          <meshStandardMaterial color="#14141b" roughness={0.42} metalness={0.45} />
        </mesh>

        {/* Glowing Balcony Edge Accent Strip */}
        <mesh position={[0, 4.66, 9.94]}>
          <boxGeometry args={[HALL_CONFIG.width - 0.4, 0.036, 0.055]} />
          <meshStandardMaterial
            color={theme.aisleLightHex}
            emissive={theme.aisleEmissiveHex}
            emissiveIntensity={2.2}
            toneMapped={false}
          />
        </mesh>

        {/* Smoked Glass Balustrade */}
        <mesh position={[0, 5.12, 10.02]}>
          <boxGeometry args={[19.0, 0.86, 0.04]} />
          <meshPhysicalMaterial
            color="#a7c4e4"
            transparent
            opacity={0.2}
            roughness={0.1}
            metalness={0.18}
            depthWrite={false}
          />
        </mesh>

        {/* Brushed Brass / Chrome Top Handrail */}
        <mesh position={[0, 5.58, 10.02]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.038, 0.038, 19.2, 16]} />
          <meshStandardMaterial
            color={hallTheme === 'imax' ? '#9cb2d4' : '#d4a656'}
            roughness={0.22}
            metalness={0.88}
          />
        </mesh>

        <mesh position={[-5.1, 4.668, 11.75]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[0.4, 0.4]} />
          <meshBasicMaterial map={textures.rowBadges[11]} />
        </mesh>
        <mesh position={[5.1, 4.668, 11.75]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[0.4, 0.4]} />
          <meshBasicMaterial map={textures.rowBadges[11]} />
        </mesh>
      </group>

      {/* === ARCHITECTURAL ACOUSTIC SIDE & REAR WALLS (THEME-SPECIFIC!) === */}
      {hallTheme === 'imax' && (
        <group name="CobaltImaxWalls">
          <mesh
            position={[-HALL_CONFIG.halfWidth, HALL_CONFIG.ceilingY / 2, 0.5]}
            rotation={[0, Math.PI / 2, 0]}
          >
            <planeGeometry args={[29.4, HALL_CONFIG.ceilingY]} />
            <meshStandardMaterial
              map={textures.imaxWall.map}
              emissive="#3b82f6"
              emissiveMap={textures.imaxWall.emissiveMap}
              emissiveIntensity={isBright ? 1.5 : 2.35}
              roughness={0.62}
              metalness={0.24}
            />
          </mesh>
          <mesh
            position={[HALL_CONFIG.halfWidth, HALL_CONFIG.ceilingY / 2, 0.5]}
            rotation={[0, -Math.PI / 2, 0]}
          >
            <planeGeometry args={[29.4, HALL_CONFIG.ceilingY]} />
            <meshStandardMaterial
              map={textures.imaxWall.map}
              emissive="#3b82f6"
              emissiveMap={textures.imaxWall.emissiveMap}
              emissiveIntensity={isBright ? 1.5 : 2.35}
              roughness={0.62}
              metalness={0.24}
            />
          </mesh>
          <mesh
            position={[0, HALL_CONFIG.ceilingY / 2, HALL_CONFIG.backZ]}
            rotation={[0, Math.PI, 0]}
          >
            <planeGeometry args={[HALL_CONFIG.width, HALL_CONFIG.ceilingY]} />
            <meshStandardMaterial color="#070a15" roughness={0.85} metalness={0.12} />
          </mesh>
        </group>
      )}

      {hallTheme === 'atmos' && (
        <group name="CrimsonAtmosWalls">
          <mesh
            position={[-HALL_CONFIG.halfWidth, HALL_CONFIG.ceilingY / 2, 0.5]}
            rotation={[0, Math.PI / 2, 0]}
          >
            <planeGeometry args={[29.4, HALL_CONFIG.ceilingY]} />
            <meshStandardMaterial
              map={textures.atmosWall.map}
              emissive="#ff7085"
              emissiveMap={textures.atmosWall.emissiveMap}
              emissiveIntensity={isBright ? 0.95 : 1.55}
              roughness={0.76}
              metalness={0.08}
            />
          </mesh>
          <mesh
            position={[HALL_CONFIG.halfWidth, HALL_CONFIG.ceilingY / 2, 0.5]}
            rotation={[0, -Math.PI / 2, 0]}
          >
            <planeGeometry args={[29.4, HALL_CONFIG.ceilingY]} />
            <meshStandardMaterial
              map={textures.atmosWall.map}
              emissive="#ff7085"
              emissiveMap={textures.atmosWall.emissiveMap}
              emissiveIntensity={isBright ? 0.95 : 1.55}
              roughness={0.76}
              metalness={0.08}
            />
          </mesh>
          <mesh
            position={[0, HALL_CONFIG.ceilingY / 2, HALL_CONFIG.backZ]}
            rotation={[0, Math.PI, 0]}
          >
            <planeGeometry args={[HALL_CONFIG.width, HALL_CONFIG.ceilingY]} />
            <meshStandardMaterial
              map={textures.atmosWall.map}
              emissive="#ff7085"
              emissiveMap={textures.atmosWall.emissiveMap}
              emissiveIntensity={isBright ? 0.95 : 1.45}
              roughness={0.76}
              metalness={0.08}
            />
          </mesh>

          {/* Angled Wall-Mounted Dolby Atmos Surround Speakers (Photo 2!) */}
          {([-1, 1] as const).map((side) =>
            [-8.4, -3.6, 1.2, 6.0, 10.6].map((sz) => (
              <SurroundSpeaker
                key={`at-spk-${side}-${sz}`}
                position={[side * (HALL_CONFIG.halfWidth - 0.28), 6.5, sz]}
                rotation={[0.25, side === -1 ? Math.PI / 2 - 0.14 : -Math.PI / 2 + 0.14, 0]}
              />
            ))
          )}
          {[-6.5, -2.5, 2.5, 6.5].map((rx) => (
            <SurroundSpeaker
              key={`at-rear-${rx}`}
              position={[rx, 7.6, HALL_CONFIG.backZ - 0.28]}
              rotation={[0.25, Math.PI, 0]}
            />
          ))}
        </group>
      )}

      {hallTheme === 'velvet' && (
        <group name="RoyalVelvetShell">
          {/* Dark backing walls behind 3D faceted panels */}
          <mesh
            position={[-HALL_CONFIG.halfWidth, HALL_CONFIG.ceilingY / 2, 0.5]}
            rotation={[0, Math.PI / 2, 0]}
          >
            <planeGeometry args={[29.4, HALL_CONFIG.ceilingY]} />
            <meshStandardMaterial color="#12080a" roughness={0.92} />
          </mesh>
          <mesh
            position={[HALL_CONFIG.halfWidth, HALL_CONFIG.ceilingY / 2, 0.5]}
            rotation={[0, -Math.PI / 2, 0]}
          >
            <planeGeometry args={[29.4, HALL_CONFIG.ceilingY]} />
            <meshStandardMaterial color="#12080a" roughness={0.92} />
          </mesh>
          <mesh
            position={[0, HALL_CONFIG.ceilingY / 2, HALL_CONFIG.backZ]}
            rotation={[0, Math.PI, 0]}
          >
            <planeGeometry args={[HALL_CONFIG.width, HALL_CONFIG.ceilingY]} />
            <meshStandardMaterial color="#2a0b0e" roughness={0.88} />
          </mesh>
          <RoyalVelvetFacetedWalls starburstTex={textures.starburst} isBright={isBright} />
        </group>
      )}

      {/* Front Proscenium Wall behind screen */}
      <mesh position={[0, HALL_CONFIG.ceilingY / 2, HALL_CONFIG.frontZ]}>
        <planeGeometry args={[HALL_CONFIG.width, HALL_CONFIG.ceilingY]} />
        <meshStandardMaterial color="#050508" roughness={0.95} metalness={0.04} />
      </mesh>

      {/* Rear Projection Booth Window & Subtle Volumetric Beam */}
      <group position={[0, 8.35, HALL_CONFIG.backZ - 0.08]}>
        <mesh>
          <boxGeometry args={[3.4, 1.05, 0.14]} />
          <meshStandardMaterial color="#14141a" roughness={0.32} metalness={0.68} />
        </mesh>
        <mesh position={[0, 0, -0.08]}>
          <planeGeometry args={[3.0, 0.72]} />
          <meshStandardMaterial
            color="#101828"
            emissive="#93c5fd"
            emissiveIntensity={1.2}
            roughness={0.08}
            metalness={0.8}
            toneMapped={false}
          />
        </mesh>
        {!isBright && (
          <mesh
            position={[0, -1.5, -13.2]}
            rotation={[Math.PI / 2 + 0.12, 0, 0]}
          >
            <coneGeometry args={[5.4, 26, 24, 1, true]} />
            <meshBasicMaterial
              color={hallTheme === 'imax' ? '#60a5fa' : movie.screenGlowHex}
              transparent
              opacity={0.028}
              side={THREE.DoubleSide}
              depthWrite={false}
              blending={THREE.AdditiveBlending}
            />
          </mesh>
        )}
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
            <meshStandardMaterial color="#101016" roughness={0.7} metalness={0.25} />
          </mesh>
          <mesh position={[0, 1.56, 0.08]}>
            <boxGeometry args={[0.78, 0.28, 0.08]} />
            <meshStandardMaterial color="#0b1512" roughness={0.4} metalness={0.4} />
          </mesh>
          <mesh position={[0, 1.56, 0.125]}>
            <planeGeometry args={[0.72, 0.24]} />
            <meshBasicMaterial map={textures.exitSign} toneMapped={false} />
          </mesh>
        </group>
      ))}

      {/* === ACOUSTIC CEILING & SIGNATURE LED LIGHTING ARRAYS === */}
      {!hideCeiling && (
        <group name="CeilingArchitecture">
          {/* Dark gridded acoustic ceiling deck */}
          <mesh
            position={[0, HALL_CONFIG.ceilingY, 0.5]}
            rotation={[Math.PI / 2, 0, 0]}
          >
            <planeGeometry args={[HALL_CONFIG.width, 29.4]} />
            <meshStandardMaterial
              map={textures.ceilingGrid}
              color={hallTheme === 'imax' ? '#0e162e' : '#0b0a0e'}
              roughness={0.86}
              metalness={0.1}
              side={THREE.FrontSide}
            />
          </mesh>

          {/* Photo 1 — Continuous Electric-Blue Linear Ceiling LED Strips */}
          {hallTheme === 'imax' &&
            imaxCeilingStripZ.map((z) => (
              <group key={`imax-ceil-${z}`} position={[0, HALL_CONFIG.ceilingY - 0.06, z]}>
                <mesh>
                  <boxGeometry args={[HALL_CONFIG.width - 0.3, 0.036, 0.065]} />
                  <meshStandardMaterial
                    color="#dbeafe"
                    emissive="#2563eb"
                    emissiveIntensity={isBright ? 2.4 : 4.2}
                    toneMapped={false}
                  />
                </mesh>
              </group>
            ))}

          {/* Photos 2 & 3 — Recessed Pinpoint Warm Ceiling Downlights */}
          {downlightZ.map((z) => (
            <group key={`dl-${z}`}>
              {([-4.6, 4.6] as const).map((dx) => (
                <group
                  key={dx}
                  position={[dx, HALL_CONFIG.ceilingY - 0.04, z]}
                >
                  <mesh rotation={[Math.PI / 2, 0, 0]}>
                    <circleGeometry args={[hallTheme === 'imax' ? 0.075 : 0.13, 14]} />
                    <meshBasicMaterial
                      color={hallTheme === 'imax' ? '#ffd9a8' : '#fff6e0'}
                      toneMapped={false}
                    />
                  </mesh>
                  {hallTheme !== 'imax' && (
                    <sprite
                      position={[0, -0.06, 0]}
                      scale={[isBright ? 1.15 : 0.85, isBright ? 1.15 : 0.85, 1]}
                    >
                      <spriteMaterial
                        map={textures.starburst}
                        color="#ffe7b8"
                        transparent
                        opacity={isBright ? 0.72 : 0.45}
                        blending={THREE.AdditiveBlending}
                        depthWrite={false}
                      />
                    </sprite>
                  )}
                </group>
              ))}
            </group>
          ))}

          {/* Photo 2 — Perimeter Crimson Ceiling Wash Strips */}
          {hallTheme === 'atmos' &&
            ([-1, 1] as const).map((side) => (
              <mesh
                key={`atmos-cove-${side}`}
                position={[side * (HALL_CONFIG.halfWidth - 0.4), HALL_CONFIG.ceilingY - 0.07, 0.5]}
              >
                <boxGeometry args={[0.14, 0.04, 28.2]} />
                <meshStandardMaterial
                  color="#fda4af"
                  emissive="#e11d48"
                  emissiveIntensity={2.5}
                  toneMapped={false}
                />
              </mesh>
            ))}
        </group>
      )}
    </group>
  );
}
