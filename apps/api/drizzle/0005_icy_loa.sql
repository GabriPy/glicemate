CREATE TABLE "caregiver_shares" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"owner_user_id" uuid NOT NULL,
	"caregiver_user_id" uuid,
	"invited_email" text NOT NULL,
	"token_hash" text NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"accepted_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "caregiver_shares" ADD CONSTRAINT "caregiver_shares_owner_user_id_users_id_fk" FOREIGN KEY ("owner_user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "caregiver_shares" ADD CONSTRAINT "caregiver_shares_caregiver_user_id_users_id_fk" FOREIGN KEY ("caregiver_user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "caregiver_shares_token_hash_unique" ON "caregiver_shares" USING btree ("token_hash");--> statement-breakpoint
CREATE INDEX "caregiver_shares_owner_idx" ON "caregiver_shares" USING btree ("owner_user_id");--> statement-breakpoint
CREATE INDEX "caregiver_shares_caregiver_idx" ON "caregiver_shares" USING btree ("caregiver_user_id");