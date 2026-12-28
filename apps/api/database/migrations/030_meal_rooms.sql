CREATE TABLE meal_rooms (
 id uuid PRIMARY KEY,
 access_hash text NOT NULL UNIQUE,
 title text NOT NULL,
 choices jsonb NOT NULL,
 expires_at timestamptz NOT NULL DEFAULT now()+interval '14 days'
);
CREATE INDEX meal_room_expiry ON meal_rooms(expires_at);
CREATE TABLE meal_ballots (
 room_id uuid NOT NULL REFERENCES meal_rooms(id) ON DELETE CASCADE,
 voter_hash text NOT NULL,
 table_id uuid REFERENCES dining_tables(id) ON DELETE SET NULL,
 nickname text NOT NULL,
 dishes uuid[] NOT NULL,
 arrival text NOT NULL,
 budget integer NOT NULL CHECK(budget BETWEEN 0 AND 100000000),
 PRIMARY KEY(room_id,voter_hash)
);
