CREATE TABLE order_cancellation_requests (
  id uuid PRIMARY KEY,
  task_id uuid NOT NULL REFERENCES kitchen_tasks(id),
  requested_by uuid NOT NULL REFERENCES users(id),
  reason text NOT NULL CHECK (length(trim(reason)) >= 3),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected')),
  requested_at timestamptz NOT NULL DEFAULT now(),
  resolved_by uuid REFERENCES users(id),
  resolved_at timestamptz,
  resolution_reason text,
  ingredient_policy text CHECK (ingredient_policy IN ('release','consumption','waste')),
  adjustment_amount bigint NOT NULL DEFAULT 0 CHECK (adjustment_amount >= 0)
);
CREATE UNIQUE INDEX one_pending_cancellation_per_task ON order_cancellation_requests(task_id) WHERE status='pending';
CREATE INDEX cancellation_history_task ON order_cancellation_requests(task_id,requested_at);
