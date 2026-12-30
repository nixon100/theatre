import { useState, type FormEvent } from 'react';
import { Check, Eye, Loader2, Ticket, X } from 'lucide-react';
import type { BookingRecord } from '../../server/store/cinemaStore';
import {
  HALL_CONFIG,
  TIER_SPECS,
  type MovieInfo,
  type SeatDefinition,
  type ShowtimeInfo,
} from '../shared/theatreConfig';

interface CheckoutModalProps {
  open: boolean;
  movie: MovieInfo;
  showtime: ShowtimeInfo;
  selectedSeats: SeatDefinition[];
  holdSecondsLeft: number | null;
  confirmedBooking: BookingRecord | null;
  submitting: boolean;
  errorMessage: string | null;
  onConfirm: (customerName: string, customerEmail: string) => void;
  onPreviewSeat: (seat: SeatDefinition) => void;
  onClose: () => void;
}

function formatTimer(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function TicketBarcode({ seed }: { seed: string }) {
  const bars: number[] = [];
  for (let i = 0; i < 42; i++) {
    const code = seed.charCodeAt(i % seed.length) + i * 17;
    bars.push((code % 3) + 1);
  }
  let x = 0;
  return (
    <svg
      viewBox="0 0 180 44"
      className="w-full h-11 text-[#f4f1ea]"
      aria-label={`Barcode for ${seed}`}
    >
      {bars.map((w, idx) => {
        const currentX = x;
        x += w + (idx % 2 === 0 ? 1.8 : 2.6);
        if (currentX > 176) return null;
        return (
          <rect
            key={idx}
            x={currentX}
            y={2}
            width={w}
            height={40}
            fill="currentColor"
            opacity={idx % 5 === 0 ? 0.95 : 0.8}
          />
        );
      })}
    </svg>
  );
}

export function CheckoutModal({
  open,
  movie,
  showtime,
  selectedSeats,
  holdSecondsLeft,
  confirmedBooking,
  submitting,
  errorMessage,
  onConfirm,
  onPreviewSeat,
  onClose,
}: CheckoutModalProps) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');

  if (!open) return null;

  const subtotal = selectedSeats.reduce((sum, s) => sum + TIER_SPECS[s.tier].price, 0);
  const serviceFee = selectedSeats.length * HALL_CONFIG.serviceFeePerSeat;
  const tax = (subtotal + serviceFee) * HALL_CONFIG.taxRate;
  const total = subtotal + serviceFee + tax;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    onConfirm(name.trim(), email.trim());
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
      role="dialog"
      aria-modal="true"
      aria-label={confirmedBooking ? 'Booking confirmed' : 'Complete seat booking'}
    >
      <div className="w-full max-w-xl bg-[#0e0e14] border border-white/12 rounded-xl overflow-hidden shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/10">
          <div>
            <h2 className="font-display text-2xl font-semibold text-[#f8f5ef]">
              {confirmedBooking ? 'Your Cinema Pass' : 'Confirm Reservation'}
            </h2>
            <p className="text-xs text-[#9b968c] mt-0.5">
              {movie.title} · {showtime.dateLabel} at {showtime.startTime} · {showtime.format}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close checkout dialog"
            className="p-2 rounded-lg text-[#9b968c] hover:text-white hover:bg-white/8 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {confirmedBooking ? (
          <div className="p-6 space-y-5">
            <div className="flex items-center gap-3 p-4 rounded-xl bg-emerald-500/10 border border-emerald-400/25">
              <div className="w-9 h-9 rounded-full bg-emerald-500/20 flex items-center justify-center text-emerald-300 shrink-0">
                <Check className="w-5 h-5" />
              </div>
              <div>
                <p className="text-sm font-semibold text-emerald-200">
                  Seats Locked &amp; Confirmed
                </p>
                <p className="text-xs text-[#b5b0a6] mt-0.5">
                  Digital pass issued for {confirmedBooking.customerName} ({confirmedBooking.customerEmail})
                </p>
              </div>
            </div>

            {/* Digital Cinema Ticket Card */}
            <div className="bg-[#15151f] border border-white/12 rounded-xl overflow-hidden">
              <div className="p-5 border-b border-dashed border-white/15 space-y-4">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <div className="text-xs text-[#c7a161] font-medium">
                      {confirmedBooking.hallName}
                    </div>
                    <h3 className="font-display text-3xl font-semibold text-[#f8f5ef] mt-0.5">
                      {confirmedBooking.movieTitle}
                    </h3>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-[11px] text-[#9b968c]">Reference</div>
                    <div className="font-mono-tabular text-sm font-semibold text-[#e6b35c]">
                      {confirmedBooking.reference}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-4 pt-2 text-xs">
                  <div>
                    <div className="text-[#8e8980]">Screening</div>
                    <div className="font-mono-tabular text-[#f4f1ea] font-medium mt-0.5">
                      {confirmedBooking.dateLabel} · {confirmedBooking.startTime}
                    </div>
                  </div>
                  <div>
                    <div className="text-[#8e8980]">Seats</div>
                    <div className="font-mono-tabular text-emerald-300 font-semibold mt-0.5">
                      {confirmedBooking.seatIds.join(', ')}
                    </div>
                  </div>
                  <div>
                    <div className="text-[#8e8980]">Total Paid</div>
                    <div className="font-mono-tabular text-[#f4f1ea] font-semibold mt-0.5">
                      ${confirmedBooking.total.toFixed(2)}
                    </div>
                  </div>
                </div>
              </div>

              <div className="px-5 py-4 bg-[#111118] flex flex-col items-center gap-1.5">
                <TicketBarcode seed={confirmedBooking.reference} />
                <span className="font-mono-tabular text-[11px] text-[#8e8980] tracking-widest">
                  {confirmedBooking.reference} · {confirmedBooking.seatIds.length} ADMIT
                </span>
              </div>
            </div>

            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={() => window.print()}
                className="px-4 py-2 rounded-lg text-xs font-medium bg-white/8 text-[#f4f1ea] hover:bg-white/14 transition-colors whitespace-nowrap shrink-0"
              >
                Print Pass
              </button>
              <button
                type="button"
                onClick={onClose}
                className="px-5 py-2 rounded-lg text-xs font-semibold bg-[#d8a147] text-[#09090d] hover:bg-[#e7b45c] transition-colors whitespace-nowrap shrink-0"
              >
                Return to Auditorium
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="p-6 space-y-5">
            {holdSecondsLeft !== null && (
              <div className="flex items-center justify-between text-xs px-3.5 py-2.5 rounded-lg bg-[#16151e] border border-[#d8a147]/30">
                <span className="text-[#c8c3b8]">
                  Temporary seat hold active for your session
                </span>
                <span className="font-mono-tabular font-semibold text-[#e6b35c]">
                  {formatTimer(holdSecondsLeft)}
                </span>
              </div>
            )}

            {/* Selected Seats Itemized Breakdown */}
            <div className="space-y-2">
              <div className="text-xs font-medium text-[#9b968c]">
                Selected Seats ({selectedSeats.length})
              </div>
              <div className="divide-y divide-white/8 border border-white/10 rounded-lg bg-[#12121a]">
                {selectedSeats.map((seat) => (
                  <div
                    key={seat.id}
                    className="flex items-center justify-between px-3.5 py-2.5 text-xs"
                  >
                    <div className="flex items-center gap-3">
                      <span className="font-mono-tabular font-semibold text-emerald-300 w-9">
                        {seat.id}
                      </span>
                      <div>
                        <span className="text-[#f4f1ea] font-medium">
                          {TIER_SPECS[seat.tier].label}
                        </span>
                        <span className="text-[#8e8980] ml-2">
                          · {seat.sightlineRating}
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onPreviewSeat(seat);
                        }}
                        className="inline-flex items-center gap-1 text-[#d8a147] hover:text-[#f0c06c] transition-colors whitespace-nowrap shrink-0"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>View</span>
                      </button>
                      <span className="font-mono-tabular font-medium text-[#f4f1ea] w-14 text-right">
                        ${seat.price.toFixed(2)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Totals Breakdown */}
            <div className="space-y-1.5 text-xs pt-1 border-t border-white/10">
              <div className="flex justify-between text-[#a9a49b]">
                <span>Tickets Subtotal</span>
                <span className="font-mono-tabular">${subtotal.toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-[#a9a49b]">
                <span>
                  Booking Fee (${HALL_CONFIG.serviceFeePerSeat.toFixed(2)} × {selectedSeats.length})
                </span>
                <span className="font-mono-tabular">${serviceFee.toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-[#a9a49b]">
                <span>Estimated Tax ({(HALL_CONFIG.taxRate * 100).toFixed(1)}%)</span>
                <span className="font-mono-tabular">${tax.toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-sm font-semibold text-[#f8f5ef] pt-2 border-t border-white/10">
                <span>Total Due</span>
                <span className="font-mono-tabular text-[#e6b35c]">
                  ${total.toFixed(2)}
                </span>
              </div>
            </div>

            {/* Guest Details */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label
                  htmlFor="guest-name"
                  className="block text-xs font-medium text-[#b5b0a6] mb-1.5"
                >
                  Full Name
                </label>
                <input
                  id="guest-name"
                  type="text"
                  required
                  minLength={2}
                  maxLength={80}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Alex Mercer"
                  className="w-full px-3 py-2 rounded-lg bg-[#14141d] border border-white/12 text-sm text-[#f4f1ea] placeholder:text-[#66625c] focus:outline-none focus:border-[#d8a147]"
                />
              </div>
              <div>
                <label
                  htmlFor="guest-email"
                  className="block text-xs font-medium text-[#b5b0a6] mb-1.5"
                >
                  Email for Digital Pass
                </label>
                <input
                  id="guest-email"
                  type="email"
                  required
                  maxLength={120}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="alex@example.com"
                  className="w-full px-3 py-2 rounded-lg bg-[#14141d] border border-white/12 text-sm text-[#f4f1ea] placeholder:text-[#66625c] focus:outline-none focus:border-[#d8a147]"
                />
              </div>
            </div>

            {errorMessage && (
              <p className="text-xs text-rose-300 bg-rose-500/12 border border-rose-400/25 rounded-lg px-3 py-2">
                {errorMessage}
              </p>
            )}

            <div className="flex items-center justify-end gap-3 pt-1">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-lg text-xs font-medium text-[#b5b0a6] hover:text-white hover:bg-white/6 transition-colors whitespace-nowrap shrink-0"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting || selectedSeats.length === 0}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#d8a147] text-[#09090d] text-xs font-semibold hover:bg-[#e7b45c] disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
              >
                {submitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Confirming...</span>
                  </>
                ) : (
                  <>
                    <Ticket className="w-4 h-4" />
                    <span>Confirm &amp; Pay ${total.toFixed(2)}</span>
                  </>
                )}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
