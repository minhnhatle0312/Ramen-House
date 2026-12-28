ALTER TABLE dining_tables
 ADD COLUMN seat_location text NOT NULL DEFAULT 'standard' CHECK (seat_location IN ('standard','window','private')),
 ADD COLUMN seat_photo text NOT NULL DEFAULT '';

CREATE SEQUENCE reservation_ticket_seq;
ALTER TABLE reservations
 ADD COLUMN ticket integer UNIQUE,
 ADD COLUMN preference text NOT NULL DEFAULT '',
 ADD COLUMN offered_at timestamptz,
 ADD COLUMN offer_until timestamptz,
 ADD COLUMN wait_ended_at timestamptz;
CREATE INDEX reservation_queue ON reservations(ticket) WHERE ticket IS NOT NULL AND status='pending';
CREATE INDEX reservation_table_schedule ON reservation_tables(table_id,reservation_id);

-- A temporary offer blocks the same operations as a booking until its deadline.
CREATE VIEW blocking_reservations AS
 SELECT * FROM reservations WHERE status='confirmed'
 OR (status='pending' AND ticket IS NOT NULL AND offer_until>now());
