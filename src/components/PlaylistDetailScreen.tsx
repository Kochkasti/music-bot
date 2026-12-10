"use client";

import { useCallback, useEffect, useState } from "react";
import { motion } from "framer-motion";
import { ChevronLeft } from "lucide-react";
import { TrackRow } from "@/components/TrackRow";
import { ShuffleIcon } from "@/components/ShuffleIcon";
import { apiFetch } from "@/lib/api";
import { usePlayer } from "@/store/player";
import type { PlaylistDetailDTO, PlaylistTrackDTO } from "@/types";

interface PlaylistDetailScreenProps {
  playlistId: string;
  onBack: () => void;
}

export function PlaylistDetailScreen({ playlistId, onBack }: PlaylistDetailScreenProps) {
  const [data, setData] = useState<PlaylistDetailDTO | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [shuffling, setShuffling] = useState(false);
  const playTrack = usePlayer((s) => s.playTrack);
  const currentId = usePlayer((s) => s.currentTrack?.id);
  const refreshNonce = usePlayer((s) => s.refreshNonce);

  const load = useCallback(() => {
    setLoading(true);
    setError(null);
    apiFetch<PlaylistDetailDTO & { error?: string }>(`/api/playlists/${playlistId}`)
      .then((d) => {
        if (d && d.error) {
          setError(d.error);
          setData(null);
        } else {
          setData(d);
        }
      })
      .catch((e) => {
        setError(e instanceof Error ? e.message : "fetch_failed");
        setData(null);
      })
      .finally(() => setLoading(false));
  }, [playlistId]);

  useEffect(() => {
    load();
  }, [load]);

  // Refetch when something elsewhere mutates this playlist (e.g. remove-from
  // -playlist or track-deleted-from-library fired from the PlayerSheet).
  useEffect(() => {
    if (refreshNonce === 0) return;
    load();
  }, [refreshNonce]);

  const shuffle = async () => {
    setShuffling(true);
    try {
      await apiFetch(`/api/playlists/${playlistId}/shuffle`, { method: "POST" });
      await load();
    } catch (e) {
      window.alert("Не удалось перемешать: " + (e as Error).message);
    } finally {
      setShuffling(false);
    }
  };

  const tracks: PlaylistTrackDTO[] = data?.tracks ?? [];

  return (
    <div className="flex min-h-full flex-col">
      <header className="safe-top sticky top-0 z-10 glass flex items-center gap-2 px-2 pb-3 pt-4">
        <motion.button
          whileTap={{ scale: 0.9 }}
          onClick={onBack}
          className="flex h-10 w-10 items-center justify-center rounded-full text-white"
          aria-label="Назад"
        >
          <ChevronLeft className="h-7 w-7" />
        </motion.button>
        <div className="min-w-0 flex-1 text-center">
          <h1 className="truncate text-lg font-bold text-white">
            {data?.playlist.name ?? "Плейлист"}
          </h1>
        </div>
        <motion.button
          whileTap={{ scale: 0.88 }}
          onClick={shuffle}
          disabled={shuffling || tracks.length < 2}
          className="flex h-10 w-10 items-center justify-center rounded-full accent-gradient text-white shadow-[0_4px_18px_rgba(139,92,246,0.45)] disabled:opacity-50"
          aria-label="Перемешать"
        >
          {shuffling ? (
            <span className="h-5 w-5 animate-spin rounded-full border-2 border-white/40 border-t-white" />
          ) : (
            <ShuffleIcon className="h-5 w-5" />
          )}
        </motion.button>
      </header>

      <div className="flex-1 py-2">
        {loading ? (
          <div className="flex flex-col gap-1 px-4 py-2">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="flex items-center gap-3 py-2.5">
                <div className="h-4 w-4 animate-pulse rounded bg-white/5" />
                <div className="h-12 w-12 animate-pulse rounded-xl bg-white/5" />
                <div className="flex-1 space-y-2">
                  <div className="h-3.5 w-2/3 animate-pulse rounded bg-white/5" />
                  <div className="h-3 w-1/3 animate-pulse rounded bg-white/5" />
                </div>
              </div>
            ))}
          </div>
        ) : error ? (
          <div className="flex flex-col items-center justify-center gap-2 px-8 py-20 text-center">
            <div className="mb-2 h-16 w-16 rounded-2xl bg-white/5" />
            <div className="text-lg font-semibold text-white">
              {error === "db_unavailable"
                ? "База данных недоступна"
                : "Не удалось загрузить"}
            </div>
            <div
              className="text-[13px] leading-relaxed"
              style={{ color: "var(--text-secondary)" }}
            >
              {error === "db_unavailable"
                ? "Проверьте переменную DATABASE_URL."
                : error}
            </div>
            <motion.button
              whileTap={{ scale: 0.95 }}
              onClick={load}
              className="mt-2 flex items-center gap-2 rounded-full accent-gradient px-5 py-2.5 text-[14px] font-semibold text-white shadow-[0_4px_18px_rgba(139,92,246,0.45)]"
              aria-label="Повторить загрузку"
            >
              Повторить
            </motion.button>
          </div>
        ) : tracks.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-2 px-8 py-20 text-center">
            <div className="mb-2 h-16 w-16 rounded-2xl accent-gradient opacity-80" />
            <div className="text-lg font-semibold text-white">В плейлисте нет треков</div>
            <div className="text-[13px]" style={{ color: "var(--text-secondary)" }}>
              Перешли боту mp3 и добавь его сюда из чата.
            </div>
          </div>
        ) : (
          <div className="flex flex-col divide-y divide-white/5">
            {tracks.map((t) => (
              <TrackRow
                key={t.id}
                track={t}
                position={t.position}
                isCurrent={currentId === t.id}
                onPlay={() => playTrack(t, tracks, playlistId)}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
