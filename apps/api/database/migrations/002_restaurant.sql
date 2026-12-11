INSERT INTO permissions(code,name) VALUES
 ('floor.manage','Cấu hình mặt bằng'),('service.write','Phục vụ tại bàn'),('reservations.manage','Quản lý lịch đặt'),
 ('menu.manage','Quản lý thực đơn'),('inventory.manage','Quản lý kho'),('kitchen.write','Chế biến món'),
 ('payment.collect','Thu tiền'),('reports.read','Đọc báo cáo'),('content.manage','Quản lý nội dung');
INSERT INTO role_permissions(role_code,permission_code) SELECT 'admin',code FROM permissions ON CONFLICT DO NOTHING;
INSERT INTO role_permissions(role_code,permission_code) VALUES
 ('service','service.write'),('service','reservations.manage'),('service','payment.collect'),
 ('kitchen','kitchen.write'),('kitchen','inventory.manage');

CREATE TABLE areas (id uuid PRIMARY KEY, name text NOT NULL UNIQUE, sort_order integer NOT NULL DEFAULT 0);
CREATE TABLE dining_tables (
 id uuid PRIMARY KEY, area_id uuid NOT NULL REFERENCES areas(id), code text NOT NULL UNIQUE,
 capacity integer NOT NULL CHECK(capacity>0), shape text NOT NULL DEFAULT 'square' CHECK(shape IN ('square','rectangle','round','counter')),
 x integer NOT NULL DEFAULT 0, y integer NOT NULL DEFAULT 0, rotation integer NOT NULL DEFAULT 0,
 status text NOT NULL DEFAULT 'empty' CHECK(status IN ('empty','serving','cleaning','inactive')),
 bookable boolean NOT NULL DEFAULT true, mergeable boolean NOT NULL DEFAULT true
);
CREATE TABLE table_devices (
 id uuid PRIMARY KEY, code text NOT NULL UNIQUE, name text NOT NULL, network_name text NOT NULL,
 declared_ip inet, active boolean NOT NULL DEFAULT true, last_seen_at timestamptz
);
CREATE TABLE device_assignments (
 id uuid PRIMARY KEY, device_id uuid NOT NULL REFERENCES table_devices(id), table_id uuid NOT NULL REFERENCES dining_tables(id),
 ip_snapshot text, started_at timestamptz NOT NULL DEFAULT now(), ended_at timestamptz
);
CREATE UNIQUE INDEX device_current ON device_assignments(device_id) WHERE ended_at IS NULL;

CREATE TABLE reservations (
 id uuid PRIMARY KEY, lookup_token_hash text NOT NULL UNIQUE, customer_name text NOT NULL, contact text NOT NULL,
 guest_count integer NOT NULL CHECK(guest_count>0), area_id uuid REFERENCES areas(id),
 start_at timestamptz NOT NULL, end_at timestamptz NOT NULL, cleanup_minutes integer NOT NULL DEFAULT 15 CHECK(cleanup_minutes>=0),
 notes text NOT NULL DEFAULT '', status text NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','confirmed','arrived','cancelled','no_show')),
 version integer NOT NULL DEFAULT 1, confirmed_by uuid REFERENCES users(id), created_at timestamptz NOT NULL DEFAULT now(), CHECK(end_at>start_at)
);
CREATE TABLE reservation_tables (reservation_id uuid NOT NULL REFERENCES reservations(id), table_id uuid NOT NULL REFERENCES dining_tables(id), PRIMARY KEY(reservation_id,table_id));
CREATE INDEX reservations_time ON reservations(status,start_at,end_at);
CREATE TABLE dining_sessions (
 id uuid PRIMARY KEY, reservation_id uuid UNIQUE REFERENCES reservations(id), guest_count integer NOT NULL CHECK(guest_count>0),
 opened_by uuid NOT NULL REFERENCES users(id), responsible_user_id uuid NOT NULL REFERENCES users(id),
 status text NOT NULL DEFAULT 'open' CHECK(status IN ('open','closed','merged')), version integer NOT NULL DEFAULT 1,
 opened_at timestamptz NOT NULL DEFAULT now(), closed_at timestamptz, notes text NOT NULL DEFAULT '', merged_into_id uuid REFERENCES dining_sessions(id)
);
CREATE TABLE session_tables (
 id uuid PRIMARY KEY, session_id uuid NOT NULL REFERENCES dining_sessions(id), table_id uuid NOT NULL REFERENCES dining_tables(id),
 attached_at timestamptz NOT NULL DEFAULT now(), detached_at timestamptz
);
CREATE UNIQUE INDEX table_one_session ON session_tables(table_id) WHERE detached_at IS NULL;

CREATE TABLE categories (id uuid PRIMARY KEY, name text NOT NULL UNIQUE, sort_order integer NOT NULL DEFAULT 0);
CREATE TABLE dishes (
 id uuid PRIMARY KEY, category_id uuid NOT NULL REFERENCES categories(id), code text NOT NULL UNIQUE, slug text NOT NULL UNIQUE,
 name text NOT NULL, name_ja text NOT NULL DEFAULT '', description text NOT NULL DEFAULT '', story text NOT NULL DEFAULT '',
 price bigint NOT NULL CHECK(price>=0), portion text NOT NULL DEFAULT '1 phần', broth text NOT NULL DEFAULT '',
 spicy integer NOT NULL DEFAULT 0 CHECK(spicy BETWEEN 0 AND 3), richness integer NOT NULL DEFAULT 1 CHECK(richness BETWEEN 0 AND 3),
 allergens text NOT NULL DEFAULT '', public_recipe text NOT NULL DEFAULT '', media jsonb NOT NULL DEFAULT '[]',
 featured boolean NOT NULL DEFAULT false, visible boolean NOT NULL DEFAULT true, manual_lock boolean NOT NULL DEFAULT false,
 lock_reason text, expected_return_at timestamptz, preparation_minutes integer NOT NULL DEFAULT 10 CHECK(preparation_minutes>0),
 price_version integer NOT NULL DEFAULT 1, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE price_history (id uuid PRIMARY KEY,dish_id uuid NOT NULL REFERENCES dishes(id),amount bigint NOT NULL,created_at timestamptz NOT NULL DEFAULT now(),actor_id uuid REFERENCES users(id));
CREATE TABLE dish_options (
 id uuid PRIMARY KEY, dish_id uuid NOT NULL REFERENCES dishes(id), name text NOT NULL,
 price bigint NOT NULL DEFAULT 0 CHECK(price>=0), active boolean NOT NULL DEFAULT true
);
CREATE TABLE ingredients (
 id uuid PRIMARY KEY, code text NOT NULL UNIQUE, name text NOT NULL, unit text NOT NULL,
 on_hand numeric(18,6) NOT NULL DEFAULT 0, held numeric(18,6) NOT NULL DEFAULT 0,
 warning_threshold numeric(18,6) NOT NULL DEFAULT 0, CHECK(on_hand>=0 AND held>=0 AND on_hand>=held)
);
CREATE TABLE recipe_versions (
 id uuid PRIMARY KEY, dish_id uuid REFERENCES dishes(id), option_id uuid REFERENCES dish_options(id),
 version integer NOT NULL, instructions text NOT NULL DEFAULT '', active boolean NOT NULL DEFAULT true,
 created_at timestamptz NOT NULL DEFAULT now(), created_by uuid REFERENCES users(id),
 CHECK((dish_id IS NULL) <> (option_id IS NULL))
);
CREATE UNIQUE INDEX dish_recipe_active ON recipe_versions(dish_id) WHERE active AND dish_id IS NOT NULL;
CREATE UNIQUE INDEX option_recipe_active ON recipe_versions(option_id) WHERE active AND option_id IS NOT NULL;
CREATE TABLE recipe_lines (
 recipe_id uuid NOT NULL REFERENCES recipe_versions(id), ingredient_id uuid NOT NULL REFERENCES ingredients(id),
 quantity numeric(18,6) NOT NULL CHECK(quantity>0), PRIMARY KEY(recipe_id,ingredient_id)
);
CREATE TABLE stock_movements (
 id uuid PRIMARY KEY, ingredient_id uuid NOT NULL REFERENCES ingredients(id), kind text NOT NULL,
 on_hand_delta numeric(18,6) NOT NULL, held_delta numeric(18,6) NOT NULL,
 source_id text NOT NULL, actor_id uuid NOT NULL REFERENCES users(id), reason text, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX stock_history ON stock_movements(ingredient_id,created_at);
CREATE TABLE order_drafts (
 session_id uuid PRIMARY KEY REFERENCES dining_sessions(id), lines jsonb NOT NULL DEFAULT '[]', version integer NOT NULL DEFAULT 1, updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE order_batches (
 id uuid PRIMARY KEY, session_id uuid NOT NULL REFERENCES dining_sessions(id), origin_session_id uuid NOT NULL REFERENCES dining_sessions(id),
 batch_no integer NOT NULL, submitted_by uuid NOT NULL REFERENCES users(id), submitted_at timestamptz NOT NULL DEFAULT now(), UNIQUE(origin_session_id,batch_no)
);
CREATE TABLE order_lines (
 id uuid PRIMARY KEY, batch_id uuid NOT NULL REFERENCES order_batches(id), dish_id uuid NOT NULL REFERENCES dishes(id),
 name_snapshot text NOT NULL, base_price bigint NOT NULL, option_price bigint NOT NULL,
 options_snapshot jsonb NOT NULL DEFAULT '[]', recipe_snapshot jsonb NOT NULL, quantity integer NOT NULL CHECK(quantity>0),
 notes text NOT NULL DEFAULT '', seat_label text NOT NULL DEFAULT '', table_snapshot text NOT NULL
);
CREATE TABLE kitchen_tasks (
 id uuid PRIMARY KEY, line_id uuid NOT NULL REFERENCES order_lines(id), portion_index integer NOT NULL,
 sequence_no bigint GENERATED ALWAYS AS IDENTITY,
 state text NOT NULL DEFAULT 'waiting' CHECK(state IN ('waiting','cooking','ready','served','cancelled')),
 assignee_id uuid REFERENCES users(id), claimed_at timestamptz, ready_at timestamptz, served_at timestamptz, served_by uuid REFERENCES users(id),
 cancel_reason text, cancelled_by uuid REFERENCES users(id), UNIQUE(line_id,portion_index)
);
CREATE INDEX kitchen_queue ON kitchen_tasks(state,sequence_no);
CREATE TABLE kitchen_events (
 id uuid PRIMARY KEY, task_id uuid NOT NULL REFERENCES kitchen_tasks(id), action text NOT NULL, actor_id uuid NOT NULL REFERENCES users(id),
 reason text, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE stock_holds (
 task_id uuid NOT NULL REFERENCES kitchen_tasks(id), ingredient_id uuid NOT NULL REFERENCES ingredients(id),
 quantity numeric(18,6) NOT NULL CHECK(quantity>0), state text NOT NULL DEFAULT 'held' CHECK(state IN ('held','consumed','released')),
 PRIMARY KEY(task_id,ingredient_id)
);
CREATE TABLE payment_requests (
 id uuid PRIMARY KEY, session_id uuid NOT NULL REFERENCES dining_sessions(id), session_version integer NOT NULL,
 method text NOT NULL CHECK(method IN ('cash','simulated_qr')), amount bigint NOT NULL CHECK(amount>=0),
 status text NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','confirmed','cancelled','expired','invalidated')),
 expires_at timestamptz NOT NULL, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE payments (
 id uuid PRIMARY KEY, request_id uuid NOT NULL UNIQUE REFERENCES payment_requests(id), session_id uuid NOT NULL UNIQUE REFERENCES dining_sessions(id),
 shift_id uuid NOT NULL REFERENCES shifts(id), amount bigint NOT NULL, method text NOT NULL CHECK(method IN ('cash','simulated_qr')),
 cash_tendered bigint, change_amount bigint, confirmed_by uuid NOT NULL REFERENCES users(id), confirmed_at timestamptz NOT NULL DEFAULT now(), business_date date NOT NULL
);
CREATE TABLE invoices (
 id uuid PRIMARY KEY, invoice_number bigint GENERATED ALWAYS AS IDENTITY UNIQUE, session_id uuid NOT NULL UNIQUE REFERENCES dining_sessions(id),
 payment_id uuid NOT NULL UNIQUE REFERENCES payments(id), snapshot jsonb NOT NULL, total bigint NOT NULL,
 is_simulated boolean NOT NULL, business_date date NOT NULL, issued_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX invoices_date ON invoices(business_date);
CREATE TABLE invoice_adjustments (
 id uuid PRIMARY KEY, invoice_id uuid NOT NULL REFERENCES invoices(id), amount bigint NOT NULL CHECK(amount>0),
 reason text NOT NULL, actor_id uuid NOT NULL REFERENCES users(id), shift_id uuid NOT NULL REFERENCES shifts(id),
 business_date date NOT NULL, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE restaurant_content (
 id integer PRIMARY KEY CHECK(id=1), draft jsonb NOT NULL, published jsonb NOT NULL, updated_at timestamptz NOT NULL DEFAULT now()
);
INSERT INTO restaurant_content(id,draft,published) VALUES(1,
 '{"name":"NhatLee Ramen House","tagline":"Một chỗ ngồi bên quầy, một tô mì vừa ra bếp.","address":"","phone":"","hours":"11:00 – 22:00","story":"Một không gian dành cho những người yêu mì Nhật và những cuộc gặp bên quầy.","videoUrl":"","posterUrl":"","mapUrl":"","omakasePrice":690000,"omakaseDuration":90,"isDemo":true}',
 '{"name":"NhatLee Ramen House","tagline":"Một chỗ ngồi bên quầy, một tô mì vừa ra bếp.","address":"","phone":"","hours":"11:00 – 22:00","story":"Một không gian dành cho những người yêu mì Nhật và những cuộc gặp bên quầy.","videoUrl":"","posterUrl":"","mapUrl":"","omakasePrice":690000,"omakaseDuration":90,"isDemo":true}');
CREATE TABLE review_invites (id uuid PRIMARY KEY,session_id uuid NOT NULL UNIQUE REFERENCES dining_sessions(id),token_hash text NOT NULL UNIQUE,used_at timestamptz,expires_at timestamptz NOT NULL);
CREATE TABLE reviews (
 id uuid PRIMARY KEY,invite_id uuid NOT NULL UNIQUE REFERENCES review_invites(id),display_name text NOT NULL,rating integer NOT NULL CHECK(rating BETWEEN 1 AND 5),
 body text NOT NULL,status text NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','published','hidden')),reply text,moderation_reason text,
 created_at timestamptz NOT NULL DEFAULT now(),moderated_by uuid REFERENCES users(id)
);
CREATE TABLE kitchen_feedback (
 id uuid PRIMARY KEY,author_id uuid NOT NULL REFERENCES users(id),dish_id uuid REFERENCES dishes(id),body text NOT NULL,
 status text NOT NULL DEFAULT 'new' CHECK(status IN ('new','reviewing','replied','applied')),response text,created_at timestamptz NOT NULL DEFAULT now()
);
