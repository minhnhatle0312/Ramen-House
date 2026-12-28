CREATE INDEX report_batches ON order_batches(session_id);
CREATE INDEX report_lines ON order_lines(batch_id);
CREATE INDEX report_actions ON kitchen_events(actor_id,created_at);
CREATE INDEX report_refunds ON invoice_adjustments(business_date);
CREATE INDEX report_movements ON stock_movements(created_at,kind);
