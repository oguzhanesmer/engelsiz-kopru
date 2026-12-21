PRAGMA foreign_keys = ON;
PRAGMA busy_timeout = 5000;
PRAGMA secure_delete = ON;
CREATE TABLE IF NOT EXISTS users (
 id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, email TEXT UNIQUE NOT NULL,
 password TEXT NOT NULL, role TEXT CHECK(role IN ('user','vol','org','admin')),
 joined INTEGER NOT NULL, enabled INTEGER DEFAULT 1, status TEXT DEFAULT 'none',
 available INTEGER DEFAULT 0, level INTEGER DEFAULT 1, radius INTEGER DEFAULT 10, mode TEXT DEFAULT 'both',
 categories TEXT DEFAULT '[]', area TEXT DEFAULT '', point TEXT, proof TEXT, bio TEXT DEFAULT '',
 phone TEXT
);
-- Profile photos, cropped and re-encoded on the person's device. The version changes with the photo.
CREATE TABLE IF NOT EXISTS photos (
 uid INTEGER PRIMARY KEY REFERENCES users ON DELETE CASCADE, version INTEGER NOT NULL, data BLOB NOT NULL
);
CREATE TABLE IF NOT EXISTS sessions (
 token TEXT PRIMARY KEY, uid INTEGER REFERENCES users ON DELETE CASCADE, expires INTEGER NOT NULL
);
-- Google and Apple accounts that open an account here. Such a person may have no password.
CREATE TABLE IF NOT EXISTS identities (
 provider TEXT NOT NULL, subject TEXT NOT NULL, uid INTEGER NOT NULL REFERENCES users ON DELETE CASCADE,
 PRIMARY KEY(provider, subject)
);
CREATE TABLE IF NOT EXISTS requests (
 id INTEGER PRIMARY KEY AUTOINCREMENT, owner INTEGER REFERENCES users ON DELETE CASCADE,
 vol INTEGER REFERENCES users ON DELETE SET NULL,
 category TEXT NOT NULL, mode TEXT NOT NULL, place TEXT, area TEXT, point TEXT, note TEXT, priority INTEGER,
 start INTEGER, duration INTEGER, created INTEGER, radius INTEGER DEFAULT 10, shared INTEGER DEFAULT 0,
 state TEXT DEFAULT 'search' CHECK(state IN ('search','pending','active','done','cancel')),
 matched INTEGER, ended INTEGER,
 accepted INTEGER, finish INTEGER, finished INTEGER, expired INTEGER DEFAULT 0
);
CREATE INDEX IF NOT EXISTS req_state ON requests(state, start);
CREATE INDEX IF NOT EXISTS req_owner ON requests(owner);
CREATE INDEX IF NOT EXISTS req_vol ON requests(vol);
CREATE TABLE IF NOT EXISTS invites (
 rid INTEGER REFERENCES requests ON DELETE CASCADE, uid INTEGER REFERENCES users ON DELETE CASCADE, declined INTEGER DEFAULT 0,
 PRIMARY KEY(rid, uid)
);
CREATE TABLE IF NOT EXISTS messages (
 id INTEGER PRIMARY KEY AUTOINCREMENT, rid INTEGER REFERENCES requests ON DELETE CASCADE, uid INTEGER REFERENCES users ON DELETE CASCADE,
 content TEXT NOT NULL, sent INTEGER, seen INTEGER DEFAULT 0, clip INTEGER DEFAULT 0
);
CREATE TABLE IF NOT EXISTS clips (
 id INTEGER PRIMARY KEY REFERENCES messages ON DELETE CASCADE, type TEXT NOT NULL, data BLOB NOT NULL
);
CREATE TABLE IF NOT EXISTS feedback (
 rid INTEGER REFERENCES requests ON DELETE CASCADE, uid INTEGER REFERENCES users ON DELETE CASCADE,
 met TEXT NOT NULL, understood TEXT, note TEXT, created INTEGER, PRIMARY KEY(rid,uid)
);
CREATE TABLE IF NOT EXISTS pushes (
 endpoint TEXT PRIMARY KEY, uid INTEGER REFERENCES users ON DELETE CASCADE, session TEXT,
 p256dh TEXT NOT NULL, auth TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS chat ON messages(rid,id);
CREATE TABLE IF NOT EXISTS chat_pins (
 rid INTEGER PRIMARY KEY REFERENCES requests ON DELETE CASCADE,
 message INTEGER NOT NULL UNIQUE REFERENCES messages ON DELETE CASCADE
);
-- Per person: a pinned conversation and the messages hidden by deleting it.
CREATE TABLE IF NOT EXISTS chat_marks (
 uid INTEGER NOT NULL REFERENCES users ON DELETE CASCADE,
 rid INTEGER NOT NULL REFERENCES requests ON DELETE CASCADE,
 pinned INTEGER, cleared INTEGER NOT NULL DEFAULT 0, deleted INTEGER,
 PRIMARY KEY (uid, rid)
);
CREATE TABLE IF NOT EXISTS alerts (
 id INTEGER PRIMARY KEY AUTOINCREMENT, uid INTEGER REFERENCES users ON DELETE CASCADE, rid INTEGER REFERENCES requests ON DELETE CASCADE,
 title TEXT, sent INTEGER, seen INTEGER DEFAULT 0
);
CREATE INDEX IF NOT EXISTS inbox ON alerts(uid,id);
CREATE TABLE IF NOT EXISTS blocks (
 uid INTEGER REFERENCES users ON DELETE CASCADE, target INTEGER REFERENCES users ON DELETE CASCADE, PRIMARY KEY(uid,target)
);
-- Reports outlive both accounts, so uid and target are deliberately not foreign keys.
CREATE TABLE IF NOT EXISTS reports (
 id INTEGER PRIMARY KEY, uid INTEGER, target INTEGER,
 reason TEXT, created INTEGER, resolved INTEGER DEFAULT 0
);
-- Keyed e-mail digest of deleted accounts that had reports against them.
CREATE TABLE IF NOT EXISTS departed (
 id INTEGER PRIMARY KEY, mark TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS cards (
 id INTEGER PRIMARY KEY, uid INTEGER REFERENCES users ON DELETE CASCADE, content TEXT
);
CREATE TABLE IF NOT EXISTS programs (
 id INTEGER PRIMARY KEY AUTOINCREMENT, uid INTEGER REFERENCES users ON DELETE CASCADE, title TEXT, info TEXT
);
CREATE TABLE IF NOT EXISTS members (
 pid INTEGER REFERENCES programs ON DELETE CASCADE, uid INTEGER REFERENCES users ON DELETE CASCADE,
 accepted INTEGER DEFAULT 0, PRIMARY KEY(pid,uid)
);
CREATE TABLE IF NOT EXISTS audit (
 id INTEGER PRIMARY KEY, uid INTEGER REFERENCES users ON DELETE CASCADE, action TEXT, created INTEGER
);
