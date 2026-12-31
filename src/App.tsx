import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Check, Eye, Plus, X } from 'lucide-react';
import type { BookingRecord, SeatMapSnapshot } from '../server/store/cinemaStore';
import {
  fetchSeatSnapshot,
  fetchShowtimesCatalog,
  getClientSessionId,
  releaseSeatLocks,
  submitBooking,
  syncSeatLocks,
} from './api/cinemaApi';
import { BookingHUD } from './components/BookingHUD';
import { CheckoutModal } from './components/CheckoutModal';
import { RoomLoaderOverlay } from './components/RoomLoaderOverlay';
import { SeatMap2D } from './components/SeatMap2D';
import { ShowtimeDrawer } from './components/ShowtimeDrawer';
import type { CameraMode, SectionFocus } from './scene/CameraRig';
import { CinemaCanvas } from './scene/CinemaCanvas';
import {
  HALL_THEMES,
  MOVIES,
  SEAT_BY_ID,
  SHOWTIMES,
  THEATRE_SEATS,
  TIER_SPECS,
  type HallThemeId,
  type MovieInfo,
  type SeatDefinition,
  type ShowtimeInfo,
} from './shared/theatreConfig';

const MAX_SEATS = 8;

export default function App() {
  const sessionId = useMemo(() => getClientSessionId(), []);

  // Catalog & active screening
  const [movies, setMovies] = useState<MovieInfo[]>(MOVIES);
  const [showtimes, setShowtimes] = useState<ShowtimeInfo[]>(SHOWTIMES);
  const [activeShowtimeId, setActiveShowtimeId] = useState<string>(SHOWTIMES[0].id);
  const [showtimeDrawerOpen, setShowtimeDrawerOpen] = useState(false);

  // Live seat availability from Express backend
  const [bookedSeats, setBookedSeats] = useState<string[]>([]);
  const [lockedByOthers, setLockedByOthers] = useState<string[]>([]);
  const [selectedSeatIds, setSelectedSeatIds] = useState<string[]>([]);
  const [lockExpiresAt, setLockExpiresAt] = useState<string | null>(null);
  const [holdSecondsLeft, setHoldSecondsLeft] = useState<number | null>(null);

  // 3D vs 2D booking view & camera state
  const [viewMode, setViewMode] = useState<'3d' | '2d'>('3d');
  const [hallTheme, setHallTheme] = useState<HallThemeId>('imax');
  const [colorMode, setColorMode] = useState<'realistic' | 'tiers'>('realistic');
  const [cameraMode, setCameraMode] = useState<CameraMode>('orbit');
  const [sectionFocus, setSectionFocus] = useState<SectionFocus>('overview');
  const [transitionNonce, setTransitionNonce] = useState(0);
  const [povSeatId, setPovSeatId] = useState<string>('G10');
  const [povYawDeg, setPovYawDeg] = useState<number>(0);
  const [houseLights, setHouseLights] = useState<'dim' | 'bright'>('dim');
  const [trailerPlaying, setTrailerPlaying] = useState(true);
  const [hudCollapsed, setHudCollapsed] = useState(false);

  // Hover tooltip state
  const [hoveredSeat, setHoveredSeat] = useState<SeatDefinition | null>(null);
  const [tooltipPos, setTooltipPos] = useState<{ x: number; y: number } | null>(null);

  // Smooth 3D auditorium loader state (shown on initial load & every 3D room switch)
  const [roomLoaderVisible, setRoomLoaderVisible] = useState(true);
  const [roomLoaderTheme, setRoomLoaderTheme] = useState<HallThemeId>('imax');
  const [roomLoaderProgress, setRoomLoaderProgress] = useState(32);
  const [roomLoadToken, setRoomLoadToken] = useState(0);
  const activeLoadKeyRef = useRef('imax:0');
  const loaderTimersRef = useRef<number[]>([]);

  // Checkout & notification state
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [submittingBooking, setSubmittingBooking] = useState(false);
  const [bookingError, setBookingError] = useState<string | null>(null);
  const [confirmedBooking, setConfirmedBooking] = useState<BookingRecord | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const clearLoaderTimers = useCallback(() => {
    for (const id of loaderTimersRef.current) {
      window.clearTimeout(id);
    }
    loaderTimersRef.current = [];
  }, []);

  const finishRoomLoader = useCallback(() => {
    clearLoaderTimers();
    setRoomLoaderProgress(100);
    const hideId = window.setTimeout(() => {
      setRoomLoaderVisible(false);
    }, 180);
    loaderTimersRef.current.push(hideId);
  }, [clearLoaderTimers]);

  const handleRoomReady = useCallback(
    (readyKey: string) => {
      if (readyKey !== activeLoadKeyRef.current) return;
      finishRoomLoader();
    },
    [finishRoomLoader]
  );

  // Smoothly transition into a 3D auditorium room: paint loader first, then commit WebGL room swap
  const transitionTo3DRoom = useCallback(
    (
      nextTheme: HallThemeId,
      options?: {
        cameraMode?: CameraMode;
        sectionFocus?: SectionFocus;
        povSeatId?: string;
      }
    ) => {
      clearLoaderTimers();
      setHoveredSeat(null);
      setRoomLoaderTheme(nextTheme);
      setRoomLoaderProgress(26);
      setRoomLoaderVisible(true);

      // Let the browser paint the loader cleanly BEFORE mounting/updating WebGL state
      const step1 = window.setTimeout(() => {
        setRoomLoaderProgress(68);
        setHallTheme(nextTheme);
        setViewMode('3d');
        if (options?.cameraMode) setCameraMode(options.cameraMode);
        if (options?.sectionFocus) setSectionFocus(options.sectionFocus);
        if (options?.povSeatId) {
          setPovSeatId(options.povSeatId);
          setPovYawDeg(0);
        }
        setTransitionNonce((n) => n + 1);
        setRoomLoadToken((prev) => {
          const next = prev + 1;
          activeLoadKeyRef.current = `${nextTheme}:${next}`;
          return next;
        });

        // Safety fallback in case WebGL context is throttled in a background tab
        const fallback = window.setTimeout(() => {
          finishRoomLoader();
        }, 1200);
        loaderTimersRef.current.push(fallback);
      }, 45);

      loaderTimersRef.current.push(step1);
    },
    [clearLoaderTimers, finishRoomLoader]
  );

  // Safety fallback for initial page load
  useEffect(() => {
    const t1 = window.setTimeout(() => setRoomLoaderProgress((p) => (p < 70 ? 70 : p)), 120);
    const t2 = window.setTimeout(() => finishRoomLoader(), 1400);
    loaderTimersRef.current.push(t1, t2);
    return () => clearLoaderTimers();
  }, [finishRoomLoader, clearLoaderTimers]);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null);
    }, 3400);
  }, []);

  // Sync catalog from server lazily when opening Showtimes drawer (bundled catalog renders immediately)
  const catalogSyncedRef = useRef(false);
  useEffect(() => {
    if (!showtimeDrawerOpen || catalogSyncedRef.current) return;
    catalogSyncedRef.current = true;
    let active = true;
    fetchShowtimesCatalog().then((data) => {
      if (!active) return;
      if (data.movies.length > 0) setMovies(data.movies);
      if (data.showtimes.length > 0) setShowtimes(data.showtimes);
    });
    return () => {
      active = false;
    };
  }, [showtimeDrawerOpen]);

  const applySnapshot = useCallback((snap: SeatMapSnapshot) => {
    setBookedSeats(snap.bookedSeats);
    setLockedByOthers(snap.lockedByOthers);
    setSelectedSeatIds(snap.lockedByMe);
    setLockExpiresAt(snap.myLockExpiresAt);
  }, []);

  // Load & gently refresh seat availability for active showtime (pauses when tab is hidden)
  useEffect(() => {
    let cancelled = false;
    const load = async (force = false) => {
      if (!force && typeof document !== 'undefined' && document.visibilityState !== 'visible') {
        return;
      }
      try {
        const snap = await fetchSeatSnapshot(activeShowtimeId, sessionId);
        if (!cancelled) applySnapshot(snap);
      } catch {
        // Retain current state on transient failure
      }
    };
    void load(true);
    const interval = window.setInterval(() => {
      void load(false);
    }, 60000);
    return () => {
      cancelled = true;
      window.clearInterval(interval);
    };
  }, [activeShowtimeId, sessionId, applySnapshot]);

  // Live countdown timer for temporary seat holds
  useEffect(() => {
    if (!lockExpiresAt || selectedSeatIds.length === 0) {
      setHoldSecondsLeft(null);
      return;
    }

    const tick = () => {
      const diffSec = Math.ceil((new Date(lockExpiresAt).getTime() - Date.now()) / 1000);
      if (diffSec <= 0) {
        setHoldSecondsLeft(0);
        setSelectedSeatIds([]);
        setLockExpiresAt(null);
        showToast('Your temporary seat hold expired.');
        fetchSeatSnapshot(activeShowtimeId, sessionId).then(applySnapshot).catch(() => {});
      } else {
        setHoldSecondsLeft(diffSec);
      }
    };

    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, [lockExpiresAt, selectedSeatIds.length, activeShowtimeId, sessionId, applySnapshot, showToast]);

  // Keyboard shortcuts: Esc exits POV/modals, R resets camera, T toggles Top View, H toggles HUD
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable)
      ) {
        return;
      }

      if (e.key === 'Escape') {
        if (checkoutOpen) {
          setCheckoutOpen(false);
        } else if (showtimeDrawerOpen) {
          setShowtimeDrawerOpen(false);
        } else if (viewMode === '3d' && cameraMode === 'pov') {
          setCameraMode('orbit');
          setTransitionNonce((n) => n + 1);
        }
      } else if (e.key === 'r' || e.key === 'R') {
        setViewMode('3d');
        setCameraMode('orbit');
        setSectionFocus('overview');
        setTransitionNonce((n) => n + 1);
      } else if (e.key === 't' || e.key === 'T') {
        setViewMode('3d');
        setCameraMode((prev) => (prev === 'top' ? 'orbit' : 'top'));
        setTransitionNonce((n) => n + 1);
      } else if (e.key === 'h' || e.key === 'H') {
        setHudCollapsed((prev) => !prev);
      } else if ((e.key === 'p' || e.key === 'P') && viewMode === '3d') {
        const targetId =
          hoveredSeat?.id ?? selectedSeatIds[selectedSeatIds.length - 1] ?? povSeatId;
        if (targetId) {
          setPovSeatId(targetId);
          setPovYawDeg(0);
          setCameraMode('pov');
          setTransitionNonce((n) => n + 1);
          setHoveredSeat(null);
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [viewMode, cameraMode, checkoutOpen, showtimeDrawerOpen, hoveredSeat, selectedSeatIds, povSeatId]);

  const activeShowtime = useMemo(
    () => showtimes.find((s) => s.id === activeShowtimeId) ?? showtimes[0],
    [showtimes, activeShowtimeId]
  );

  const activeMovie = useMemo(
    () => movies.find((m) => m.id === activeShowtime.movieId) ?? movies[0],
    [movies, activeShowtime]
  );

  const bookedSet = useMemo(() => new Set(bookedSeats), [bookedSeats]);
  const lockedOthersSet = useMemo(() => new Set(lockedByOthers), [lockedByOthers]);
  const selectedSet = useMemo(() => new Set(selectedSeatIds), [selectedSeatIds]);

  const selectedSeats = useMemo(
    () =>
      selectedSeatIds
        .map((id) => SEAT_BY_ID.get(id))
        .filter((s): s is SeatDefinition => Boolean(s)),
    [selectedSeatIds]
  );

  const povSeat = useMemo(
    () => SEAT_BY_ID.get(povSeatId) ?? SEAT_BY_ID.get('G10') ?? THEATRE_SEATS[0],
    [povSeatId]
  );

  const availableCount =
    THEATRE_SEATS.length - bookedSet.size - lockedOthersSet.size;

  const persistSelection = useCallback(
    async (nextIds: string[]) => {
      setSelectedSeatIds(nextIds);
      try {
        const snap =
          nextIds.length === 0
            ? await releaseSeatLocks(activeShowtimeId, sessionId)
            : await syncSeatLocks(activeShowtimeId, nextIds, sessionId);
        applySnapshot(snap);
      } catch (err) {
        showToast(
          err instanceof Error ? err.message : 'Unable to lock selected seat.'
        );
        const snap = await fetchSeatSnapshot(activeShowtimeId, sessionId).catch(
          () => null
        );
        if (snap) applySnapshot(snap);
      }
    },
    [activeShowtimeId, sessionId, applySnapshot, showToast]
  );

  // Clicking a seat toggles selection cleanly without auto-jumping into POV
  const handleSelectSeat = useCallback(
    (seat: SeatDefinition) => {
      if (bookedSet.has(seat.id) || lockedOthersSet.has(seat.id)) {
        setPovSeatId(seat.id);
        showToast(`Seat ${seat.id} is already reserved — click POV 180° to inspect its view.`);
        return;
      }

      setPovSeatId(seat.id);
      if (selectedSet.has(seat.id)) {
        const nextIds = selectedSeatIds.filter((id) => id !== seat.id);
        void persistSelection(nextIds);
      } else {
        if (selectedSeatIds.length >= MAX_SEATS) {
          showToast(`Maximum ${MAX_SEATS} seats can be held per booking.`);
          return;
        }
        const nextIds = [...selectedSeatIds, seat.id];
        void persistSelection(nextIds);
      }
    },
    [bookedSet, lockedOthersSet, selectedSet, selectedSeatIds, persistSelection, showToast]
  );

  const lastHoverRef = useRef<{ id: string | null; x: number; y: number }>({
    id: null,
    x: 0,
    y: 0,
  });
  const hoverLeaveTimerRef = useRef<number | null>(null);
  const pointerOverCardRef = useRef(false);

  const clearHoverLeaveTimer = useCallback(() => {
    if (hoverLeaveTimerRef.current !== null) {
      window.clearTimeout(hoverLeaveTimerRef.current);
      hoverLeaveTimerRef.current = null;
    }
  }, []);

  useEffect(() => () => clearHoverLeaveTimer(), [clearHoverLeaveTimer]);

  const handleHoverSeat = useCallback(
    (seat: SeatDefinition | null, pos: { x: number; y: number } | null) => {
      if (!seat || !pos) {
        clearHoverLeaveTimer();
        hoverLeaveTimerRef.current = window.setTimeout(() => {
          if (pointerOverCardRef.current) return;
          lastHoverRef.current = { id: null, x: 0, y: 0 };
          setHoveredSeat(null);
          setTooltipPos(null);
        }, 220);
        return;
      }

      clearHoverLeaveTimer();
      const prev = lastHoverRef.current;

      if (
        prev.id === seat.id &&
        Math.abs(prev.x - pos.x) < 12 &&
        Math.abs(prev.y - pos.y) < 12
      ) {
        return;
      }

      lastHoverRef.current = { id: seat.id, x: pos.x, y: pos.y };
      setHoveredSeat(seat);
      setTooltipPos(pos);
    },
    [clearHoverLeaveTimer]
  );

  const handleChangeCameraMode = useCallback(
    (mode: CameraMode) => {
      if (mode === 'pov') {
        const preferred =
          selectedSeats[selectedSeats.length - 1]?.id ?? povSeatId ?? 'G10';
        setPovSeatId(preferred);
        setPovYawDeg(0);
      }
      setViewMode('3d');
      setCameraMode(mode);
      setTransitionNonce((n) => n + 1);
    },
    [selectedSeats, povSeatId]
  );

  const handleJumpSection = useCallback((section: SectionFocus) => {
    setViewMode('3d');
    setCameraMode('orbit');
    setSectionFocus(section);
    setTransitionNonce((n) => n + 1);
  }, []);

  const handleResetCamera = useCallback(() => {
    setViewMode('3d');
    setCameraMode('orbit');
    setSectionFocus('overview');
    setTransitionNonce((n) => n + 1);
  }, []);

  const handlePreviewSeatPov = useCallback(
    (seat: SeatDefinition) => {
      if (viewMode === '2d') {
        transitionTo3DRoom(hallTheme, {
          cameraMode: 'pov',
          povSeatId: seat.id,
        });
        return;
      }
      setPovSeatId(seat.id);
      setPovYawDeg(0);
      setViewMode('3d');
      setCameraMode('pov');
      setTransitionNonce((n) => n + 1);
    },
    [viewMode, hallTheme, transitionTo3DRoom]
  );

  const handleStepPovSeat = useCallback(
    (delta: -1 | 1) => {
      const idx = THEATRE_SEATS.findIndex((s) => s.id === povSeat.id);
      if (idx === -1) return;
      const nextIdx = (idx + delta + THEATRE_SEATS.length) % THEATRE_SEATS.length;
      setPovSeatId(THEATRE_SEATS[nextIdx].id);
      setPovYawDeg(0);
      setTransitionNonce((n) => n + 1);
    },
    [povSeat.id]
  );

  const handleSelectShowtime = useCallback(
    (showtimeId: string) => {
      setActiveShowtimeId(showtimeId);
      setConfirmedBooking(null);
      setBookingError(null);
      const found = showtimes.find((s) => s.id === showtimeId);
      if (found?.hallTheme && (found.hallTheme !== hallTheme || viewMode === '3d')) {
        const nextFocus: SectionFocus =
          found.hallTheme === 'atmos'
            ? 'stage'
            : found.hallTheme === 'velvet'
              ? 'front'
              : 'overview';
        if (viewMode === '3d' && found.hallTheme !== hallTheme) {
          transitionTo3DRoom(found.hallTheme, {
            cameraMode: 'orbit',
            sectionFocus: nextFocus,
          });
        } else {
          setHallTheme(found.hallTheme);
        }
      }
    },
    [showtimes, hallTheme, viewMode, transitionTo3DRoom]
  );

  const handleSwitchMovieQuick = useCallback(
    (movieId: string) => {
      const firstShow = showtimes.find((s) => s.movieId === movieId);
      if (!firstShow) return;
      handleSelectShowtime(firstShow.id);
    },
    [showtimes, handleSelectShowtime]
  );

  const handleConfirmBooking = useCallback(
    async (customerName: string, customerEmail: string) => {
      setSubmittingBooking(true);
      setBookingError(null);
      try {
        const res = await submitBooking({
          showtimeId: activeShowtimeId,
          seatIds: selectedSeatIds,
          customerName,
          customerEmail,
          sessionId,
        });
        setConfirmedBooking(res.booking);
        applySnapshot(res.snapshot);
      } catch (err) {
        setBookingError(
          err instanceof Error ? err.message : 'Unable to finalize booking.'
        );
      } finally {
        setSubmittingBooking(false);
      }
    },
    [activeShowtimeId, selectedSeatIds, sessionId, applySnapshot]
  );

  const clampedTooltip = useMemo(() => {
    if (viewMode !== '3d' || !hoveredSeat || !tooltipPos || cameraMode === 'pov') return null;
    const vw = typeof window !== 'undefined' ? window.innerWidth : 1440;
    const vh = typeof window !== 'undefined' ? window.innerHeight : 900;
    const x = Math.max(126, Math.min(vw - 126, tooltipPos.x));
    const placeBelow = tooltipPos.y < 215;
    const y = placeBelow
      ? Math.min(vh - 210, Math.max(72, tooltipPos.y + 20))
      : Math.max(195, Math.min(vh - 155, tooltipPos.y - 14));
    return { x, y, placeBelow };
  }, [viewMode, hoveredSeat, tooltipPos, cameraMode]);

  const hoveredStatusText = useMemo(() => {
    if (!hoveredSeat) return '';
    if (bookedSet.has(hoveredSeat.id)) return 'Booked · Reserved';
    if (lockedOthersSet.has(hoveredSeat.id)) return 'Held by another guest';
    if (selectedSet.has(hoveredSeat.id)) return 'Selected for booking';
    return 'Available';
  }, [hoveredSeat, bookedSet, lockedOthersSet, selectedSet]);

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-[#07070b] select-none">
      {/* === 3D CINEMA VIEWPORT OR 2D SEAT MAP === */}
      {viewMode === '3d' ? (
        <CinemaCanvas
          hallTheme={hallTheme}
          colorMode={colorMode}
          movie={activeMovie}
          houseLights={houseLights}
          trailerPlaying={trailerPlaying}
          cameraMode={cameraMode}
          sectionFocus={sectionFocus}
          transitionNonce={transitionNonce}
          roomLoadKey={`${hallTheme}:${roomLoadToken}`}
          onRoomReady={handleRoomReady}
          bookedSet={bookedSet}
          lockedOthersSet={lockedOthersSet}
          selectedSet={selectedSet}
          hoveredSeatId={hoveredSeat?.id ?? null}
          povSeat={cameraMode === 'pov' ? povSeat : null}
          povYawDeg={povYawDeg}
          onPovYawChange={setPovYawDeg}
          onHoverSeat={handleHoverSeat}
          onSelectSeat={handleSelectSeat}
        />
      ) : (
        <SeatMap2D
          hallTheme={hallTheme}
          movie={activeMovie}
          showtime={activeShowtime}
          bookedSet={bookedSet}
          lockedOthersSet={lockedOthersSet}
          selectedSet={selectedSet}
          onSelectSeat={handleSelectSeat}
          onPreviewSeatIn3D={handlePreviewSeatPov}
        />
      )}

      {/* === SMOOTH 3D AUDITORIUM ROOM LOADER === */}
      <RoomLoaderOverlay
        visible={roomLoaderVisible}
        themeId={roomLoaderTheme}
        movieTitle={activeMovie.title}
        progress={roomLoaderProgress}
      />

      {/* === TOP BAR (3-ZONE CONTRACT) === */}
      <header className="fixed top-0 inset-x-0 z-20 h-14 px-4 md:px-7 bg-[#09090d]/94 border-b border-white/10 flex items-center justify-between gap-6">
        {/* Zone 1: Brand Wordmark */}
        <a
          href="#top"
          onClick={(e) => {
            e.preventDefault();
            handleResetCamera();
          }}
          className="font-display text-2xl font-semibold tracking-tight text-[#f8f5ef] whitespace-nowrap shrink-0"
        >
          Lumière
        </a>

        {/* Zone 2: Clean Single-Line Film & Showtime Links */}
        <nav
          aria-label="Now Showing"
          className="hidden md:flex items-center gap-6 text-xs font-medium"
        >
          {movies.map((m) => {
            const isActive = m.id === activeMovie.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => handleSwitchMovieQuick(m.id)}
                className={`py-1 transition-colors whitespace-nowrap shrink-0 border-b ${
                  isActive
                    ? 'text-[#f8f5ef] border-[#d8a147]'
                    : 'text-[#9e998f] border-transparent hover:text-[#f4f1ea]'
                }`}
              >
                {m.title}
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => setShowtimeDrawerOpen(true)}
            className="py-1 text-[#d8a147] hover:text-[#f0c06c] transition-colors whitespace-nowrap shrink-0 border-b border-transparent"
          >
            {activeShowtime.startTime} · All Showtimes
          </button>
        </nav>

        {/* Zone 3: Single Primary Action */}
        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={() => {
              if (selectedSeats.length > 0) {
                setConfirmedBooking(null);
                setBookingError(null);
                setCheckoutOpen(true);
              } else {
                setShowtimeDrawerOpen(true);
              }
            }}
            className="px-4 py-2 rounded-lg text-xs font-semibold bg-[#d8a147] text-[#09090d] hover:bg-[#e7b45c] transition-colors whitespace-nowrap shrink-0"
          >
            {selectedSeats.length > 0
              ? `Checkout (${selectedSeats.length})`
              : 'Showtimes'}
          </button>
        </div>
      </header>

      {/* Screening Context Line (Top-Left in 3D Orbit/Top modes) */}
      {viewMode === '3d' && cameraMode !== 'pov' && (
        <div className="fixed top-[64px] left-4 md:left-7 z-10 pointer-events-none">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#c5c0b5]">
            <span className="font-semibold text-[#f6f3ec]">{activeMovie.title}</span>
            <span className="text-white/30" aria-hidden="true">·</span>
            <span>{HALL_THEMES[hallTheme].name}</span>
            <span className="text-white/30" aria-hidden="true">·</span>
            <span className="font-mono-tabular">{activeShowtime.startTime}</span>
            <span className="text-white/30" aria-hidden="true">·</span>
            <span className="font-mono-tabular text-[#9e998f]">
              {availableCount} open
            </span>
          </div>
        </div>
      )}

      {/* === INTERACTIVE 3D HOVERED SEAT CARD & QUICK OPTIONS === */}
      {hoveredSeat && clampedTooltip && (
        <div
          className={`fixed z-30 pointer-events-auto -translate-x-1/2 ${
            clampedTooltip.placeBelow ? '' : '-translate-y-full'
          }`}
          style={{ left: clampedTooltip.x, top: clampedTooltip.y }}
          onMouseEnter={() => {
            pointerOverCardRef.current = true;
            clearHoverLeaveTimer();
          }}
          onMouseLeave={() => {
            pointerOverCardRef.current = false;
            lastHoverRef.current = { id: null, x: 0, y: 0 };
            setHoveredSeat(null);
            setTooltipPos(null);
          }}
        >
          <div className="bg-[#0d0e15]/96 border border-white/18 rounded-xl px-3.5 py-2.5 shadow-2xl w-[238px]">
            <div className="flex items-baseline justify-between gap-2">
              <span className="font-mono-tabular text-sm font-semibold text-[#f8f5ef]">
                Seat {hoveredSeat.id}
              </span>
              <span className="font-mono-tabular text-xs font-semibold text-[#e6b35c]">
                ${hoveredSeat.price.toFixed(2)}
              </span>
            </div>

            <div className="text-xs text-[#c2bdb3] mt-0.5">
              Row {hoveredSeat.row} · {TIER_SPECS[hoveredSeat.tier].shortLabel}
            </div>

            <div className="text-[11px] text-[#9b968c] font-mono-tabular mt-1">
              {hoveredSeat.sightlineRating} · {hoveredSeat.distanceToScreen}m · {hoveredSeat.horizontalAngleDeg}°
            </div>

            <div
              className={`text-[11px] font-medium mt-1.5 ${
                bookedSet.has(hoveredSeat.id)
                  ? 'text-[#9e998f]'
                  : lockedOthersSet.has(hoveredSeat.id)
                    ? 'text-amber-300'
                    : selectedSet.has(hoveredSeat.id)
                      ? 'text-emerald-300'
                      : 'text-[#e5e0d5]'
              }`}
            >
              {hoveredStatusText}
            </div>

            {/* Interactive Seat Hover Options (Select / Deselect + 180° Seat POV) */}
            <div className="flex items-center gap-1.5 mt-2 pt-2 border-t border-white/10">
              {!bookedSet.has(hoveredSeat.id) && !lockedOthersSet.has(hoveredSeat.id) && (
                <button
                  type="button"
                  onClick={() => handleSelectSeat(hoveredSeat)}
                  className={`flex-1 inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-md text-[11px] font-semibold transition-colors whitespace-nowrap ${
                    selectedSet.has(hoveredSeat.id)
                      ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/35 hover:bg-emerald-500/30'
                      : 'bg-[#d8a147] text-[#09090d] hover:bg-[#e7b45c]'
                  }`}
                >
                  {selectedSet.has(hoveredSeat.id) ? (
                    <>
                      <Check className="w-3 h-3" />
                      <span>Selected</span>
                    </>
                  ) : (
                    <>
                      <Plus className="w-3 h-3" />
                      <span>Select</span>
                    </>
                  )}
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  pointerOverCardRef.current = false;
                  setHoveredSeat(null);
                  setTooltipPos(null);
                  handlePreviewSeatPov(hoveredSeat);
                }}
                className="flex-1 inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-md text-[11px] font-medium bg-white/10 text-[#f4f1ea] hover:bg-white/18 transition-colors whitespace-nowrap"
              >
                <Eye className="w-3 h-3 text-[#e6b35c]" />
                <span>180° POV</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  pointerOverCardRef.current = false;
                  setHoveredSeat(null);
                  setTooltipPos(null);
                }}
                aria-label="Dismiss seat card"
                className="p-1.5 rounded-md text-[#8f8a80] hover:text-white hover:bg-white/10 transition-colors shrink-0"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Transient Feedback Toast */}
      {toastMessage && (
        <div className="fixed top-[66px] right-4 md:right-6 z-30 bg-[#14141d]/96 border border-white/15 rounded-lg px-4 py-2.5 text-xs text-[#f4f1ea] shadow-xl max-w-xs">
          {toastMessage}
        </div>
      )}

      {/* === UNIFIED COLLAPSIBLE BOTTOM HUD & 180° POV OVERLAY === */}
      <BookingHUD
        viewMode={viewMode}
        onChangeViewMode={(next) => {
          if (next === '3d' && viewMode === '2d') {
            transitionTo3DRoom(hallTheme, { cameraMode: 'orbit' });
          } else {
            setViewMode(next);
            setHoveredSeat(null);
          }
        }}
        collapsed={hudCollapsed}
        onToggleCollapse={() => setHudCollapsed((c) => !c)}
        hallTheme={hallTheme}
        onChangeHallTheme={(next) => {
          const nextFocus: SectionFocus =
            next === 'atmos' ? 'stage' : next === 'velvet' ? 'front' : 'overview';
          if (next === hallTheme && viewMode === '3d') {
            setCameraMode('orbit');
            setSectionFocus(nextFocus);
            setTransitionNonce((n) => n + 1);
            return;
          }
          transitionTo3DRoom(next, {
            cameraMode: 'orbit',
            sectionFocus: nextFocus,
          });
        }}
        colorMode={colorMode}
        onToggleColorMode={() =>
          setColorMode((prev) => (prev === 'realistic' ? 'tiers' : 'realistic'))
        }
        cameraMode={cameraMode}
        sectionFocus={sectionFocus}
        onChangeCameraMode={handleChangeCameraMode}
        onJumpSection={handleJumpSection}
        onResetCamera={handleResetCamera}
        houseLights={houseLights}
        onToggleHouseLights={() =>
          setHouseLights((prev) => (prev === 'dim' ? 'bright' : 'dim'))
        }
        trailerPlaying={trailerPlaying}
        onToggleTrailer={() => setTrailerPlaying((p) => !p)}
        selectedSeats={selectedSeats}
        povSeat={povSeat}
        povYawDeg={povYawDeg}
        onPovYawChange={setPovYawDeg}
        onPreviewSeatPov={handlePreviewSeatPov}
        onRemoveSeat={(seatId) => {
          const next = selectedSeatIds.filter((id) => id !== seatId);
          void persistSelection(next);
        }}
        onClearSeats={() => void persistSelection([])}
        onOpenCheckout={() => {
          setConfirmedBooking(null);
          setBookingError(null);
          setCheckoutOpen(true);
        }}
        holdSecondsLeft={holdSecondsLeft}
        onStepPovSeat={handleStepPovSeat}
        onTogglePovSeatSelection={() => handleSelectSeat(povSeat)}
        isPovSeatSelected={selectedSet.has(povSeat.id)}
        isPovSeatUnavailable={bookedSet.has(povSeat.id) || lockedOthersSet.has(povSeat.id)}
      />

      {/* === MOVIE & SHOWTIME SELECTOR DRAWER === */}
      <ShowtimeDrawer
        open={showtimeDrawerOpen}
        movies={movies}
        showtimes={showtimes}
        activeShowtimeId={activeShowtimeId}
        onSelectShowtime={handleSelectShowtime}
        onClose={() => setShowtimeDrawerOpen(false)}
      />

      {/* === CHECKOUT & DIGITAL TICKET MODAL === */}
      <CheckoutModal
        open={checkoutOpen}
        movie={activeMovie}
        showtime={activeShowtime}
        selectedSeats={selectedSeats}
        holdSecondsLeft={holdSecondsLeft}
        confirmedBooking={confirmedBooking}
        submitting={submittingBooking}
        errorMessage={bookingError}
        onConfirm={handleConfirmBooking}
        onPreviewSeat={handlePreviewSeatPov}
        onClose={() => setCheckoutOpen(false)}
      />
    </div>
  );
}
