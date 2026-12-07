-- 1. Drop unused dead column profile.profile_code
ALTER TABLE "public"."profile"
  DROP COLUMN IF EXISTS "profile_code";

-- 2. Create public.company table
CREATE TABLE IF NOT EXISTS "public"."company" (
  "company_id"          uuid                     NOT NULL DEFAULT gen_random_uuid(),
  "company_name"        text                     NOT NULL,
  "ssm_number"          text                     NOT NULL,
  "industry"            text,
  "website"             text,
  "contact_name"        text,
  "contact_email"       text,
  "contact_phone"       text,
  "verification_status" text                     NOT NULL DEFAULT 'pending',
  "hr_email"            text,
  "created_at"          timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT "company_pkey" PRIMARY KEY ("company_id"),
  CONSTRAINT "company_verification_status_check"
    CHECK (verification_status IN ('pending', 'approved', 'rejected'))
);

ALTER TABLE "public"."company"
  ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow read company" ON "public"."company";
CREATE POLICY "Allow read company"
  ON "public"."company"
  FOR SELECT
  TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "Allow insert company" ON "public"."company";
CREATE POLICY "Allow insert company"
  ON "public"."company"
  FOR INSERT
  TO anon, authenticated
  WITH CHECK (true);

DROP POLICY IF EXISTS "Allow update company" ON "public"."company";
CREATE POLICY "Allow update company"
  ON "public"."company"
  FOR UPDATE
  TO anon, authenticated
  USING (true)
  WITH CHECK (true);

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
  ON TABLE "public"."company" TO "anon", "authenticated", "service_role";

-- 3. Add company_id, is_company_admin, and job_title to public.profile
ALTER TABLE "public"."profile"
  ADD COLUMN IF NOT EXISTS "company_id" uuid,
  ADD COLUMN IF NOT EXISTS "is_company_admin" boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS "job_title" text;

ALTER TABLE "public"."profile"
  DROP CONSTRAINT IF EXISTS "profile_company_id_fkey";

ALTER TABLE "public"."profile"
  ADD CONSTRAINT "profile_company_id_fkey"
  FOREIGN KEY ("company_id") REFERENCES "public"."company"("company_id") ON DELETE SET NULL;

-- 4. Backfill existing seeded companies from profile.company_name (keep E000001-E000005 as employer)
INSERT INTO "public"."company" (
  "company_name",
  "ssm_number",
  "industry",
  "contact_name",
  "contact_email",
  "verification_status"
)
SELECT DISTINCT ON (TRIM(p.company_name))
  TRIM(p.company_name),
  'SSM-' || UPPER(LEFT(REGEXP_REPLACE(TRIM(p.company_name), '[^A-Za-z0-9]', '', 'g'), 6)) || '-2026',
  'Technology',
  p.full_name,
  u.email,
  'approved'
FROM "public"."profile" p
JOIN "public"."users" u ON u.user_id = p.user_id
WHERE p.company_name IS NOT NULL
  AND TRIM(p.company_name) <> ''
  AND NOT EXISTS (
    SELECT 1 FROM "public"."company" c
    WHERE LOWER(c.company_name) = LOWER(TRIM(p.company_name))
  );

UPDATE "public"."profile" p
SET "company_id" = c.company_id
FROM "public"."company" c
WHERE p.company_id IS NULL
  AND p.company_name IS NOT NULL
  AND LOWER(TRIM(p.company_name)) = LOWER(c.company_name);

-- 5. Normalize opportunity.opportunity_type to clean slugs and align networking_event label
UPDATE "public"."opportunity_category"
SET "label" = 'Corporate Networking Event'
WHERE "slug" = 'networking_event';

UPDATE "public"."opportunity"
SET "opportunity_type" = CASE
  WHEN LOWER(TRIM(opportunity_type)) IN ('internship') THEN 'internship'
  WHEN LOWER(TRIM(opportunity_type)) IN ('graduate role', 'graduate_role') THEN 'graduate_role'
  WHEN LOWER(TRIM(opportunity_type)) IN ('micro-internship', 'micro_internship') THEN 'micro_internship'
  WHEN LOWER(TRIM(opportunity_type)) IN ('hackathon') THEN 'hackathon'
  WHEN LOWER(TRIM(opportunity_type)) IN ('corporate networking event', 'networking event', 'networking_event') THEN 'networking_event'
  WHEN LOWER(TRIM(opportunity_type)) IN ('recruitment drive', 'recruitment_drive') THEN 'recruitment_drive'
  ELSE opportunity_type
END
WHERE opportunity_type IS NOT NULL;
