"use client";

import { useCallback, useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Aurora } from "@/components/Aurora";
import { LibraryScreen } from "@/components/LibraryScreen";
import { PlaylistsScreen } from "@/components/PlaylistsScreen";
import { PlaylistDetailScreen } from "@/components/PlaylistDetailScreen";
import { MiniPlayer } from "@/components/MiniPlayer";
import { PlayerSheet } from "@/components/PlayerSheet";
import { Toaster } from "@/components/Toaster";
import { usePlayer } from "@/store/player";
import { initTelegram } from "@/lib/telegram-webapp";
import type { ScreenName } from "@/types";

const TABS: { key: ScreenName; label: string; icon: "library" | "playlists" }[] = [
  { key: "library", label: "Библиотека", icon: "library" },
  { key: "playlists", label: "Плейлисты", icon: "playlists" },
];

function TabIcon({ kind, active }: { kind: "library" | "playlists"; active: boolean }) {
  const color = active ? "var(--accent-purple)" : "var(--text-muted)";
  if (kind === "library") {
    return (
      <svg viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="h-6 w-6">
        <path d="M9 18V5l12-2v13" />
        <circle cx="6" cy="18" r="3" />
        <circle cx="18" cy="16" r="3" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="h-6 w-6">
      <rect x="3" y="3" width="7" height="7" rx="1.5" />
      <rect x="14" y="3" width="7" height="7" rx="1.5" />
      <rect x="3" y="14" width="7" height="7" rx="1.5" />
      <rect x="14" y="14" width="7" height="7" rx="1.5" />
    </svg>
  );
}

export function MiniApp() {
  const [screen, setScreen] = useState<ScreenName>("library");
  const [selectedPlaylistId, setSelectedPlaylistId] = useState<string | null>(null);
  const [direction, setDirection] = useState(1);
  const isSheetOpen = usePlayer((s) => s.isSheetOpen);

  useEffect(() => {
    initTelegram();
  }, []);

  const goLibrary = useCallback(() => {
    setDirection(-1);
    setScreen("library");
  }, []);

  const goPlaylists = useCallback(() => {
    setDirection(screen === "library" ? 1 : -1);
    setScreen("playlists");
  }, [screen]);

  const openPlaylist = useCallback((id: string) => {
    setSelectedPlaylistId(id);
    setDirection(1);
    setScreen("playlistDetail");
  }, []);

  const backFromDetail = useCallback(() => {
    setDirection(-1);
    setScreen("playlists");
  }, []);

  return (
    <div className="relative flex h-[100dvh] flex-col overflow-hidden bg-bg">
      <Aurora />

      <main className="relative z-10 flex-1 overflow-hidden">
        <AnimatePresence mode="popLayout" custom={direction} initial={false}>
          <motion.div
            key={screen + (selectedPlaylistId ?? "")}
            custom={direction}
            initial={{ opacity: 0, x: direction * 40 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: direction * -40 }}
            transition={{ duration: 0.22, ease: "easeOut" }}
            className="absolute inset-0 overflow-y-auto no-scrollbar scroll-pretty"
          >
            {screen === "library" && <LibraryScreen />}
            {screen === "playlists" && <PlaylistsScreen onOpen={openPlaylist} />}
            {screen === "playlistDetail" && selectedPlaylistId && (
              <PlaylistDetailScreen playlistId={selectedPlaylistId} onBack={backFromDetail} />
            )}
          </motion.div>
        </AnimatePresence>
      </main>

      <div className="relative z-20 shrink-0">
        <MiniPlayer />
        <nav className="glass flex items-stretch border-t border-white/5 pb-safe">
          {TABS.map((t) => {
            const active =
              screen === t.key || (t.key === "playlists" && screen === "playlistDetail");
            return (
              <button
                key={t.key}
                onClick={() => (t.key === "library" ? goLibrary() : goPlaylists())}
                className="flex flex-1 flex-col items-center justify-center gap-1 py-2 active:scale-95 transition-transform"
                aria-label={t.label}
              >
                <TabIcon kind={t.icon} active={active} />
                <span
                  className="text-[11px] font-medium"
                  style={{ color: active ? "var(--accent-purple)" : "var(--text-muted)" }}
                >
                  {t.label}
                </span>
              </button>
            );
          })}
        </nav>
      </div>

      <AnimatePresence>{isSheetOpen && <PlayerSheet />}</AnimatePresence>

      <Toaster />
    </div>
  );
}
