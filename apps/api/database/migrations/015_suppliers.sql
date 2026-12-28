CREATE TABLE suppliers(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),name text UNIQUE NOT NULL,contact text NOT NULL,rating int NOT NULL CHECK(rating BETWEEN 1 AND 5),notes text NOT NULL,version int NOT NULL DEFAULT 1);
ALTER TABLE ingredients ADD COLUMN barcode text,ADD COLUMN category text NOT NULL DEFAULT '',ADD COLUMN location text NOT NULL DEFAULT '',ADD COLUMN photo text NOT NULL DEFAULT '',ADD COLUMN revision int NOT NULL DEFAULT 1;
CREATE UNIQUE INDEX unique_barcode ON ingredients(barcode) WHERE barcode IS NOT NULL;
CREATE FUNCTION revise_stock() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN NEW.revision=OLD.revision+1;RETURN NEW;END $$;
CREATE TRIGGER stock_revision BEFORE UPDATE ON ingredients FOR EACH ROW EXECUTE FUNCTION revise_stock();
