import { Router, type Request, type Response } from 'express';
import {
  HALL_CONFIG,
  MOVIES,
  SEAT_BY_ID,
  SHOWTIMES,
  THEATRES,
  THEATRE_SEATS,
  TIER_SPECS,
} from '../../src/shared/theatreConfig.ts';
import { cinemaStore } from '../store/cinemaStore.ts';

const SHOWTIME_ID_SET = new Set(SHOWTIMES.map((s) => s.id));
const SESSION_REGEX = /^[a-zA-Z0-9_-]{8,64}$/;
const REFERENCE_REGEX = /^LUM-[A-Z0-9-]{4,24}$/;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function sanitizeString(value: unknown, maxLen = 100): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (trimmed.length === 0 || trimmed.length > maxLen) return null;
  return trimmed;
}

function validateSessionId(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  return SESSION_REGEX.test(trimmed) ? trimmed : null;
}

function validateSeatIds(raw: unknown): string[] | null {
  if (!Array.isArray(raw) || raw.length === 0 || raw.length > 8) return null;
  const unique = new Set<string>();
  for (const item of raw) {
    if (typeof item !== 'string' || !SEAT_BY_ID.has(item)) {
      return null;
    }
    unique.add(item);
  }
  return Array.from(unique);
}

export const cinemaRouter = Router();

cinemaRouter.get('/theatres', (_req: Request, res: Response) => {
  res.json({
    theatre: {
      id: THEATRES[0].id,
      name: 'Lumière 3D Cinema',
      hallName: THEATRES[0].hallName,
      totalSeats: THEATRE_SEATS.length,
      tiers: TIER_SPECS,
      lockDurationSeconds: HALL_CONFIG.lockDurationSeconds,
      taxRate: HALL_CONFIG.taxRate,
      serviceFeePerSeat: HALL_CONFIG.serviceFeePerSeat,
    },
    theatres: THEATRES,
    seats: THEATRE_SEATS,
  });
});

cinemaRouter.get('/showtimes', (_req: Request, res: Response) => {
  res.json({
    movies: MOVIES,
    showtimes: SHOWTIMES,
  });
});

cinemaRouter.get('/showtimes/:id/seats', async (req: Request, res: Response) => {
  const showtimeId = String(req.params.id ?? '');
  if (!SHOWTIME_ID_SET.has(showtimeId)) {
    res.status(404).json({ error: 'Showtime not found.' });
    return;
  }

  const headerSession = req.header('x-cinema-session');
  const querySession = typeof req.query.sessionId === 'string' ? req.query.sessionId : '';
  const sessionId = validateSessionId(headerSession || querySession) ?? 'anonymous-viewer';

  try {
    const snapshot = await cinemaStore.getSeatSnapshot(showtimeId, sessionId);
    res.json(snapshot);
  } catch {
    res.status(500).json({ error: 'Unable to load seat availability.' });
  }
});

cinemaRouter.post('/showtimes/:id/locks', async (req: Request, res: Response) => {
  const showtimeId = String(req.params.id ?? '');
  if (!SHOWTIME_ID_SET.has(showtimeId)) {
    res.status(404).json({ error: 'Showtime not found.' });
    return;
  }

  const sessionId = validateSessionId(req.header('x-cinema-session') ?? req.body?.sessionId);
  if (!sessionId) {
    res.status(400).json({ error: 'Valid session identifier is required.' });
    return;
  }

  const rawSeatIds = req.body?.seatIds;
  if (Array.isArray(rawSeatIds) && rawSeatIds.length === 0) {
    try {
      const snapshot = await cinemaStore.releaseLocks(showtimeId, sessionId);
      res.json(snapshot);
    } catch {
      res.status(500).json({ error: 'Unable to release seat holds.' });
    }
    return;
  }

  const seatIds = validateSeatIds(rawSeatIds);
  if (!seatIds) {
    res.status(400).json({ error: 'Provide between 1 and 8 valid seat codes.' });
    return;
  }

  try {
    const result = await cinemaStore.lockSeats(showtimeId, seatIds, sessionId);
    if (!result.ok) {
      res.status(409).json({ error: result.error, conflictSeats: result.conflictSeats });
      return;
    }
    res.json(result.snapshot);
  } catch {
    res.status(500).json({ error: 'Unable to hold selected seats.' });
  }
});

cinemaRouter.delete('/showtimes/:id/locks', async (req: Request, res: Response) => {
  const showtimeId = String(req.params.id ?? '');
  if (!SHOWTIME_ID_SET.has(showtimeId)) {
    res.status(404).json({ error: 'Showtime not found.' });
    return;
  }

  const sessionId = validateSessionId(req.header('x-cinema-session') ?? req.body?.sessionId);
  if (!sessionId) {
    res.status(400).json({ error: 'Valid session identifier is required.' });
    return;
  }

  const rawSeatIds = req.body?.seatIds;
  let seatIds: string[] | undefined;
  if (rawSeatIds !== undefined) {
    const validated = validateSeatIds(rawSeatIds);
    if (!validated) {
      res.status(400).json({ error: 'Invalid seat codes supplied.' });
      return;
    }
    seatIds = validated;
  }

  try {
    const snapshot = await cinemaStore.releaseLocks(showtimeId, sessionId, seatIds);
    res.json(snapshot);
  } catch {
    res.status(500).json({ error: 'Unable to release seat holds.' });
  }
});

cinemaRouter.post('/bookings', async (req: Request, res: Response) => {
  const showtimeId = sanitizeString(req.body?.showtimeId, 64);
  if (!showtimeId || !SHOWTIME_ID_SET.has(showtimeId)) {
    res.status(400).json({ error: 'Valid showtime is required.' });
    return;
  }

  const sessionId = validateSessionId(req.header('x-cinema-session') ?? req.body?.sessionId);
  if (!sessionId) {
    res.status(400).json({ error: 'Valid session identifier is required.' });
    return;
  }

  const seatIds = validateSeatIds(req.body?.seatIds);
  if (!seatIds) {
    res.status(400).json({ error: 'Select between 1 and 8 valid seats to book.' });
    return;
  }

  const customerName = sanitizeString(req.body?.customerName, 80);
  const customerEmail = sanitizeString(req.body?.customerEmail, 120);
  if (!customerName || customerName.length < 2) {
    res.status(400).json({ error: 'Please enter the ticket holder name.' });
    return;
  }
  if (!customerEmail || !EMAIL_REGEX.test(customerEmail)) {
    res.status(400).json({ error: 'Please enter a valid email address.' });
    return;
  }

  try {
    const result = await cinemaStore.confirmBooking({
      showtimeId,
      seatIds,
      sessionId,
      customerName,
      customerEmail,
    });
    if (!result.ok) {
      res.status(409).json({ error: result.error });
      return;
    }
    res.status(201).json({
      booking: result.booking,
      snapshot: result.snapshot,
    });
  } catch {
    res.status(500).json({ error: 'Unable to finalize booking right now.' });
  }
});

cinemaRouter.get('/bookings/:reference', async (req: Request, res: Response) => {
  const reference = String(req.params.reference ?? '').trim().toUpperCase();
  if (!REFERENCE_REGEX.test(reference)) {
    res.status(400).json({ error: 'Invalid booking reference format.' });
    return;
  }

  try {
    const booking = await cinemaStore.getBookingByReference(reference);
    if (!booking) {
      res.status(404).json({ error: 'Booking not found.' });
      return;
    }
    res.json({ booking });
  } catch {
    res.status(500).json({ error: 'Unable to retrieve booking receipt.' });
  }
});
