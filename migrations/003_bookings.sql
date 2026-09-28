-- 003_bookings.sql
-- Booking requests, their decisions, the audit trail and the hard guarantee
-- that two APPROVED bookings can never occupy the same venue at overlapping
-- times.

-- Human friendly reference: BK-2026-00042
CREATE SEQUENCE IF NOT EXISTS booking_reference_seq START WITH 1;

CREATE TABLE IF NOT EXISTS bookings (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reference         text NOT NULL UNIQUE,
  user_id           uuid NOT NULL REFERENCES users (id) ON DELETE RESTRICT,
  venue_id          uuid NOT NULL REFERENCES venues (id) ON DELETE RESTRICT,

  -- What the user asked for.
  requested_start   timestamptz NOT NULL,
  requested_end     timestamptz NOT NULL,

  -- What the admin finally approved (equal to the requested values unless the
  -- administrator rescheduled the request). NULL until a decision is made.
  approved_venue_id uuid REFERENCES venues (id) ON DELETE RESTRICT,
  approved_start    timestamptz,
  approved_end      timestamptz,

  purpose           text NOT NULL CHECK (char_length(btrim(purpose)) >= 3),
  attendee_count    integer NOT NULL CHECK (attendee_count > 0),
  department        text NOT NULL DEFAULT '',
  contact_name      text NOT NULL DEFAULT '',
  contact_email     text NOT NULL DEFAULT '',
  contact_phone     text NOT NULL DEFAULT '',
  requirements      text NOT NULL DEFAULT '',
  notes             text NOT NULL DEFAULT '',

  status            text NOT NULL DEFAULT 'PENDING'
                      CHECK (status IN ('PENDING', 'APPROVED', 'REJECTED', 'CANCELLED')),
  decision_reason   text,

  reviewed_by       uuid REFERENCES users (id) ON DELETE SET NULL,
  reviewed_at       timestamptz,
  approved_at       timestamptz,
  rejected_at       timestamptz,
  cancelled_at      timestamptz,
  cancelled_by      uuid REFERENCES users (id) ON DELETE SET NULL,

  -- Conflict enforcement ------------------------------------------------
  -- Only APPROVED rows participate: NULL means "not occupying a venue", and a
  -- GiST exclusion constraint never treats NULL as conflicting. Periods are
  -- half-open ranges, so 10:00-12:00 and 12:00-14:00 do not clash.
  active_venue_id   uuid GENERATED ALWAYS AS (
                      CASE WHEN status = 'APPROVED'
                           THEN COALESCE(approved_venue_id, venue_id) END) STORED,
  active_period     tstzrange GENERATED ALWAYS AS (
                      CASE WHEN status = 'APPROVED'
                           THEN tstzrange(
                                  COALESCE(approved_start, requested_start),
                                  COALESCE(approved_end, requested_end)) END) STORED,

  created_at        timestamptz NOT NULL DEFAULT now(),
  updated_at        timestamptz NOT NULL DEFAULT now(),

  CONSTRAINT bookings_requested_range_valid CHECK (requested_end > requested_start),
  CONSTRAINT bookings_approved_range_valid CHECK (
    (approved_venue_id IS NULL AND approved_start IS NULL AND approved_end IS NULL)
    OR (approved_venue_id IS NOT NULL AND approved_start IS NOT NULL
        AND approved_end IS NOT NULL AND approved_end > approved_start)
  ),
  CONSTRAINT bookings_decision_fields CHECK (
    (status = 'APPROVED' AND approved_start IS NOT NULL AND approved_end IS NOT NULL
      AND approved_venue_id IS NOT NULL)
    OR (status <> 'APPROVED' AND approved_start IS NULL AND approved_end IS NULL
      AND approved_venue_id IS NULL)
  )
);

-- The single most important constraint in the system.
ALTER TABLE bookings DROP CONSTRAINT IF EXISTS bookings_no_overlap;
ALTER TABLE bookings ADD CONSTRAINT bookings_no_overlap
  EXCLUDE USING gist (active_venue_id WITH =, active_period WITH &&);

CREATE INDEX IF NOT EXISTS bookings_venue_status_idx ON bookings (venue_id, status);
CREATE INDEX IF NOT EXISTS bookings_user_created_idx ON bookings (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS bookings_status_created_idx ON bookings (status, created_at DESC);
CREATE INDEX IF NOT EXISTS bookings_requested_start_idx ON bookings (requested_start);
CREATE INDEX IF NOT EXISTS bookings_approved_start_idx ON bookings (approved_start)
  WHERE approved_start IS NOT NULL;

DROP TRIGGER IF EXISTS bookings_set_updated_at ON bookings;
CREATE TRIGGER bookings_set_updated_at
  BEFORE UPDATE ON bookings
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- booking_history ------------------------------------------------------------
-- Append-only audit trail. "changes" holds a JSON array of
--   { "field": "requested_start", "label": "Date & time", "from": "...", "to": "..." }
-- already formatted for display in the college timezone.
CREATE TABLE IF NOT EXISTS booking_history (
  id         bigserial PRIMARY KEY,
  booking_id uuid NOT NULL REFERENCES bookings (id) ON DELETE CASCADE,
  actor_id   uuid REFERENCES users (id) ON DELETE SET NULL,
  actor_role text NOT NULL DEFAULT 'SYSTEM' CHECK (actor_role IN ('ADMIN', 'USER', 'SYSTEM')),
  action     text NOT NULL CHECK (action IN
               ('CREATED', 'UPDATED', 'APPROVED', 'REJECTED', 'CANCELLED')),
  summary    text NOT NULL DEFAULT '',
  changes    jsonb NOT NULL DEFAULT '[]'::jsonb,
  note       text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS booking_history_booking_idx
  ON booking_history (booking_id, created_at DESC);
