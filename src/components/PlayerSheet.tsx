"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ChevronLeft, ListMinus, ListPlus, MoreVertical, Pause, Play, SkipBack, SkipForward, Trash2 } from "lucide-react";
import { gradientForTrack } from "@/lib/cover";
import { formatTime } from "@/lib/audio-meta";
import {
  addTrackToPlaylist,
  deleteTrack,
  fetchPlaylists,
  removeTrackFromPlaylist,
  ApiError,
} from "@/lib/api";
import { usePlayer } from "@/store/player";
import { toast } from "@/store/ui";

export function PlayerSheet() {
  const currentTrack = usePlayer((s) => s.currentTrack);
  const currentPlaylistId = usePlayer((s) => s.currentPlaylistId);
  const isPlaying = usePlayer((s) => s.isPlaying);
  const loading = usePlayer((s) => s.loading);
  const error = usePlayer((s) => s.error);
  const position = usePlayer((s) => s.position);
  const duration = usePlayer((s) => s.duration);
  const togglePlay = usePlayer((s) => s.togglePlay);
  const next = usePlayer((s) => s.next);
  const prev = usePlayer((s) => s.prev);
  const seek = usePlayer((s) => s.seek);
  const closeSheet = usePlayer((s) => s.closeSheet);
  const bumpRefresh = usePlayer((s) => s.bumpRefresh);
  const reset = usePlayer((s) => s.reset);

  const trackRef = useRef<HTMLDivElement>(null);
  const [dragging, setDragging] = useState(false);
  const [dragValue, setDragValue] = useState<number | null>(null);

  // 3-dots menu state.
  const [menuOpen, setMenuOpen] = useState(false);
  // When true, the menu shows a list of playlists to pick from (for "add to playlist").
  const [pickerMode, setPickerMode] = useState(false);
  const [playlists, setPlaylists] = useState<{ id: string; name: string }[]>([]);
  const [pickerLoading, setPickerLoading] = useState(false);
  // Playlist id we're currently adding to (for per-row spinner).
  const [addingId, setAddingId] = useState<string | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const menuButtonRef = useRef<HTMLButtonElement>(null);

  const d = duration || currentTrack?.duration || 0;
  const displayPos = dragValue !== null ? dragValue : position;
  const progress = d > 0 ? Math.min(1, displayPos / d) : 0;

  const seekFromClientX = (clientX: number) => {
    const el = trackRef.current;
    if (!el || d <= 0) return;
    const rect = el.getBoundingClientRect();
    const frac = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    const t = frac * d;
    setDragValue(t);
    seek(t);
  };

  useEffect(() => {
    if (!dragging) return;
    const move = (e: PointerEvent) => seekFromClientX(e.clientX);
    const up = () => {
      setDragging(false);
      setDragValue(null);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    return () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
    };
  }, [dragging, d]);

  // Click-away handler for the 3-dots menu.
  useEffect(() => {
    if (!menuOpen) return;
    const onDown = (e: MouseEvent) => {
      const t = e.target as Node;
      if (
        menuRef.current && !menuRef.current.contains(t) &&
        menuButtonRef.current && !menuButtonRef.current.contains(t)
      ) {
        closeMenu();
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeMenu();
    };
    window.addEventListener("mousedown", onDown);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("mousedown", onDown);
      window.removeEventListener("keydown", onKey);
    };
  }, [menuOpen]);

  if (!currentTrack) return null;

  const closeMenu = () => {
    setMenuOpen(false);
    setPickerMode(false);
    setAddingId(null);
  };

  const closePlayerAndReset = () => {
    closeMenu();
    reset();
  };

  const handleRemoveFromPlaylist = async () => {
    if (!currentPlaylistId || !currentTrack) return;
    const ok = window.confirm(
      `Удалить «${currentTrack.title}» из плейлиста? Трек останется в библиотеке.`,
    );
    if (!ok) {
      closeMenu();
      return;
    }
    try {
      await removeTrackFromPlaylist(currentPlaylistId, currentTrack.id);
      toast.success("Удалено из плейлиста");
      bumpRefresh();
      closePlayerAndReset();
    } catch (e) {
      const msg =
        e instanceof ApiError || e instanceof Error ? e.message : "unknown";
      toast.error(`Не удалось удалить: ${msg}`);
      closeMenu();
    }
  };

  const handleDeleteTrack = async () => {
    if (!currentTrack) return;
    const ok = window.confirm(
      `Удалить «${currentTrack.title}» из библиотеки? Трек пропадёт из всех плейлистов.`,
    );
    if (!ok) {
      closeMenu();
      return;
    }
    try {
      await deleteTrack(currentTrack.id);
      toast.success("Трек удалён из библиотеки");
      bumpRefresh();
      closePlayerAndReset();
    } catch (e) {
      const msg =
        e instanceof ApiError || e instanceof Error ? e.message : "unknown";
      toast.error(`Не удалось удалить: ${msg}`);
      closeMenu();
    }
  };

  // Open the "add to playlist" sub-menu: fetch all playlists, then show them.
  const handleOpenPicker = async () => {
    setPickerMode(true);
    setPickerLoading(true);
    try {
      const { playlists: list, error } = await fetchPlaylists();
      if (error) {
        toast.error("Не удалось загрузить плейлисты");
        closeMenu();
        return;
      }
      setPlaylists(list);
    } catch {
      toast.error("Не удалось загрузить плейлисты");
      closeMenu();
      return;
    } finally {
      setPickerLoading(false);
    }
  };

  // Add the current track to the chosen playlist. Idempotent on the server side,
  // so adding the same track twice is a no-op.
  const handleAddToPlaylist = async (playlistId: string, name: string) => {
    if (!currentTrack) return;
    setAddingId(playlistId);
    try {
      await addTrackToPlaylist(playlistId, currentTrack.id);
      toast.success(`Добавлено в «${name}»`);
      bumpRefresh();
      closeMenu();
    } catch (e) {
      const msg =
        e instanceof ApiError || e instanceof Error ? e.message : "unknown";
      toast.error(`Не удалось добавить: ${msg}`);
    } finally {
      setAddingId(null);
    }
  };

  return (
    <motion.div className="fixed inset-0 z-50" style={{ touchAction: "none" }}>
      {/* backdrop */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={closeSheet}
        className="absolute inset-0"
        style={{ background: "rgba(0,0,0,0.5)" }}
      />

      {/* sheet */}
      <motion.div
        initial={{ y: "100%" }}
        animate={{ y: 0 }}
        exit={{ y: "100%" }}
        transition={{ type: "spring", damping: 30, stiffness: 300 }}
        className="absolute inset-x-0 bottom-0 flex max-h-[92dvh] flex-col rounded-t-3xl pb-safe"
        style={{
          background: "rgba(12, 12, 24, 0.92)",
          backdropFilter: "blur(28px)",
          WebkitBackdropFilter: "blur(28px)",
          borderTop: "1px solid rgba(255,255,255,0.08)",
        }}
      >
        {/* top row */}
        <div className="flex items-center justify-between px-4 pt-3">
          <motion.button
            whileTap={{ scale: 0.9 }}
            onClick={closeSheet}
            className="flex h-10 w-10 items-center justify-center rounded-full text-white"
            aria-label="Свернуть"
          >
            <ChevronLeft className="h-7 w-7" />
          </motion.button>
          <div
            className="text-[12px] uppercase tracking-wider"
            style={{ color: "var(--text-muted)" }}
          >
            Сейчас играет
          </div>
          <div className="relative">
            <motion.button
              ref={menuButtonRef}
              whileTap={{ scale: 0.9 }}
              onClick={() => setMenuOpen((v) => !v)}
              className="flex h-10 w-10 items-center justify-center rounded-full text-white"
              aria-label="Ещё"
              aria-haspopup="menu"
              aria-expanded={menuOpen}
            >
              <MoreVertical className="h-6 w-6" />
            </motion.button>

            <AnimatePresence>
              {menuOpen ? (
                <motion.div
                  ref={menuRef}
                  role="menu"
                  initial={{ opacity: 0, scale: 0.92, y: -4 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.92, y: -4 }}
                  transition={{ duration: 0.14, ease: "easeOut" }}
                  className="absolute right-0 top-11 z-10 w-64 max-h-96 overflow-y-auto rounded-xl border border-white/10 shadow-[0_12px_40px_rgba(0,0,0,0.6)]"
                  style={{ background: "rgba(0,0,0,0.92)" }}
                >
                  {pickerMode ? (
                    <>
                      {/* Picker header with back button */}
                      <div className="flex items-center gap-2 border-b border-white/10 px-3 py-2.5">
                        <button
                          onClick={() => setPickerMode(false)}
                          className="flex h-7 w-7 items-center justify-center rounded-full text-white active:bg-white/10"
                          aria-label="Назад"
                        >
                          <ChevronLeft className="h-5 w-5" />
                        </button>
                        <span className="text-[13px] font-semibold text-white">
                          Добавить в плейлист
                        </span>
                      </div>

                      {pickerLoading ? (
                        <div className="flex items-center justify-center px-4 py-6 text-[13px] text-white/60">
                          <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                          <span className="ml-2">Загрузка…</span>
                        </div>
                      ) : playlists.length === 0 ? (
                        <div className="px-4 py-4 text-[13px] text-white/60">
                          Нет плейлистов. Создай первый на экране «Плейлисты».
                        </div>
                      ) : (
                        playlists.map((p) => (
                          <button
                            key={p.id}
                            onClick={() => handleAddToPlaylist(p.id, p.name)}
                            role="menuitem"
                            className="flex w-full items-center gap-3 border-b border-white/5 px-4 py-3 text-left text-[14px] text-white active:bg-white/10 last:border-b-0"
                          >
                            {addingId === p.id ? (
                              <span className="h-4 w-4 shrink-0 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                            ) : (
                              <ListPlus className="h-4 w-4 shrink-0 text-white/60" />
                            )}
                            <span className="truncate">{p.name}</span>
                          </button>
                        ))
                      )}
                    </>
                  ) : (
                    <>
                      {/* Main menu */}
                      <button
                        onClick={handleOpenPicker}
                        role="menuitem"
                        className="flex w-full items-center gap-3 px-4 py-3 text-left text-[14px] text-white active:bg-white/10"
                      >
                        <ListPlus className="h-4 w-4 shrink-0" />
                        Добавить трек в плейлист
                      </button>
                      {currentPlaylistId ? (
                        <button
                          onClick={handleRemoveFromPlaylist}
                          role="menuitem"
                          className="flex w-full items-center gap-3 border-t border-white/5 px-4 py-3 text-left text-[14px] text-white active:bg-white/10"
                        >
                          <ListMinus className="h-4 w-4 shrink-0" />
                          Удалить из плейлиста
                        </button>
                      ) : null}
                      <button
                        onClick={handleDeleteTrack}
                        role="menuitem"
                        className="flex w-full items-center gap-3 border-t border-white/5 px-4 py-3 text-left text-[14px] text-white active:bg-white/10"
                        style={{ color: "#fca5a5" }}
                      >
                        <Trash2 className="h-4 w-4 shrink-0" />
                        Удалить трек из библиотеки
                      </button>
                    </>
                  )}
                </motion.div>
              ) : null}
            </AnimatePresence>
          </div>
        </div>

        {/* avatar */}
        <div className="flex flex-1 items-center justify-center px-6 py-4">
          <div
            className={`relative flex h-[200px] w-[200px] items-center justify-center rounded-full animate-gradient ${
              isPlaying ? "animate-spin-slow" : ""
            }`}
            style={{
              backgroundImage: gradientForTrack(currentTrack),
              boxShadow: "0 20px 60px rgba(139,92,246,0.4)",
            }}
          >
            <div
              className="absolute inset-3 rounded-full"
              style={{ background: "rgba(0,0,0,0.18)" }}
            />
            <div className="absolute inset-0 rounded-full ring-1 ring-inset ring-white/10" />
          </div>
        </div>

        {/* title + artist */}
        <div className="px-6 text-center">
          <div className="truncate text-xl font-bold text-white">
            {currentTrack.title}
          </div>
          <div
            className="truncate text-[14px]"
            style={{ color: "var(--text-secondary)" }}
          >
            {currentTrack.artist || "Неизвестный исполнитель"}
          </div>
          {error ? (
            <div className="mt-1 text-[12px]" style={{ color: "#f87171" }}>
              {error}
            </div>
          ) : null}
        </div>

        {/* progress bar */}
        <div className="px-6 pt-5">
          <div
            ref={trackRef}
            onPointerDown={(e) => {
              setDragging(true);
              seekFromClientX(e.clientX);
            }}
            className="relative h-2 cursor-pointer touch-none rounded-full"
            style={{ background: "rgba(255,255,255,0.1)" }}
          >
            <div
              className="absolute inset-y-0 left-0 rounded-full accent-gradient"
              style={{ width: `${progress * 100}%` }}
            />
            <div
              className="absolute top-1/2 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white shadow-[0_0_10px_rgba(139,92,246,0.9)]"
              style={{ left: `${progress * 100}%` }}
            />
          </div>
          <div
            className="mt-2 flex justify-between text-[12px] tabular-nums"
            style={{ color: "var(--text-muted)" }}
          >
            <span>{formatTime(displayPos)}</span>
            <span>{formatTime(d)}</span>
          </div>
        </div>

        {/* controls */}
        <div className="flex items-center justify-center gap-8 px-6 pb-6 pt-4">
          <motion.button
            whileTap={{ scale: 0.88 }}
            onClick={prev}
            className="flex h-12 w-12 items-center justify-center rounded-full text-white"
            aria-label="Предыдущий"
          >
            <SkipBack className="h-7 w-7" fill="currentColor" />
          </motion.button>

          <motion.button
            whileTap={{ scale: 0.9 }}
            onClick={togglePlay}
            disabled={loading}
            className="flex h-16 w-16 items-center justify-center rounded-full accent-gradient text-white shadow-[0_10px_30px_rgba(139,92,246,0.5)] disabled:opacity-70"
            aria-label={isPlaying ? "Пауза" : "Играть"}
          >
            {loading ? (
              <span className="h-6 w-6 animate-spin rounded-full border-2 border-white/40 border-t-white" />
            ) : isPlaying ? (
              <Pause className="h-8 w-8" fill="currentColor" />
            ) : (
              <Play className="h-8 w-8 translate-x-0.5" fill="currentColor" />
            )}
          </motion.button>

          <motion.button
            whileTap={{ scale: 0.88 }}
            onClick={next}
            className="flex h-12 w-12 items-center justify-center rounded-full text-white"
            aria-label="Следующий"
          >
            <SkipForward className="h-7 w-7" fill="currentColor" />
          </motion.button>
        </div>
      </motion.div>
    </motion.div>
  );
}
