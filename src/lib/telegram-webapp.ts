"use client";

/**
 * Client-side helper around window.Telegram.WebApp.
 * Provides a graceful fallback when running outside Telegram (e.g. preview),
 * so the Mini App remains explorable.
 */

interface TelegramUser {
  id: number;
  first_name?: string;
  last_name?: string;
  username?: string;
}

interface TelegramWebAppLike {
  initData: string;
  initDataUnsafe?: { user?: TelegramUser };
  ready: () => void;
  expand: () => void;
  setHeaderColor?: (color: string) => void;
  setBackgroundColor?: (color: string) => void;
  colorScheme?: "light" | "dark";
  themeParams?: Record<string, string>;
  viewportHeight?: number;
  viewportStableHeight?: number;
}

declare global {
  interface Window {
    Telegram?: { WebApp?: TelegramWebAppLike };
  }
}

export function getTelegramWebApp(): TelegramWebAppLike | null {
  if (typeof window === "undefined") return null;
  return window.Telegram?.WebApp ?? null;
}

export function getInitData(): string {
  const wa = getTelegramWebApp();
  if (wa?.initData) return wa.initData;
  // Fallback for non-Telegram preview: an empty string. The server skips
  // strict validation when NODE_ENV !== production.
  return "";
}

export function initTelegram(): void {
  const wa = getTelegramWebApp();
  if (!wa) return;
  try {
    wa.ready();
    wa.expand();
    wa.setHeaderColor?.("#050510");
    wa.setBackgroundColor?.("#050510");
  } catch {
    /* ignore */
  }
}
