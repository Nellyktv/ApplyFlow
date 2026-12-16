BEGIN;
CREATE SCHEMA IF NOT EXISTS applyflow;
REVOKE ALL ON SCHEMA applyflow FROM PUBLIC;
CREATE TABLE IF NOT EXISTS applyflow.users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  login text UNIQUE NOT NULL,
  password_hash text NOT NULL,
  workspace jsonb,
  version int NOT NULL DEFAULT 0 CHECK (version >= 0)
);
CREATE TABLE IF NOT EXISTS applyflow.sessions (
  digest text PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES applyflow.users(id) ON DELETE CASCADE,
  expires timestamptz NOT NULL
);
CREATE INDEX IF NOT EXISTS af_sessions_owner ON applyflow.sessions(user_id);
CREATE INDEX IF NOT EXISTS af_sessions_expiry ON applyflow.sessions(expires);
REVOKE ALL ON ALL TABLES IN SCHEMA applyflow FROM PUBLIC;
COMMIT;
