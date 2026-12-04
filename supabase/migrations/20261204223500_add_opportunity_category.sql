CREATE TABLE IF NOT EXISTS "public"."opportunity_category" (
  "category_id" uuid                     NOT NULL DEFAULT gen_random_uuid(),
  "slug"        text                     NOT NULL,
  "label"       text                     NOT NULL,
  "is_active"   boolean                  NOT NULL DEFAULT true,
  "created_at"  timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT "opportunity_category_pkey" PRIMARY KEY ("category_id"),
  CONSTRAINT "opportunity_category_slug_key" UNIQUE ("slug")
);

ALTER TABLE "public"."opportunity_category"
  ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow read opportunity_category" ON "public"."opportunity_category";
CREATE POLICY "Allow read opportunity_category"
  ON "public"."opportunity_category"
  FOR SELECT
  TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "Allow manage opportunity_category" ON "public"."opportunity_category";
CREATE POLICY "Allow manage opportunity_category"
  ON "public"."opportunity_category"
  FOR ALL
  TO anon, authenticated
  USING (true)
  WITH CHECK (true);

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
  ON TABLE "public"."opportunity_category" TO "anon", "authenticated", "service_role";

INSERT INTO "public"."opportunity_category" ("slug", "label") VALUES
  ('internship',        'Internship'),
  ('graduate_role',     'Graduate Role'),
  ('micro_internship',  'Micro-internship'),
  ('hackathon',         'Hackathon'),
  ('recruitment_drive', 'Recruitment Drive'),
  ('networking_event',  'Networking Event')
ON CONFLICT ("slug") DO NOTHING;
