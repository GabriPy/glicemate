CREATE TYPE "public"."insulin_kind" AS ENUM('bolus', 'basal', 'correction', 'other');--> statement-breakpoint
CREATE TABLE "carb_entries" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"grams" integer NOT NULL,
	"note" text,
	"taken_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "insulin_doses" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"units" double precision NOT NULL,
	"kind" "insulin_kind" DEFAULT 'bolus' NOT NULL,
	"note" text,
	"taken_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "notes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"text" text NOT NULL,
	"taken_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "carb_entries" ADD CONSTRAINT "carb_entries_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "insulin_doses" ADD CONSTRAINT "insulin_doses_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "notes" ADD CONSTRAINT "notes_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "carb_entries_user_taken_idx" ON "carb_entries" USING btree ("user_id","taken_at" desc);--> statement-breakpoint
CREATE INDEX "insulin_doses_user_taken_idx" ON "insulin_doses" USING btree ("user_id","taken_at" desc);--> statement-breakpoint
CREATE INDEX "notes_user_taken_idx" ON "notes" USING btree ("user_id","taken_at" desc);