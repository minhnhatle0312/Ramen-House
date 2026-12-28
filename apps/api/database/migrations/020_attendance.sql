CREATE TABLE work_roster(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),user_id uuid REFERENCES users(id),starts timestamptz NOT NULL,ends timestamptz NOT NULL,job text NOT NULL,
 checked_in timestamptz,checked_out timestamptz,hourly int,bonus int NOT NULL DEFAULT 0,advance int NOT NULL DEFAULT 0,version int NOT NULL DEFAULT 1,
 CHECK(ends>starts AND ends<=starts+interval '24 hours'),CHECK(checked_out IS NULL OR checked_out>=checked_in));
CREATE UNIQUE INDEX one_attendance ON work_roster(user_id) WHERE checked_in IS NOT NULL AND checked_out IS NULL;
CREATE TABLE roster_requests(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),work_id uuid NOT NULL REFERENCES work_roster(id),requested_by uuid NOT NULL REFERENCES users(id),
 substitute uuid REFERENCES users(id),reason text NOT NULL,status text NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','approved','rejected')),decided_by uuid REFERENCES users(id),created_at timestamptz NOT NULL DEFAULT now());
CREATE UNIQUE INDEX one_change ON roster_requests(work_id) WHERE status='pending';
