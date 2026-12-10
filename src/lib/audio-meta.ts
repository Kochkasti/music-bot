import { parseBuffer } from "music-metadata";

export interface AudioMeta {
  title: string | null;
  artist: string | null;
  duration: number; // seconds (rounded)
}

/**
 * Extract title/artist/duration from an mp3 buffer using `music-metadata`.
 * Returns nulls when metadata is missing so callers can fall back to the
 * Telegram-provided title / filename.
 */
export async function extractAudioMeta(data: Uint8Array): Promise<AudioMeta> {
  try {
    const metadata = await parseBuffer(data, { mimeType: "audio/mpeg" });
    const duration = metadata.format.duration ?? 0;
    return {
      title: metadata.common.title?.trim() || null,
      artist: metadata.common.artist?.trim() || null,
      duration: Math.round(duration),
    };
  } catch {
    return { title: null, artist: null, duration: 0 };
  }
}

export function formatTime(totalSeconds: number): string {
  if (!Number.isFinite(totalSeconds) || totalSeconds <= 0) return "0:00";
  const m = Math.floor(totalSeconds / 60);
  const s = Math.floor(totalSeconds % 60);
  return `${m}:${s.toString().padStart(2, "0")}`;
}
