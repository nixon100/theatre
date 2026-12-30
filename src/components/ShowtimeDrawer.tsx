import { useState } from 'react';
import { Clock, Film, X } from 'lucide-react';
import type { MovieInfo, ShowtimeInfo } from '../shared/theatreConfig';

interface ShowtimeDrawerProps {
  open: boolean;
  movies: MovieInfo[];
  showtimes: ShowtimeInfo[];
  activeShowtimeId: string;
  onSelectShowtime: (showtimeId: string) => void;
  onClose: () => void;
}

export function ShowtimeDrawer({
  open,
  movies,
  showtimes,
  activeShowtimeId,
  onSelectShowtime,
  onClose,
}: ShowtimeDrawerProps) {
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Select film and showtime"
    >
      <div className="w-full max-w-3xl bg-[#0e0e14] border border-white/12 rounded-xl overflow-hidden shadow-2xl">
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/10">
          <div>
            <h2 className="font-display text-2xl font-semibold text-[#f6f3ec] tracking-tight">
              Tonight&apos;s Screenings
            </h2>
            <p className="text-xs text-[#9b968c] mt-0.5">
              Hall 1 · Grand Lumière IMAX · Switching showtime updates live 3D seat availability
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close showtime selector"
            className="p-2 rounded-lg text-[#9b968c] hover:text-white hover:bg-white/8 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5 max-h-[75vh] overflow-y-auto">
          {movies.map((movie) => {
            const movieShows = showtimes.filter((s) => s.movieId === movie.id);
            const hasActiveShow = movieShows.some((s) => s.id === activeShowtimeId);

            return (
              <div
                key={movie.id}
                className={`grid grid-cols-1 md:grid-cols-[220px_1fr] gap-5 p-4 rounded-xl border transition-colors ${
                  hasActiveShow
                    ? 'bg-[#16151e] border-[#d8a147]/45'
                    : 'bg-[#12121a] border-white/8 hover:border-white/16'
                }`}
              >
                <div className="relative aspect-video md:aspect-[16/10] w-full rounded-lg overflow-hidden bg-[#181622]">
                  {!failedImages[movie.id] ? (
                    <img
                      src={movie.stillUrl}
                      alt={`${movie.title} film still`}
                      referrerPolicy="no-referrer"
                      onError={() =>
                        setFailedImages((prev) => ({ ...prev, [movie.id]: true }))
                      }
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-[#1d192a] to-[#0e0c14] text-[#c89a45] p-3 text-center">
                      <Film className="w-6 h-6 mb-1.5" />
                      <span className="font-display text-base font-medium text-[#f4f1ea]">
                        {movie.title}
                      </span>
                    </div>
                  )}
                </div>

                <div className="flex flex-col justify-between gap-3">
                  <div>
                    <div className="flex items-baseline justify-between gap-3">
                      <h3 className="font-display text-2xl font-semibold text-[#f8f5ef]">
                        {movie.title}
                      </h3>
                      <span className="text-xs font-mono-tabular text-[#a9a49b] whitespace-nowrap shrink-0">
                        {movie.rating} · {movie.durationMin}m
                      </span>
                    </div>
                    <p className="text-xs text-[#c7a161] mt-0.5">
                      {movie.genre} · {movie.format} · Dir. {movie.director}
                    </p>
                    <p className="text-sm text-[#b3aea4] mt-2 leading-relaxed">
                      {movie.synopsis}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-white/8">
                    {movieShows.map((show) => {
                      const isCurrent = show.id === activeShowtimeId;
                      return (
                        <button
                          key={show.id}
                          type="button"
                          onClick={() => {
                            onSelectShowtime(show.id);
                            onClose();
                          }}
                          className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                            isCurrent
                              ? 'bg-[#d8a147] text-[#09090d]'
                              : 'bg-white/6 text-[#f4f1ea] hover:bg-white/14'
                          }`}
                        >
                          <Clock className="w-3.5 h-3.5" />
                          <span className="font-mono-tabular font-semibold">
                            {show.startTime}
                          </span>
                          <span className={isCurrent ? 'text-[#2b200d]' : 'text-[#9b968c]'}>
                            {show.format}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
