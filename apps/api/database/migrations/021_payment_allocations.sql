ALTER TABLE payment_requests ADD COLUMN checkout jsonb;
ALTER TABLE invoices ADD COLUMN receipt_hash text UNIQUE;
CREATE TABLE payment_allocations(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),invoice_id uuid REFERENCES invoices(id) NOT NULL,label text NOT NULL,amount bigint NOT NULL CHECK(amount>=0),method text NOT NULL,lines jsonb NOT NULL);
CREATE TABLE gift_transactions(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),card_id uuid NOT NULL REFERENCES gift_cards(id),invoice_id uuid NOT NULL REFERENCES invoices(id),amount bigint NOT NULL,reference uuid UNIQUE NOT NULL);
CREATE TABLE refund_requests(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),invoice_id uuid NOT NULL REFERENCES invoices(id),amount bigint NOT NULL CHECK(amount>0),reason text NOT NULL,
 requested_by uuid NOT NULL REFERENCES users(id),decided_by uuid REFERENCES users(id),status text NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','approved','rejected')),created_at timestamptz NOT NULL DEFAULT now(),decided_at timestamptz);
CREATE UNIQUE INDEX refund_once ON refund_requests(invoice_id) WHERE status='pending';
CREATE TABLE reconciliation(day date NOT NULL,method text NOT NULL,expected bigint NOT NULL,counted bigint NOT NULL,notes text NOT NULL,actor_id uuid NOT NULL REFERENCES users(id),created_at timestamptz NOT NULL DEFAULT now(),PRIMARY KEY(day,method));
