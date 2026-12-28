CREATE TABLE service_requests (
 id uuid PRIMARY KEY,
 session_id uuid NOT NULL REFERENCES dining_sessions(id),
 guest_id uuid NOT NULL REFERENCES guest_session_tokens(id),
 request_key uuid NOT NULL,
 kind text NOT NULL CHECK(kind IN ('staff','water','chopsticks','spoon','tissue','food','checkout','split')),
 notes text NOT NULL DEFAULT '',
 status text NOT NULL DEFAULT 'waiting' CHECK(status IN ('waiting','working','done','closed')),
 created_at timestamptz NOT NULL DEFAULT now(),
 claimed_by uuid REFERENCES users(id), claimed_at timestamptz, completed_at timestamptz,
 UNIQUE(guest_id,request_key)
);
CREATE INDEX service_open ON service_requests(session_id,created_at) WHERE status IN ('waiting','working');
CREATE INDEX service_guest ON service_requests(guest_id,created_at);
ALTER TABLE shifts ADD COLUMN service_checks jsonb NOT NULL DEFAULT '{}';
CREATE TABLE service_notices(
 id uuid PRIMARY KEY, author_id uuid NOT NULL REFERENCES users(id), body text NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now()
);
