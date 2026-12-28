CREATE TABLE vouchers(code text PRIMARY KEY,kind text NOT NULL CHECK(kind IN ('percent','fixed','topping','trio')),value int NOT NULL,
 audience text NOT NULL DEFAULT 'all',min_rank int NOT NULL DEFAULT 1,minimum bigint NOT NULL DEFAULT 0,
 days int[] NOT NULL DEFAULT '{1,2,3,4,5,6,7}',start_hour int NOT NULL DEFAULT 0,end_hour int NOT NULL DEFAULT 24,
 starts date NOT NULL DEFAULT CURRENT_DATE,ends date NOT NULL,quota int NOT NULL,per_member int NOT NULL DEFAULT 1,active boolean NOT NULL DEFAULT true,version int NOT NULL DEFAULT 1);
INSERT INTO vouchers(code,kind,value,audience,ends,quota) VALUES ('HELLO','percent',5,'new',CURRENT_DATE+365,10000);
INSERT INTO vouchers(code,kind,value,min_rank,ends,quota) VALUES ('TOPPING','topping',0,2,CURRENT_DATE+365,10000);
CREATE TABLE voucher_uses(invoice_id uuid PRIMARY KEY REFERENCES invoices(id),code text NOT NULL REFERENCES vouchers(code), customer_id uuid NOT NULL REFERENCES customers(id),amount bigint NOT NULL,voided boolean NOT NULL DEFAULT false);
CREATE INDEX usage_by_code ON voucher_uses(code,customer_id);
CREATE TABLE gift_cards(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),code_hash text UNIQUE NOT NULL,suffix text NOT NULL,
 issued bigint NOT NULL CHECK(issued>0),balance bigint NOT NULL CHECK(balance BETWEEN 0 AND issued),expires date NOT NULL,created_by uuid NOT NULL REFERENCES users(id),created_at timestamptz NOT NULL DEFAULT now());
