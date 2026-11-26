import { connection } from "next/server";
import { query } from "@/lib/db";

// Used by Render's health check: confirms the app can reach PostgreSQL.
export async function GET() {
  await connection();
  try {
    await query("SELECT 1");
    return Response.json({ ok: true });
  } catch (err) {
    console.error("health check failed", err);
    return Response.json({ ok: false }, { status: 503 });
  }
}
