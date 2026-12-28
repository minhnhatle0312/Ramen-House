-- Allocate positions at commit so concurrent transactions cannot leave a late event behind a cursor.
CREATE TABLE realtime_clock (
 singleton boolean PRIMARY KEY DEFAULT true CHECK(singleton),
 position bigint NOT NULL DEFAULT 0
);
INSERT INTO realtime_clock DEFAULT VALUES;
CREATE TABLE notifications (
 position bigint PRIMARY KEY,
 event_id uuid NOT NULL UNIQUE REFERENCES outbox_events(id) ON DELETE CASCADE
);
CREATE TABLE notification_reads (
 user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 event_id uuid NOT NULL REFERENCES notifications(event_id) ON DELETE CASCADE,
 read_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(user_id,event_id)
);
CREATE FUNCTION publish_event_position() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE next_position bigint;
BEGIN
 UPDATE realtime_clock SET position=position+1 RETURNING position INTO next_position;
 INSERT INTO notifications(position,event_id) VALUES(next_position,NEW.id);
 RETURN NULL;
END;
$$;
CREATE CONSTRAINT TRIGGER publish_committed_event AFTER INSERT ON outbox_events
 DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION publish_event_position();
