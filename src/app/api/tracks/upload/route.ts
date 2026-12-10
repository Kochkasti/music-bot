import { NextResponse } from "next/server";
import { InputFile } from "grammy";
import { authorizeRequest, initDataFromHeaders, validateTelegramInitData } from "@/lib/auth";
import { db, isDbAvailable } from "@/lib/db";
import { bot } from "@/lib/telegram";
import { extractAudioMeta } from "@/lib/audio-meta";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_FILE_SIZE = 20 * 1024 * 1024; // 20 MB

/**
 * POST /api/tracks/upload
 *
 * Accepts multipart/form-data with a single `file` field (an mp3).
 * Auth flow:
 *   - Validates the Telegram initData header (same as all other routes).
 *   - Pulls the user id from initData — this is where the bot will send the
 *     audio so Telegram stores it and gives back a `file_id`.
 *
 * Pipeline:
 *   1. Read the uploaded file into a Buffer.
 *   2. Extract title / artist / duration with `music-metadata`.
 *   3. Use the grammY bot to `sendAudio` to the user's chat.
 *   4. Immediately `deleteMessage` so the user doesn't see spam in the bot
 *      chat (we only needed the resulting `audio.file_id`).
 *   5. Persist a Track row.
 *
 * Returns `{ track: { id, title, artist, duration } }` with status 201.
 */
export async function POST(req: Request) {
  const unauth = authorizeRequest(req);
  if (unauth) return unauth;

  // Resolve the userId (chat to deliver the audio to).
  const initData = initDataFromHeaders(req);
  const auth = validateTelegramInitData(initData);
  const userId = auth.userId;
  if (!userId) {
    return NextResponse.json(
      { error: "user_id required", detail: "initData did not contain a user.id" },
      { status: 400 },
    );
  }

  if (!isDbAvailable || !db) {
    return NextResponse.json({ error: "db_unavailable" }, { status: 503 });
  }
  if (!bot) {
    return NextResponse.json(
      { error: "bot_unavailable", detail: "BOT_TOKEN is not configured" },
      { status: 503 },
    );
  }

  // Parse multipart form data (built-in Web API).
  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return NextResponse.json({ error: "invalid form data" }, { status: 400 });
  }

  const file = form.get("file");
  if (!file || !(file instanceof File)) {
    return NextResponse.json({ error: "file required" }, { status: 400 });
  }

  // Size guard.
  if (file.size > MAX_FILE_SIZE) {
    return NextResponse.json(
      { error: "file_too_large", detail: "max 20 MB" },
      { status: 413 },
    );
  }
  if (file.size === 0) {
    return NextResponse.json({ error: "empty_file" }, { status: 400 });
  }

  // Reject obvious non-audio uploads based on mime type (best-effort).
  const mime = file.type || "audio/mpeg";
  if (!/audio\//i.test(mime)) {
    return NextResponse.json(
      { error: "not_audio", detail: `unexpected mime: ${mime}` },
      { status: 400 },
    );
  }

  // Read file bytes into a Node Buffer.
  const arrayBuf = await file.arrayBuffer();
  const buf = Buffer.from(arrayBuf);

  // Extract id3 / duration metadata (best-effort).
  let title = file.name.replace(/\.[^.]+$/, "") || "Без названия";
  let artist: string | null = null;
  let duration = 0;
  try {
    const meta = await extractAudioMeta(new Uint8Array(buf));
    if (meta.title) title = meta.title;
    if (meta.artist) artist = meta.artist;
    if (meta.duration) duration = meta.duration;
  } catch {
    // metadata extraction is best-effort
  }

  const filename = file.name && file.name.endsWith(".mp3") ? file.name : `${title}.mp3`;

  // Send the audio to the user's chat so Telegram stores it and gives us a
  // file_id we can re-stream later. We delete the message immediately so the
  // user doesn't see noise in their bot chat.
  let sentMessage: { message_id: number; audio?: { file_id: string; file_unique_id: string } };
  try {
    const input = new InputFile(new Uint8Array(buf), filename);
    sentMessage = (await bot.api.sendAudio(userId, input, {
      title,
      performer: artist ?? undefined,
      duration: duration || undefined,
      caption: undefined,
    })) as unknown as typeof sentMessage;
  } catch (e) {
    console.error("[api/tracks/upload] sendAudio failed", e);
    return NextResponse.json(
      {
        error: "send_failed",
        detail:
          "Не удалось отправить аудио боту. Возможно, вы не запускали /start в боте.",
      },
      { status: 502 },
    );
  }

  const audio = sentMessage.audio;
  if (!audio?.file_id || !audio?.file_unique_id) {
    // Still try to delete the stray message.
    try {
      await bot.api.deleteMessage(userId, sentMessage.message_id);
    } catch {
      /* ignore */
    }
    return NextResponse.json(
      { error: "no_file_id", detail: "Telegram did not return an audio.file_id" },
      { status: 502 },
    );
  }

  // Immediately delete the sent message so the user's bot chat stays clean.
  try {
    await bot.api.deleteMessage(userId, sentMessage.message_id);
  } catch (e) {
    // non-fatal: we already have the file_id
    console.warn("[api/tracks/upload] deleteMessage failed", e);
  }

  // Persist the Track row (dedupe by file_unique_id).
  try {
    const track = await db.track.upsert({
      where: { tgFileUniqueId: audio.file_unique_id },
      create: {
        tgFileId: audio.file_id,
        tgFileUniqueId: audio.file_unique_id,
        title,
        artist,
        duration,
        fileSize: file.size,
        mimeType: mime,
      },
      update: {
        tgFileId: audio.file_id,
        title,
        artist,
        duration,
        fileSize: file.size,
        mimeType: mime,
      },
      select: { id: true, title: true, artist: true, duration: true },
    });
    return NextResponse.json({ track }, { status: 201 });
  } catch (e) {
    console.error("[api/tracks/upload] db upsert failed", e);
    return NextResponse.json({ error: "db error" }, { status: 500 });
  }
}
