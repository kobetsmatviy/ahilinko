import sqlite3
from pathlib import Path
db=sqlite3.connect(':memory:')
db.executescript((Path(__file__).resolve().parent.parent/'worker/schema.sql').read_text())
for play in [('a','google.com','one','challenge',1),('b','google.com','one','challenge',2),('c','google.com','two','challenge',3),('d','google.com','one','challenge',4)]:
    db.execute('INSERT OR IGNORE INTO plays VALUES(?,?,?,?,?)',play)
db.execute('INSERT OR IGNORE INTO plays VALUES(?,?,?,?,?)',('a','google.com','one','challenge',1))
assert db.execute('SELECT total_plays,unique_players FROM domains').fetchone()==(4,2)
for record in [('a','one',50),('b','one',20),('c','two',40),('d','one',70)]:
    db.execute('INSERT INTO results VALUES(?,?,?,?,?,?,?)',(record[0],'google.com',record[1],record[2],'UA','Київ',1))
assert db.execute('SELECT score FROM best_records ORDER BY score DESC').fetchall()==[(70,),(40,)]
print('Database schema, counts and personal records passed.')
