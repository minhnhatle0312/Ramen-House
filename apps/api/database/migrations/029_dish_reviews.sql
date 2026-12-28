-- The invitation and moderation decision belong to the parent review.
CREATE TABLE dish_reviews (
 review_id uuid NOT NULL REFERENCES reviews(id) ON DELETE CASCADE,
 line_id uuid NOT NULL REFERENCES order_lines(id),
 rating smallint NOT NULL CHECK (rating BETWEEN 1 AND 5),
 aspects jsonb NOT NULL DEFAULT '{}',
 note text NOT NULL DEFAULT '' CHECK (char_length(note)<=500),
 photo text CHECK (char_length(photo)<=64000),
 PRIMARY KEY(review_id,line_id)
);
CREATE INDEX dish_reviews_by_line ON dish_reviews(line_id);
CREATE INDEX IF NOT EXISTS order_lines_by_dish ON order_lines(dish_id);
