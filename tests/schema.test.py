import sqlite3
from pathlib import Path
db=sqlite3.connect(':memory:')
db.executescript((Path(__file__).resolve().parent.parent/'worker/schema.sql').read_text())
for play in [('a','google.com','one','challenge',1),('b','google.com','one','challenge',2),('c','google.com','two','challenge',3),('d','google.com','one','challenge',4)]:
    db.execute('INSERT OR IGNORE INTO plays(id,domain,device,kind,started_at) VALUES(?,?,?,?,?)',play)
db.execute('INSERT OR IGNORE INTO plays(id,domain,device,kind,started_at) VALUES(?,?,?,?,?)',('a','google.com','one','challenge',1))
assert db.execute('SELECT total_plays,unique_players FROM domains').fetchone()==(4,2)
for record in [('a','one',50),('b','one',20),('c','two',40),('d','one',70)]:
    db.execute('INSERT INTO results VALUES(?,?,?,?,?,?,?)',(record[0],'google.com',record[1],record[2],'UA','Київ',1))
assert db.execute('SELECT score FROM best_records ORDER BY score DESC').fetchall()==[(70,),(40,)]
print('Database schema, counts and personal records passed.')

# Distinct across domains, both playback modes, unknown country, and duplicate play id.
for play in [('e','eproves.com','one','listen',100,'UA'),('f','eproves.com','three','challenge',101,'US'),('g','google.com','three','listen',102,'UA'),('h','corydo.com','four','listen',103,None)]:
    db.execute('INSERT OR IGNORE INTO plays VALUES(?,?,?,?,?,?)',play)
db.execute('INSERT OR IGNORE INTO plays VALUES(?,?,?,?,?,?)',('e','eproves.com','one','listen',100,'UA'))
assert db.execute('SELECT domains,players,total_plays,countries FROM global_totals').fetchone()==(3,4,8,2)
assert db.execute('SELECT country,plays FROM country_plays ORDER BY plays DESC,country').fetchall()==[('UA',2),('US',1)]
assert db.execute('SELECT count(*) FROM global_players WHERE last_play_at>=?',(101,)).fetchone()==(2,)
db.executescript((Path(__file__).resolve().parent.parent/'worker/schema.sql').read_text())
assert db.execute('SELECT domains,players,total_plays,countries FROM global_totals').fetchone()==(3,4,8,2)
print('Global totals, country ranking, recent players, and idempotency passed.')

assert db.execute('SELECT domain FROM domain_activity ORDER BY last_play_at DESC,domain ASC').fetchall()==[('corydo.com',),('google.com',),('eproves.com',)]
assert db.execute('SELECT domain FROM domains ORDER BY total_plays DESC,domain ASC').fetchall()==[('google.com',),('eproves.com',),('corydo.com',)]
print('Recent and Popular domain rankings passed.')
