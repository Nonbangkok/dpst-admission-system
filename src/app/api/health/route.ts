import { sql } from "drizzle-orm";
import { db } from "@/db";

// Always run the check: a cached "ok" would hide an outage
export const dynamic = "force-dynamic";

const DB_TIMEOUT_MS = 3000;

/**
 * Health check for uptime monitors and the process manager.
 * Returns 200 {"status":"ok"} when the app and the database answer, 503 otherwise.
 * Deliberately says nothing else (no versions, hosts or error details).
 */
export async function GET() {
  let database: "ok" | "error" = "ok";
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    await Promise.race([
      db.execute(sql`select 1`),
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error("timeout")), DB_TIMEOUT_MS);
      }),
    ]);
  } catch (error) {
    console.error("Health check: database ping failed:", error);
    database = "error";
  } finally {
    clearTimeout(timer);
  }

  const ok = database === "ok";
  return Response.json(
    { status: ok ? "ok" : "error", database },
    { status: ok ? 200 : 503, headers: { "Cache-Control": "no-store" } }
  );
}
