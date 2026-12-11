CREATE TABLE roles (
  code text PRIMARY KEY CHECK (code IN ('admin','service','kitchen')),
  name text NOT NULL
);
CREATE TABLE permissions (code text PRIMARY KEY, name text NOT NULL);
CREATE TABLE role_permissions (
  role_code text NOT NULL REFERENCES roles(code),
  permission_code text NOT NULL REFERENCES permissions(code),
  PRIMARY KEY (role_code, permission_code)
);
CREATE TABLE users (
  id uuid PRIMARY KEY, employee_code text NOT NULL UNIQUE, login_name text NOT NULL UNIQUE,
  password_hash text NOT NULL, display_name text NOT NULL,
  role_code text NOT NULL REFERENCES roles(code), status text NOT NULL DEFAULT 'active' CHECK (status IN ('active','locked')),
  must_change_password boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (login_name = lower(login_name))
);
CREATE TABLE user_preferences (
  user_id uuid PRIMARY KEY REFERENCES users(id),
  theme text NOT NULL DEFAULT 'system' CHECK (theme IN ('system','light','dark')),
  reduced_motion boolean NOT NULL DEFAULT false
);
CREATE TABLE auth_sessions (
  id uuid PRIMARY KEY, user_id uuid NOT NULL REFERENCES users(id), token_hash text NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now(), expires_at timestamptz NOT NULL
);
CREATE INDEX auth_sessions_user ON auth_sessions(user_id);
CREATE INDEX auth_sessions_expiry ON auth_sessions(expires_at);
CREATE TABLE shifts (
  id uuid PRIMARY KEY, user_id uuid NOT NULL REFERENCES users(id),
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open','closed')),
  opened_at timestamptz NOT NULL DEFAULT now(), closed_at timestamptz,
  opening_cash bigint NOT NULL CHECK (opening_cash >= 0),
  counted_cash bigint CHECK (counted_cash >= 0), variance_reason text,
  CHECK ((status='open' AND closed_at IS NULL AND counted_cash IS NULL) OR
         (status='closed' AND closed_at IS NOT NULL AND counted_cash IS NOT NULL))
);
CREATE UNIQUE INDEX one_open_shift_per_user ON shifts(user_id) WHERE status='open';
CREATE TABLE audit_log (
  id uuid PRIMARY KEY, actor_id uuid REFERENCES users(id), actor_name text NOT NULL,
  action text NOT NULL, entity_type text NOT NULL, entity_id text NOT NULL,
  details jsonb NOT NULL DEFAULT '{}', reason text, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX audit_entity ON audit_log(entity_type, entity_id, created_at);
CREATE TABLE idempotency_records (
  actor_id uuid NOT NULL REFERENCES users(id), operation text NOT NULL, key text NOT NULL,
  request_hash text NOT NULL, response jsonb NOT NULL, created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY(actor_id, operation, key)
);
CREATE TABLE outbox_events (
  id uuid PRIMARY KEY, event_type text NOT NULL, aggregate_id text NOT NULL,
  payload jsonb NOT NULL, created_at timestamptz NOT NULL DEFAULT now(), published_at timestamptz
);
CREATE INDEX outbox_pending ON outbox_events(created_at) WHERE published_at IS NULL;
INSERT INTO roles(code,name) VALUES ('admin','Quản trị viên'),('service','Phục vụ / thu ngân'),('kitchen','Nhân viên bếp');
INSERT INTO permissions(code,name) VALUES
 ('users.manage','Quản lý nhân sự'),('audit.read','Đọc nhật ký'),('shift.own','Quản lý ca của mình'),('kitchen.read','Truy cập khu vực bếp');
INSERT INTO role_permissions(role_code,permission_code)
 SELECT 'admin', code FROM permissions;
INSERT INTO role_permissions(role_code,permission_code) VALUES
 ('service','shift.own'),('kitchen','shift.own'),('kitchen','kitchen.read');
