import type { TrackDTO, PlaylistDTO, PlaylistDetailDTO, PlaylistTrackDTO } from "@/types";

/**
 * Demo data used when there is no real DATABASE_URL (e.g. first-run preview).
 * Lets the Mini App UI be explored without a Postgres + Telegram setup.
 */
const DEMO_TRACKS: TrackDTO[] = [
  { id: "demo-1", title: "Midnight Drive", artist: "Neon Pulse", duration: 214, createdAt: "2026-01-01T00:00:00.000Z" },
  { id: "demo-2", title: "Aurora", artist: "Violet Sky", duration: 187, createdAt: "2026-01-02T00:00:00.000Z" },
  { id: "demo-3", title: "Gravity", artist: "Deep Field", duration: 256, createdAt: "2026-01-03T00:00:00.000Z" },
  { id: "demo-4", title: "Liftoff", artist: "Cosmic Lanes", duration: 198, createdAt: "2026-01-04T00:00:00.000Z" },
  { id: "demo-5", title: "Halcyon", artist: "Indigo Mist", duration: 232, createdAt: "2026-01-05T00:00:00.000Z" },
  { id: "demo-6", title: "Slow Motion", artist: "Pale Echo", duration: 175, createdAt: "2026-01-06T00:00:00.000Z" },
];

const DEMO_PLAYLISTS: PlaylistDTO[] = [
  { id: "demo-pl-1", name: "Night Drives", coverSeed: 12345, trackCount: 3, createdAt: "2026-01-01T00:00:00.000Z" },
  { id: "demo-pl-2", name: "Focus", coverSeed: 67890, trackCount: 2, createdAt: "2026-01-02T00:00:00.000Z" },
];

export function demoTracks(): TrackDTO[] {
  return DEMO_TRACKS;
}

export function demoPlaylists(): PlaylistDTO[] {
  return DEMO_PLAYLISTS;
}

export function demoPlaylistDetail(id: string): PlaylistDetailDTO | null {
  const pl = DEMO_PLAYLISTS.find((p) => p.id === id);
  if (!pl) return null;
  const tracks: PlaylistTrackDTO[] = DEMO_TRACKS.slice(0, pl.trackCount).map((t, i) => ({
    ...t,
    position: i,
  }));
  return {
    playlist: { id: pl.id, name: pl.name, coverSeed: pl.coverSeed },
    tracks,
  };
}
