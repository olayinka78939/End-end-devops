import { pgTable, serial, text, timestamp } from "drizzle-orm/pg-core";

// A single release/deployment of a service to an environment.
export const deployments = pgTable("deployments", {
  id: serial().primaryKey(),
  service: text().notNull(),
  version: text().notNull(),
  environment: text().notNull().default("staging"), // dev | staging | production
  status: text().notNull().default("pending"), // pending | in_progress | succeeded | failed | rolled_back
  deployedBy: text("deployed_by").notNull().default(""),
  notes: text().notNull().default(""),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export type Deployment = typeof deployments.$inferSelect;
export type NewDeployment = typeof deployments.$inferInsert;
