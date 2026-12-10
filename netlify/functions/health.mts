import type { Config } from "@netlify/functions";
import { sql } from "drizzle-orm";
import { db } from "../../db/index.js";

// Reports the health of the application tier and its connection to the data tier.
export default async () => {
  const started = Date.now();
  try {
    await db.execute(sql`select 1`);
    return Response.json({ status: "ok", api: "up", database: "up", latencyMs: Date.now() - started });
  } catch (err) {
    console.error("health check failed", err);
    return Response.json({ status: "degraded", api: "up", database: "down" }, { status: 503 });
  }
};

export const config: Config = {
  path: "/api/health",
};
