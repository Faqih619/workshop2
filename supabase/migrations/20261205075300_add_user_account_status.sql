ALTER TABLE "public"."users"
  ADD COLUMN IF NOT EXISTS "account_status" text NOT NULL DEFAULT 'active';

ALTER TABLE "public"."users"
  DROP CONSTRAINT IF EXISTS "users_account_status_check";

ALTER TABLE "public"."users"
  ADD CONSTRAINT "users_account_status_check"
  CHECK (account_status IN ('active', 'pending', 'rejected', 'deactivated'));
