import { NextResponse } from "next/server";
import { handleTelegramUpdate } from "@/lib/telegram";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Telegram bot webhook. We answer 200 immediately and process the update in
 * the background (Telegram requires fast responses).
 */
export async function POST(req: Request) {
  let update;
  try {
    update = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "invalid json" }, { status: 400 });
  }

  // Fire-and-forget: do NOT await the handler.
  handleTelegramUpdate(update);

  return NextResponse.json({ ok: true });
}
