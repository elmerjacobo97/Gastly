CREATE TABLE public.events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
  name text NOT NULL CHECK (char_length(btrim(name)) BETWEEN 1 AND 120),
  description text CHECK (description IS NULL OR char_length(description) <= 1000),
  budget_amount numeric(12, 2) CHECK (budget_amount IS NULL OR budget_amount > 0),
  currency text NOT NULL DEFAULT 'PEN' CHECK (currency IN ('PEN', 'USD', 'MXN')),
  color text NOT NULL DEFAULT '#1d42d0',
  start_date date,
  end_date date,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'archived')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT events_end_date_after_start CHECK (
    start_date IS NULL OR end_date IS NULL OR end_date >= start_date
  )
);

CREATE UNIQUE INDEX events_user_id_lower_name_idx
  ON public.events (user_id, lower(btrim(name)));

CREATE INDEX events_user_id_status_idx
  ON public.events (user_id, status, created_at DESC);

ALTER TABLE public.events ENABLE ROW LEVEL SECURITY;

CREATE POLICY events_all_own
  ON public.events FOR ALL TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

GRANT SELECT, INSERT, UPDATE, DELETE
  ON TABLE public.events TO authenticated, service_role;

ALTER TABLE public.transactions
  ADD COLUMN event_id uuid REFERENCES public.events (id) ON DELETE SET NULL;

CREATE INDEX idx_transactions_event_id
  ON public.transactions (user_id, event_id)
  WHERE event_id IS NOT NULL;

ALTER TABLE public.telegram_connections
  ADD COLUMN active_event_id uuid REFERENCES public.events (id) ON DELETE SET NULL;

CREATE INDEX idx_telegram_connections_active_event_id
  ON public.telegram_connections (active_event_id)
  WHERE active_event_id IS NOT NULL;

CREATE OR REPLACE FUNCTION public.set_events_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

CREATE TRIGGER events_set_updated_at
  BEFORE UPDATE ON public.events
  FOR EACH ROW
  EXECUTE FUNCTION public.set_events_updated_at();

CREATE OR REPLACE FUNCTION public.clear_archived_telegram_active_event()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.status = 'archived' AND OLD.status IS DISTINCT FROM 'archived' THEN
    UPDATE public.telegram_connections
    SET active_event_id = NULL
    WHERE active_event_id = NEW.id;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER events_clear_archived_telegram_active_event
  AFTER UPDATE OF status ON public.events
  FOR EACH ROW
  EXECUTE FUNCTION public.clear_archived_telegram_active_event();

CREATE OR REPLACE FUNCTION public.enforce_transaction_event_ownership()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NEW.event_id IS NOT NULL AND NOT EXISTS (
    SELECT 1
    FROM public.events
    WHERE id = NEW.event_id
      AND user_id = NEW.user_id
  ) THEN
    RAISE EXCEPTION 'Event does not belong to transaction owner'
      USING errcode = '23503';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER transactions_enforce_event_ownership
  BEFORE INSERT OR UPDATE OF event_id, user_id ON public.transactions
  FOR EACH ROW
  EXECUTE FUNCTION public.enforce_transaction_event_ownership();

CREATE OR REPLACE FUNCTION public.enforce_telegram_active_event_ownership()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NEW.active_event_id IS NOT NULL AND NOT EXISTS (
    SELECT 1
    FROM public.events
    WHERE id = NEW.active_event_id
      AND user_id = NEW.user_id
      AND status = 'active'
  ) THEN
    RAISE EXCEPTION 'Active event must belong to user and be active'
      USING errcode = '23503';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER telegram_connections_enforce_active_event_ownership
  BEFORE INSERT OR UPDATE OF active_event_id, user_id ON public.telegram_connections
  FOR EACH ROW
  EXECUTE FUNCTION public.enforce_telegram_active_event_ownership();
