CREATE SCHEMA applyflow;
REVOKE ALL ON SCHEMA applyflow FROM PUBLIC;
CREATE TABLE applyflow.users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  login text UNIQUE NOT NULL,
  password_hash text NOT NULL,
  workspace jsonb,
  version int NOT NULL DEFAULT 0 CHECK (version >= 0)
);
CREATE TABLE applyflow.sessions (
  digest text PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES applyflow.users(id) ON DELETE CASCADE,
  expires timestamptz NOT NULL
);
CREATE INDEX af_sessions_owner ON applyflow.sessions(user_id);
CREATE INDEX af_sessions_expiry ON applyflow.sessions(expires);
REVOKE ALL ON applyflow.users, applyflow.sessions FROM PUBLIC;

-- The deployment provisions the runtime role and its login separately.
-- Developers and CI can also run the schema under a single local owner.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'applyflow_app') THEN
    GRANT USAGE ON SCHEMA applyflow TO applyflow_app;
    GRANT SELECT, INSERT, UPDATE, DELETE ON applyflow.users, applyflow.sessions TO applyflow_app;
  END IF;
END
$$;
