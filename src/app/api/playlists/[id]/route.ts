import { NextResponse } from "next/server";
import { authorizeRequest } from "@/lib/auth";
import { db, isDbAvailable } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * GET /api/playlists/:id
 * Returns a single playlist with its tracks ordered by position.
 */
export async function GET(
  req: Request,
  context: { params: Promise<{ id: string }> },
) {
  const unauth = authorizeRequest(req);
  if (unauth) return unauth;

  const { id } = await context.params;

  if (!isDbAvailable || !db) {
    return NextResponse.json({ error: "db_unavailable" }, { status: 503 });
  }

  try {
    const playlist = await db.playlist.findUnique({
      where: { id },
      select: {
        id: true,
        name: true,
        coverSeed: true,
        tracks: {
          orderBy: { position: "asc" },
          select: {
            position: true,
            track: {
              select: { id: true, title: true, artist: true, duration: true, createdAt: true },
            },
          },
        },
      },
    });
    if (!playlist) return NextResponse.json({ error: "not found" }, { status: 404 });
    return NextResponse.json({
      playlist: { id: playlist.id, name: playlist.name, coverSeed: playlist.coverSeed },
      tracks: playlist.tracks.map((pt) => ({
        id: pt.track.id,
        title: pt.track.title,
        artist: pt.track.artist,
        duration: pt.track.duration,
        createdAt: pt.track.createdAt.toISOString(),
        position: pt.position,
      })),
    });
  } catch (e) {
    console.error("[api/playlists/:id] db error", e);
    return NextResponse.json({ error: "db error" }, { status: 500 });
  }
}

/**
 * DELETE /api/playlists/:id
 * Deletes a playlist. The PlaylistTrack rows cascade via the Prisma schema
 * (onDelete: Cascade on the `playlist` relation). Track rows themselves are
 * preserved — they still belong to the user's library.
 */
export async function DELETE(
  req: Request,
  context: { params: Promise<{ id: string }> },
) {
  const unauth = authorizeRequest(req);
  if (unauth) return unauth;

  const { id } = await context.params;

  if (!isDbAvailable || !db) {
    return NextResponse.json({ error: "db_unavailable" }, { status: 503 });
  }

  try {
    const deleted = await db.playlist.delete({ where: { id } }).catch(() => null);
    if (!deleted) return NextResponse.json({ error: "not found" }, { status: 404 });
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error("[api/playlists/:id] delete error", e);
    return NextResponse.json({ error: "db error" }, { status: 500 });
  }
}
