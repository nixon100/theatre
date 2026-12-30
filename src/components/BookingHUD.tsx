import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Compass,
  Eye,
  Grid2x2,
  LampCeiling,
  Palette,
  Pause,
  Play,
  RotateCcw,
  Ticket,
  X,
} from 'lucide-react';
import type { CameraMode, SectionFocus } from '../scene/CameraRig';
import {
  HALL_CONFIG,
  HALL_THEMES,
  TIER_SPECS,
  type HallThemeId,
  type SeatDefinition,
  type SeatTier,
} from '../shared/theatreConfig';

interface BookingHUDProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
  hallTheme: HallThemeId;
  onChangeHallTheme: (theme: HallThemeId) => void;
  colorMode: 'realistic' | 'tiers';
  onToggleColorMode: () => void;
  cameraMode: CameraMode;
  sectionFocus: SectionFocus;
  onChangeCameraMode: (mode: CameraMode) => void;
  onJumpSection: (section: SectionFocus) => void;
  onResetCamera: () => void;
  houseLights: 'dim' | 'bright';
  onToggleHouseLights: () => void;
  trailerPlaying: boolean;
  onToggleTrailer: () => void;
  selectedSeats: SeatDefinition[];
  povSeat: SeatDefinition | null;
  onPreviewSeatPov: (seat: SeatDefinition) => void;
  onRemoveSeat: (seatId: string) => void;
  onClearSeats: () => void;
  onOpenCheckout: () => void;
  holdSecondsLeft: number | null;
  onStepPovSeat: (delta: -1 | 1) => void;
  onTogglePovSeatSelection: () => void;
  isPovSeatSelected: boolean;
  isPovSeatUnavailable: boolean;
}

function formatTimer(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function BookingHUD({
  collapsed,
  onToggleCollapse,
  hallTheme,
  onChangeHallTheme,
  colorMode,
  onToggleColorMode,
  cameraMode,
  sectionFocus,
  onChangeCameraMode,
  onJumpSection,
  onResetCamera,
  houseLights,
  onToggleHouseLights,
  trailerPlaying,
  onToggleTrailer,
  selectedSeats,
  povSeat,
  onPreviewSeatPov,
  onRemoveSeat,
  onClearSeats,
  onOpenCheckout,
  holdSecondsLeft,
  onStepPovSeat,
  onTogglePovSeatSelection,
  isPovSeatSelected,
  isPovSeatUnavailable,
}: BookingHUDProps) {
  const subtotal = selectedSeats.reduce((sum, s) => sum + TIER_SPECS[s.tier].price, 0);
  const serviceFee = selectedSeats.length * HALL_CONFIG.serviceFeePerSeat;
  const tax = (subtotal + serviceFee) * HALL_CONFIG.taxRate;
  const total = subtotal + serviceFee + tax;

  const tierOrder: SeatTier[] = ['standard', 'premium', 'recliner', 'vip'];
  const hallIds: HallThemeId[] = ['imax', 'atmos', 'velvet'];

  return (
    <>
      {/* === SEAT POV SIGHTLINE INSPECTOR BAR (ONLY IN POV MODE) === */}
      {cameraMode === 'pov' && povSeat && (
        <div className="fixed top-[68px] left-1/2 -translate-x-1/2 z-20 w-[min(780px,94vw)] pointer-events-auto">
          <div className="bg-[#0b0c12]/95 border border-white/14 rounded-xl px-4 py-3 shadow-2xl flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => onStepPovSeat(-1)}
                  title="Inspect previous seat in row"
                  aria-label="Inspect previous seat in row"
                  className="p-1.5 rounded-md bg-white/6 hover:bg-white/14 text-[#e5e0d5] transition-colors"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <span className="font-mono-tabular text-base font-semibold text-[#f8f5ef] px-2">
                  {povSeat.id}
                </span>
                <button
                  type="button"
                  onClick={() => onStepPovSeat(1)}
                  title="Inspect next seat in row"
                  aria-label="Inspect next seat in row"
                  className="p-1.5 rounded-md bg-white/6 hover:bg-white/14 text-[#e5e0d5] transition-colors"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>

              <div className="h-5 w-px bg-white/12 hidden sm:block" />

              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-xs">
                <span className="font-semibold text-[#e6b35c]">
                  {povSeat.sightlineRating}
                </span>
                <span className="text-white/30" aria-hidden="true">·</span>
                <span className="text-[#c8c3b8]">
                  {TIER_SPECS[povSeat.tier].shortLabel} (${povSeat.price.toFixed(2)})
                </span>
                <span className="text-white/30" aria-hidden="true">·</span>
                <span className="font-mono-tabular text-[#a5a096]">
                  {povSeat.distanceToScreen}m · {povSeat.horizontalAngleDeg}° off-axis ·{' '}
                  {povSeat.verticalTiltDeg >= 0 ? `+${povSeat.verticalTiltDeg}°` : `${povSeat.verticalTiltDeg}°`} tilt
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {!isPovSeatUnavailable && (
                <button
                  type="button"
                  onClick={onTogglePovSeatSelection}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    isPovSeatSelected
                      ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/35 hover:bg-emerald-500/30'
                      : 'bg-[#d8a147] text-[#09090d] hover:bg-[#e7b45c]'
                  }`}
                >
                  {isPovSeatSelected ? 'Seat Selected' : 'Select Seat'}
                </button>
              )}
              <button
                type="button"
                onClick={() => onChangeCameraMode('orbit')}
                className="px-3 py-1.5 rounded-lg text-xs font-medium bg-white/8 text-[#f4f1ea] hover:bg-white/15 transition-colors whitespace-nowrap shrink-0"
              >
                Exit POV (Esc)
              </button>
            </div>
          </div>
          <p className="text-center text-[11px] text-[#9c978d] mt-1.5">
            Drag anywhere on screen to look around from seat {povSeat.id}
          </p>
        </div>
      )}

      {/* === COLLAPSIBLE UNIFIED BOTTOM CONTROL DOCK === */}
      <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-20 w-[min(1040px,95vw)] pointer-events-none flex flex-col items-center">
        {/* Collapse / Expand Handle */}
        <button
          type="button"
          onClick={onToggleCollapse}
          className="pointer-events-auto mb-1.5 inline-flex items-center gap-1.5 px-3 py-1 rounded-t-lg rounded-b-md bg-[#0b0c12]/95 border border-white/12 text-[11px] font-medium text-[#b5b0a6] hover:text-white hover:border-white/25 transition-colors whitespace-nowrap shrink-0"
        >
          {collapsed ? (
            <>
              <ChevronUp className="w-3.5 h-3.5" />
              <span>Show Controls (H)</span>
              {selectedSeats.length > 0 && (
                <span className="font-mono-tabular text-[#e6b35c] ml-1">
                  · {selectedSeats.length} seat{selectedSeats.length > 1 ? 's' : ''} (${total.toFixed(2)})
                </span>
              )}
            </>
          ) : (
            <>
              <ChevronDown className="w-3.5 h-3.5" />
              <span>Hide Controls (H)</span>
            </>
          )}
        </button>

        {/* Main Dock Surface */}
        <div
          className={`pointer-events-auto w-full bg-[#0b0c12]/95 border border-white/12 rounded-xl shadow-2xl transition-all duration-200 origin-bottom ${
            collapsed
              ? 'opacity-0 translate-y-6 pointer-events-none h-0 overflow-hidden border-0'
              : 'opacity-100 translate-y-0'
          }`}
        >
          {/* Row 1: Architectural Hall Style Switcher + Camera Mode + Environment Controls */}
          <div className="flex flex-wrap items-center justify-between gap-2.5 px-4 py-2.5 border-b border-white/8">
            {/* Camera Mode Segmented Control */}
            <div className="flex items-center gap-1 bg-white/5 p-1 rounded-lg">
              <button
                type="button"
                onClick={() => onChangeCameraMode('orbit')}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  cameraMode === 'orbit'
                    ? 'bg-[#f4f1ea] text-[#09090d]'
                    : 'text-[#b5b0a6] hover:text-white'
                }`}
              >
                <Compass className="w-3.5 h-3.5" />
                <span>3D Orbit</span>
              </button>
              <button
                type="button"
                onClick={() => onChangeCameraMode('top')}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  cameraMode === 'top'
                    ? 'bg-[#f4f1ea] text-[#09090d]'
                    : 'text-[#b5b0a6] hover:text-white'
                }`}
              >
                <Grid2x2 className="w-3.5 h-3.5" />
                <span>Top View</span>
              </button>
              <button
                type="button"
                onClick={() => onChangeCameraMode('pov')}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  cameraMode === 'pov'
                    ? 'bg-[#d8a147] text-[#09090d]'
                    : 'text-[#b5b0a6] hover:text-white'
                }`}
              >
                <Eye className="w-3.5 h-3.5" />
                <span>Seat POV</span>
              </button>
              <button
                type="button"
                onClick={onResetCamera}
                title="Reset camera view (R)"
                className="inline-flex items-center gap-1 px-2 py-1.5 rounded-md text-xs font-medium text-[#9f9a90] hover:text-white transition-colors whitespace-nowrap shrink-0"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* 3 Real-World Cinema Architectural Hall Themes */}
            <div className="flex items-center gap-1 bg-white/5 p-1 rounded-lg">
              {hallIds.map((id) => {
                const item = HALL_THEMES[id];
                const active = hallTheme === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => onChangeHallTheme(id)}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-white/16 text-white'
                        : 'text-[#a5a096] hover:text-white'
                    }`}
                  >
                    <span
                      className="w-2 h-2 rounded-xs shrink-0"
                      style={{ backgroundColor: item.accentHex }}
                    />
                    <span>{item.shortName}</span>
                  </button>
                );
              })}
            </div>

            {/* Quick Section Jumps & Lighting/Finish Toggles */}
            <div className="flex items-center gap-1.5 flex-wrap">
              <div className="hidden xl:flex items-center gap-1 text-xs mr-1">
                {(
                  [
                    ['stage', 'Stage'],
                    ['sweetspot', 'Sweet Spot'],
                    ['vip', 'VIP'],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => onJumpSection(key)}
                    className={`px-2 py-1 rounded-md transition-colors whitespace-nowrap shrink-0 ${
                      cameraMode === 'orbit' && sectionFocus === key
                        ? 'bg-white/14 text-white font-medium'
                        : 'text-[#9e998f] hover:text-white hover:bg-white/6'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={onToggleColorMode}
                title="Switch between photorealistic hall upholstery and tier pricing colors"
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium border transition-colors whitespace-nowrap shrink-0 ${
                  colorMode === 'tiers'
                    ? 'bg-white/14 border-white/25 text-white'
                    : 'bg-white/4 border-white/10 text-[#b5b0a6] hover:text-white'
                }`}
              >
                <Palette className="w-3.5 h-3.5" />
                <span>{colorMode === 'tiers' ? 'Tier Colors' : 'Real Finish'}</span>
              </button>

              <button
                type="button"
                onClick={onToggleHouseLights}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium border transition-colors whitespace-nowrap shrink-0 ${
                  houseLights === 'bright'
                    ? 'bg-amber-400/15 border-amber-400/35 text-amber-200'
                    : 'bg-white/4 border-white/10 text-[#b5b0a6] hover:text-white'
                }`}
              >
                <LampCeiling className="w-3.5 h-3.5" />
                <span>{houseLights === 'bright' ? 'Lights On' : 'Cinema Dim'}</span>
              </button>

              <button
                type="button"
                onClick={onToggleTrailer}
                aria-label={trailerPlaying ? 'Pause screen preview' : 'Play screen preview'}
                className="inline-flex items-center justify-center p-1.5 rounded-md text-xs font-medium bg-white/4 border border-white/10 text-[#b5b0a6] hover:text-white transition-colors shrink-0"
              >
                {trailerPlaying ? (
                  <Pause className="w-3.5 h-3.5" />
                ) : (
                  <Play className="w-3.5 h-3.5" />
                )}
              </button>
            </div>
          </div>

          {/* Row 2: Active Selected Seats Cart OR Legend Bar */}
          {selectedSeats.length > 0 ? (
            <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
              <div className="flex items-center gap-2 flex-wrap min-w-0 flex-1">
                <div className="flex items-center gap-2 mr-1">
                  <span className="text-xs font-medium text-[#b5b0a6]">
                    Selected ({selectedSeats.length}/8)
                  </span>
                  {holdSecondsLeft !== null && (
                    <span
                      className={`font-mono-tabular text-xs font-medium ${
                        holdSecondsLeft < 60 ? 'text-rose-400' : 'text-[#e6b35c]'
                      }`}
                    >
                      · Hold {formatTimer(holdSecondsLeft)}
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-1.5 flex-wrap">
                  {selectedSeats.map((seat) => (
                    <div
                      key={seat.id}
                      className="inline-flex items-center gap-1 bg-white/6 border border-white/10 rounded-md pl-2 pr-1 py-1 text-xs"
                    >
                      <span className="font-mono-tabular font-semibold text-emerald-300">
                        {seat.id}
                      </span>
                      <span className="text-[#9e998f] font-mono-tabular">
                        ${seat.price.toFixed(0)}
                      </span>
                      <button
                        type="button"
                        onClick={() => onPreviewSeatPov(seat)}
                        title={`Preview screen view from ${seat.id}`}
                        aria-label={`Preview screen view from ${seat.id}`}
                        className="p-1 rounded text-[#d8a147] hover:bg-white/10 transition-colors"
                      >
                        <Eye className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onRemoveSeat(seat.id)}
                        title={`Remove seat ${seat.id}`}
                        aria-label={`Remove seat ${seat.id}`}
                        className="p-1 rounded text-[#9e998f] hover:text-rose-300 hover:bg-white/10 transition-colors"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                  <button
                    type="button"
                    onClick={onClearSeats}
                    className="text-xs text-[#8f8a80] hover:text-white px-1.5 py-1 transition-colors whitespace-nowrap shrink-0"
                  >
                    Clear
                  </button>
                </div>
              </div>

              <div className="flex items-center gap-4 shrink-0">
                <div className="text-right">
                  <div className="font-mono-tabular text-sm font-semibold text-[#f8f5ef]">
                    ${total.toFixed(2)}
                  </div>
                  <div className="text-[11px] text-[#8f8a80] font-mono-tabular">
                    incl. fees &amp; tax
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onOpenCheckout}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#d8a147] text-[#09090d] text-xs font-semibold hover:bg-[#e7b45c] transition-colors whitespace-nowrap shrink-0"
                >
                  <Ticket className="w-4 h-4" />
                  <span>Book Seats</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 text-xs">
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
                {colorMode === 'tiers' ? (
                  tierOrder.map((tier) => (
                    <div key={tier} className="inline-flex items-center gap-1.5 text-[#c8c3b8]">
                      <span
                        className="w-2.5 h-2.5 rounded-xs shrink-0"
                        style={{ backgroundColor: TIER_SPECS[tier].swatchHex }}
                      />
                      <span>{TIER_SPECS[tier].shortLabel}</span>
                      <span className="font-mono-tabular text-[#8f8a80]">
                        ${TIER_SPECS[tier].price.toFixed(0)}
                      </span>
                    </div>
                  ))
                ) : (
                  <>
                    <div className="inline-flex items-center gap-1.5 text-[#c8c3b8]">
                      <span
                        className="w-2.5 h-2.5 rounded-xs border border-white/20 shrink-0"
                        style={{ backgroundColor: HALL_THEMES[hallTheme].seatBaseHex }}
                      />
                      <span>Available ($14.50–$34)</span>
                    </div>
                    <div className="inline-flex items-center gap-1.5 text-[#c8c3b8]">
                      <span className="w-2.5 h-2.5 rounded-xs bg-[#d4a84f] shrink-0" />
                      <span>VIP Balcony ($34)</span>
                    </div>
                  </>
                )}
                <div className="inline-flex items-center gap-1.5 text-[#c8c3b8]">
                  <span className="w-2.5 h-2.5 rounded-xs bg-emerald-500 shrink-0" />
                  <span>Selected</span>
                </div>
                <div className="inline-flex items-center gap-1.5 text-[#8f8a80]">
                  <span className="w-2.5 h-2.5 rounded-xs bg-[#18181f] border border-white/15 shrink-0" />
                  <span>Booked</span>
                </div>
              </div>

              <span className="text-[#8f8a80] hidden md:inline">
                Click any seat in 3D to select · Drag to orbit · Switch halls above
              </span>
            </div>
          )}
        </div>
      </div>
    </>
  );
}
