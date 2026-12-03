-- ============================================================================
-- PassportAssist — PostgreSQL Production Schema (Assignment 04)
-- Supports strict state machine invariants, consent artifacts, PII masking,
-- and append-only SHA-256 chained audit trail.
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. Core Passport Applications Table
CREATE TABLE IF NOT EXISTS passport_applications (
  id                VARCHAR(32) PRIMARY KEY, -- e.g. APP-2026-88192
  applicant_id      VARCHAR(64) NOT NULL,
  service_type      VARCHAR(32) NOT NULL CHECK (
    service_type IN ('FRESH_NORMAL', 'FRESH_TATKAAL', 'REISSUE_NORMAL', 'REISSUE_TATKAAL')
  ),
  booklet_type      VARCHAR(16) NOT NULL CHECK (booklet_type IN ('36_PAGES', '60_PAGES')),
  status            VARCHAR(40) NOT NULL CHECK (
    status IN (
      'DRAFT',
      'DOCUMENTS_PENDING',
      'CONSENT_GRANTED',
      'DOCUMENTS_FETCHED',
      'SUBMITTED',
      'UNDER_OPERATOR_REVIEW',
      'ADDITIONAL_INFO_REQUESTED',
      'APPROVED',
      'REJECTED',
      'POLICE_VERIFICATION_SIMULATED',
      'PASSPORT_PRINTED_SIMULATED',
      'DISPATCHED_SIMULATED'
    )
  ),
  rpo_location      VARCHAR(128) NOT NULL,
  tracking_number   VARCHAR(64),
  estimated_completion_date DATE,
  profile_json      JSONB NOT NULL, -- Masked PII (Aadhaar stored strictly masked)
  flags_json        JSONB NOT NULL DEFAULT '{}'::jsonb,
  submitted_at      TIMESTAMPTZ,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_applications_status ON passport_applications (status);
CREATE INDEX IF NOT EXISTS idx_applications_applicant_id ON passport_applications (applicant_id);
CREATE INDEX IF NOT EXISTS idx_applications_updated_at ON passport_applications (updated_at DESC);

-- 2. Consent Artifacts Table (Statutory DigiLocker OAuth Consent)
CREATE TABLE IF NOT EXISTS consent_artifacts (
  id                      VARCHAR(64) PRIMARY KEY,
  application_id          VARCHAR(32) NOT NULL REFERENCES passport_applications(id) ON DELETE CASCADE,
  citizen_aadhaar_masked  VARCHAR(24) NOT NULL,
  purpose                 TEXT NOT NULL,
  scopes                  TEXT[] NOT NULL,
  validity_minutes        INTEGER NOT NULL CHECK (validity_minutes > 0),
  granted_at              TIMESTAMPTZ NOT NULL,
  expires_at              TIMESTAMPTZ NOT NULL,
  status                  VARCHAR(16) NOT NULL CHECK (status IN ('ACTIVE', 'EXPIRED', 'REVOKED')),
  revoked_at              TIMESTAMPTZ,
  ip_address              VARCHAR(64) NOT NULL,
  consent_signature       CHAR(64) NOT NULL -- SHA-256 HMAC signature
);

CREATE INDEX IF NOT EXISTS idx_consent_application_id ON consent_artifacts (application_id);

-- 3. Application Documents Table
CREATE TABLE IF NOT EXISTS application_documents (
  id                      VARCHAR(64) PRIMARY KEY,
  application_id          VARCHAR(32) NOT NULL REFERENCES passport_applications(id) ON DELETE CASCADE,
  document_type           VARCHAR(32) NOT NULL CHECK (
    document_type IN ('AADHAAR', 'CLASS_X_CERTIFICATE', 'DRIVING_LICENSE', 'PAN_CARD', 'ELECTRICITY_BILL')
  ),
  title                   VARCHAR(128) NOT NULL,
  source                  VARCHAR(24) NOT NULL CHECK (source IN ('DIGILOCKER', 'MANUAL_UPLOAD')),
  uri                     TEXT,
  issuer                  VARCHAR(128) NOT NULL,
  issue_date              DATE,
  document_number_masked  VARCHAR(64),
  verification_status     VARCHAR(24) NOT NULL CHECK (
    verification_status IN ('PENDING', 'VERIFIED', 'MISMATCH_FLAGGED', 'REJECTED')
  ),
  verification_notes      TEXT,
  verified_at             TIMESTAMPTZ,
  checksum_sha256         CHAR(64) NOT NULL,
  metadata_json           JSONB NOT NULL DEFAULT '{}'::jsonb
);

CREATE INDEX IF NOT EXISTS idx_documents_application_id ON application_documents (application_id);

-- 4. Operator Review Decisions Table
CREATE TABLE IF NOT EXISTS operator_reviews (
  id                    VARCHAR(64) PRIMARY KEY,
  application_id        VARCHAR(32) NOT NULL REFERENCES passport_applications(id) ON DELETE CASCADE,
  operator_id           VARCHAR(64) NOT NULL,
  operator_name         VARCHAR(128) NOT NULL,
  decision              VARCHAR(32) NOT NULL CHECK (
    decision IN ('APPROVED', 'REJECTED', 'ADDITIONAL_INFO_REQUESTED')
  ),
  remarks               TEXT NOT NULL CHECK (char_length(remarks) >= 5),
  checked_document_ids  TEXT[] NOT NULL DEFAULT '{}',
  reviewed_at           TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_reviews_application_id ON operator_reviews (application_id);

-- 5. Append-Only Cryptographic Audit Ledger
CREATE TABLE IF NOT EXISTS audit_logs (
  id              VARCHAR(64) PRIMARY KEY,
  application_id  VARCHAR(32) REFERENCES passport_applications(id) ON DELETE SET NULL,
  timestamp       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  actor_role      VARCHAR(24) NOT NULL CHECK (
    actor_role IN ('APPLICANT', 'OPERATOR', 'SYSTEM', 'DIGILOCKER_MOCK')
  ),
  actor_id        VARCHAR(64) NOT NULL,
  actor_name      VARCHAR(128) NOT NULL,
  action          VARCHAR(64) NOT NULL,
  previous_status VARCHAR(40),
  new_status      VARCHAR(40),
  details_json    JSONB NOT NULL DEFAULT '{}'::jsonb,
  ip_address      VARCHAR(64) NOT NULL,
  prev_checksum   CHAR(64) NOT NULL,
  checksum        CHAR(64) NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_audit_application_id ON audit_logs (application_id);
CREATE INDEX IF NOT EXISTS idx_audit_timestamp ON audit_logs (timestamp DESC);

-- Prevent UPDATE or DELETE on audit_logs at the database engine level
CREATE OR REPLACE FUNCTION prevent_audit_mutation()
RETURNS TRIGGER AS $$
BEGIN
  RAISE EXCEPTION 'audit_logs is append-only; UPDATE and DELETE operations are prohibited.';
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_audit_immutable ON audit_logs;
CREATE TRIGGER trg_audit_immutable
BEFORE UPDATE OR DELETE ON audit_logs
FOR EACH ROW EXECUTE FUNCTION prevent_audit_mutation();

-- 6. Citizen Notifications Table
CREATE TABLE IF NOT EXISTS notifications (
  id              VARCHAR(64) PRIMARY KEY,
  application_id  VARCHAR(32) NOT NULL REFERENCES passport_applications(id) ON DELETE CASCADE,
  channel         VARCHAR(24) NOT NULL CHECK (
    channel IN ('IN_APP', 'SMS_SIMULATED', 'EMAIL_SIMULATED')
  ),
  recipient       VARCHAR(128) NOT NULL,
  title           VARCHAR(128) NOT NULL,
  message         TEXT NOT NULL,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  read            BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE INDEX IF NOT EXISTS idx_notifications_read ON notifications (read, created_at DESC);

-- 7. Simulated Fee Payment Receipts Table
CREATE TABLE IF NOT EXISTS fee_payments (
  id                    VARCHAR(64) PRIMARY KEY,
  application_id        VARCHAR(32) UNIQUE NOT NULL REFERENCES passport_applications(id) ON DELETE CASCADE,
  base_fee_inr          INTEGER NOT NULL CHECK (base_fee_inr > 0),
  tatkaal_surcharge_inr INTEGER NOT NULL DEFAULT 0,
  total_amount_inr      INTEGER NOT NULL CHECK (total_amount_inr > 0),
  currency              CHAR(3) NOT NULL DEFAULT 'INR',
  method                VARCHAR(32) NOT NULL CHECK (
    method IN ('UPI_SIMULATED', 'NETBANKING_SIMULATED', 'CARD_SIMULATED')
  ),
  status                VARCHAR(32) NOT NULL CHECK (
    status IN ('PENDING', 'PAID_SIMULATED', 'REFUNDED_SIMULATED')
  ),
  transaction_ref       VARCHAR(64) UNIQUE NOT NULL,
  paid_at               TIMESTAMPTZ,
  receipt_checksum      CHAR(64) NOT NULL
);

-- 8. PSK / POPSK Appointment Bookings Table
CREATE TABLE IF NOT EXISTS psk_appointments (
  id              VARCHAR(64) PRIMARY KEY,
  application_id  VARCHAR(32) UNIQUE NOT NULL REFERENCES passport_applications(id) ON DELETE CASCADE,
  psk_center      VARCHAR(128) NOT NULL,
  slot_date       DATE NOT NULL,
  slot_time       VARCHAR(32) NOT NULL,
  token_number    VARCHAR(24) NOT NULL,
  status          VARCHAR(32) NOT NULL CHECK (
    status IN ('SCHEDULED_SIMULATED', 'RESCHEDULED_SIMULATED', 'CANCELLED', 'COMPLETED_SIMULATED')
  ),
  booked_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 9. Police Verification Tracking Cases Table
CREATE TABLE IF NOT EXISTS police_verification_cases (
  case_id           VARCHAR(64) PRIMARY KEY,
  application_id    VARCHAR(32) UNIQUE NOT NULL REFERENCES passport_applications(id) ON DELETE CASCADE,
  police_station    VARCHAR(128) NOT NULL,
  officer_assigned  VARCHAR(128) NOT NULL,
  verification_mode VARCHAR(48) NOT NULL CHECK (
    verification_mode IN ('PRE_POLICE_VERIFICATION', 'POST_POLICE_VERIFICATION_TATKAAL')
  ),
  status            VARCHAR(40) NOT NULL CHECK (
    status IN (
      'INITIATED_SIMULATED',
      'FIELD_VISIT_SCHEDULED_SIMULATED',
      'CLEAR_SIMULATED',
      'ADVERSE_FLAGGED_SIMULATED'
    )
  ),
  initiated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
