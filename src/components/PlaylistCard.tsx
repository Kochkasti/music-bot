"use client";

import { motion } from "framer-motion";
import { Trash2 } from "lucide-react";
import { gradientForSeed, initialOf } from "@/lib/cover";
import type { PlaylistDTO } from "@/types";

interface PlaylistCardProps {
  playlist: PlaylistDTO;
  onOpen: (id: string) => void;
  onDelete?: (id: string, name: string) => void;
}

export function PlaylistCard({ playlist, onOpen, onDelete }: PlaylistCardProps) {
  const handleDeleteClick = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    onDelete?.(playlist.id, playlist.name);
  };

  return (
    <div className="relative flex flex-col gap-2 text-left">
      {/* Whole cover is a button to open the playlist */}
      <motion.button
        onClick={() => onOpen(playlist.id)}
        whileTap={{ scale: 0.96 }}
        className="relative aspect-square w-full overflow-hidden rounded-2xl animate-gradient"
        style={{ backgroundImage: gradientForSeed(playlist.coverSeed || playlist.id) }}
        aria-label={`Открыть плейлист ${playlist.name}`}
      >
        <div className="absolute inset-0 flex items-center justify-center">
          <span className="text-5xl font-black text-white/90 drop-shadow-[0_2px_12px_rgba(0,0,0,0.4)]">
            {initialOf(playlist.name)}
          </span>
        </div>
        <div className="absolute inset-0 rounded-2xl ring-1 ring-inset ring-white/10" />
      </motion.button>

      {/* Trash button — sits absolute at top-right of the cover. */}
      {onDelete ? (
        <motion.button
          whileTap={{ scale: 0.85 }}
          onClick={handleDeleteClick}
          className="absolute right-2 top-2 flex h-8 w-8 items-center justify-center rounded-full text-white"
          style={{
            background: "rgba(0,0,0,0.55)",
            backdropFilter: "blur(6px)",
            WebkitBackdropFilter: "blur(6px)",
          }}
          aria-label={`Удалить плейлист ${playlist.name}`}
        >
          <Trash2 className="h-4 w-4" />
        </motion.button>
      ) : null}

      <div className="px-1">
        <div
          className="truncate text-[14px] font-semibold"
          style={{ color: "var(--text-primary)" }}
        >
          {playlist.name}
        </div>
        <div className="text-[12px]" style={{ color: "var(--text-muted)" }}>
          {playlist.trackCount} {pluralTracks(playlist.trackCount)}
        </div>
      </div>
    </div>
  );
}

function pluralTracks(n: number): string {
  const mod10 = n % 10;
  const mod100 = n % 100;
  if (mod10 === 1 && mod100 !== 11) return "трек";
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 10 || mod100 >= 20)) return "трека";
  return "треков";
}
