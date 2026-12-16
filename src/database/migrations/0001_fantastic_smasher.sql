CREATE TABLE "address_pool" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"network" text NOT NULL,
	"address" text NOT NULL,
	"assigned_user_id" uuid,
	"status" text DEFAULT 'active' NOT NULL,
	"assigned_at" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "address_pool_address_unique" UNIQUE("address")
);
--> statement-breakpoint
ALTER TABLE "address_pool" ADD CONSTRAINT "address_pool_assigned_user_id_users_id_fk" FOREIGN KEY ("assigned_user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;