"use client";

import { create } from "zustand";
import type { TrackDTO } from "@/types";

/**
 * Player store. The Howl instance lives in a module-level variable (outside
 * React's lifecycle) so audio keeps playing when navigating between screens
 * or closing the player sheet.
 */

type HowlLike = {
  play: () => void;
  pause: () => void;
  stop: () => void;
  seek: (seconds?: number) => number;
  duration: () => number;
  playing: () => boolean;
  unload: () => void;
  on: (event: string, fn: (...args: unknown[]) => void) => void;
};

let howl: HowlLike | null = null;
let tickTimer: ReturnType<typeof setInterval> | null = null;

function stopTick() {
  if (tickTimer) {
    clearInterval(tickTimer);
    tickTimer = null;
  }
}

function startTick(get: () => PlayerState, set: (partial: Partial<PlayerState>) => void) {
  stopTick();
  tickTimer = setInterval(() => {
    if (howl) {
      const pos = howl.seek() as number;
      set({ position: pos });
    }
  }, 250);
}

interface PlayerState {
  currentTrack: TrackDTO | null;
  /** When the current track was opened from a playlist, its id; null when
   *  opened from the library. Used by the PlayerSheet "remove from playlist"
   *  action. */
  currentPlaylistId: string | null;
  queue: TrackDTO[];
  queueIndex: number;
  isPlaying: boolean;
  isSheetOpen: boolean;
  position: number;
  duration: number;
  loading: boolean;
  error: string | null;
  /** Monotonic counter bumped whenever tracks or playlists change outside the
   *  currently-mounted screen (e.g. a track deleted from inside the PlayerSheet).
   *  Screens that list tracks / playlists subscribe to it and refetch. */
  refreshNonce: number;

  playTrack: (track: TrackDTO, queue?: TrackDTO[], playlistId?: string | null) => void;
  togglePlay: () => void;
  next: () => void;
  prev: () => void;
  seek: (seconds: number) => void;
  openSheet: () => void;
  closeSheet: () => void;
  setCurrentPlaylistId: (id: string | null) => void;
  bumpRefresh: () => void;
  reset: () => void;
}

function streamUrl(id: string) {
  // Howler.js creates an <audio> element which cannot send custom headers.
  // The /api/tracks/[id]/stream endpoint therefore accepts initData from a
  // ?init=... query parameter as well as the X-Telegram-Init-Data header.
  if (typeof window !== "undefined" && window.Telegram?.WebApp?.initData) {
    return `/api/tracks/${id}/stream?init=${encodeURIComponent(window.Telegram.WebApp.initData)}`;
  }
  return `/api/tracks/${id}/stream`;
}

export const usePlayer = create<PlayerState>((set, get) => {
  // Advance helper that respects the queue.
  const advance = (dir: 1 | -1) => {
    const { queue, queueIndex } = get();
    const nextIndex = queueIndex + dir;
    if (nextIndex < 0 || nextIndex >= queue.length) {
      // Out of range: stop.
      if (howl) howl.stop();
      stopTick();
      set({ isPlaying: false, position: 0 });
      return;
    }
    get().playTrack(queue[nextIndex], queue, get().currentPlaylistId);
  };

  return {
    currentTrack: null,
    currentPlaylistId: null,
    queue: [],
    queueIndex: 0,
    isPlaying: false,
    isSheetOpen: false,
    position: 0,
    duration: 0,
    loading: false,
    error: null,
    refreshNonce: 0,

    playTrack: async (track, queue, playlistId = null) => {
      const q = queue && queue.length > 0 ? queue : [track];
      const idx = Math.max(
        0,
        q.findIndex((t) => t.id === track.id),
      );

      // Tear down previous howl.
      if (howl) {
        try {
          howl.unload();
        } catch {
          /* ignore */
        }
        howl = null;
      }
      stopTick();

      set({
        currentTrack: track,
        currentPlaylistId: playlistId,
        queue: q,
        queueIndex: idx,
        isPlaying: false,
        position: 0,
        duration: track.duration || 0,
        loading: true,
        error: null,
        isSheetOpen: true,
      });

      try {
        const mod = await import("howler");
        const Howl = (mod as unknown as { Howl: new (opts: Record<string, unknown>) => HowlLike }).Howl;
        howl = new Howl({
          src: [streamUrl(track.id)],
          format: ["mp3"],
          html5: true,
          preload: true,
        });

        howl.on("load", () => {
          set({ loading: false, duration: howl?.duration() || track.duration || 0 });
        });
        howl.on("play", () => {
          set({ isPlaying: true, loading: false, error: null });
          startTick(get, set);
        });
        howl.on("pause", () => {
          set({ isPlaying: false });
          stopTick();
        });
        howl.on("end", () => {
          stopTick();
          set({ isPlaying: false, position: 0 });
          // auto-advance to next track
          advance(1);
        });
        howl.on("loaderror", () => {
          set({
            loading: false,
            isPlaying: false,
            error: "Не удалось загрузить аудио",
          });
          stopTick();
        });
        howl.on("playerror", () => {
          set({ loading: false, error: "Ошибка воспроизведения" });
        });

        howl.play();
      } catch (e) {
        console.error("[player] howler init failed", e);
        set({ loading: false, error: "Аудиоплеер недоступен" });
      }
    },

    togglePlay: () => {
      if (!howl) return;
      if (get().isPlaying) {
        howl.pause();
      } else {
        howl.play();
      }
    },

    next: () => advance(1),
    prev: () => advance(-1),

    seek: (seconds) => {
      if (!howl) return;
      howl.seek(seconds);
      set({ position: seconds });
    },

    openSheet: () => set({ isSheetOpen: true }),
    closeSheet: () => set({ isSheetOpen: false }),

    setCurrentPlaylistId: (id) => set({ currentPlaylistId: id }),
    bumpRefresh: () => set((s) => ({ refreshNonce: s.refreshNonce + 1 })),

    reset: () => {
      if (howl) {
        try {
          howl.unload();
        } catch {
          /* ignore */
        }
        howl = null;
      }
      stopTick();
      set({
        currentTrack: null,
        currentPlaylistId: null,
        queue: [],
        queueIndex: 0,
        isPlaying: false,
        isSheetOpen: false,
        position: 0,
        duration: 0,
        loading: false,
        error: null,
      });
    },
  };
});
