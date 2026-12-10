import { NextResponse } from "next/server";
import { authorizeRequest } from "@/lib/auth";
import { db } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const TOKEN = process.env.BOT_TOKEN;

/**
 * Proxy an mp3 stream from Telegram so the browser can play it (and seek).
 * Howler.js requests this URL with HTTP Range headers; we forward them to
 * Telegram's file API and stream the bytes back.
 */
export async function GET(
  req: Request,
  context: { params: Promise<{ id: string }> },
) {
  const unauth = authorizeRequest(req);
  if (unauth) return unauth;

  const { id } = await context.params;

  if (!id.startsWith("demo-")) {
    if (!db) {
      return new NextResponse("database unavailable", { status: 503 });
    }
    const track = await db.track.findUnique({ where: { id }, select: { tgFileId: true, mimeType: true } });
    if (!track) return new NextResponse("not found", { status: 404 });

    if (!TOKEN) return new NextResponse("bot token not set", { status: 503 });

    // Resolve file path via getFile.
    const metaRes = await fetch(`https://api.telegram.org/bot${TOKEN}/getFile?file_id=${encodeURIComponent(track.tgFileId)}`);
    const meta = (await metaRes.json()) as { ok: boolean; result?: { file_path?: string } };
    const filePath = meta.result?.file_path;
    if (!filePath) return new NextResponse("file not available", { status: 502 });

    const fileUrl = `https://api.telegram.org/file/bot${TOKEN}/${filePath}`;

    // Forward Range header for seeking.
    const range = req.headers.get("range");
    const upstream = await fetch(fileUrl, {
      headers: range ? { Range: range } : {},
    });

    const headers = new Headers();
    headers.set("Content-Type", track.mimeType || "audio/mpeg");
    headers.set("Accept-Ranges", "bytes");
    const cl = upstream.headers.get("content-length");
    if (cl) headers.set("Content-Length", cl);
    const cr = upstream.headers.get("content-range");
    if (cr) headers.set("Content-Range", cr);
    headers.set("Cache-Control", "no-store");

    return new Response(upstream.body, { status: upstream.status, headers });
  }

  // Demo mode: no real Telegram file to stream.
  return new NextResponse("demo mode — no audio", { status: 404 });
}
