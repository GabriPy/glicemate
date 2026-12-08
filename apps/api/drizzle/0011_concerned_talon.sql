CREATE TABLE "security_reports" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"reporter_name" text,
	"reporter_email" text NOT NULL,
	"category" text DEFAULT 'other' NOT NULL,
	"subject" text NOT NULL,
	"description" text NOT NULL,
	"affected_url" text,
	"steps" text,
	"status" text DEFAULT 'new' NOT NULL,
	"ip_address" text,
	"user_agent" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX "security_reports_created_idx" ON "security_reports" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX "security_reports_status_idx" ON "security_reports" USING btree ("status");