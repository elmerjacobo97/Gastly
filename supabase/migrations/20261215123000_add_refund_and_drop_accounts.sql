-- Add 'refund' as a valid transaction type and remove the accounts feature from the schema.

-- 1. Allow 'refund' in transactions.type
ALTER TABLE public.transactions
  DROP CONSTRAINT IF EXISTS transactions_type_check;

ALTER TABLE public.transactions
  ADD CONSTRAINT transactions_type_check
  CHECK (type = ANY (ARRAY['expense'::text, 'income'::text, 'refund'::text]));

-- 2. Drop triggers and functions related to accounts
DROP TRIGGER IF EXISTS recurring_expenses_no_savings_account ON public.recurring_expenses;
DROP TRIGGER IF EXISTS installment_purchases_no_savings_account ON public.installment_purchases;
DROP FUNCTION IF EXISTS public.check_account_not_savings();
DROP FUNCTION IF EXISTS public.decrement_account_balance(uuid, numeric);
DROP FUNCTION IF EXISTS public.increment_account_balance(uuid, numeric);

-- 3. Drop account columns and index from dependent tables
DROP INDEX IF EXISTS public.idx_transactions_account_id;

ALTER TABLE public.transactions
  DROP COLUMN IF EXISTS account_id,
  DROP COLUMN IF EXISTS account_amount;

ALTER TABLE public.recurring_expenses
  DROP COLUMN IF EXISTS account_id;

ALTER TABLE public.installment_purchases
  DROP COLUMN IF EXISTS account_id;

-- 4. Drop account tables
DROP TABLE IF EXISTS public.account_transfers;
DROP TABLE IF EXISTS public.accounts;
