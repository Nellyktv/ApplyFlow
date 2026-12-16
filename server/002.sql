BEGIN;
-- Existing accounts keep their login and password. Only confirmed addresses
-- participate in password recovery.
ALTER TABLE applyflow.users
  ADD COLUMN IF NOT EXISTS email text,
  ADD COLUMN IF NOT EXISTS pending_email text,
  ADD COLUMN IF NOT EXISTS verify_digest text,
  ADD COLUMN IF NOT EXISTS verify_expires timestamptz,
  ADD COLUMN IF NOT EXISTS reset_digest text,
  ADD COLUMN IF NOT EXISTS reset_expires timestamptz;
CREATE UNIQUE INDEX IF NOT EXISTS af_verified_email ON applyflow.users(email) WHERE email IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS af_verify_digest ON applyflow.users(verify_digest) WHERE verify_digest IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS af_reset_digest ON applyflow.users(reset_digest) WHERE reset_digest IS NOT NULL;
COMMIT;
