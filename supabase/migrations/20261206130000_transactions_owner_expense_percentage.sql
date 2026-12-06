-- Per-expense override of the consignment owner's share (%) for an expense on
-- a consigned car (e.g. title transfer paid 100% by the owner). NULL = use the
-- consignment's general expense split.
ALTER TABLE transactions
  ADD COLUMN IF NOT EXISTS owner_expense_percentage numeric
  CHECK (owner_expense_percentage IS NULL OR (owner_expense_percentage >= 0 AND owner_expense_percentage <= 100));
