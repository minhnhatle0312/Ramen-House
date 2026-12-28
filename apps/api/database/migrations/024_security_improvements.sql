ALTER TABLE auth_sessions ADD COLUMN device text NOT NULL DEFAULT '', ADD COLUMN remote_tag text NOT NULL DEFAULT '';
CREATE TABLE login_history(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),user_id uuid NOT NULL REFERENCES users(id),device text NOT NULL,remote_tag text NOT NULL,success boolean NOT NULL,created_at timestamptz NOT NULL DEFAULT now());
CREATE INDEX recent_logins ON login_history(user_id,created_at);
CREATE TABLE staff_mfa(user_id uuid PRIMARY KEY REFERENCES users(id),secret text NOT NULL,enabled boolean NOT NULL DEFAULT false,last_step bigint NOT NULL DEFAULT -1,recovery_hash text,created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE command_keys(actor_id uuid NOT NULL REFERENCES users(id),key uuid NOT NULL,digest text NOT NULL,result jsonb NOT NULL,created_at timestamptz NOT NULL DEFAULT now(),PRIMARY KEY(actor_id,key));
