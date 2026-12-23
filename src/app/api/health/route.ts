import { sql } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/lib/db";

export async function GET() {
  let database: "connected" | "not_configured" | "error" = "not_configured";

  if (process.env.DATABASE_URL) {
    try {
      await db.execute(sql`select 1`);
      database = "connected";
    } catch {
      database = "error";
    }
  }

  return NextResponse.json(
    {
      status: database === "error" ? "degraded" : "ok",
      service: "twiggy-genie",
      database,
      timestamp: new Date().toISOString(),
    },
    { status: database === "error" ? 503 : 200 }
  );
}
