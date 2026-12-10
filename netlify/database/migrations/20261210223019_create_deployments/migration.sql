CREATE TABLE "deployments" (
	"id" serial PRIMARY KEY,
	"service" text NOT NULL,
	"version" text NOT NULL,
	"environment" text DEFAULT 'staging' NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"deployed_by" text DEFAULT '' NOT NULL,
	"notes" text DEFAULT '' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
