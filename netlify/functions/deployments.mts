import type { Config, Context } from "@netlify/functions";
import { desc, eq, sql } from "drizzle-orm";
import { db } from "../../db/index.js";
import { deployments } from "../../db/schema.js";

const ENVIRONMENTS = ["dev", "staging", "production"] as const;
const STATUSES = ["pending", "in_progress", "succeeded", "failed", "rolled_back"] as const;

type Input = Record<string, unknown>;

function badRequest(message: string) {
  return Response.json({ error: message }, { status: 400 });
}

function str(value: unknown, max: number): string | undefined {
  if (value === undefined || value === null) return undefined;
  if (typeof value !== "string") return undefined;
  return value.trim().slice(0, max);
}

// Validates a request body. With `partial`, only fields present are checked (for PATCH).
function parse(body: Input, partial: boolean) {
  const out: Partial<typeof deployments.$inferInsert> = {};
  const errors: string[] = [];

  const service = str(body.service, 100);
  if (service !== undefined) {
    if (!service) errors.push("service cannot be empty");
    else out.service = service;
  } else if (!partial) errors.push("service is required");

  const version = str(body.version, 50);
  if (version !== undefined) {
    if (!version) errors.push("version cannot be empty");
    else out.version = version;
  } else if (!partial) errors.push("version is required");

  if (body.environment !== undefined) {
    if (!ENVIRONMENTS.includes(body.environment as never)) errors.push(`environment must be one of ${ENVIRONMENTS.join(", ")}`);
    else out.environment = body.environment as string;
  }
  if (body.status !== undefined) {
    if (!STATUSES.includes(body.status as never)) errors.push(`status must be one of ${STATUSES.join(", ")}`);
    else out.status = body.status as string;
  }
  const deployedBy = str(body.deployedBy, 100);
  if (deployedBy !== undefined) out.deployedBy = deployedBy;
  const notes = str(body.notes, 1000);
  if (notes !== undefined) out.notes = notes;

  return { values: out, errors };
}

async function readJson(req: Request): Promise<Input | null> {
  try {
    const data = await req.json();
    return data && typeof data === "object" && !Array.isArray(data) ? (data as Input) : null;
  } catch {
    return null;
  }
}

export default async (req: Request, context: Context) => {
  const idParam = context.params.id;

  try {
    // Collection routes: /api/deployments
    if (idParam === undefined) {
      if (req.method === "GET") {
        const url = new URL(req.url);
        const env = url.searchParams.get("environment");
        const query = db.select().from(deployments);
        const rows = env && ENVIRONMENTS.includes(env as never)
          ? await query.where(eq(deployments.environment, env)).orderBy(desc(deployments.createdAt)).limit(200)
          : await query.orderBy(desc(deployments.createdAt)).limit(200);
        return Response.json(rows);
      }

      if (req.method === "POST") {
        const body = await readJson(req);
        if (!body) return badRequest("Request body must be a JSON object");
        const { values, errors } = parse(body, false);
        if (errors.length) return badRequest(errors.join("; "));
        const [row] = await db.insert(deployments).values(values as typeof deployments.$inferInsert).returning();
        return Response.json(row, { status: 201 });
      }

      return new Response("Method not allowed", { status: 405, headers: { Allow: "GET, POST" } });
    }

    // Item routes: /api/deployments/:id
    const id = Number(idParam);
    if (!Number.isInteger(id) || id <= 0) return badRequest("Invalid id");

    if (req.method === "GET") {
      const [row] = await db.select().from(deployments).where(eq(deployments.id, id));
      return row ? Response.json(row) : Response.json({ error: "Not found" }, { status: 404 });
    }

    if (req.method === "PATCH") {
      const body = await readJson(req);
      if (!body) return badRequest("Request body must be a JSON object");
      const { values, errors } = parse(body, true);
      if (errors.length) return badRequest(errors.join("; "));
      if (Object.keys(values).length === 0) return badRequest("No updatable fields provided");
      const [row] = await db
        .update(deployments)
        .set({ ...values, updatedAt: sql`now()` })
        .where(eq(deployments.id, id))
        .returning();
      return row ? Response.json(row) : Response.json({ error: "Not found" }, { status: 404 });
    }

    if (req.method === "DELETE") {
      const [row] = await db.delete(deployments).where(eq(deployments.id, id)).returning({ id: deployments.id });
      return row ? new Response(null, { status: 204 }) : Response.json({ error: "Not found" }, { status: 404 });
    }

    return new Response("Method not allowed", { status: 405, headers: { Allow: "GET, PATCH, DELETE" } });
  } catch (err) {
    console.error("deployments API error", err);
    return Response.json({ error: "Internal server error" }, { status: 500 });
  }
};

export const config: Config = {
  path: ["/api/deployments", "/api/deployments/:id"],
};
