CREATE TABLE stock_counts(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),batch_id uuid NOT NULL REFERENCES inventory_batches(id),
 expected numeric(18,6) NOT NULL,actual numeric(18,6) NOT NULL CHECK(actual>=0),reason text NOT NULL,actor_id uuid NOT NULL REFERENCES users(id),created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE operating_expenses(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),day date NOT NULL,category text NOT NULL,amount bigint NOT NULL CHECK(amount>0),notes text NOT NULL,actor_id uuid NOT NULL REFERENCES users(id));
