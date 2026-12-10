import { NextResponse } from "next/server";
import { authorizeRequest } from "@/lib/auth";
import { db, isDbAvailable } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * GET /api/playlists
 * Returns all playlists (with track counts).
 * When the DB is unavailable we return an empty list with
 * `error: "db_unavailable"` so the UI can render the appropriate empty/error
 * state instead of fake demo data.
 */
export async function GET(req: Request) {
  const unauth = authorizeRequest(req);
  if (unauth) return unauth;

  if (!isDbAvailable || !db) {
    return NextResponse.json(
      { playlists: [], demo: false, error: "db_unavailable" },
      { status: 503 },
    );
  }

  try {
    const playlists = await db.playlist.findMany({
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        name: true,
        coverSeed: true,
        createdAt: true,
        _count: { select: { tracks: true } },
      },
    });
    return NextResponse.json({
      playlists: playlists.map((p) => ({
        id: p.id,
        name: p.name,
        coverSeed: p.coverSeed,
        trackCount: p._count.tracks,
        createdAt: p.createdAt.toISOString(),
      })),
    });
  } catch (e) {
    console.error("[api/playlists] db error", e);
    return NextResponse.json(
      { playlists: [], demo: false, error: "db_unavailable" },
      { status: 503 },
    );
  }
}

/**
 * POST /api/playlists
 * Create a new empty playlist.
 */
export async function POST(req: Request) {
  const unauth = authorizeRequest(req);
  if (unauth) return unauth;

  let body: { name?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "invalid json" }, { status: 400 });
  }
  const name = (body.name || "").trim().slice(0, 80);
  if (!name) return NextResponse.json({ error: "name required" }, { status: 400 });

  if (!isDbAvailable || !db) {
    return NextResponse.json({ error: "db_unavailable" }, { status: 503 });
  }

  try {
    const playlist = await db.playlist.create({
      data: { name, coverSeed: Math.floor(Math.random() * 100000) },
      select: { id: true, name: true },
    });
    return NextResponse.json(playlist, { status: 201 });
  } catch (e) {
    console.error("[api/playlists] create error", e);
    return NextResponse.json({ error: "db error" }, { status: 500 });
  }
}
