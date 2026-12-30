import crypto from 'node:crypto';
import mongoose from 'mongoose';
import {
  HALL_CONFIG,
  MOVIES,
  SEAT_BY_ID,
  SHOWTIMES,
  THEATRES,
  THEATRE_SEATS,
  TIER_SPECS,
} from '../../src/shared/theatreConfig.ts';
import {
  BookingModel,
  SeatLockModel,
  ShowtimeModel,
  TheatreModel,
} from '../models/CinemaModels.ts';

export interface SeatMapSnapshot {
  showtimeId: string;
  bookedSeats: string[];
  lockedByOthers: string[];
  lockedByMe: string[];
  myLockExpiresAt: string | null;
  storageMode: 'mongodb' | 'memory';
}

export interface BookingRecord {
  reference: string;
  showtimeId: string;
  movieId: string;
  movieTitle: string;
  hallName: string;
  startTime: string;
  dateLabel: string;
  format: string;
  seatIds: string[];
  customerName: string;
  customerEmail: string;
  subtotal: number;
  serviceFee: number;
  tax: number;
  total: number;
  createdAt: string;
}

interface MemoryLock {
  showtimeId: string;
  seatId: string;
  sessionId: string;
  expiresAtMs: number;
}

// Realistic pre-booked seats per showtime so each screening feels alive immediately
const INITIAL_BOOKED_BY_SHOWTIME: Record<string, string[]> = {
  'show-solaris-1930': [
    'B7', 'B8', 'B9', 'C8', 'C9',
    'F8', 'F9', 'F10', 'F11',
    'G7', 'G8', 'G12', 'G13',
    'H9', 'H10', 'H11',
    'J6', 'J7', 'K8', 'K9',
    'L5', 'L6', 'L7',
  ],
  'show-solaris-2215': [
    'C6', 'C7', 'D10', 'D11',
    'F10', 'F11', 'G9', 'G10',
    'I8', 'I9', 'J8', 'J9',
    'L6', 'L7',
  ],
  'show-kyoto-2000': [
    'A8', 'A9', 'D7', 'D8', 'D9',
    'E9', 'E10', 'F6', 'F7', 'F12', 'F13',
    'G10', 'G11', 'H7', 'H8',
    'J5', 'J6', 'J10', 'J11',
    'K6', 'K7', 'L4', 'L5', 'L8', 'L9',
  ],
  'show-kyoto-2245': [
    'C8', 'C9', 'E10', 'E11',
    'G9', 'G10', 'G11',
    'H8', 'H9', 'J7', 'J8',
    'L5', 'L6',
  ],
  'show-archivist-1845': [
    'B10', 'B11', 'E7', 'E8',
    'G8', 'G9', 'G10',
    'H11', 'H12', 'I9', 'I10',
    'K7', 'K8', 'L6', 'L7',
  ],
  'show-archivist-2130': [
    'A7', 'A8', 'D8', 'D9', 'D10',
    'F9', 'F10', 'G8', 'G9', 'G11', 'G12',
    'J6', 'J7', 'K8', 'K9', 'L6', 'L7',
  ],
};

class CinemaStore {
  private useMongo = false;
  private memoryBooked = new Map<string, Set<string>>();
  private memoryLocks = new Map<string, MemoryLock>(); // key: `${showtimeId}:${seatId}`
  private memoryBookings = new Map<string, BookingRecord>();

  constructor() {
    for (const show of SHOWTIMES) {
      const seeded = INITIAL_BOOKED_BY_SHOWTIME[show.id] ?? [];
      this.memoryBooked.set(show.id, new Set(seeded));
    }
  }

  async init(): Promise<void> {
    const uri = process.env.MONGODB_URI?.trim();
    if (!uri) {
      this.useMongo = false;
      return;
    }

    try {
      await mongoose.connect(uri, { serverSelectionTimeoutMS: 4000 });
      this.useMongo = true;
      await this.seedMongoIfNeeded();
    } catch (err) {
      console.warn(
        '[CinemaStore] Could not connect to MONGODB_URI; falling back to in-memory TTL store:',
        err instanceof Error ? err.message : String(err)
      );
      this.useMongo = false;
    }
  }

  private async seedMongoIfNeeded(): Promise<void> {
    for (const theatre of THEATRES) {
      await TheatreModel.updateOne(
        { theatreId: theatre.id },
        {
          $setOnInsert: {
            theatreId: theatre.id,
            name: theatre.name,
            hallName: theatre.hallName,
            totalSeats: THEATRE_SEATS.length,
            rows: 12,
          },
        },
        { upsert: true }
      );
    }

    for (const show of SHOWTIMES) {
      await ShowtimeModel.updateOne(
        { showtimeId: show.id },
        {
          $setOnInsert: {
            showtimeId: show.id,
            movieId: show.movieId,
            theatreId: show.theatreId,
            hallName: show.hallName,
            startTime: show.startTime,
            dateLabel: show.dateLabel,
            format: show.format,
            audio: show.audio,
          },
        },
        { upsert: true }
      );
    }

    const existingBookingCount = await BookingModel.countDocuments();
    if (existingBookingCount === 0) {
      for (const show of SHOWTIMES) {
        const seededSeats = INITIAL_BOOKED_BY_SHOWTIME[show.id] ?? [];
        if (seededSeats.length === 0) continue;
        const pricing = this.calculatePricing(seededSeats);
        await BookingModel.create({
          reference: `LUM-SEED-${show.id.slice(-4).toUpperCase()}`,
          showtimeId: show.id,
          movieId: show.movieId,
          seatIds: seededSeats,
          customerName: 'Advance Box Office',
          customerEmail: 'boxoffice@lumiere.example',
          sessionId: 'seed-system',
          ...pricing,
          status: 'confirmed',
        });
      }
    }
  }

  private pruneExpiredMemoryLocks(): void {
    const now = Date.now();
    for (const [key, lock] of this.memoryLocks.entries()) {
      if (lock.expiresAtMs <= now) {
        this.memoryLocks.delete(key);
      }
    }
  }

  calculatePricing(seatIds: string[]): {
    subtotal: number;
    serviceFee: number;
    tax: number;
    total: number;
  } {
    let subtotal = 0;
    for (const seatId of seatIds) {
      const seat = SEAT_BY_ID.get(seatId);
      if (seat) {
        subtotal += TIER_SPECS[seat.tier].price;
      }
    }
    const serviceFee = Number((seatIds.length * HALL_CONFIG.serviceFeePerSeat).toFixed(2));
    const tax = Number(((subtotal + serviceFee) * HALL_CONFIG.taxRate).toFixed(2));
    const total = Number((subtotal + serviceFee + tax).toFixed(2));
    return {
      subtotal: Number(subtotal.toFixed(2)),
      serviceFee,
      tax,
      total,
    };
  }

  async getSeatSnapshot(showtimeId: string, sessionId: string): Promise<SeatMapSnapshot> {
    if (this.useMongo) {
      const now = new Date();
      const [bookings, locks] = await Promise.all([
        BookingModel.find({ showtimeId, status: 'confirmed' }, { seatIds: 1 }).lean(),
        SeatLockModel.find({ showtimeId, expiresAt: { $gt: now } }).lean(),
      ]);

      const bookedSet = new Set<string>();
      for (const b of bookings) {
        for (const s of b.seatIds as string[]) bookedSet.add(s);
      }

      const lockedByOthers: string[] = [];
      const lockedByMe: string[] = [];
      let earliestExpiry: number | null = null;

      for (const lock of locks) {
        const seatId = String(lock.seatId);
        if (bookedSet.has(seatId)) continue;
        if (lock.sessionId === sessionId) {
          lockedByMe.push(seatId);
          const exp = new Date(lock.expiresAt as Date).getTime();
          if (earliestExpiry === null || exp < earliestExpiry) earliestExpiry = exp;
        } else {
          lockedByOthers.push(seatId);
        }
      }

      return {
        showtimeId,
        bookedSeats: Array.from(bookedSet),
        lockedByOthers,
        lockedByMe,
        myLockExpiresAt: earliestExpiry ? new Date(earliestExpiry).toISOString() : null,
        storageMode: 'mongodb',
      };
    }

    this.pruneExpiredMemoryLocks();
    const bookedSet = this.memoryBooked.get(showtimeId) ?? new Set<string>();
    const lockedByOthers: string[] = [];
    const lockedByMe: string[] = [];
    let earliestExpiry: number | null = null;

    for (const lock of this.memoryLocks.values()) {
      if (lock.showtimeId !== showtimeId) continue;
      if (bookedSet.has(lock.seatId)) continue;
      if (lock.sessionId === sessionId) {
        lockedByMe.push(lock.seatId);
        if (earliestExpiry === null || lock.expiresAtMs < earliestExpiry) {
          earliestExpiry = lock.expiresAtMs;
        }
      } else {
        lockedByOthers.push(lock.seatId);
      }
    }

    return {
      showtimeId,
      bookedSeats: Array.from(bookedSet),
      lockedByOthers,
      lockedByMe,
      myLockExpiresAt: earliestExpiry ? new Date(earliestExpiry).toISOString() : null,
      storageMode: 'memory',
    };
  }

  async lockSeats(
    showtimeId: string,
    seatIds: string[],
    sessionId: string
  ): Promise<{ ok: true; snapshot: SeatMapSnapshot } | { ok: false; error: string; conflictSeats: string[] }> {
    const snapshot = await this.getSeatSnapshot(showtimeId, sessionId);
    const bookedSet = new Set(snapshot.bookedSeats);
    const lockedOthersSet = new Set(snapshot.lockedByOthers);

    const conflicts = seatIds.filter((id) => bookedSet.has(id) || lockedOthersSet.has(id));
    if (conflicts.length > 0) {
      return {
        ok: false,
        error: `Seat(s) ${conflicts.join(', ')} are no longer available.`,
        conflictSeats: conflicts,
      };
    }

    const expiresAtMs = Date.now() + HALL_CONFIG.lockDurationSeconds * 1000;
    const expiresAtDate = new Date(expiresAtMs);

    if (this.useMongo) {
      // Remove any stale locks for this session on seats not in the new list if replacing, or upsert
      await SeatLockModel.deleteMany({ showtimeId, sessionId, seatId: { $nin: seatIds } });
      for (const seatId of seatIds) {
        await SeatLockModel.findOneAndUpdate(
          { showtimeId, seatId },
          { showtimeId, seatId, sessionId, expiresAt: expiresAtDate },
          { upsert: true, new: true }
        );
      }
    } else {
      // Replace this session's locks for this showtime with the updated seat list
      for (const [key, lock] of this.memoryLocks.entries()) {
        if (lock.showtimeId === showtimeId && lock.sessionId === sessionId) {
          this.memoryLocks.delete(key);
        }
      }
      for (const seatId of seatIds) {
        this.memoryLocks.set(`${showtimeId}:${seatId}`, {
          showtimeId,
          seatId,
          sessionId,
          expiresAtMs,
        });
      }
    }

    const updated = await this.getSeatSnapshot(showtimeId, sessionId);
    return { ok: true, snapshot: updated };
  }

  async releaseLocks(showtimeId: string, sessionId: string, seatIds?: string[]): Promise<SeatMapSnapshot> {
    if (this.useMongo) {
      const filter: Record<string, unknown> = { showtimeId, sessionId };
      if (seatIds && seatIds.length > 0) {
        filter.seatId = { $in: seatIds };
      }
      await SeatLockModel.deleteMany(filter);
    } else {
      for (const [key, lock] of this.memoryLocks.entries()) {
        if (lock.showtimeId !== showtimeId || lock.sessionId !== sessionId) continue;
        if (!seatIds || seatIds.includes(lock.seatId)) {
          this.memoryLocks.delete(key);
        }
      }
    }
    return this.getSeatSnapshot(showtimeId, sessionId);
  }

  async confirmBooking(params: {
    showtimeId: string;
    seatIds: string[];
    sessionId: string;
    customerName: string;
    customerEmail: string;
  }): Promise<{ ok: true; booking: BookingRecord; snapshot: SeatMapSnapshot } | { ok: false; error: string }> {
    const show = SHOWTIMES.find((s) => s.id === params.showtimeId);
    if (!show) {
      return { ok: false, error: 'Selected showtime was not found.' };
    }
    const movie = MOVIES.find((m) => m.id === show.movieId);
    if (!movie) {
      return { ok: false, error: 'Selected film was not found.' };
    }

    const snapshot = await this.getSeatSnapshot(params.showtimeId, params.sessionId);
    const bookedSet = new Set(snapshot.bookedSeats);
    const lockedOthersSet = new Set(snapshot.lockedByOthers);

    const conflicts = params.seatIds.filter((id) => bookedSet.has(id) || lockedOthersSet.has(id));
    if (conflicts.length > 0) {
      return {
        ok: false,
        error: `Seat(s) ${conflicts.join(', ')} were claimed by another guest.`,
      };
    }

    const pricing = this.calculatePricing(params.seatIds);
    const reference = `LUM-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    const createdAt = new Date().toISOString();

    const record: BookingRecord = {
      reference,
      showtimeId: show.id,
      movieId: movie.id,
      movieTitle: movie.title,
      hallName: show.hallName,
      startTime: show.startTime,
      dateLabel: show.dateLabel,
      format: show.format,
      seatIds: params.seatIds,
      customerName: params.customerName,
      customerEmail: params.customerEmail,
      ...pricing,
      createdAt,
    };

    if (this.useMongo) {
      await BookingModel.create({
        reference,
        showtimeId: show.id,
        movieId: movie.id,
        seatIds: params.seatIds,
        customerName: params.customerName,
        customerEmail: params.customerEmail,
        sessionId: params.sessionId,
        ...pricing,
        status: 'confirmed',
      });
      await SeatLockModel.deleteMany({
        showtimeId: show.id,
        seatId: { $in: params.seatIds },
      });
    } else {
      const targetBooked = this.memoryBooked.get(show.id) ?? new Set<string>();
      for (const seatId of params.seatIds) {
        targetBooked.add(seatId);
        this.memoryLocks.delete(`${show.id}:${seatId}`);
      }
      this.memoryBooked.set(show.id, targetBooked);
      this.memoryBookings.set(reference, record);
    }

    const updated = await this.getSeatSnapshot(params.showtimeId, params.sessionId);
    return { ok: true, booking: record, snapshot: updated };
  }

  async getBookingByReference(reference: string): Promise<BookingRecord | null> {
    if (this.useMongo) {
      const doc = await BookingModel.findOne({ reference }).lean();
      if (!doc) return null;
      const show = SHOWTIMES.find((s) => s.id === doc.showtimeId);
      const movie = MOVIES.find((m) => m.id === doc.movieId);
      return {
        reference: String(doc.reference),
        showtimeId: String(doc.showtimeId),
        movieId: String(doc.movieId),
        movieTitle: movie?.title ?? 'Feature Presentation',
        hallName: show?.hallName ?? 'Hall 1',
        startTime: show?.startTime ?? '',
        dateLabel: show?.dateLabel ?? 'Tonight',
        format: show?.format ?? 'IMAX',
        seatIds: (doc.seatIds as string[]) ?? [],
        customerName: String(doc.customerName),
        customerEmail: String(doc.customerEmail),
        subtotal: Number(doc.subtotal),
        serviceFee: Number(doc.serviceFee),
        tax: Number(doc.tax),
        total: Number(doc.total),
        createdAt: new Date((doc as { createdAt?: Date }).createdAt ?? Date.now()).toISOString(),
      };
    }

    return this.memoryBookings.get(reference) ?? null;
  }
}

export const cinemaStore = new CinemaStore();
