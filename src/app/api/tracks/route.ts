import { NextResponse } from "next/server";
import { authorizeRequest } from "@/lib/auth";
import { db, isDbAvailable } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * GET /api/tracks
 * Returns the user's full library.
 * When the DB is unavailable (no DATABASE_URL / connection error) we return
 * an empty list with `error: "db_unavailable"` so the UI can show a clear
 * "database unavailable" message instead of fake demo data.
 */
export async function GET(req: Request) {
  const unauth = authorizeRequest(req);
  if (unauth) return unauth;

  if (!isDbAvailable || !db) {
    return NextResponse.json(
      { tracks: [], demo: false, error: "db_unavailable" },
      { status: 503 },
    );
  }

  try {
    const tracks = await db.track.findMany({
      orderBy: { createdAt: "desc" },
      select: { id: true, title: true, artist: true, duration: true, createdAt: true },
    });
    return NextResponse.json({
      tracks: tracks.map((t) => ({ ...t, createdAt: t.createdAt.toISOString() })),
    });
  } catch (e) {
    console.error("[api/tracks] db error", e);
    return NextResponse.json(
      { tracks: [], demo: false, error: "db_unavailable" },
      { status: 503 },
    );
  }
}
