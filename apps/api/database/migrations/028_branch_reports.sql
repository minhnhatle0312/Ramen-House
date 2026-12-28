CREATE VIEW branch_daily AS
 WITH sales AS (
 SELECT business_date AS day,count(*) AS bills,sum(total+coalesce((snapshot->'policy'->>'gift')::bigint,0)) AS gross,
 sum((snapshot->>'guestCount')::int) AS guests FROM invoices WHERE NOT is_simulated GROUP BY 1),
 refunds AS (SELECT day,-sum(amount) AS back FROM register_entries WHERE method<>'simulated_qr' AND amount<0 AND kind IN ('refund','card') GROUP BY 1)
 SELECT day,coalesce(bills,0) AS bills,coalesce(guests,0) AS guests,coalesce(gross,0) AS gross,coalesce(back,0) AS refunded,coalesce(gross,0)-coalesce(back,0) AS net
 FROM sales FULL JOIN refunds USING(day);
REVOKE ALL ON branch_daily FROM PUBLIC;
