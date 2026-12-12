-- Owner payouts: money the operator has paid a consignment owner.
-- Lets the dashboard show "paid to date" and what is still owed, and lets the
-- owner portal list the payments the owner has received. Recording a payout
-- moves no money; it is a record of a payment made outside the app.
--
-- amount        what was paid, always positive
-- paid_on       the day it was paid
-- period_month  optional 'YYYY-MM' the payment covers
-- method        free text: Zelle, check, bank transfer...
-- note          optional note; shown to the owner in the portal

CREATE TABLE IF NOT EXISTS owner_payouts (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id     uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  owner_id      uuid NOT NULL REFERENCES consignment_owners(id) ON DELETE CASCADE,
  amount        numeric(12,2) NOT NULL CHECK (amount > 0),
  paid_on       date NOT NULL DEFAULT current_date,
  period_month  text CHECK (period_month IS NULL OR period_month ~ '^[0-9]{4}-(0[1-9]|1[0-2])$'),
  method        text,
  note          text,
  created_by    uuid DEFAULT auth.uid(),
  created_at    timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_owner_payouts_tenant ON owner_payouts (tenant_id);
CREATE INDEX IF NOT EXISTS idx_owner_payouts_owner ON owner_payouts (owner_id, paid_on DESC);

ALTER TABLE owner_payouts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS owner_payouts_tenant ON owner_payouts;
CREATE POLICY owner_payouts_tenant ON owner_payouts
  FOR ALL TO authenticated
  USING (tenant_id = (SELECT current_tenant_id()))
  WITH CHECK (tenant_id = (SELECT current_tenant_id()));

DROP POLICY IF EXISTS superuser_owner_payouts_all ON owner_payouts;
CREATE POLICY superuser_owner_payouts_all ON owner_payouts
  FOR ALL TO authenticated
  USING ((SELECT is_superuser()));

COMMENT ON TABLE owner_payouts IS 'Payments the operator made to a consignment owner (a record only; no money moves).';
