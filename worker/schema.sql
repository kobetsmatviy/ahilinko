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
 kind TEXT NOT NULL CHECK(kind IN ('listen','challenge')), started_at INTEGER NOT NULL, country TEXT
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

-- Global aggregates keep reads small as play history grows.
CREATE TABLE IF NOT EXISTS global_players (
 device TEXT PRIMARY KEY, last_play_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS global_players_recent ON global_players(last_play_at);
CREATE TABLE IF NOT EXISTS country_plays (
 country TEXT PRIMARY KEY, plays INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS countries_by_plays ON country_plays(plays DESC,country);
CREATE TABLE IF NOT EXISTS global_totals (
 id INTEGER PRIMARY KEY CHECK(id=1), domains INTEGER NOT NULL,
 players INTEGER NOT NULL, total_plays INTEGER NOT NULL, countries INTEGER NOT NULL
);
INSERT OR IGNORE INTO global_players(device,last_play_at)
 SELECT device,max(started_at) FROM plays GROUP BY device;
INSERT OR IGNORE INTO country_plays(country,plays)
 SELECT country,count(*) FROM plays WHERE country IS NOT NULL GROUP BY country;
INSERT OR IGNORE INTO global_totals(id,domains,players,total_plays,countries)
 SELECT 1,(SELECT count(*) FROM domains),(SELECT count(*) FROM global_players),
 (SELECT count(*) FROM plays),(SELECT count(*) FROM country_plays);
CREATE TRIGGER IF NOT EXISTS count_global_domains AFTER INSERT ON domains BEGIN
 UPDATE global_totals SET domains=domains+1 WHERE id=1;
END;
CREATE TRIGGER IF NOT EXISTS count_global_plays AFTER INSERT ON plays BEGIN
 INSERT OR IGNORE INTO global_players(device,last_play_at) VALUES(NEW.device,NEW.started_at);
 UPDATE global_totals SET players=players+changes(),total_plays=total_plays+1 WHERE id=1;
 UPDATE global_players SET last_play_at=max(last_play_at,NEW.started_at) WHERE device=NEW.device;
 INSERT OR IGNORE INTO country_plays(country,plays) SELECT NEW.country,0 WHERE NEW.country IS NOT NULL;
 UPDATE global_totals SET countries=countries+changes() WHERE id=1;
 UPDATE country_plays SET plays=plays+1 WHERE country=NEW.country;
END;

-- Keep discovery indexed rather than scanning the whole play history on every visit.
CREATE INDEX IF NOT EXISTS domains_by_popularity ON domains(total_plays DESC,domain);
CREATE TABLE IF NOT EXISTS domain_activity (
 domain TEXT PRIMARY KEY, last_play_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS domain_activity_recent ON domain_activity(last_play_at DESC,domain);
INSERT OR IGNORE INTO domain_activity(domain,last_play_at)
 SELECT domain,max(started_at) FROM plays GROUP BY domain;
CREATE TRIGGER IF NOT EXISTS update_domain_activity AFTER INSERT ON plays BEGIN
 INSERT INTO domain_activity(domain,last_play_at) VALUES(NEW.domain,NEW.started_at)
 ON CONFLICT(domain) DO UPDATE SET last_play_at=max(last_play_at,NEW.started_at);
END;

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
