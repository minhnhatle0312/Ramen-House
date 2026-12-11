CREATE TABLE session_transfers (
  id uuid PRIMARY KEY,
  source_session_id uuid NOT NULL REFERENCES dining_sessions(id),
  target_session_id uuid REFERENCES dining_sessions(id),
  action text NOT NULL CHECK (action IN ('move', 'attach', 'merge')),
  table_snapshot jsonb NOT NULL,
  actor_id uuid NOT NULL REFERENCES users(id),
  reason text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE shift_handovers (
  id uuid PRIMARY KEY,
  from_user_id uuid NOT NULL REFERENCES users(id),
  to_user_id uuid NOT NULL REFERENCES users(id),
  from_shift_id uuid NOT NULL REFERENCES shifts(id),
  to_shift_id uuid NOT NULL REFERENCES shifts(id),
  session_ids uuid[] NOT NULL DEFAULT '{}',
  task_ids uuid[] NOT NULL DEFAULT '{}',
  note text NOT NULL,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'rejected', 'cancelled')),
  created_at timestamptz NOT NULL DEFAULT now(),
  resolved_at timestamptz,
  response_note text,
  CHECK (from_user_id <> to_user_id),
  CHECK (cardinality(session_ids) + cardinality(task_ids) > 0)
);
CREATE INDEX handover_inbox ON shift_handovers(to_user_id, status, created_at);

CREATE TABLE sale_limits (
  id uuid PRIMARY KEY,
  dish_id uuid REFERENCES dishes(id),
  option_id uuid REFERENCES dish_options(id),
  shift_id uuid NOT NULL REFERENCES shifts(id),
  max_portions integer NOT NULL CHECK (max_portions >= 0),
  reserved_portions integer NOT NULL DEFAULT 0 CHECK (reserved_portions >= 0),
  consumed_portions integer NOT NULL DEFAULT 0 CHECK (consumed_portions >= 0),
  active boolean NOT NULL DEFAULT true,
  expires_at timestamptz NOT NULL,
  actor_id uuid NOT NULL REFERENCES users(id),
  reason text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK ((dish_id IS NULL) <> (option_id IS NULL)),
  CHECK (reserved_portions + consumed_portions <= max_portions)
);
CREATE UNIQUE INDEX active_dish_sale_limit ON sale_limits(dish_id) WHERE active AND dish_id IS NOT NULL;
CREATE UNIQUE INDEX active_option_sale_limit ON sale_limits(option_id) WHERE active AND option_id IS NOT NULL;
CREATE TABLE sale_limit_holds (
  task_id uuid NOT NULL REFERENCES kitchen_tasks(id),
  limit_id uuid NOT NULL REFERENCES sale_limits(id),
  state text NOT NULL DEFAULT 'held' CHECK (state IN ('held', 'consumed', 'released')),
  PRIMARY KEY(task_id, limit_id)
);
ALTER TABLE dish_options ADD COLUMN manual_lock boolean NOT NULL DEFAULT false;
ALTER TABLE dish_options ADD COLUMN lock_reason text;
ALTER TABLE dish_options ADD COLUMN expected_return_at timestamptz;
ALTER TABLE shifts ADD COLUMN label text NOT NULL DEFAULT 'Ca tùy chỉnh';
ALTER TABLE shifts ADD COLUMN expected_cash bigint;
