-- Only for a database already initialized with the previous schema. Run once, then reapply schema.sql.
ALTER TABLE plays ADD COLUMN country TEXT;
