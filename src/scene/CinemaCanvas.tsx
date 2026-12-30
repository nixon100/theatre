import { useMemo, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import * as THREE from 'three';
import {
  SECTION_CAMERA_PRESETS,
  type HallThemeId,
  type MovieInfo,
  type SeatDefinition,
} from '../shared/theatreConfig';
import { CameraRig, type CameraMode, type SectionFocus } from './CameraRig';
import { CinemaPostProcessing } from './CinemaPostProcessing';
import { detectLowPowerDevice, detectSoftwareGl } from './proceduralTextures';
import { SeatGrid } from './SeatGrid';
import { TheatreHall } from './TheatreHall';

interface CinemaCanvasProps {
  hallTheme: HallThemeId;
  colorMode: 'realistic' | 'tiers';
  movie: MovieInfo;
  houseLights: 'dim' | 'bright';
  trailerPlaying: boolean;
  cameraMode: CameraMode;
  sectionFocus: SectionFocus;
  transitionNonce: number;
  bookedSet: Set<string>;
  lockedOthersSet: Set<string>;
  selectedSet: Set<string>;
  hoveredSeatId: string | null;
  povSeat: SeatDefinition | null;
  povYawDeg: number;
  onPovYawChange: (deg: number) => void;
  onHoverSeat: (
    seat: SeatDefinition | null,
    screenPos: { x: number; y: number } | null
  ) => void;
  onSelectSeat: (seat: SeatDefinition) => void;
}

export function CinemaCanvas({
  hallTheme,
  colorMode,
  movie,
  houseLights,
  trailerPlaying,
  cameraMode,
  sectionFocus,
  transitionNonce,
  bookedSet,
  lockedOthersSet,
  selectedSet,
  hoveredSeatId,
  povSeat,
  povYawDeg,
  onPovYawChange,
  onHoverSeat,
  onSelectSeat,
}: CinemaCanvasProps) {
  const isSoftwareGl = useMemo(() => detectSoftwareGl(), []);
  const isLowPower = useMemo(() => detectLowPowerDevice(), []);
  const [contextLost, setContextLost] = useState(false);

  if (contextLost) {
    return (
      <div className="fixed inset-0 flex flex-col items-center justify-center bg-[#06060b] text-[#f4f1ea] p-6 text-center">
        <h2 className="font-display text-3xl font-semibold tracking-tight mb-2">
          3D Viewport Temporarily Paused
        </h2>
        <p className="text-sm text-[#a6a29a] max-w-md mb-6">
          Your browser released the WebGL graphics context. Click below to restore the interactive auditorium.
        </p>
        <button
          type="button"
          onClick={() => setContextLost(false)}
          className="px-5 py-2.5 text-sm font-medium bg-[#d8a147] text-[#09090d] rounded-lg hover:bg-[#e5b35c] transition-colors whitespace-nowrap shrink-0"
        >
          Restore 3D Auditorium
        </button>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 w-full h-full bg-[#04060e] touch-none">
      <Canvas
        shadows={!isLowPower}
        dpr={isSoftwareGl ? 1 : isLowPower ? [1, 1.35] : [1, 2]}
        camera={{
          position: SECTION_CAMERA_PRESETS.overview.position,
          fov: SECTION_CAMERA_PRESETS.overview.fov,
          near: 0.15,
          far: 120,
        }}
        gl={{
          antialias: !isSoftwareGl,
          powerPreference: 'high-performance',
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.06,
          outputColorSpace: THREE.SRGBColorSpace,
        }}
        onCreated={({ gl }) => {
          const dom = gl.domElement;
          dom.style.touchAction = 'none';
          dom.addEventListener(
            'webglcontextlost',
            (e) => {
              e.preventDefault();
              setContextLost(true);
            },
            false
          );
          dom.addEventListener(
            'webglcontextrestored',
            () => {
              setContextLost(false);
            },
            false
          );
        }}
      >
        <TheatreHall
          hallTheme={hallTheme}
          movie={movie}
          houseLights={houseLights}
          trailerPlaying={trailerPlaying}
          hideCeiling={cameraMode === 'top'}
        />

        <SeatGrid
          hallTheme={hallTheme}
          colorMode={colorMode}
          bookedSet={bookedSet}
          lockedOthersSet={lockedOthersSet}
          selectedSet={selectedSet}
          hoveredSeatId={hoveredSeatId}
          povSeatId={povSeat?.id ?? null}
          onHoverSeat={onHoverSeat}
          onSelectSeat={onSelectSeat}
        />

        <CameraRig
          mode={cameraMode}
          sectionFocus={sectionFocus}
          transitionNonce={transitionNonce}
          povSeat={povSeat}
          povYawDeg={povYawDeg}
          onPovYawChange={onPovYawChange}
        />

        <CinemaPostProcessing hallTheme={hallTheme} houseLights={houseLights} />
      </Canvas>
    </div>
  );
}
