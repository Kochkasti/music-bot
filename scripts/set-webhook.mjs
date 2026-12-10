// Sets the Telegram bot webhook to <BOT_WEBHOOK_URL>/api/telegram/webhook
//
// Run locally after deploy, or from a Render shell:
//   node scripts/set-webhook.js
//
// Stays self-contained (no TS path aliases) so plain `node` can run it.
const token = process.env.BOT_TOKEN;
const publicUrl = process.env.BOT_WEBHOOK_URL;

if (!token) {
  console.error("BOT_TOKEN is not set. Aborting.");
  process.exit(1);
}
if (!publicUrl) {
  console.error("BOT_WEBHOOK_URL is not set. Aborting.");
  process.exit(1);
}

const webhookUrl = publicUrl.replace(/\/$/, "") + "/api/telegram/webhook";
const url =
  "https://api.telegram.org/bot" +
  token +
  "/setWebhook?url=" +
  encodeURIComponent(webhookUrl);

try {
  const res = await fetch(url, { method: "POST" });
  const data = await res.json();
  if (data.ok) {
    console.log("Webhook set -> " + webhookUrl);
    if (data.description) console.log("Telegram: " + data.description);
  } else {
    console.error("Telegram refused setWebhook:", data.description || data);
    process.exit(1);
  }
} catch (e) {
  console.error("Failed to set webhook:", e);
  process.exit(1);
}
