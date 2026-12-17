-- Etapa "O que você vai usar?" no onboarding operacional.

DO $$
DECLARE
  constraint_name text;
BEGIN
  FOR constraint_name IN
    SELECT con.conname
    FROM pg_constraint con
    JOIN pg_class rel ON rel.oid = con.conrelid
    JOIN pg_namespace nsp ON nsp.oid = rel.relnamespace
    WHERE nsp.nspname = 'public'
      AND rel.relname = 'acquisition_onboarding_sessions'
      AND con.contype = 'c'
      AND pg_get_constraintdef(con.oid) ILIKE '%current_step%'
  LOOP
    EXECUTE format(
      'ALTER TABLE public.acquisition_onboarding_sessions DROP CONSTRAINT %I',
      constraint_name
    );
  END LOOP;
END $$;

ALTER TABLE public.acquisition_onboarding_sessions
  ADD CONSTRAINT acquisition_onboarding_sessions_current_step_check
  CHECK (current_step IN ('provision', 'company', 'modules', 'users', 'whatsapp', 'completed'));

COMMENT ON COLUMN public.acquisition_onboarding_sessions.current_step IS
  'Etapa ativa do wizard: company | modules | users | whatsapp | completed';
