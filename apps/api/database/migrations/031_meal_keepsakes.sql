ALTER TABLE group_items ADD COLUMN gift_to text CHECK (char_length(gift_to) BETWEEN 1 AND 20);
ALTER TABLE group_items ADD CONSTRAINT group_gift_is_personal CHECK (NOT shared OR gift_to IS NULL);

CREATE TABLE meal_photos (
 id uuid PRIMARY KEY,
 room_id uuid NOT NULL REFERENCES meal_rooms(id) ON DELETE CASCADE,
 owner_hash text NOT NULL,
 caption text NOT NULL CHECK (char_length(caption)<=120),
 photo text NOT NULL CHECK (char_length(photo)<=64000),
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX meal_photos_by_room ON meal_photos(room_id,created_at);
