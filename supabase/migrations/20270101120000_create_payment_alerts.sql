-- Payment notices read from the user's bank emails, waiting for confirmation.
-- They are not transactions: reports only count what the user confirms.
CREATE TABLE public.payment_alerts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
  source text NOT NULL CHECK (source IN ('gmail')),
  source_id text NOT NULL CHECK (char_length(source_id) BETWEEN 1 AND 100),
  provider text NOT NULL CHECK (provider IN ('bcp', 'yape', 'interbank', 'prexpe')),
  direction text NOT NULL CHECK (direction IN ('out', 'in')),
  kind text NOT NULL CHECK (kind IN ('payment', 'card_payment')),
  amount numeric(12, 2) NOT NULL CHECK (amount > 0),
  currency text NOT NULL CHECK (currency IN ('PEN', 'USD')),
  counterparty text NOT NULL CHECK (char_length(btrim(counterparty)) BETWEEN 1 AND 120),
  operation_number text CHECK (operation_number IS NULL OR char_length(operation_number) <= 40),
  occurred_at timestamptz NOT NULL,
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'recorded', 'own_transfer', 'ignored')),
  transaction_id uuid REFERENCES public.transactions (id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, source, source_id)
);

CREATE INDEX payment_alerts_user_id_status_idx
  ON public.payment_alerts (user_id, status, occurred_at DESC);

CREATE INDEX payment_alerts_transaction_id_idx
  ON public.payment_alerts (transaction_id)
  WHERE transaction_id IS NOT NULL;

ALTER TABLE public.payment_alerts ENABLE ROW LEVEL SECURITY;

CREATE POLICY payment_alerts_select_own
  ON public.payment_alerts FOR SELECT TO authenticated
  USING ((SELECT auth.uid()) = user_id);

CREATE POLICY payment_alerts_update_own
  ON public.payment_alerts FOR UPDATE TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

-- Default privileges would allow more than the app needs.
REVOKE ALL ON TABLE public.payment_alerts FROM anon, authenticated;
GRANT SELECT, UPDATE (status, transaction_id)
  ON TABLE public.payment_alerts TO authenticated;
GRANT SELECT, INSERT ON TABLE public.payment_alerts TO service_role;

-- One revocable key per user. Only its SHA-256 hash is stored.
CREATE TABLE public.payment_alert_connections (
  user_id uuid PRIMARY KEY REFERENCES auth.users (id) ON DELETE CASCADE,
  token_hash text NOT NULL UNIQUE CHECK (token_hash ~ '^[0-9a-f]{64}$'),
  last_synced_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.payment_alert_connections ENABLE ROW LEVEL SECURITY;

CREATE POLICY payment_alert_connections_all_own
  ON public.payment_alert_connections FOR ALL TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

REVOKE ALL ON TABLE public.payment_alert_connections FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE
  ON TABLE public.payment_alert_connections TO authenticated;
GRANT SELECT, UPDATE
  ON TABLE public.payment_alert_connections TO service_role;
