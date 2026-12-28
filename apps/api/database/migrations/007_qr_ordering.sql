ALTER TABLE session_tables ADD COLUMN join_code text NOT NULL DEFAULT upper(left(gen_random_uuid()::text,8));

CREATE TABLE guest_session_tokens (
 id uuid PRIMARY KEY, attachment_id uuid NOT NULL REFERENCES session_tables(id),
 token_hash text UNIQUE NOT NULL, expires_at timestamptz NOT NULL
);
CREATE TABLE guest_orders (
 id uuid PRIMARY KEY, guest_id uuid NOT NULL REFERENCES guest_session_tokens(id),
 request_key uuid NOT NULL, lines jsonb NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(),
 status text NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','accepted','rejected')),
 batch_id uuid UNIQUE REFERENCES order_batches(id),
 UNIQUE(guest_id,request_key)
);
CREATE INDEX guest_pending ON guest_orders(guest_id) WHERE status='pending';
