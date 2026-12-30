import { HALL_THEMES, THEATRES, type HallThemeId } from '../shared/theatreConfig';

interface RoomLoaderOverlayProps {
  visible: boolean;
  themeId: HallThemeId;
  movieTitle: string;
  progress: number;
}

export function RoomLoaderOverlay({
  visible,
  themeId,
  movieTitle,
  progress,
}: RoomLoaderOverlayProps) {
  const theme = HALL_THEMES[themeId];
  const theatre = THEATRES.find((t) => t.hallTheme === themeId) ?? THEATRES[0];

  return (
    <div
      aria-live="polite"
      aria-busy={visible}
      className={`fixed inset-0 z-30 flex items-center justify-center bg-[#05060b] transition-opacity duration-300 ${
        visible ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
      }`}
    >
      <div className="w-full max-w-md px-6 text-center">
        <div
          className="mx-auto mb-5 h-0.5 w-14 rounded-full"
          style={{ backgroundColor: theme.accentHex }}
        />

        <p className="text-[11px] font-mono-tabular uppercase tracking-[0.22em] text-[#9b968c]">
          {theatre.format} · {theatre.audio}
        </p>

        <h2 className="mt-2 font-display text-3xl sm:text-4xl font-semibold tracking-tight text-[#f8f5ef]">
          {theatre.hallName}
        </h2>

        <p className="mt-1.5 text-xs text-[#b5b0a6]">
          Now projecting <span className="text-[#f4f1ea] font-medium">{movieTitle}</span>
        </p>

        {/* Crisp horizontal progress rail */}
        <div className="mt-6 h-1 w-full overflow-hidden rounded-full bg-white/10">
          <div
            className="h-full rounded-full transition-all duration-200 ease-out"
            style={{
              width: `${Math.min(100, Math.max(8, progress))}%`,
              backgroundColor: theme.accentHex,
            }}
          />
        </div>

        <p className="mt-3 text-[11px] font-mono-tabular text-[#807c74]">
          {progress >= 95
            ? 'Auditorium ready'
            : 'Preparing 3D seating, lighting & sightlines…'}
        </p>
      </div>
    </div>
  );
}
