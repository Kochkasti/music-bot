import { NextResponse } from "next/server";
import { authorizeRequest } from "@/lib/auth";
import { db, isDbAvailable } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Fisher-Yates shuffle (returns a new array, does not mutate input). */
function shuffleArray<T>(input: readonly T[]): T[] {
  const arr = input.slice();
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/**
 * Shuffle the order of tracks in a playlist: rewrites every PlaylistTrack
 * `position` for this playlist to a shuffled sequence 0..n-1.
 */
export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> },
) {
  const unauth = authorizeRequest(req);
  if (unauth) return unauth;

  const { id } = await context.params;

  if (!isDbAvailable || !db) {
    return NextResponse.json({ ok: true, order: [], demo: true });
  }

  const database = db;

  try {
    const rows = await database.playlistTrack.findMany({
      where: { playlistId: id },
      orderBy: { position: "asc" },
      select: { id: true },
    });

    const shuffledIds = shuffleArray(rows.map((r) => r.id));

    // Rewrite positions in a single transaction.
    await database.$transaction(
      shuffledIds.map((rowId, index) =>
        database.playlistTrack.update({ where: { id: rowId }, data: { position: index } }),
      ),
    );

    return NextResponse.json({ ok: true, order: shuffledIds });
  } catch (e) {
    console.error("[api/playlists/:id/shuffle] error", e);
    return NextResponse.json({ error: "db error" }, { status: 500 });
  }
}
