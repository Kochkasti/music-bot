"use client";

import { useCallback, useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Plus, RotateCw } from "lucide-react";
import { PlaylistCard } from "@/components/PlaylistCard";
import { apiFetch, deletePlaylist, ApiError } from "@/lib/api";
import { toast } from "@/store/ui";
import { usePlayer } from "@/store/player";
import type { PlaylistDTO } from "@/types";

interface PlaylistsScreenProps {
  onOpen: (id: string) => void;
}

export function PlaylistsScreen({ onOpen }: PlaylistsScreenProps) {
  const [playlists, setPlaylists] = useState<PlaylistDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const refreshNonce = usePlayer((s) => s.refreshNonce);

  const load = useCallback(() => {
    setLoading(true);
    setError(null);
    apiFetch<{ playlists: PlaylistDTO[]; error?: string }>("/api/playlists")
      .then((r) => {
        if (r.error === "db_unavailable") {
          setError("db_unavailable");
          setPlaylists([]);
        } else {
          setPlaylists(r.playlists ?? []);
        }
      })
      .catch((e) => {
        setError(e instanceof Error ? e.message : "fetch_failed");
        setPlaylists([]);
      })
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  // Refetch when something elsewhere mutates playlists (e.g. delete).
  useEffect(() => {
    if (refreshNonce === 0) return;
    load();
  }, [refreshNonce]);

  const createPlaylist = async () => {
    const name = window.prompt("Название плейлиста", "Новый плейлист");
    if (!name) return;
    try {
      const created = await apiFetch<{ id: string; name: string }>("/api/playlists", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name }),
      });
      setPlaylists((prev) => [
        {
          id: created.id,
          name: created.name,
          coverSeed: Math.floor(Math.random() * 100000),
          trackCount: 0,
          createdAt: new Date().toISOString(),
        },
        ...prev,
      ]);
      toast.success(`Плейлист создан: ${created.name}`);
    } catch (e) {
      const msg =
        e instanceof ApiError || e instanceof Error
          ? e.message
          : "unknown";
      toast.error(`Не удалось создать плейлист: ${msg}`);
    }
  };

  const handleDeletePlaylist = useCallback(
    async (id: string, name: string) => {
      const ok = window.confirm(
        `Удалить плейлист «${name}»? Треки в библиотеке останутся.`,
      );
      if (!ok) return;
      try {
        await deletePlaylist(id);
        setPlaylists((prev) => prev.filter((p) => p.id !== id));
        toast.success(`Плейлист удалён: ${name}`);
      } catch (e) {
        const msg =
          e instanceof ApiError || e instanceof Error
            ? e.message
            : "unknown";
        toast.error(`Не удалось удалить плейлист: ${msg}`);
      }
    },
    [],
  );

  const isDbUnavailable = error === "db_unavailable";

  return (
    <div className="flex min-h-full flex-col">
      <header className="safe-top sticky top-0 z-10 glass flex items-center justify-between px-4 pb-3 pt-4">
        <div>
          <h1 className="text-2xl font-bold text-white">Мои плейлисты</h1>
          <p className="text-[13px]" style={{ color: "var(--text-muted)" }}>
            {playlists.length > 0 ? `${playlists.length} плейлистов` : "Собери свою музыку"}
          </p>
        </div>
        <motion.button
          whileTap={{ scale: 0.9 }}
          onClick={createPlaylist}
          disabled={isDbUnavailable}
          className="flex h-10 w-10 items-center justify-center rounded-full accent-gradient text-white shadow-[0_4px_18px_rgba(139,92,246,0.45)] disabled:opacity-50"
          aria-label="Создать плейлист"
        >
          <Plus className="h-6 w-6" />
        </motion.button>
      </header>

      <div className="flex-1 px-4 py-4">
        {loading ? (
          <div className="grid grid-cols-2 gap-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="space-y-2">
                <div className="aspect-square w-full animate-pulse rounded-2xl bg-white/5" />
                <div className="h-3 w-2/3 animate-pulse rounded bg-white/5" />
              </div>
            ))}
          </div>
        ) : isDbUnavailable ? (
          <DbUnavailableState onRetry={load} />
        ) : error ? (
          <ErrorState message={error} onRetry={load} />
        ) : playlists.length === 0 ? (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            className="flex flex-col items-center justify-center gap-3 py-20 text-center"
          >
            <div className="h-16 w-16 rounded-2xl accent-gradient opacity-80" />
            <div className="text-lg font-semibold text-white">Плейлистов пока нет</div>
            <div className="text-[13px]" style={{ color: "var(--text-secondary)" }}>
              Нажми «+» сверху, чтобы создать первый.
            </div>
          </motion.div>
        ) : (
          <div className="grid grid-cols-2 gap-4">
            {playlists.map((p) => (
              <PlaylistCard
                key={p.id}
                playlist={p}
                onOpen={onOpen}
                onDelete={handleDeletePlaylist}
              />
            ))}
          </div>
        )}
      </div>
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
      <div className="text-lg font-semibold text-white">База данных недоступна</div>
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

function ErrorState({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className="flex flex-col items-center justify-center gap-3 px-8 py-20 text-center"
    >
      <div className="text-lg font-semibold text-white">Не удалось загрузить</div>
      <div className="text-[13px]" style={{ color: "var(--text-secondary)" }}>
        {message}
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
