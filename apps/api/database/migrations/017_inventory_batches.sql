CREATE TABLE inventory_batches(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),ingredient_id uuid NOT NULL REFERENCES ingredients(id),
 purchase_line_id uuid UNIQUE REFERENCES purchase_lines(id),batch text NOT NULL,remaining numeric(18,6) NOT NULL CHECK(remaining>=0),
 unit_price numeric(18,6) CHECK(unit_price>=0),expires date,received_at timestamptz NOT NULL DEFAULT now(),UNIQUE(ingredient_id,batch));
CREATE INDEX batches_fefo ON inventory_batches(ingredient_id,expires,received_at) WHERE remaining>0;
INSERT INTO inventory_batches(ingredient_id,batch,remaining) SELECT id,'OPENING',on_hand FROM ingredients WHERE on_hand>0;
CREATE TABLE batch_usage(movement_id uuid NOT NULL REFERENCES stock_movements(id),batch_id uuid NOT NULL REFERENCES inventory_batches(id),
 quantity numeric(18,6) NOT NULL CHECK(quantity>0),unit_price numeric(18,6),PRIMARY KEY(movement_id,batch_id));
CREATE VIEW usable_inventory AS SELECT i.id,i.on_hand-coalesce((SELECT sum(remaining) FROM inventory_batches b WHERE b.ingredient_id=i.id AND b.expires<(now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date),0) AS on_hand,i.held FROM ingredients i;
-- All existing inventory writers already lock the ingredient before recording a movement.
CREATE FUNCTION allocate_batches() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE lot record; needed numeric:= -NEW.on_hand_delta; consumed numeric;
BEGIN
 IF NEW.on_hand_delta>0 AND NEW.kind NOT IN ('purchase','batch_count') THEN
   INSERT INTO inventory_batches(ingredient_id,batch,remaining) VALUES(NEW.ingredient_id,'IN-'||NEW.id,NEW.on_hand_delta);
 ELSIF needed>0 AND NEW.kind NOT IN ('return','batch_count') THEN
   FOR lot IN SELECT * FROM inventory_batches WHERE ingredient_id=NEW.ingredient_id AND remaining>0
    AND (NEW.kind<>'cook' OR expires IS NULL OR expires>=(now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date)
    ORDER BY expires NULLS LAST,received_at,id FOR UPDATE LOOP
    consumed:=least(needed,lot.remaining);
    UPDATE inventory_batches SET remaining=remaining-consumed WHERE id=lot.id;
    INSERT INTO batch_usage VALUES(NEW.id,lot.id,consumed,lot.unit_price);
    needed:=needed-consumed; EXIT WHEN needed<=0;
   END LOOP;
   IF needed>0 THEN RAISE EXCEPTION 'INSUFFICIENT_BATCH'; END IF;
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER use_batches AFTER INSERT ON stock_movements FOR EACH ROW EXECUTE FUNCTION allocate_batches();
