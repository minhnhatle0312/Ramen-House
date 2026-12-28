INSERT INTO permissions VALUES ('facilities.manage','Quản lý thiết bị và bảo trì'),('training.manage','Đào tạo và tuyển dụng'),('branches.read','Báo cáo liên chi nhánh');
INSERT INTO role_permissions SELECT 'admin',code FROM permissions ON CONFLICT DO NOTHING;
INSERT INTO role_permissions VALUES('manager','facilities.manage'),('manager','training.manage');
CREATE TABLE takeaway (
 id uuid PRIMARY KEY, lookup_hash text UNIQUE NOT NULL, number bigint GENERATED ALWAYS AS IDENTITY,
 name text NOT NULL,phone text NOT NULL,pickup timestamptz NOT NULL, lines jsonb NOT NULL, total bigint NOT NULL,
 status text NOT NULL DEFAULT 'waiting' CHECK(status IN ('waiting','accepted','declined','completed','cancelled')),
 version int NOT NULL DEFAULT 1,session_id uuid UNIQUE REFERENCES dining_sessions(id),created_at timestamptz DEFAULT now(),reason text NOT NULL DEFAULT ''
);
CREATE INDEX takeaway_queue ON takeaway(status,pickup);
CREATE TABLE staff_board (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),kind text NOT NULL CHECK(kind IN ('equipment','maintenance','clean','lost','lesson','chat','job')),
 title text NOT NULL,body text NOT NULL,due date,parent_id uuid REFERENCES staff_board(id),actor uuid NOT NULL REFERENCES users(id),created_at timestamptz NOT NULL DEFAULT now(),
 completed_at timestamptz,completed_by uuid REFERENCES users(id),resolution text,version int NOT NULL DEFAULT 1
);
CREATE INDEX board_queue ON staff_board(kind,completed_at,created_at);
CREATE TABLE lesson_reads(entry uuid REFERENCES staff_board(id),reader uuid REFERENCES users(id),read_at timestamptz DEFAULT now(),PRIMARY KEY(entry,reader));
CREATE TABLE recommendation_feedback(id uuid PRIMARY KEY,dish_id uuid NOT NULL REFERENCES dishes(id),liked boolean NOT NULL,created_at timestamptz DEFAULT now());
CREATE TABLE community_votes(customer_id uuid REFERENCES customers(id),month date,dish_id uuid NOT NULL REFERENCES dishes(id),PRIMARY KEY(customer_id,month));
ALTER TABLE customers ADD COLUMN referral uuid UNIQUE DEFAULT gen_random_uuid(), ADD COLUMN invited_by uuid REFERENCES customers(id);
CREATE TABLE seasonal_dishes(dish_id uuid PRIMARY KEY REFERENCES dishes(id),label text NOT NULL,until_day date NOT NULL,actor uuid NOT NULL REFERENCES users(id));
CREATE VIEW passport_lines AS
 SELECT i.customer_id,i.id AS invoice_id,i.business_date,l.dish_id,l.name_snapshot,l.options_snapshot,d.spicy,s.reservation_id,d.broth<>'' AS ramen,coalesce((i.snapshot->'seasonal') ? l.dish_id::text,false) AS seasonal
 FROM invoices i JOIN dining_sessions s ON s.id=i.session_id JOIN order_batches b ON b.session_id=i.session_id JOIN order_lines l ON l.batch_id=b.id JOIN dishes d ON d.id=l.dish_id
 WHERE i.customer_id IS NOT NULL AND NOT i.is_simulated AND EXISTS(SELECT 1 FROM kitchen_tasks k WHERE k.line_id=l.id AND k.state='served')
 AND NOT EXISTS(SELECT 1 FROM refund_requests rr WHERE rr.invoice_id=i.id AND status='approved' GROUP BY rr.invoice_id HAVING sum(rr.amount)>=i.total+coalesce((i.snapshot->'policy'->>'gift')::bigint,0));
