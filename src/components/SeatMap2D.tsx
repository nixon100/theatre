import { useMemo, useState } from 'react';
import { Eye } from 'lucide-react';
import {
  HALL_THEMES,
  ROW_CONFIGS,
  THEATRE_SEATS,
  TIER_SPECS,
  type HallThemeId,
  type MovieInfo,
  type SeatDefinition,
  type SeatTier,
  type ShowtimeInfo,
} from '../shared/theatreConfig';

interface SeatMap2DProps {
  hallTheme: HallThemeId;
  movie: MovieInfo;
  showtime: ShowtimeInfo;
  bookedSet: Set<string>;
  lockedOthersSet: Set<string>;
  selectedSet: Set<string>;
  onSelectSeat: (seat: SeatDefinition) => void;
  onPreviewSeatIn3D: (seat: SeatDefinition) => void;
}

const TIER_SECTIONS: { tier: SeatTier; rows: string[] }[] = [
  { tier: 'standard', rows: ['A', 'B', 'C', 'D'] },
  { tier: 'premium', rows: ['E', 'F', 'G', 'H', 'I'] },
  { tier: 'recliner', rows: ['J', 'K'] },
  { tier: 'vip', rows: ['L'] },
];

export function SeatMap2D({
  hallTheme,
  movie,
  showtime,
  bookedSet,
  lockedOthersSet,
  selectedSet,
  onSelectSeat,
  onPreviewSeatIn3D,
}: SeatMap2DProps) {
  const [focusedSeat, setFocusedSeat] = useState<SeatDefinition | null>(null);
  const theme = HALL_THEMES[hallTheme];

  const seatsByRow = useMemo(() => {
    const map = new Map<
      string,
      { left: SeatDefinition[]; center: SeatDefinition[]; right: SeatDefinition[] }
    >();
    for (const row of ROW_CONFIGS) {
      map.set(row.label, { left: [], center: [], right: [] });
    }
    for (const seat of THEATRE_SEATS) {
      const bucket = map.get(seat.row);
      if (bucket) bucket[seat.section].push(seat);
    }
    return map;
  }, []);

  const renderSeatButton = (seat: SeatDefinition) => {
    const isBooked = bookedSet.has(seat.id);
    const isLockedOther = lockedOthersSet.has(seat.id);
    const isSelected = selectedSet.has(seat.id);
    const isUnavailable = isBooked || isLockedOther;

    const widthClass =
      seat.tier === 'vip'
        ? 'w-11 h-9 sm:w-12 sm:h-10'
        : seat.tier === 'recliner'
          ? 'w-9 h-9 sm:w-10 sm:h-9'
          : 'w-7 h-7 sm:w-8 sm:h-8';

    let stateStyle =
      'bg-[#191a24] border-white/15 text-[#e5e0d5] hover:border-[#d8a147] hover:bg-[#232534]';
    if (isBooked) {
      stateStyle =
        'bg-[#111218] border-white/6 text-[#4c4b52] cursor-not-allowed';
    } else if (isLockedOther) {
      stateStyle =
        'bg-amber-900/35 border-amber-500/45 text-amber-300 cursor-not-allowed';
    } else if (isSelected) {
      stateStyle =
        'bg-emerald-500 border-emerald-300 text-[#06150f] font-bold shadow-sm';
    } else if (seat.tier === 'vip') {
      stateStyle =
        'bg-[#2a2216] border-[#d8a147]/50 text-[#f5d58e] hover:bg-[#3a2e1c] hover:border-[#f0c06c]';
    } else if (seat.tier === 'recliner') {
      stateStyle =
        'bg-[#251b18] border-[#c47a4c]/45 text-[#ecc6a8] hover:bg-[#35251f] hover:border-[#e39666]';
    } else if (seat.tier === 'premium') {
      stateStyle =
        'bg-[#22161e] border-[#c44a64]/45 text-[#f2ced6] hover:bg-[#311d2a] hover:border-[#e26882]';
    }

    return (
      <button
        key={seat.id}
        type="button"
        onMouseEnter={() => setFocusedSeat(seat)}
        onFocus={() => setFocusedSeat(seat)}
        onClick={() => {
          setFocusedSeat(seat);
          onSelectSeat(seat);
        }}
        title={`${seat.id} · ${TIER_SPECS[seat.tier].shortLabel} ($${seat.price.toFixed(2)}) · ${seat.sightlineRating}`}
        aria-label={`Seat ${seat.id}, ${TIER_SPECS[seat.tier].label}, $${seat.price.toFixed(2)}, ${
          isBooked ? 'Booked' : isLockedOther ? 'Held' : isSelected ? 'Selected' : 'Available'
        }`}
        aria-pressed={isSelected}
        className={`${widthClass} rounded-t-md rounded-b-xs border text-[10px] sm:text-[11px] font-mono-tabular transition-colors flex items-center justify-center shrink-0 ${stateStyle} ${
          isUnavailable ? 'opacity-70' : ''
        }`}
      >
        {isBooked ? '×' : seat.number}
      </button>
    );
  };

  return (
    <div className="fixed inset-0 pt-14 pb-36 bg-[#07080d] overflow-auto">
      <div className="min-w-[720px] max-w-[1060px] mx-auto px-5 py-6 flex flex-col items-center">
        {/* Curved Cinema Screen Header */}
        <div className="w-full max-w-[760px] mb-7 flex flex-col items-center">
          <svg
            viewBox="0 0 600 44"
            className="w-full h-11 overflow-visible"
            aria-hidden="true"
          >
            <defs>
              <linearGradient id="screenArcGlow" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor={theme.accentHex} stopOpacity="0.2" />
                <stop offset="50%" stopColor={theme.accentHex} stopOpacity="0.95" />
                <stop offset="100%" stopColor={theme.accentHex} stopOpacity="0.2" />
              </linearGradient>
            </defs>
            <path
              d="M 24 34 Q 300 4 576 34"
              fill="none"
              stroke="url(#screenArcGlow)"
              strokeWidth="5"
              strokeLinecap="round"
            />
          </svg>
          <div className="text-xs font-mono-tabular text-[#b8b3a8] -mt-2 tracking-wide">
            CURVED SCREEN · {movie.title.toUpperCase()} · {showtime.format}
          </div>
        </div>

        {/* Focused Seat Live Sightline Inspector Bar */}
        <div className="w-full max-w-[820px] mb-6 min-h-[46px] flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 rounded-lg bg-[#10111a] border border-white/10 text-xs">
          {focusedSeat ? (
            <>
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                <span className="font-mono-tabular font-semibold text-[#f8f5ef]">
                  Seat {focusedSeat.id}
                </span>
                <span className="text-white/25" aria-hidden="true">·</span>
                <span className="text-[#e6b35c] font-medium">
                  {TIER_SPECS[focusedSeat.tier].label}
                </span>
                <span className="text-white/25" aria-hidden="true">·</span>
                <span className="font-mono-tabular text-[#f4f1ea]">
                  ${focusedSeat.price.toFixed(2)}
                </span>
                <span className="text-white/25" aria-hidden="true">·</span>
                <span className="text-[#a5a096]">
                  {focusedSeat.sightlineRating} ({focusedSeat.distanceToScreen}m)
                </span>
              </div>
              <button
                type="button"
                onClick={() => onPreviewSeatIn3D(focusedSeat)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#d8a147] text-[#09090d] font-semibold hover:bg-[#e7b45c] transition-colors whitespace-nowrap shrink-0"
              >
                <Eye className="w-3.5 h-3.5" />
                <span>Inspect 3D 180° POV</span>
              </button>
            </>
          ) : (
            <span className="text-[#959086]">
              Tap any seat below to book directly in 2D, or hover/tap a seat to preview its exact 3D 180° screen view.
            </span>
          )}
        </div>

        {/* All 12 Rows Grouped by Pricing Tier */}
        <div className="w-full space-y-6">
          {TIER_SECTIONS.map(({ tier, rows }) => {
            const spec = TIER_SPECS[tier];
            return (
              <div key={tier} className="space-y-2.5">
                <div className="flex items-center justify-between px-2 pb-1.5 border-b border-white/8 text-xs">
                  <span className="font-medium text-[#d8d3c8]">{spec.label}</span>
                  <span className="font-mono-tabular text-[#a5a096]">
                    ${spec.price.toFixed(2)} / seat
                  </span>
                </div>

                <div className="space-y-2">
                  {rows.map((rowLabel) => {
                    const rowSeats = seatsByRow.get(rowLabel);
                    if (!rowSeats) return null;
                    return (
                      <div
                        key={rowLabel}
                        className="flex items-center justify-center gap-4 sm:gap-6"
                      >
                        <span className="w-5 text-center font-mono-tabular text-xs font-semibold text-[#8c877d] shrink-0">
                          {rowLabel}
                        </span>

                        {/* Left Wing */}
                        <div className="flex items-center gap-1.5">
                          {rowSeats.left.map(renderSeatButton)}
                        </div>

                        {/* Center Block */}
                        <div className="flex items-center gap-1.5">
                          {rowSeats.center.map(renderSeatButton)}
                        </div>

                        {/* Right Wing */}
                        <div className="flex items-center gap-1.5">
                          {rowSeats.right.map(renderSeatButton)}
                        </div>

                        <span className="w-5 text-center font-mono-tabular text-xs font-semibold text-[#8c877d] shrink-0">
                          {rowLabel}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
