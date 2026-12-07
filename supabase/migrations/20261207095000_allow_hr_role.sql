-- Allow 'hr' role on public.users (drop any legacy role check constraint first)
DO $$
DECLARE
  r RECORD;
BEGIN
  FOR r IN
    SELECT conname
    FROM pg_constraint
    WHERE conrelid = 'public.users'::regclass
      AND contype = 'c'
      AND pg_get_constraintdef(oid) ILIKE '%role%'
  LOOP
    EXECUTE format('ALTER TABLE public.users DROP CONSTRAINT IF EXISTS %I', r.conname);
  END LOOP;
END $$;

ALTER TABLE "public"."users"
  ADD CONSTRAINT "users_role_check"
  CHECK (role IN ('student', 'employer', 'hr', 'admin'));
