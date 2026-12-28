CREATE TABLE customers(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), email text UNIQUE NOT NULL, display_name text NOT NULL, password_hash text NOT NULL,
 recovery_hash text, birthday date, avatar text NOT NULL DEFAULT '', consent boolean NOT NULL DEFAULT false, preferences jsonb NOT NULL DEFAULT '{}',
 favorites uuid[] NOT NULL DEFAULT '{}', recipes jsonb NOT NULL DEFAULT '[]', version integer NOT NULL DEFAULT 1,
 created_at timestamptz NOT NULL DEFAULT now(), deleted_at timestamptz
);
CREATE TABLE customer_sessions(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),customer_id uuid NOT NULL REFERENCES customers(id), token_hash text UNIQUE NOT NULL,
 device text NOT NULL,created_at timestamptz NOT NULL DEFAULT now(),expires_at timestamptz NOT NULL
);
CREATE INDEX customer_devices ON customer_sessions(customer_id);
ALTER TABLE reservations ADD COLUMN customer_id uuid REFERENCES customers(id);
ALTER TABLE invoices ADD COLUMN customer_id uuid REFERENCES customers(id);
CREATE INDEX member_receipts ON invoices(customer_id);
CREATE TABLE customer_passes(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),customer_id uuid NOT NULL REFERENCES customers(id),code_hash text UNIQUE NOT NULL,
 max_points int NOT NULL CHECK(max_points>=0),expires_at timestamptz NOT NULL DEFAULT now()+interval '10 minutes',used_at timestamptz);
CREATE TABLE customer_surveys(invoice_id uuid PRIMARY KEY REFERENCES invoices(id),customer_id uuid NOT NULL REFERENCES customers(id),score int NOT NULL CHECK(score BETWEEN 1 AND 5),comment text NOT NULL,created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE membership_tiers(rank int PRIMARY KEY,name text NOT NULL,minimum int NOT NULL CHECK(minimum>=0),discount int NOT NULL CHECK(discount BETWEEN 0 AND 100),benefit text NOT NULL,version int NOT NULL DEFAULT 1);
INSERT INTO membership_tiers(rank,name,minimum,discount,benefit) VALUES
 (1,'Ramen Rookie',0,0,'Mã chào mừng HELLO'),(2,'Sakura',500,0,'Mã TOPPING'),(3,'Samurai',1500,5,'Giảm 5%'),(4,'Shogun',3000,8,'Giảm 8%'),(5,'Ramen Master',5000,10,'Giảm 10%');
CREATE TABLE point_ledger(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),customer_id uuid NOT NULL REFERENCES customers(id),invoice_id uuid NOT NULL REFERENCES invoices(id),
 amount int NOT NULL,kind text NOT NULL CHECK(kind IN ('earn','redeem','reverse','restore')),reference uuid NOT NULL,created_at timestamptz NOT NULL DEFAULT now(),UNIQUE(reference,kind));
CREATE INDEX point_account ON point_ledger(customer_id);
CREATE VIEW member_balance AS SELECT c.id,coalesce(sum(p.amount),0)::int AS balance,
 coalesce(sum(p.amount) FILTER(WHERE p.kind IN ('earn','reverse')),0)::int AS earned FROM customers c LEFT JOIN point_ledger p ON p.customer_id=c.id GROUP BY c.id;
