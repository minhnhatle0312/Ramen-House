ALTER TABLE roles DROP CONSTRAINT roles_code_check;
INSERT INTO roles VALUES ('manager','Quản lý'),('reception','Lễ tân'),('cashier','Thu ngân'),('warehouse','Thủ kho'),('waiter','Phục vụ');
INSERT INTO permissions VALUES ('crm.manage','Hồ sơ khách'),('offers.manage','Ưu đãi'),('refund.approve','Duyệt hoàn tiền'),('people.manage','Chấm công và lịch làm'),('buy.manage','Mua hàng');
INSERT INTO role_permissions SELECT 'admin',code FROM permissions ON CONFLICT DO NOTHING;
INSERT INTO role_permissions VALUES
 ('manager','shift.own'),('manager','reports.read'),('manager','service.write'),('manager','reservations.manage'),('manager','menu.manage'),('manager','crm.manage'),('manager','offers.manage'),('manager','people.manage'),('manager','inventory.manage'),('manager','buy.manage'),
 ('reception','shift.own'),('reception','reservations.manage'),('cashier','shift.own'),('cashier','payment.collect'),('warehouse','shift.own'),('warehouse','inventory.manage'),('warehouse','buy.manage'),('waiter','shift.own'),('waiter','service.write');
CREATE TABLE staff_profiles(user_id uuid PRIMARY KEY REFERENCES users(id),phone text NOT NULL DEFAULT '',position_name text NOT NULL DEFAULT '',hourly int NOT NULL DEFAULT 0 CHECK(hourly>=0),version int NOT NULL DEFAULT 1);
CREATE TABLE additional_roles(user_id uuid NOT NULL REFERENCES users(id),role_code text NOT NULL REFERENCES roles(code) CHECK(role_code<>'admin'),PRIMARY KEY(user_id,role_code));
CREATE TABLE staff_access(user_id uuid NOT NULL REFERENCES users(id),permission_code text NOT NULL REFERENCES permissions(code) CHECK(permission_code NOT IN ('users.manage','shift.own')),allowed boolean NOT NULL,PRIMARY KEY(user_id,permission_code));
CREATE VIEW effective_permissions AS
 SELECT DISTINCT u.id AS user_id,p.code AS permission_code FROM users u CROSS JOIN permissions p
 LEFT JOIN staff_access a ON a.user_id=u.id AND a.permission_code=p.code
 WHERE CASE WHEN u.role_code='admin' THEN true ELSE coalesce(a.allowed,EXISTS(
 SELECT 1 FROM role_permissions rp WHERE rp.permission_code=p.code AND (rp.role_code=u.role_code OR rp.role_code IN(SELECT role_code FROM additional_roles WHERE user_id=u.id)))) END;
