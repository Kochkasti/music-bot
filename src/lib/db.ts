import { PrismaClient } from "@prisma/client";

/**
 * Prisma client singleton.
 *
 * In the sandbox / first-run preview there is often no DATABASE_URL wired up.
 * We build the client lazily and guard every call site with `isDbAvailable`
 * so the app renders a graceful empty/demo state instead of crashing.
 */
const globalForPrisma = globalThis as unknown as {
  __prismaClient?: PrismaClient;
  __prismaError?: unknown;
};

function createClient(): PrismaClient | null {
  const url = process.env.DATABASE_URL;
  // Only attempt a real Postgres connection. A SQLite-looking URL (file: ...)
  // inherited from another workspace would mismatch our postgresql schema, so
  // we treat it as "no DB" and the API falls back to demo data.
  if (!url || !/^postgres(ql)?:\/\//i.test(url)) {
    return null;
  }
  try {
    return new PrismaClient();
  } catch (e) {
    globalForPrisma.__prismaError = e;
    return null;
  }
}

export const db: PrismaClient | null =
  globalForPrisma.__prismaClient ?? createClient();

if (db && !globalForPrisma.__prismaClient) {
  globalForPrisma.__prismaClient = db;
}

export const isDbAvailable = Boolean(db);
