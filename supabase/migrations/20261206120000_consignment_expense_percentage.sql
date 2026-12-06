-- Owner's share of a consigned car's expenses, separate from the revenue split.
-- NULL = same as the revenue split (owner_percentage), which keeps existing
-- consignments behaving exactly as before.
ALTER TABLE consignments
  ADD COLUMN IF NOT EXISTS owner_expense_percentage numeric
  CHECK (owner_expense_percentage IS NULL OR (owner_expense_percentage >= 0 AND owner_expense_percentage <= 100));

ALTER TABLE consignment_owners
  ADD COLUMN IF NOT EXISTS default_expense_percentage numeric
  CHECK (default_expense_percentage IS NULL OR (default_expense_percentage >= 0 AND default_expense_percentage <= 100));
