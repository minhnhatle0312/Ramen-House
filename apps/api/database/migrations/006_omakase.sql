CREATE TABLE omakase_slots (
 id uuid PRIMARY KEY,
 table_id uuid NOT NULL REFERENCES dining_tables(id),
 package_name text NOT NULL, chef text NOT NULL, seasonal_menu text NOT NULL,
 price integer NOT NULL CHECK(price>=0),
 deposit_policy text NOT NULL,
 capacity integer NOT NULL CHECK(capacity BETWEEN 1 AND 30),
 start_at timestamptz NOT NULL, end_at timestamptz NOT NULL CHECK(end_at>start_at),
 state text NOT NULL DEFAULT 'open' CHECK(state IN ('open','paused','cancelled')),
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX omakase_schedule ON omakase_slots(table_id,start_at);
ALTER TABLE reservations
 ADD COLUMN omakase_id uuid REFERENCES omakase_slots(id),
 ADD COLUMN seat_numbers integer[] NOT NULL DEFAULT '{}',
 ADD COLUMN avoid_ingredients text NOT NULL DEFAULT '';
CREATE INDEX omakase_participants ON reservations(omakase_id,status) WHERE omakase_id IS NOT NULL;

-- Reserve the whole physical counter, even when individual seats remain for sale.
CREATE VIEW table_commitments AS
 SELECT r.id,rt.table_id,r.start_at,r.end_at,r.cleanup_minutes
 FROM blocking_reservations r JOIN reservation_tables rt ON rt.reservation_id=r.id
 UNION ALL
 SELECT id,table_id,start_at,end_at,15 FROM omakase_slots WHERE state<>'cancelled';
