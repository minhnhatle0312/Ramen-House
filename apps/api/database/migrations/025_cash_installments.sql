CREATE TABLE cash_installments (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 session_id uuid NOT NULL REFERENCES dining_sessions(id),
 payer text NOT NULL, amount bigint NOT NULL CHECK(amount>0),
 shift_id uuid NOT NULL REFERENCES shifts(id), business_date date NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(),
 invoice_id uuid REFERENCES invoices(id), returned_shift uuid REFERENCES shifts(id),
 returned_day date, returned_at timestamptz, reason text,
 CHECK (returned_shift IS NULL OR invoice_id IS NULL),
 CHECK ((returned_shift IS NULL)=(returned_at IS NULL) AND (returned_shift IS NULL)=(returned_day IS NULL))
);
CREATE INDEX installment_session ON cash_installments(session_id) WHERE invoice_id IS NULL AND returned_shift IS NULL;
CREATE INDEX installment_invoice ON cash_installments(invoice_id);
ALTER TABLE refund_requests ADD COLUMN approval_shift uuid REFERENCES shifts(id);
ALTER TABLE gift_transactions ADD COLUMN created_at timestamptz;
UPDATE gift_transactions g SET created_at=coalesce((SELECT decided_at FROM refund_requests WHERE id=g.reference),(SELECT issued_at FROM invoices WHERE id=g.invoice_id));
ALTER TABLE gift_transactions ALTER COLUMN created_at SET NOT NULL, ALTER COLUMN created_at SET DEFAULT now();
CREATE VIEW register_entries AS
 SELECT p.business_date AS day,p.shift_id,p.confirmed_at AS occurred,p.method,p.amount-coalesce((SELECT sum(c.amount) FROM cash_installments c WHERE c.invoice_id=i.id),0) AS amount,i.id AS invoice_id,'settlement' AS kind
 FROM payments p JOIN invoices i ON i.payment_id=p.id
 UNION ALL SELECT c.business_date,c.shift_id,c.created_at,'cash',c.amount,c.invoice_id,'advance' FROM cash_installments c
 UNION ALL SELECT c.returned_day,c.returned_shift,c.returned_at,'cash',-c.amount,NULL,'return' FROM cash_installments c WHERE returned_shift IS NOT NULL
 UNION ALL SELECT a.business_date,a.shift_id,a.created_at,CASE WHEN i.is_simulated THEN 'simulated_qr' ELSE 'cash' END,-a.amount,a.invoice_id,'refund' FROM invoice_adjustments a JOIN invoices i ON i.id=a.invoice_id
 UNION ALL SELECT (g.created_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date,coalesce(r.approval_shift,a.shift_id,p.shift_id),g.created_at,'gift',-g.amount,g.invoice_id,'card' FROM gift_transactions g JOIN invoices i ON i.id=g.invoice_id JOIN payments p ON p.id=i.payment_id LEFT JOIN invoice_adjustments a ON a.id=g.reference LEFT JOIN refund_requests r ON r.id=g.reference;
ALTER TABLE login_history ADD COLUMN unfamiliar boolean NOT NULL DEFAULT false;
ALTER TABLE membership_tiers ADD COLUMN booking_priority boolean NOT NULL DEFAULT false;
UPDATE membership_tiers SET booking_priority=true WHERE rank=5;
