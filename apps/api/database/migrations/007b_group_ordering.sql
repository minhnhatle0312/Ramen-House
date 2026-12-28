ALTER TABLE guest_session_tokens
  ADD COLUMN nickname text,
  ADD COLUMN joined_at timestamptz;
CREATE UNIQUE INDEX group_unique_names ON guest_session_tokens(attachment_id,lower(nickname));

CREATE TABLE group_items (
  id uuid PRIMARY KEY,
  guest_id uuid NOT NULL REFERENCES guest_session_tokens(id),
  request_key uuid NOT NULL,
  position integer NOT NULL,
  line jsonb NOT NULL,
  shared boolean NOT NULL DEFAULT false,
  removed boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(guest_id,request_key,position)
);
ALTER TABLE guest_orders ADD COLUMN group_members jsonb;
