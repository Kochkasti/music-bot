import { NextResponse } from "next/server";
import { authorizeRequest } from "@/lib/auth";
import { db, isDbAvailable } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * DELETE /api/playlists/:id/tracks/:trackId
 * Removes a single track from a playlist (deletes the PlaylistTrack row).
 * The Track itself stays in the user's library — only the playlist
 * association is removed.
 */
export async function DELETE(
  req: Request,
  context: { params: Promise<{ id: string; trackId: string }> },
) {
  const unauth = authorizeRequest(req);
  if (unauth) return unauth;

  const { id, trackId } = await context.params;

  if (!isDbAvailable || !db) {
    return NextResponse.json({ error: "db_unavailable" }, { status: 503 });
  }

  try {
    const deleted = await db.playlistTrack
      .delete({
        where: { playlistId_trackId: { playlistId: id, trackId } },
      })
      .catch(() => null);
    if (!deleted) {
      return NextResponse.json(
        { error: "not in playlist" },
        { status: 404 },
      );
    }
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error("[api/playlists/:id/tracks/:trackId] delete error", e);
    return NextResponse.json({ error: "db error" }, { status: 500 });
  }
}
