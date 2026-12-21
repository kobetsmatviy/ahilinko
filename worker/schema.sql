PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS domains (
 domain TEXT PRIMARY KEY, created_at INTEGER NOT NULL,
 total_plays INTEGER NOT NULL DEFAULT 0, unique_players INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS domain_players (
 domain TEXT NOT NULL, device TEXT NOT NULL, PRIMARY KEY(domain, device),
 FOREIGN KEY(domain) REFERENCES domains(domain)
);
CREATE TABLE IF NOT EXISTS plays (
 id TEXT PRIMARY KEY, domain TEXT NOT NULL, device TEXT NOT NULL,
 kind TEXT NOT NULL CHECK(kind IN ('listen','challenge')), started_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS plays_by_device ON plays(device,started_at);
CREATE INDEX IF NOT EXISTS plays_by_time ON plays(started_at,domain);
CREATE INDEX IF NOT EXISTS domains_by_rank ON domains(unique_players DESC,domain);
CREATE TRIGGER IF NOT EXISTS count_plays AFTER INSERT ON plays BEGIN
 INSERT OR IGNORE INTO domains(domain,created_at) VALUES(NEW.domain,NEW.started_at);
 INSERT OR IGNORE INTO domain_players(domain,device) VALUES(NEW.domain,NEW.device);
 UPDATE domains SET unique_players=unique_players+changes(),total_plays=total_plays+1 WHERE domain=NEW.domain;
END;
CREATE TABLE IF NOT EXISTS results (
 play_id TEXT PRIMARY KEY REFERENCES plays(id), domain TEXT NOT NULL, device TEXT NOT NULL,
 score INTEGER NOT NULL CHECK(score BETWEEN 0 AND 1500), country TEXT, city TEXT, finished_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS best_records (
 domain TEXT NOT NULL, device TEXT NOT NULL, score INTEGER NOT NULL,
 country TEXT, city TEXT, finished_at INTEGER NOT NULL, PRIMARY KEY(domain,device)
);
CREATE INDEX IF NOT EXISTS leaderboard_order ON best_records(domain,score DESC,finished_at);
CREATE TRIGGER IF NOT EXISTS personal_record AFTER INSERT ON results BEGIN
 INSERT INTO best_records(domain,device,score,country,city,finished_at)
 VALUES(NEW.domain,NEW.device,NEW.score,NEW.country,NEW.city,NEW.finished_at)
 ON CONFLICT(domain,device) DO UPDATE SET score=excluded.score,country=excluded.country,city=excluded.city,finished_at=excluded.finished_at
 WHERE excluded.score>best_records.score;
END;
