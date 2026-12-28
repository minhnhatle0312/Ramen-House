ALTER TABLE omakase_slots ADD COLUMN experience_kind text NOT NULL DEFAULT 'omakase'
 CHECK(experience_kind IN ('omakase','workshop','chef'));
