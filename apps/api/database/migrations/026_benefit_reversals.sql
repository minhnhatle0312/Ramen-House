ALTER TABLE refund_requests DROP CONSTRAINT refund_requests_amount_check;
ALTER TABLE refund_requests ADD CONSTRAINT refund_requests_amount_check CHECK (amount>=0);
CREATE UNIQUE INDEX one_zero_balance_reversal ON refund_requests(invoice_id) WHERE amount=0 AND status='approved';
CREATE INDEX payment_parts_shift ON cash_installments(shift_id,business_date);
CREATE INDEX gift_by_invoice ON gift_transactions(invoice_id);
CREATE INDEX refunds_per_invoice ON invoice_adjustments(invoice_id);
CREATE INDEX roster_period ON work_roster(user_id,starts,ends);
