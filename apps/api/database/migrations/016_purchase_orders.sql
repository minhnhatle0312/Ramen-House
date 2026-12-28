CREATE TABLE purchase_orders(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),supplier_id uuid NOT NULL REFERENCES suppliers(id),created_by uuid NOT NULL REFERENCES users(id),
 status text NOT NULL DEFAULT 'ordered' CHECK(status IN ('ordered','received','cancelled')),paid bigint NOT NULL DEFAULT 0 CHECK(paid>=0),
 created_at timestamptz NOT NULL DEFAULT now(),received_at timestamptz,version int NOT NULL DEFAULT 1);
CREATE TABLE purchase_lines(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),purchase_id uuid NOT NULL REFERENCES purchase_orders(id),
 ingredient_id uuid NOT NULL REFERENCES ingredients(id),quantity numeric(18,6) NOT NULL CHECK(quantity>0),unit_price numeric(18,6) NOT NULL CHECK(unit_price>=0),
 batch text NOT NULL,expires date NOT NULL,returned numeric(18,6) NOT NULL DEFAULT 0 CHECK(returned BETWEEN 0 AND quantity),
 UNIQUE(purchase_id,ingredient_id,batch));
CREATE TABLE purchase_payments(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),purchase_id uuid NOT NULL REFERENCES purchase_orders(id),amount bigint NOT NULL CHECK(amount>0),actor_id uuid NOT NULL REFERENCES users(id),created_at timestamptz NOT NULL DEFAULT now());
