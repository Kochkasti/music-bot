import { NextResponse } from "next/server";
import { authorizeRequest } from "@/lib/auth";
import { db, isDbAvailable } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * GET /api/tracks/:id
 * Returns a single track's metadata (no audio bytes — use /stream for that).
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
    const track = await db.track.findUnique({
      where: { id },
      select: { id: true, title: true, artist: true, duration: true, createdAt: true },
    });
    if (!track) return NextResponse.json({ error: "not found" }, { status: 404 });
    return NextResponse.json({
      track: { ...track, createdAt: track.createdAt.toISOString() },
    });
  } catch (e) {
    console.error("[api/tracks/:id] db error", e);
    return NextResponse.json({ error: "db error" }, { status: 500 });
  }
}

/**
 * DELETE /api/tracks/:id
 * Deletes a Track. Cascade in the Prisma schema removes any PlaylistTrack
 * rows referencing it.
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
    const deleted = await db.track.delete({ where: { id } }).catch(() => null);
    if (!deleted) return NextResponse.json({ error: "not found" }, { status: 404 });
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error("[api/tracks/:id] delete error", e);
    return NextResponse.json({ error: "db error" }, { status: 500 });
  }
}
