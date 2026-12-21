CREATE TABLE IF NOT EXISTS play_details (
 play_id TEXT PRIMARY KEY REFERENCES plays(id),
 city TEXT, region TEXT, timezone TEXT, provider TEXT,
 device_type TEXT, os TEXT, browser TEXT, language TEXT
);
CREATE INDEX IF NOT EXISTS plays_by_country ON plays(country,started_at);
CREATE TABLE IF NOT EXISTS challenge_completions (
 play_id TEXT PRIMARY KEY REFERENCES plays(id)
);

CREATE INDEX IF NOT EXISTS domains_by_created_at ON domains(created_at DESC,domain ASC);
