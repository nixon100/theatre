import type { BookingRecord, SeatMapSnapshot } from '../../server/store/cinemaStore';
import {
  MOVIES,
  SHOWTIMES,
  type MovieInfo,
  type ShowtimeInfo,
} from '../shared/theatreConfig';

const SESSION_KEY = 'lumiere_cinema_session_id';

export function getClientSessionId(): string {
  try {
    let id = window.sessionStorage.getItem(SESSION_KEY);
    if (!id || !/^[a-zA-Z0-9_-]{8,64}$/.test(id)) {
      const rand =
        typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
          ? crypto.randomUUID().replace(/-/g, '')
          : `${Date.now()}_${Math.random().toString(36).slice(2, 12)}`;
      id = `guest_${rand.slice(0, 24)}`;
      window.sessionStorage.setItem(SESSION_KEY, id);
    }
    return id;
  } catch {
    return `guest_${Date.now().toString(36)}`;
  }
}

export async function fetchShowtimesCatalog(): Promise<{
  movies: MovieInfo[];
  showtimes: ShowtimeInfo[];
}> {
  try {
    const res = await fetch('/api/showtimes');
    if (!res.ok) throw new Error('Failed to load showtimes');
    return (await res.json()) as { movies: MovieInfo[]; showtimes: ShowtimeInfo[] };
  } catch {
    return { movies: MOVIES, showtimes: SHOWTIMES };
  }
}

export async function fetchSeatSnapshot(
  showtimeId: string,
  sessionId: string
): Promise<SeatMapSnapshot> {
  const res = await fetch(`/api/showtimes/${encodeURIComponent(showtimeId)}/seats`, {
    headers: { 'x-cinema-session': sessionId },
  });
  if (!res.ok) {
    throw new Error('Could not load seat availability.');
  }
  return (await res.json()) as SeatMapSnapshot;
}

export async function syncSeatLocks(
  showtimeId: string,
  seatIds: string[],
  sessionId: string
): Promise<SeatMapSnapshot> {
  const res = await fetch(`/api/showtimes/${encodeURIComponent(showtimeId)}/locks`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-cinema-session': sessionId,
    },
    body: JSON.stringify({ seatIds }),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data?.error || 'Could not hold selected seats.');
  }
  return data as SeatMapSnapshot;
}

export async function releaseSeatLocks(
  showtimeId: string,
  sessionId: string,
  seatIds?: string[]
): Promise<SeatMapSnapshot> {
  const res = await fetch(`/api/showtimes/${encodeURIComponent(showtimeId)}/locks`, {
    method: 'DELETE',
    headers: {
      'Content-Type': 'application/json',
      'x-cinema-session': sessionId,
    },
    body: JSON.stringify(seatIds ? { seatIds } : {}),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data?.error || 'Could not release seat holds.');
  }
  return data as SeatMapSnapshot;
}

export async function submitBooking(params: {
  showtimeId: string;
  seatIds: string[];
  customerName: string;
  customerEmail: string;
  sessionId: string;
}): Promise<{ booking: BookingRecord; snapshot: SeatMapSnapshot }> {
  const res = await fetch('/api/bookings', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-cinema-session': params.sessionId,
    },
    body: JSON.stringify({
      showtimeId: params.showtimeId,
      seatIds: params.seatIds,
      customerName: params.customerName,
      customerEmail: params.customerEmail,
    }),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data?.error || 'Booking confirmation failed.');
  }
  return data as { booking: BookingRecord; snapshot: SeatMapSnapshot };
}
