import {
  Box,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Compass,
  Eye,
  Grid2x2,
  LampCeiling,
  LayoutGrid,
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
  viewMode: '3d' | '2d';
  onChangeViewMode: (mode: '3d' | '2d') => void;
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
  povYawDeg: number;
  onPovYawChange: (deg: number) => void;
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
  viewMode,
  onChangeViewMode,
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
  povYawDeg,
  onPovYawChange,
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
      {/* === SEAT POV 180° SIGHTLINE INSPECTOR BAR (ONLY IN 3D POV MODE) === */}
      {viewMode === '3d' && cameraMode === 'pov' && povSeat && (
        <div className="fixed top-[64px] left-1/2 -translate-x-1/2 z-20 w-[min(820px,95vw)] pointer-events-auto">
          <div className="bg-[#0b0c12]/95 border border-white/14 rounded-xl px-4 py-3 shadow-2xl space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => onStepPovSeat(-1)}
                    title="Inspect previous seat"
                    aria-label="Inspect previous seat"
                    className="p-1.5 rounded-md bg-white/6 hover:bg-white/14 text-[#e5e0d5] transition-colors"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <span className="font-mono-tabular text-base font-semibold text-[#f8f5ef] px-1.5">
                    {povSeat.id}
                  </span>
                  <button
                    type="button"
                    onClick={() => onStepPovSeat(1)}
                    title="Inspect next seat"
                    aria-label="Inspect next seat"
                    className="p-1.5 rounded-md bg-white/6 hover:bg-white/14 text-[#e5e0d5] transition-colors"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>

                <div className="h-5 w-px bg-white/12 hidden sm:block" />

                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
                  <span className="font-semibold text-[#e6b35c]">
                    {povSeat.sightlineRating}
                  </span>
                  <span className="text-white/30" aria-hidden="true">·</span>
                  <span className="text-[#c8c3b8]">
                    {TIER_SPECS[povSeat.tier].shortLabel} (${povSeat.price.toFixed(2)})
                  </span>
                  <span className="text-white/30 hidden sm:inline" aria-hidden="true">·</span>
                  <span className="font-mono-tabular text-[#a5a096] hidden sm:inline">
                    {povSeat.distanceToScreen}m · {povSeat.horizontalAngleDeg}° off-axis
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
                    {isPovSeatSelected ? 'Selected' : 'Select Seat'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onChangeCameraMode('orbit')}
                  className="px-3 py-1.5 rounded-lg text-xs font-medium bg-white/8 text-[#f4f1ea] hover:bg-white/15 transition-colors whitespace-nowrap shrink-0"
                >
                  Back to Hall
                </button>
              </div>
            </div>

            {/* 180° Panoramic Rotation Slider + Live Angle Readout */}
            <div className="flex items-center gap-3 pt-2 border-t border-white/8 text-[11px]">
              <span className="text-[#9e998f] whitespace-nowrap shrink-0">
                180° View
              </span>
              <span className="font-mono-tabular text-[#807c74] shrink-0">-90°</span>
              <input
                type="range"
                min={-90}
                max={90}
                step={1}
                value={povYawDeg}
                onChange={(e) => onPovYawChange(Number(e.target.value))}
                aria-label="Rotate seat POV horizontally across 180 degrees"
                className="flex-1 h-1.5 accent-[#d8a147] cursor-pointer"
              />
              <span className="font-mono-tabular text-[#807c74] shrink-0">+90°</span>
              <button
                type="button"
                onClick={() => onPovYawChange(0)}
                className="font-mono-tabular text-[#e6b35c] hover:text-[#f5cb78] px-1.5 py-0.5 rounded bg-white/5 whitespace-nowrap shrink-0"
              >
                {povYawDeg > 0 ? `+${povYawDeg}°` : `${povYawDeg}°`} · Center
              </button>
            </div>
          </div>
        </div>
      )}

      {/* === COLLAPSIBLE UNIFIED BOTTOM CONTROL DOCK === */}
      <div className="fixed bottom-3 left-1/2 -translate-x-1/2 z-20 w-[min(1060px,96vw)] pointer-events-none flex flex-col items-center">
        {/* Collapse / Expand Toggle Handle */}
        <button
          type="button"
          onClick={onToggleCollapse}
          className="pointer-events-auto mb-1.5 inline-flex items-center gap-1.5 px-3 py-1 rounded-t-lg rounded-b-md bg-[#0b0c12]/95 border border-white/12 text-[11px] font-medium text-[#b5b0a6] hover:text-white hover:border-white/25 transition-colors whitespace-nowrap shrink-0"
        >
          {collapsed ? (
            <>
              <ChevronUp className="w-3.5 h-3.5" />
              <span>Show Controls</span>
              {selectedSeats.length > 0 && (
                <span className="font-mono-tabular text-[#e6b35c] ml-1">
                  · {selectedSeats.length} seat{selectedSeats.length > 1 ? 's' : ''} (${total.toFixed(2)})
                </span>
              )}
            </>
          ) : (
            <>
              <ChevronDown className="w-3.5 h-3.5" />
              <span>Hide Controls</span>
            </>
          )}
        </button>

        {/* Main Dock Surface */}
        <div
          className={`pointer-events-auto w-full bg-[#0b0c12]/96 border border-white/12 rounded-xl shadow-2xl transition-all duration-200 origin-bottom ${
            collapsed
              ? 'opacity-0 translate-y-6 pointer-events-none h-0 overflow-hidden border-0'
              : 'opacity-100 translate-y-0'
          }`}
        >
          {/* Row 1: 3D/2D Mode Switcher + Camera Views + Lights/Finish Controls */}
          <div className="flex flex-wrap items-center justify-between gap-2 px-3 sm:px-4 py-2 border-b border-white/8">
            {/* 3D Hall vs 2D Seat Map Switcher */}
            <div className="flex items-center gap-1 bg-white/6 p-1 rounded-lg">
              <button
                type="button"
                onClick={() => onChangeViewMode('3d')}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  viewMode === '3d'
                    ? 'bg-[#d8a147] text-[#09090d]'
                    : 'text-[#b5b0a6] hover:text-white'
                }`}
              >
                <Box className="w-3.5 h-3.5" />
                <span>3D Hall</span>
              </button>
              <button
                type="button"
                onClick={() => onChangeViewMode('2d')}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  viewMode === '2d'
                    ? 'bg-[#d8a147] text-[#09090d]'
                    : 'text-[#b5b0a6] hover:text-white'
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                <span>2D Map</span>
              </button>
            </div>

            {viewMode === '3d' && (
              <>
                {/* 3D Camera Modes */}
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
                    <span>Orbit</span>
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
                        ? 'bg-[#f4f1ea] text-[#09090d]'
                        : 'text-[#b5b0a6] hover:text-white'
                    }`}
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>POV 180°</span>
                  </button>
                  <button
                    type="button"
                    onClick={onResetCamera}
                    title="Reset camera view (R)"
                    aria-label="Reset camera view"
                    className="inline-flex items-center px-2 py-1.5 rounded-md text-xs text-[#9f9a90] hover:text-white transition-colors shrink-0"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* Finish, House Lights & Trailer Controls (Always Visible) */}
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={onToggleColorMode}
                    title="Switch between realistic upholstery and tier pricing colors"
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium border transition-colors whitespace-nowrap shrink-0 ${
                      colorMode === 'tiers'
                        ? 'bg-white/14 border-white/25 text-white'
                        : 'bg-white/4 border-white/10 text-[#b5b0a6] hover:text-white'
                    }`}
                  >
                    <Palette className="w-3.5 h-3.5" />
                    <span>{colorMode === 'tiers' ? 'Tier Colors' : 'Realistic'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={onToggleHouseLights}
                    aria-label="Toggle auditorium house lights"
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium border transition-colors whitespace-nowrap shrink-0 ${
                      houseLights === 'bright'
                        ? 'bg-amber-400/15 border-amber-400/35 text-amber-200'
                        : 'bg-white/4 border-white/10 text-[#b5b0a6] hover:text-white'
                    }`}
                  >
                    <LampCeiling className="w-3.5 h-3.5" />
                    <span>{houseLights === 'bright' ? 'Lights On' : 'Dimmed'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={onToggleTrailer}
                    aria-label={trailerPlaying ? 'Pause screen preview' : 'Play screen preview'}
                    title={trailerPlaying ? 'Pause screen preview' : 'Play screen preview'}
                    className="inline-flex items-center justify-center p-1.5 rounded-md text-xs bg-white/4 border border-white/10 text-[#b5b0a6] hover:text-white transition-colors shrink-0"
                  >
                    {trailerPlaying ? (
                      <Pause className="w-3.5 h-3.5" />
                    ) : (
                      <Play className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>
              </>
            )}

            {viewMode === '2d' && (
              <div className="flex items-center gap-3 text-xs text-[#a5a096]">
                <span>2D Seating Chart · Rows A to L</span>
                <span className="hidden sm:inline text-white/25">·</span>
                <span className="hidden sm:inline">
                  Click seats to select, or open 3D Hall for 180° POV
                </span>
              </div>
            )}
          </div>

          {/* Row 1B (Always Visible in 3D): All 3 Architectural Theatres + All Quick Section Jumps */}
          {viewMode === '3d' && (
            <div className="flex flex-wrap items-center justify-between gap-2 px-3 sm:px-4 py-1.5 border-b border-white/8 bg-white/[0.02]">
              {/* 3 Architectural Cinema Halls / Theatres */}
              <div className="flex items-center gap-1 overflow-x-auto">
                <span className="text-[11px] text-[#807c74] mr-1 whitespace-nowrap shrink-0">
                  Theatre:
                </span>
                {hallIds.map((id) => {
                  const item = HALL_THEMES[id];
                  const active = hallTheme === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => onChangeHallTheme(id)}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                        active
                          ? 'bg-white/16 text-white border border-white/20'
                          : 'text-[#a5a096] border border-transparent hover:text-white hover:bg-white/6'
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

              {/* All Original Quick Section Camera Jumps */}
              <div className="flex items-center gap-1 overflow-x-auto text-xs">
                <span className="text-[11px] text-[#807c74] mr-1 whitespace-nowrap shrink-0">
                  Jump:
                </span>
                {(
                  [
                    ['stage', 'Stage View'],
                    ['front', 'Front'],
                    ['sweetspot', 'Sweet Spot'],
                    ['recliner', 'Recliners'],
                    ['vip', 'VIP Balcony'],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => onJumpSection(key)}
                    className={`px-2 py-1 rounded-md transition-colors whitespace-nowrap shrink-0 ${
                      cameraMode === 'orbit' && sectionFocus === key
                        ? 'bg-white/16 text-white font-medium'
                        : 'text-[#9e998f] hover:text-white hover:bg-white/8'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Row 2: Active Selected Seats Cart OR Legend Bar */}
          {selectedSeats.length > 0 ? (
            <div className="flex flex-wrap items-center justify-between gap-2.5 px-3 sm:px-4 py-2.5">
              <div className="flex items-center gap-2 flex-wrap min-w-0 flex-1">
                <div className="flex items-center gap-1.5 mr-1">
                  <span className="text-xs font-medium text-[#b5b0a6]">
                    {selectedSeats.length}/8
                  </span>
                  {holdSecondsLeft !== null && (
                    <span
                      className={`font-mono-tabular text-xs font-medium ${
                        holdSecondsLeft < 60 ? 'text-rose-400' : 'text-[#e6b35c]'
                      }`}
                    >
                      · {formatTimer(holdSecondsLeft)}
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-1.5 flex-wrap">
                  {selectedSeats.map((seat) => (
                    <div
                      key={seat.id}
                      className="inline-flex items-center gap-1 bg-white/6 border border-white/10 rounded-md pl-2 pr-1 py-0.5 text-xs"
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
                        title={`Sit in ${seat.id} (180° 3D POV)`}
                        aria-label={`Sit in ${seat.id} 3D POV`}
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

              <div className="flex items-center gap-3 shrink-0">
                <div className="text-right">
                  <div className="font-mono-tabular text-sm font-semibold text-[#f8f5ef]">
                    ${total.toFixed(2)}
                  </div>
                  <div className="text-[10px] text-[#8f8a80] font-mono-tabular">
                    incl. tax &amp; fee
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onOpenCheckout}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#d8a147] text-[#09090d] text-xs font-semibold hover:bg-[#e7b45c] transition-colors whitespace-nowrap shrink-0"
                >
                  <Ticket className="w-4 h-4" />
                  <span>Book Seats</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-2 px-3 sm:px-4 py-2 text-xs">
              <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1">
                {viewMode === '2d' || colorMode === 'tiers' ? (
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
                      <span>VIP Row L</span>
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

              <span className="text-[#8f8a80] hidden lg:inline">
                {viewMode === '3d'
                  ? 'Click seats to select · Click POV 180° to inspect view · Right-drag or Top View to pan rows A–L'
                  : 'Click seats to select or inspect 3D 180° POV'}
              </span>
            </div>
          )}
        </div>
      </div>
    </>
  );
}
