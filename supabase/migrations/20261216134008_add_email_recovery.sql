-- Existing accounts keep their login and password. Only confirmed addresses
-- participate in password recovery.
ALTER TABLE applyflow.users
  ADD COLUMN email text,
  ADD COLUMN pending_email text,
  ADD COLUMN verify_digest text,
  ADD COLUMN verify_expires timestamptz,
  ADD COLUMN reset_digest text,
  ADD COLUMN reset_expires timestamptz;
CREATE UNIQUE INDEX af_verified_email ON applyflow.users(email) WHERE email IS NOT NULL;
CREATE UNIQUE INDEX af_verify_digest ON applyflow.users(verify_digest) WHERE verify_digest IS NOT NULL;
CREATE UNIQUE INDEX af_reset_digest ON applyflow.users(reset_digest) WHERE reset_digest IS NOT NULL;
