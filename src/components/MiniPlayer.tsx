"use client";

import { AnimatePresence, motion } from "framer-motion";
import { Pause, Play } from "lucide-react";
import { gradientForTrack } from "@/lib/cover";
import { usePlayer } from "@/store/player";

export function MiniPlayer() {
  const currentTrack = usePlayer((s) => s.currentTrack);
  const isPlaying = usePlayer((s) => s.isPlaying);
  const loading = usePlayer((s) => s.loading);
  const togglePlay = usePlayer((s) => s.togglePlay);
  const openSheet = usePlayer((s) => s.openSheet);

  return (
    <AnimatePresence>
      {currentTrack ? (
        <motion.div
          initial={{ y: 80, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: 80, opacity: 0 }}
          transition={{ type: "spring", damping: 26, stiffness: 320 }}
          className="glass mx-2 mb-1 flex items-center gap-3 rounded-2xl px-2.5 py-2"
        >
          <button
            onClick={openSheet}
            className="flex min-w-0 flex-1 items-center gap-3 text-left"
            aria-label="Открыть плеер"
          >
            <div
              className={`h-10 w-10 shrink-0 overflow-hidden rounded-lg animate-gradient ${isPlaying ? "" : ""}`}
              style={{ backgroundImage: gradientForTrack(currentTrack) }}
            />
            <div className="min-w-0 flex-1">
              <div className="truncate text-[14px] font-semibold text-white">
                {currentTrack.title}
              </div>
              <div
                className="truncate text-[12px]"
                style={{ color: "var(--text-secondary)" }}
              >
                {currentTrack.artist || "Неизвестный исполнитель"}
              </div>
            </div>
          </button>

          <motion.button
            whileTap={{ scale: 0.9 }}
            onClick={togglePlay}
            disabled={loading}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full accent-gradient text-white shadow-[0_4px_14px_rgba(139,92,246,0.4)] disabled:opacity-60"
            aria-label={isPlaying ? "Пауза" : "Играть"}
          >
            {loading ? (
              <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
            ) : isPlaying ? (
              <Pause className="h-5 w-5" fill="currentColor" />
            ) : (
              <Play className="h-5 w-5 translate-x-0.5" fill="currentColor" />
            )}
          </motion.button>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
