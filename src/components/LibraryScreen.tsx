"use client";

import { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { Paperclip, RotateCw } from "lucide-react";
import { TrackRow } from "@/components/TrackRow";
import { fetchTracks, uploadTrack, ApiError } from "@/lib/api";
import { toast } from "@/store/ui";
import { usePlayer } from "@/store/player";
import type { TrackDTO } from "@/types";

export function LibraryScreen() {
  const [tracks, setTracks] = useState<TrackDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const playTrack = usePlayer((s) => s.playTrack);
  const currentId = usePlayer((s) => s.currentTrack?.id);
  const refreshNonce = usePlayer((s) => s.refreshNonce);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const load = () => {
    setLoading(true);
    setError(null);
    fetchTracks()
      .then(({ tracks, error }) => {
        if (error) {
          setError(error);
          setTracks([]);
        } else {
          setTracks(tracks);
        }
      })
      .catch((e) => {
        setError(e instanceof Error ? e.message : "fetch_failed");
        setTracks([]);
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  // Refetch when something elsewhere mutates the library (e.g. delete from
  // the PlayerSheet).
  useEffect(() => {
    if (refreshNonce === 0) return;
    load();
  }, [refreshNonce]);

  const handlePickFile = () => {
    fileInputRef.current?.click();
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    // Reset input value so the same file can be picked again.
    e.target.value = "";
    if (!file) return;

    if (uploading) return;
    setUploading(true);
    try {
      const created = await uploadTrack(file);
      toast.success(`Трек добавлен: ${created.title}`);
      load();
    } catch (err) {
      const message =
        err instanceof ApiError || err instanceof Error
          ? err.message
          : "upload_failed";
      toast.error(`Не удалось загрузить: ${message}`);
    } finally {
      setUploading(false);
    }
  };

  const isDbUnavailable = error === "db_unavailable";

  return (
    <div className="flex min-h-full flex-col">
      <header className="safe-top sticky top-0 z-10 glass flex items-center justify-between px-4 pb-3 pt-4">
        <div className="min-w-0 flex-1">
          <h1 className="text-2xl font-bold text-white">Библиотека</h1>
          <p className="text-[13px]" style={{ color: "var(--text-muted)" }}>
            {tracks.length > 0 ? `${tracks.length} треков` : "Все треки, пересланные боту"}
          </p>
        </div>
        <motion.button
          whileTap={{ scale: 0.88 }}
          onClick={handlePickFile}
          disabled={uploading || isDbUnavailable}
          className="flex h-10 w-10 items-center justify-center rounded-full accent-gradient text-white shadow-[0_4px_18px_rgba(139,92,246,0.45)] disabled:opacity-50"
          aria-label="Загрузить mp3"
        >
          {uploading ? (
            <span className="h-5 w-5 animate-spin rounded-full border-2 border-white/40 border-t-white" />
          ) : (
            <Paperclip className="h-5 w-5" />
          )}
        </motion.button>
        <input
          ref={fileInputRef}
          type="file"
          accept="audio/mpeg,audio/*"
          onChange={handleFileChange}
          className="hidden"
          style={{ display: "none" }}
          aria-hidden="true"
        />
      </header>

      <div className="flex-1 py-2">
        {loading ? (
          <SkeletonRows />
        ) : isDbUnavailable ? (
          <DbUnavailableState onRetry={load} />
        ) : error ? (
          <EmptyState
            title="Не удалось загрузить"
            subtitle={error}
            onRetry={load}
          />
        ) : tracks.length === 0 ? (
          <EmptyState
            title="Библиотека пуста"
            subtitle="Перешли боту mp3-файл в Telegram — он появится здесь. Или нажми на скрепку вверху, чтобы выбрать файл на устройстве."
          />
        ) : (
          <div className="flex flex-col divide-y divide-white/5">
            {tracks.map((t) => (
              <TrackRow
                key={t.id}
                track={t}
                isCurrent={currentId === t.id}
                onPlay={() => playTrack(t, tracks, null)}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function SkeletonRows() {
  return (
    <div className="flex flex-col gap-1 px-4 py-2">
      {Array.from({ length: 6 }).map((_, i) => (
        <div key={i} className="flex items-center gap-3 py-2.5">
          <div className="h-12 w-12 animate-pulse rounded-xl bg-white/5" />
          <div className="flex-1 space-y-2">
            <div className="h-3.5 w-2/3 animate-pulse rounded bg-white/5" />
            <div className="h-3 w-1/3 animate-pulse rounded bg-white/5" />
          </div>
        </div>
      ))}
    </div>
  );
}

function DbUnavailableState({ onRetry }: { onRetry: () => void }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className="flex flex-col items-center justify-center gap-3 px-8 py-20 text-center"
    >
      <div className="mb-1 h-14 w-14 rounded-2xl bg-white/5" />
      <div className="text-lg font-semibold text-white">
        База данных недоступна
      </div>
      <div
        className="text-[13px] leading-relaxed"
        style={{ color: "var(--text-secondary)" }}
      >
        Проверьте переменную DATABASE_URL.
      </div>
      <motion.button
        whileTap={{ scale: 0.95 }}
        onClick={onRetry}
        className="mt-2 flex items-center gap-2 rounded-full accent-gradient px-5 py-2.5 text-[14px] font-semibold text-white shadow-[0_4px_18px_rgba(139,92,246,0.45)]"
        aria-label="Повторить загрузку"
      >
        <RotateCw className="h-4 w-4" />
        Повторить
      </motion.button>
    </motion.div>
  );
}

function EmptyState({
  title,
  subtitle,
  onRetry,
}: {
  title: string;
  subtitle?: string;
  onRetry?: () => void;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className="flex flex-col items-center justify-center gap-2 px-8 py-20 text-center"
    >
      <div className="mb-2 h-16 w-16 rounded-2xl accent-gradient opacity-80" />
      <div className="text-lg font-semibold text-white">{title}</div>
      {subtitle ? (
        <div
          className="text-[13px] leading-relaxed"
          style={{ color: "var(--text-secondary)" }}
        >
          {subtitle}
        </div>
      ) : null}
      {onRetry ? (
        <motion.button
          whileTap={{ scale: 0.95 }}
          onClick={onRetry}
          className="mt-2 flex items-center gap-2 rounded-full accent-gradient px-5 py-2.5 text-[14px] font-semibold text-white shadow-[0_4px_18px_rgba(139,92,246,0.45)]"
          aria-label="Повторить загрузку"
        >
          <RotateCw className="h-4 w-4" />
          Повторить
        </motion.button>
      ) : null}
    </motion.div>
  );
}
