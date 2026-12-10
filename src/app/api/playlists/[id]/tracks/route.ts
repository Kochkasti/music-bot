import { NextResponse } from "next/server";
import { authorizeRequest } from "@/lib/auth";
import { db, isDbAvailable } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * POST /api/playlists/:id/tracks
 * Append a track to the end of a playlist (deduped by (playlistId, trackId)).
 */
export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> },
) {
  const unauth = authorizeRequest(req);
  if (unauth) return unauth;

  const { id } = await context.params;

  let body: { trackId?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "invalid json" }, { status: 400 });
  }
  const trackId = body.trackId;
  if (!trackId) return NextResponse.json({ error: "trackId required" }, { status: 400 });

  if (!isDbAvailable || !db) {
    return NextResponse.json({ error: "db_unavailable" }, { status: 503 });
  }

  try {
    const maxPos = await db.playlistTrack.aggregate({
      where: { playlistId: id },
      _max: { position: true },
    });
    const nextPos = (maxPos._max.position ?? -1) + 1;
    await db.playlistTrack.upsert({
      where: { playlistId_trackId: { playlistId: id, trackId } },
      create: { playlistId: id, trackId, position: nextPos },
      update: {},
    });
    return NextResponse.json({ ok: true, position: nextPos }, { status: 201 });
  } catch (e) {
    console.error("[api/playlists/:id/tracks] error", e);
    return NextResponse.json({ error: "db error" }, { status: 500 });
  }
}
