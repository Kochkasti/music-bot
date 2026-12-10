// Shared API + domain types for the music-bot Mini App.

export interface TrackDTO {
  id: string;
  title: string;
  artist: string | null;
  duration: number; // seconds
  createdAt: string; // ISO
}

export interface PlaylistDTO {
  id: string;
  name: string;
  coverSeed: number;
  trackCount: number;
  createdAt: string;
}

export interface PlaylistTrackDTO extends TrackDTO {
  position: number;
}

export interface PlaylistDetailDTO {
  playlist: { id: string; name: string; coverSeed: number };
  tracks: PlaylistTrackDTO[];
}

// In-app queue item (TrackDTO + where it came from).
export type QueueItem = TrackDTO;

export type ScreenName = "library" | "playlists" | "playlistDetail";
