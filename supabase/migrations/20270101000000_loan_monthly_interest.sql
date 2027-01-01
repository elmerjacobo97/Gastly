-- First monthly interest cut. NULL means one month after the disbursement.
ALTER TABLE public.loan_disbursements
  ADD COLUMN first_interest_on date,
  ADD CONSTRAINT loan_disbursements_first_interest_on_check
  CHECK (first_interest_on IS NULL OR first_interest_on >= occurred_on);

-- Payments normally cover interest first; these only lower the principal.
ALTER TABLE public.loan_payments
  ADD COLUMN principal_only boolean NOT NULL DEFAULT false;
