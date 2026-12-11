"use client";

import { getInitData } from "./telegram-webapp";
import type { TrackDTO } from "@/types";

/**
 * Thin fetch wrapper that injects the Telegram initData auth header on every
 * request to the Mini App API.
 */
export async function apiFetch<T>(
  path: string,
  init: RequestInit = {},
): Promise<T> {
  const headers = new Headers(init.headers || {});
  const initData = getInitData();
  if (initData) {
    headers.set("X-Telegram-Init-Data", initData);
  }
  const res = await fetch(path, { ...init, headers });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new ApiError(res.status, text || res.statusText);
  }
  return (await res.json()) as T;
}

export class ApiError extends Error {
  status: number;
  body: unknown;
  constructor(status: number, message: string, body?: unknown) {
    super(message);
    this.status = status;
    this.name = "ApiError";
    this.body = body;
  }
}

/**
 * Fetch the library. Returns `{ tracks, error }` so callers can render the
 * db_unavailable state when the backend reports it.
 */
export async function fetchTracks(): Promise<{
  tracks: TrackDTO[];
  error: string | null;
}> {
  const headers = new Headers();
  const initData = getInitData();
  if (initData) headers.set("X-Telegram-Init-Data", initData);
  const res = await fetch("/api/tracks", { headers });
  const data = (await res.json().catch(() => ({}))) as {
    tracks?: TrackDTO[];
    error?: string;
  };
  if (!res.ok) {
    return { tracks: [], error: data.error ?? "fetch_failed" };
  }
  return { tracks: data.tracks ?? [], error: data.error ?? null };
}

/**
 * Upload an mp3 to /api/tracks/upload. Returns the created track metadata.
 */
export async function uploadTrack(file: File): Promise<TrackDTO> {
  const headers = new Headers();
  const initData = getInitData();
  if (initData) headers.set("X-Telegram-Init-Data", initData);

  const form = new FormData();
  form.append("file", file);

  const res = await fetch("/api/tracks/upload", {
    method: "POST",
    headers,
    body: form,
  });
  const data = (await res.json().catch(() => ({}))) as {
    track?: TrackDTO;
    error?: string;
    detail?: string;
  };
  if (!res.ok || !data.track) {
    throw new ApiError(
      res.status || 500,
      data.detail || data.error || "upload_failed",
      data,
    );
  }
  return data.track;
}

/**
 * DELETE /api/tracks/:id — removes a track from the library (cascades to
 * playlist associations).
 */
export async function deleteTrack(id: string): Promise<void> {
  await apiFetch(`/api/tracks/${encodeURIComponent(id)}`, { method: "DELETE" });
}

/**
 * DELETE /api/playlists/:id — deletes an entire playlist.
 */
export async function deletePlaylist(id: string): Promise<void> {
  await apiFetch(`/api/playlists/${encodeURIComponent(id)}`, { method: "DELETE" });
}

/**
 * DELETE /api/playlists/:id/tracks/:trackId — removes a single track from a
 * playlist without touching the library.
 */
export async function removeTrackFromPlaylist(
  playlistId: string,
  trackId: string,
): Promise<void> {
  await apiFetch(
    `/api/playlists/${encodeURIComponent(playlistId)}/tracks/${encodeURIComponent(trackId)}`,
    { method: "DELETE" },
  );
}

/**
 * GET /api/playlists — fetch all playlists (for the "add to playlist" picker).
 * Returns `{ playlists, error }`.
 */
export async function fetchPlaylists(): Promise<{
  playlists: { id: string; name: string }[];
  error: string | null;
}> {
  const headers = new Headers();
  const initData = getInitData();
  if (initData) headers.set("X-Telegram-Init-Data", initData);
  const res = await fetch("/api/playlists", { headers });
  const data = (await res.json().catch(() => ({}))) as {
    playlists?: { id: string; name: string }[];
    error?: string;
  };
  if (!res.ok) {
    return { playlists: [], error: data.error ?? "fetch_failed" };
  }
  return { playlists: data.playlists ?? [], error: data.error ?? null };
}

/**
 * POST /api/playlists/:id/tracks — append a track to a playlist.
 * Idempotent: if the track is already in the playlist, returns success.
 */
export async function addTrackToPlaylist(
  playlistId: string,
  trackId: string,
): Promise<void> {
  await apiFetch(
    `/api/playlists/${encodeURIComponent(playlistId)}/tracks`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ trackId }),
    },
  );
}
