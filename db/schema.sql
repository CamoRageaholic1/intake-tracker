-- Schema recovered from the live D1 database (56608cbc-f005-40ae-bf95-371916cfaf69)
-- on 2026-09-03, by reading sqlite_master. This is the production shape, not a guess.
--
-- The original project applied these ten wrangler migrations, whose files are lost:
--   0001_initial.sql
--   0002_seed_catalog_01.sql .. 0009_seed_catalog_08.sql
--   0010_caffeine_target_1000.sql
-- db/seed_catalog.sql reconstructs what the seed migrations loaded.

CREATE TABLE catalog_drinks (
  id TEXT PRIMARY KEY,
  brand TEXT NOT NULL,
  name TEXT NOT NULL,
  category TEXT NOT NULL CHECK (category IN ('energy', 'coffee', 'soda')),
  serving_oz REAL NOT NULL CHECK (serving_oz > 0),
  serving_ml INTEGER NOT NULL CHECK (serving_ml > 0),
  caffeine_mg REAL NOT NULL CHECK (caffeine_mg >= 0),
  sugar_g REAL NOT NULL CHECK (sugar_g >= 0),
  calories INTEGER,
  source_url TEXT NOT NULL,
  source_note TEXT NOT NULL,
  verified_on TEXT NOT NULL,
  is_estimated INTEGER NOT NULL DEFAULT 0 CHECK (is_estimated IN (0, 1)),
  is_popular INTEGER NOT NULL DEFAULT 0 CHECK (is_popular IN (0, 1)),
  active INTEGER NOT NULL DEFAULT 1 CHECK (active IN (0, 1)),
  sort_order INTEGER NOT NULL DEFAULT 1000
);

CREATE INDEX idx_catalog_category_brand
  ON catalog_drinks(category, brand, sort_order, name);

CREATE TABLE drink_logs (
  id TEXT PRIMARY KEY,
  user_key TEXT NOT NULL,
  catalog_id TEXT REFERENCES catalog_drinks(id) ON DELETE SET NULL,
  brand TEXT,
  name TEXT NOT NULL,
  category TEXT NOT NULL CHECK (category IN ('energy', 'coffee', 'soda')),
  serving_label TEXT NOT NULL,
  caffeine_mg REAL NOT NULL CHECK (caffeine_mg >= 0 AND caffeine_mg <= 2000),
  sugar_g REAL NOT NULL CHECK (sugar_g >= 0 AND sugar_g <= 1000),
  consumed_date TEXT NOT NULL,
  consumed_time TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX idx_drink_logs_user_date
  ON drink_logs(user_key, consumed_date, consumed_time DESC);

CREATE TABLE user_settings (
  user_key TEXT PRIMARY KEY,
  caffeine_target_mg REAL NOT NULL DEFAULT 400 CHECK (caffeine_target_mg > 0),
  sugar_target_g REAL NOT NULL DEFAULT 50 CHECK (sugar_target_g > 0),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
