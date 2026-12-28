CREATE TABLE kitchen_stations(
 code text PRIMARY KEY, name text NOT NULL, enabled boolean NOT NULL DEFAULT true,
 sort_order integer NOT NULL, CHECK(code<>'final' OR enabled)
);
INSERT INTO kitchen_stations(code,name,sort_order) VALUES
 ('noodle','Luộc mì',1),('broth','Nước dùng',2),('topping','Topping',3),
 ('fry','Đồ chiên',4),('beverage','Đồ uống',5),('final','Hoàn thiện',6);
CREATE TABLE kitchen_routing(
 dish_id uuid PRIMARY KEY REFERENCES dishes(id) ON DELETE CASCADE,
 station text NOT NULL REFERENCES kitchen_stations(code)
);
CREATE FUNCTION initial_station(dish_code text,broth text,category text) RETURNS text
 LANGUAGE sql IMMUTABLE AS $$
 SELECT CASE WHEN dish_code='GYOZA' OR category ILIKE '%chiên%' THEN 'fry'
 WHEN category ILIKE '%uống%' OR category ILIKE '%drink%' THEN 'beverage'
 WHEN category ILIKE '%topping%' THEN 'topping'
 WHEN category ILIKE '%ramen%' OR coalesce(broth,'')<>'' THEN 'noodle'
 ELSE 'final' END
$$;
ALTER TABLE kitchen_tasks
 ADD COLUMN station text NOT NULL DEFAULT 'final' REFERENCES kitchen_stations(code),
 ADD COLUMN target_minutes integer NOT NULL DEFAULT 10 CHECK(target_minutes>0),
 ADD COLUMN allergens text NOT NULL DEFAULT '',
 ADD COLUMN delay_reason text,
 ADD COLUMN remake_count integer NOT NULL DEFAULT 0;
UPDATE kitchen_tasks k SET station=initial_station(d.code,d.broth,c.name),
 target_minutes=d.preparation_minutes,allergens=d.allergens
 FROM order_lines l JOIN dishes d ON d.id=l.dish_id JOIN categories c ON c.id=d.category_id
 WHERE l.id=k.line_id;
CREATE INDEX kitchen_history_by_time ON kitchen_events(created_at DESC);
