-- IEEE IES-IPS PH Finance App: initial schema (Cloudflare D1 / SQLite)

CREATE TABLE users (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  email         TEXT NOT NULL UNIQUE COLLATE NOCASE,
  name          TEXT NOT NULL,
  committee     TEXT NOT NULL,                 -- Finance | Events | Logistics | HR | Partnership | Executive
  role          TEXT NOT NULL DEFAULT 'member',-- member | cohead | head | president
  position      TEXT NOT NULL DEFAULT '',      -- printed under signatures, e.g. "Finance Co-Head"
  is_admin      INTEGER NOT NULL DEFAULT 0,
  password_hash TEXT NOT NULL,
  password_salt TEXT NOT NULL,
  must_change_password INTEGER NOT NULL DEFAULT 1,
  signature     TEXT,                          -- PNG data URL drawn by the user
  active        INTEGER NOT NULL DEFAULT 1,
  failed_logins INTEGER NOT NULL DEFAULT 0,
  locked_until  TEXT,
  created_at    TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at    TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

CREATE TABLE sessions (
  token_hash TEXT PRIMARY KEY,
  user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  expires_at TEXT NOT NULL
);
CREATE INDEX idx_sessions_user ON sessions(user_id);

CREATE TABLE events (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  name       TEXT NOT NULL,
  start_date TEXT,
  end_date   TEXT,
  venue      TEXT NOT NULL DEFAULT '',
  drive_url  TEXT NOT NULL DEFAULT '',        -- event folder inside FINAL FILES / YEAR / EVENT
  notes      TEXT NOT NULL DEFAULT '',
  archived   INTEGER NOT NULL DEFAULT 0,
  created_by INTEGER REFERENCES users(id),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

CREATE TABLE forms (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  type          TEXT NOT NULL,                 -- key from shared/forms.ts
  event_id      INTEGER REFERENCES events(id),
  title         TEXT NOT NULL DEFAULT '',
  status        TEXT NOT NULL DEFAULT 'To be Filled',
  step          INTEGER NOT NULL DEFAULT 0,    -- index of the approval step currently waiting
  data          TEXT NOT NULL DEFAULT '{}',    -- header fields + entry tables (JSON)
  checklist     TEXT NOT NULL DEFAULT '{}',    -- packet contents ticked off (JSON)
  assignee_id   INTEGER REFERENCES users(id),  -- member in charge
  filled_by_id  INTEGER REFERENCES users(id),  -- "who filled up the form"
  created_by    INTEGER REFERENCES users(id),
  drive_url     TEXT NOT NULL DEFAULT '',      -- folder with final PDF + supporting documents
  revision_note TEXT NOT NULL DEFAULT '',
  version       INTEGER NOT NULL DEFAULT 1,
  submitted_at  TEXT,
  approved_at   TEXT,
  deleted_at    TEXT,
  created_at    TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at    TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX idx_forms_type ON forms(type, deleted_at);
CREATE INDEX idx_forms_event ON forms(event_id);

CREATE TABLE form_signoffs (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  form_id       INTEGER NOT NULL REFERENCES forms(id) ON DELETE CASCADE,
  step          INTEGER NOT NULL,              -- 0 = creator submission, 1.. = approval steps
  step_label    TEXT NOT NULL,
  action        TEXT NOT NULL,                 -- submit | approve | revise | status
  user_id       INTEGER REFERENCES users(id),
  user_name     TEXT NOT NULL,
  user_position TEXT NOT NULL DEFAULT '',
  comment       TEXT NOT NULL DEFAULT '',
  signature     TEXT,                          -- snapshot of the signer's signature
  superseded    INTEGER NOT NULL DEFAULT 0,    -- set when the form goes back for revision
  created_at    TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX idx_signoffs_form ON form_signoffs(form_id);

CREATE TABLE form_history (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  form_id    INTEGER NOT NULL REFERENCES forms(id) ON DELETE CASCADE,
  user_id    INTEGER REFERENCES users(id),
  user_name  TEXT NOT NULL,
  action     TEXT NOT NULL,
  summary    TEXT NOT NULL DEFAULT '',
  snapshot   TEXT,                             -- JSON copy of the form at that moment
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX idx_history_form ON form_history(form_id);

CREATE TABLE submissions (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  committee      TEXT NOT NULL,
  kind           TEXT NOT NULL,                -- key from shared/submissions.ts
  event_id       INTEGER REFERENCES events(id),
  title          TEXT NOT NULL,
  drive_url      TEXT NOT NULL DEFAULT '',
  notes          TEXT NOT NULL DEFAULT '',
  data           TEXT NOT NULL DEFAULT '{}',   -- { fields: {...}, items: [...] }
  status         TEXT NOT NULL DEFAULT 'Submitted',
  remarks        TEXT NOT NULL DEFAULT '',
  linked_form_id INTEGER REFERENCES forms(id),
  created_by     INTEGER REFERENCES users(id),
  handled_by     INTEGER REFERENCES users(id),
  created_at     TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at     TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX idx_submissions_committee ON submissions(committee);

CREATE TABLE settings (
  key   TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
