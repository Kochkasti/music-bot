import { Bot, InlineKeyboard } from "grammy";
import type { Context } from "grammy";
import type { Update } from "grammy/types";
import { db } from "@/lib/db";
import { extractAudioMeta } from "@/lib/audio-meta";

const token = process.env.BOT_TOKEN;
const allowedUserIdRaw = process.env.ALLOWED_USER_ID;
const allowedUserId = allowedUserIdRaw ? Number(allowedUserIdRaw) : undefined;

// Pending "create new playlist" flow: userId -> trackId awaiting a name message.
const pendingNewPlaylist = new Map<number, string>();

export const bot: Bot | null = token ? new Bot(token) : null;

const MINI_APP_PATH = "/app";

function isAllowed(userId: number | undefined): boolean {
  if (allowedUserId === undefined) return true; // no restriction configured
  if (userId === undefined) return false;
  return userId === allowedUserId;
}

if (bot) {
  // ---- /start ----
  bot.command("start", async (ctx) => {
    if (!isAllowed(ctx.from?.id)) return;
    const url = `${process.env.BOT_WEBHOOK_URL ?? ""}${MINI_APP_PATH}`;
    await ctx.reply(
      "Привет! Это твоя личная музыкальная библиотека.\n\n" +
        "Пересылай мне mp3-файлы — я сохраню их, и они появятся в мини-приложении.\n\n" +
        "Открой мини-приложение кнопкой Menu внизу, чтобы слушать и собирать плейлисты.",
      {
        reply_markup: {
          inline_keyboard: [
            [
              {
                text: "Открыть мини-приложение",
                web_app: { url },
              },
            ],
          ],
        },
      },
    );
  });

  // ---- audio / voice messages: ingest ----
  async function ingestAudio(ctx: Context) {
    const msg = ctx.message ?? ctx.channelPost;
    if (!msg) return;
    if (!isAllowed(msg.from?.id)) return;

    const audio = (msg.audio ?? msg.voice) as
      | {
          file_id: string;
          file_unique_id: string;
          duration?: number;
          file_size?: number;
          mime_type?: string;
          title?: string;
          performer?: string;
        }
      | undefined;
    if (!audio) return;

    const fileId = audio.file_id;
    const fileUniqueId = audio.file_unique_id;
    const duration = audio.duration ?? 0;
    const fileSize = audio.file_size ?? 0;
    const mimeType = audio.mime_type ?? "audio/mpeg";
    const tgTitle = audio.title?.trim() || "";
    const tgPerformer = audio.performer?.trim() || null;

    // Acknowledge fast so Telegram is happy, then process.
    const processingMsg = await ctx.reply("Обрабатываю трек...");

    let title = tgTitle || "";
    let artist = tgPerformer;

    // Try to download + read mp3 metadata for better tags / duration.
    try {
      if (bot && fileSize > 0 && fileSize <= 20 * 1024 * 1024) {
        const file = await bot.api.getFile(fileId);
        if (file.file_path) {
          const fileUrl = `https://api.telegram.org/file/bot${bot.token}/${file.file_path}`;
          const res = await fetch(fileUrl);
          if (res.ok) {
            const buf = new Uint8Array(await res.arrayBuffer());
            const meta = await extractAudioMeta(buf);
            if (meta.title) title = meta.title;
            if (meta.artist) artist = meta.artist;
          }
        }
      }
    } catch {
      // metadata extraction is best-effort; fall back to Telegram tags.
    }

    if (!title) title = "Без названия";

    // Upsert the Track row (dedupe by file_unique_id).
    let track: { id: string; title: string };
    try {
      if (!db) {
        await ctx.api.editMessageText(
          ctx.chat?.id ?? 0,
          processingMsg.message_id,
          "База данных не настроена (DATABASE_URL).",
        );
        return;
      }
      track = await db.track.upsert({
        where: { tgFileUniqueId: fileUniqueId },
        create: {
          tgFileId: fileId,
          tgFileUniqueId: fileUniqueId,
          title,
          artist,
          duration,
          fileSize,
          mimeType,
        },
        update: { tgFileId: fileId, title, artist, duration, fileSize, mimeType },
        select: { id: true, title: true },
      });
    } catch (e) {
      console.error("[bot] db upsert track failed", e);
      await ctx.api.editMessageText(
        ctx.chat?.id ?? 0,
        processingMsg.message_id,
        "Не удалось сохранить трек в базу.",
      );
      return;
    }

    // Build inline keyboard: existing playlists + "Новый плейлист".
    let playlists: { id: string; name: string }[] = [];
    try {
      if (db) {
        playlists = await db.playlist.findMany({
          orderBy: { createdAt: "desc" },
          select: { id: true, name: true },
        });
      }
    } catch (e) {
      console.error("[bot] db playlists failed", e);
    }

    const keyboard = new InlineKeyboard();
    for (const p of playlists.slice(0, 6)) {
      keyboard.text(p.name, `add:${track.id}:${p.id}`).row();
    }
    keyboard.text("Новый плейлист", `new:${track.id}`);

    await ctx.api.editMessageText(
      ctx.chat?.id ?? 0,
      processingMsg.message_id,
      `Добавлено в библиотеку: ${title}.\nДобавить в плейлист?`,
      { reply_markup: keyboard },
    );
  }

  bot.on("message:audio", (ctx) => ingestAudio(ctx));
  bot.on("message:voice", (ctx) => ingestAudio(ctx));

  // ---- text: handle pending "new playlist" name ----
  bot.on("message:text", async (ctx, next) => {
    const userId = ctx.from?.id;
    if (userId !== undefined && pendingNewPlaylist.has(userId)) {
      const trackId = pendingNewPlaylist.get(userId)!;
      pendingNewPlaylist.delete(userId);
      const name = ctx.message.text.trim().slice(0, 80) || "Новый плейлист";
      try {
        if (!db) {
          await ctx.reply("База данных не настроена.");
          return;
        }
        const playlist = await db.playlist.create({
          data: { name, coverSeed: Math.floor(Math.random() * 100000) },
          select: { id: true },
        });
        const maxPos = await db.playlistTrack.aggregate({
          where: { playlistId: playlist.id },
          _max: { position: true },
        });
        await db.playlistTrack.create({
          data: {
            playlistId: playlist.id,
            trackId,
            position: (maxPos._max.position ?? -1) + 1,
          },
        });
        await ctx.reply(`Готово: трек добавлен в новый плейлист "${name}".`);
      } catch (e) {
        console.error("[bot] new playlist failed", e);
        await ctx.reply("Не удалось создать плейлист.");
      }
      return;
    }
    return next();
  });

  // ---- callback queries ----
  bot.callbackQuery(/^add:(.+):(.+)$/, async (ctx) => {
    if (!isAllowed(ctx.from?.id)) return;
    const trackId = ctx.match![1];
    const playlistId = ctx.match![2];
    try {
      if (!db) {
        await ctx.answerCallbackQuery({ text: "БД не настроена" });
        return;
      }
      const maxPos = await db.playlistTrack.aggregate({
        where: { playlistId },
        _max: { position: true },
      });
      await db.playlistTrack.upsert({
        where: { playlistId_trackId: { playlistId, trackId } },
        create: {
          playlistId,
          trackId,
          position: (maxPos._max.position ?? -1) + 1,
        },
        update: {},
      });
      await ctx.answerCallbackQuery({ text: "Добавлено в плейлист" });
    } catch (e) {
      console.error("[bot] add to playlist failed", e);
      await ctx.answerCallbackQuery({ text: "Ошибка" });
    }
  });

  bot.callbackQuery(/^new:(.+)$/, async (ctx) => {
    if (!isAllowed(ctx.from?.id)) return;
    const trackId = ctx.match![1];
    if (ctx.from) pendingNewPlaylist.set(ctx.from.id, trackId);
    await ctx.answerCallbackQuery();
    await ctx.reply("Отправь названием нового плейлиста следующим сообщением:");
  });

  // generic error boundary so the webhook never throws 500 to Telegram
  bot.catch((err) => {
    console.error("[bot] handler error", err.error);
  });
}

/**
 * Entry point used by the webhook route. Fire-and-forget so the route can
 * answer HTTP 200 immediately; Telegram expects a fast response.
 *
 * grammY requires `bot.init()` (which calls getMe) before `handleUpdate`
 * can be used. We lazily init on first update and cache the promise so
 * subsequent updates skip the network round-trip.
 */
let botInitPromise: Promise<void> | null = null;

export function handleTelegramUpdate(update: Update): void {
  if (!bot) {
    // No token configured (e.g. preview) — nothing to do.
    return;
  }
  if (!botInitPromise) {
    botInitPromise = bot.init().catch((e) => {
      console.error("[bot] init failed", e);
      // Reset so the next update retries init instead of failing forever.
      botInitPromise = null;
      throw e;
    });
  }
  // Don't await: respond 200 right away, process in background.
  botInitPromise
    .then(() => bot!.handleUpdate(update))
    .catch((e) => {
      console.error("[bot] handleUpdate failed", e);
    });
}

/**
 * Tell Telegram where to send updates. Kept for programmatic use; the
 * standalone `scripts/set-webhook.js` re-implements the same call so it can
 * run with plain `node` (no TS path aliases).
 */
export async function setWebhook(publicUrl: string): Promise<{ ok: boolean; description?: string }> {
  if (!bot) return { ok: false, description: "BOT_TOKEN not set" };
  const url = `${publicUrl.replace(/\/$/, "")}/api/telegram/webhook`;
  const res = await fetch(`https://api.telegram.org/bot${bot.token}/setWebhook?url=${encodeURIComponent(url)}`, {
    method: "POST",
  });
  const data = (await res.json()) as { ok: boolean; description?: string };
  return data;
}
