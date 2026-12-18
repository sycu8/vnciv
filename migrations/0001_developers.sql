CREATE TABLE IF NOT EXISTS projects (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  website TEXT NOT NULL,
  contact TEXT NOT NULL,
  api_hash TEXT NOT NULL UNIQUE,
  admin_hash TEXT NOT NULL UNIQUE,
  created TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS usage_daily (
  project TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  day TEXT NOT NULL,
  channel TEXT NOT NULL CHECK(channel IN ('REST','MCP')),
  calls INTEGER NOT NULL,
  errors INTEGER NOT NULL,
  PRIMARY KEY (project,day,channel)
);
CREATE TABLE IF NOT EXISTS registration_limits (
  bucket TEXT PRIMARY KEY,
  day TEXT NOT NULL,
  attempts INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS limits_day ON registration_limits(day);
