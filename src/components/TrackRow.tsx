"use client";

import { motion } from "framer-motion";
import { gradientForTrack } from "@/lib/cover";
import { formatTime } from "@/lib/audio-meta";
import type { TrackDTO } from "@/types";

interface TrackRowProps {
  track: TrackDTO;
  position?: number;
  isCurrent?: boolean;
  onPlay: () => void;
}

export function TrackRow({ track, position, isCurrent, onPlay }: TrackRowProps) {
  return (
    <motion.button
      onClick={onPlay}
      whileTap={{ scale: 0.98 }}
      className="flex w-full items-center gap-3 px-4 py-2.5 text-left"
    >
      {/* position / current highlight */}
      {typeof position === "number" ? (
        <div className="flex w-5 shrink-0 items-center justify-center">
          {isCurrent ? (
            <span className="h-3 w-3 animate-pulse-glow rounded-full accent-gradient" />
          ) : (
            <span className="text-sm" style={{ color: "var(--text-muted)" }}>
              {position + 1}
            </span>
          )}
        </div>
      ) : null}

      {/* cover */}
      <div
        className="relative h-12 w-12 shrink-0 overflow-hidden rounded-xl animate-gradient"
        style={{ backgroundImage: gradientForTrack(track) }}
      >
        {isCurrent ? (
          <span className="absolute inset-0 flex items-center justify-center">
            <span className="h-1.5 w-1.5 rounded-full bg-white shadow-[0_0_8px_2px_rgba(255,255,255,0.8)]" />
          </span>
        ) : null}
      </div>

      {/* title + artist */}
      <div className="min-w-0 flex-1">
        <div
          className="truncate text-[15px] font-semibold leading-tight"
          style={
            isCurrent
              ? {
                  color: "#fff",
                  textShadow: "0 0 12px rgba(139,92,246,0.9)",
                }
              : { color: "var(--text-primary)" }
          }
        >
          {track.title}
        </div>
        <div
          className="truncate text-[13px] leading-tight"
          style={{ color: "var(--text-secondary)" }}
        >
          {track.artist || "Неизвестный исполнитель"}
        </div>
      </div>

      {/* duration */}
      <div
        className="shrink-0 text-[13px] tabular-nums"
        style={{ color: "var(--text-muted)" }}
      >
        {formatTime(track.duration)}
      </div>
    </motion.button>
  );
}
