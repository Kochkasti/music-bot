"use client";

import type { TrackDTO } from "@/types";

const GRADIENTS: [string, string, string][] = [
  ["#8b5cf6", "#3b82f6", "#6366f1"], // purple-blue-indigo
  ["#a855f7", "#6366f1", "#3b82f6"],
  ["#8b5cf6", "#ec4899", "#6366f1"],
  ["#3b82f6", "#8b5cf6", "#06b6d4"],
  ["#6366f1", "#8b5cf6", "#a855f7"],
  ["#06b6d4", "#3b82f6", "#8b5cf6"],
];

export function hashString(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) {
    h = (h * 31 + s.charCodeAt(i)) >>> 0;
  }
  return h;
}

export function gradientForSeed(seed: number | string): string {
  const n = typeof seed === "number" ? seed : hashString(seed);
  const [a, b, c] = GRADIENTS[n % GRADIENTS.length];
  return `linear-gradient(135deg, ${a} 0%, ${b} 50%, ${c} 100%)`;
}

export function gradientForTrack(track: TrackDTO): string {
  return gradientForSeed(track.id);
}

export function initialOf(name: string): string {
  const t = (name || "").trim();
  if (!t) return "?";
  return t.charAt(0).toUpperCase();
}
