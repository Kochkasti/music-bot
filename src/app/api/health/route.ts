import { NextResponse } from "next/server";
import { isDbAvailable } from "@/lib/db";

export const dynamic = "force-dynamic";

export function GET() {
  return NextResponse.json({ ok: true, db: isDbAvailable });
}
