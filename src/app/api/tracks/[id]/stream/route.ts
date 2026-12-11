import { NextResponse } from "next/server";
import { validateTelegramInitData, initDataFromHeaders } from "@/lib/auth";
import { db } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const TOKEN = process.env.BOT_TOKEN;

/**
 * Proxy an mp3 stream from Telegram so the browser can play it (and seek).
 * Howler.js requests this URL via an <audio> element which cannot send custom
 * headers, so we accept initData from BOTH the header and a `?init=...` query
 * parameter.
 */
export async function GET(
  req: Request,
  context: { params: Promise<{ id: string }> },
) {
  // Auth: try header first, then query param.
  const url = new URL(req.url);
  const queryInit = url.searchParams.get("init");
  const initData = queryInit ?? initDataFromHeaders(req);
  const authResult = validateTelegramInitData(initData);
  if (!authResult.ok) {
    return new NextResponse("unauthorized", { status: 401 });
  }

  const { id } = await context.params;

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
