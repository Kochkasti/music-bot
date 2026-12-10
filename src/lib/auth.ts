import { createHmac } from "node:crypto";

/**
 * Validate Telegram WebApp `initData` per the official spec:
 * https://core.telegram.org/bots/webapps#validating-data-received-via-the-mini-app
 *
 * 1. Parse initData as URL-encoded query string.
 * 2. Build data_check_string from sorted params (excluding hash), joined by "\n".
 * 3. secret_key = HMAC_SHA256("WebAppData", BOT_TOKEN)
 * 4. hash = HMAC_SHA256(secret_key, data_check_string)
 * 5. Compare with the `hash` param.
 *
 * Returns { ok: true, userId } when valid, otherwise { ok: false }.
 */
export interface AuthResult {
  ok: boolean;
  userId?: number;
  reason?: string;
}

function checkToken(): string | null {
  const token = process.env.BOT_TOKEN;
  if (!token) return null;
  return token;
}

export function validateTelegramInitData(initData: string | null | undefined): AuthResult {
  const token = checkToken();

  // Development escape hatch: when there is no BOT_TOKEN configured (e.g. the
  // sandbox preview) OR NODE_ENV=development, accept the request so the UI is
  // explorable. In production with a real BOT_TOKEN we strictly validate.
  if (!token || process.env.NODE_ENV !== "production") {
    return { ok: true, userId: extractUserIdDev(initData) };
  }

  if (!initData) {
    return { ok: false, reason: "missing initData" };
  }

  let params: URLSearchParams;
  try {
    params = new URLSearchParams(initData);
  } catch {
    return { ok: false, reason: "malformed initData" };
  }

  const hash = params.get("hash");
  if (!hash) {
    return { ok: false, reason: "missing hash" };
  }

  // Build the data-check string: sorted keys except hash, "key=value" joined by \n.
  const entries: { key: string; value: string }[] = [];
  for (const [key, value] of params.entries()) {
    if (key === "hash") continue;
    entries.push({ key, value });
  }
  entries.sort((a, b) => a.key.localeCompare(b.key));
  const dataCheckString = entries.map((e) => `${e.key}=${e.value}`).join("\n");

  const secretKey = createHmac("sha256", "WebAppData").update(token).digest();
  const computed = createHmac("sha256", secretKey).update(dataCheckString).digest("hex");

  if (computed !== hash) {
    return { ok: false, reason: "hash mismatch" };
  }

  const userRaw = params.get("user");
  let userId: number | undefined;
  if (userRaw) {
    try {
      userId = JSON.parse(userRaw)?.id;
    } catch {
      /* ignore */
    }
  }

  return { ok: true, userId };
}

function extractUserIdDev(initData: string | null | undefined): number | undefined {
  if (!initData) return undefined;
  try {
    const params = new URLSearchParams(initData);
    const userRaw = params.get("user");
    if (userRaw) {
      return JSON.parse(userRaw)?.id;
    }
  } catch {
    /* ignore */
  }
  return undefined;
}

/**
 * Helper for route handlers: returns the validated result or a 401 Response.
 */
export function requireAuth(initData: string | null | undefined): AuthResult {
  return validateTelegramInitData(initData);
}

/**
 * Pull the initData string from request headers. Telegram Mini App sends it
 * as `X-Telegram-Init-Data`, but we also accept `Authorization: Bearer <data>`.
 */
export function initDataFromHeaders(req: Request): string | null {
  const xHeader = req.headers.get("x-telegram-init-data");
  if (xHeader) return xHeader;
  const auth = req.headers.get("authorization");
  if (auth && auth.toLowerCase().startsWith("bearer ")) {
    return auth.slice(7).trim();
  }
  return null;
}

/**
 * Validate the request and return null if allowed, otherwise a 401 Response.
 */
export function authorizeRequest(req: Request): Response | null {
  const result = validateTelegramInitData(initDataFromHeaders(req));
  if (result.ok) return null;
  return authResponse(result.reason);
}

export function authResponse(reason?: string) {
  return Response.json({ error: "unauthorized", reason }, { status: 401 });
}
