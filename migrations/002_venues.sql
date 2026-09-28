-- 002_venues.sql
-- Venues (bookable spaces) and their images.

CREATE TABLE IF NOT EXISTS venues (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name          text NOT NULL CHECK (char_length(btrim(name)) BETWEEN 2 AND 120),
  slug          text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  category      text NOT NULL DEFAULT 'OTHER' CHECK (category IN (
                  'AUDITORIUM', 'SEMINAR_HALL', 'CONFERENCE_ROOM', 'CLASSROOM',
                  'LAB', 'OPEN_GROUND', 'MEETING_ROOM', 'OTHER')),
  description   text NOT NULL DEFAULT '',
  location      text NOT NULL DEFAULT '',
  capacity      integer NOT NULL CHECK (capacity > 0 AND capacity <= 100000),
  facilities    text[] NOT NULL DEFAULT '{}',
  rules         text NOT NULL DEFAULT '',
  -- Weekly availability window, expressed in the college's local timezone.
  open_time     time NOT NULL DEFAULT '08:00',
  close_time    time NOT NULL DEFAULT '18:00',
  -- Booking granularity in minutes (start/end times snap to this grid).
  slot_minutes  integer NOT NULL DEFAULT 60 CHECK (slot_minutes BETWEEN 15 AND 240),
  is_active     boolean NOT NULL DEFAULT true,
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT venues_open_before_close CHECK (close_time > open_time)
);

CREATE INDEX IF NOT EXISTS venues_active_idx ON venues (is_active, name);
CREATE INDEX IF NOT EXISTS venues_category_idx ON venues (category);

DROP TRIGGER IF EXISTS venues_set_updated_at ON venues;
CREATE TRIGGER venues_set_updated_at
  BEFORE UPDATE ON venues
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- venue_images ---------------------------------------------------------------
-- One primary image per venue is enforced below; the table shape already allows
-- a future gallery without a migration of existing data.
CREATE TABLE IF NOT EXISTS venue_images (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  venue_id   uuid NOT NULL REFERENCES venues (id) ON DELETE CASCADE,
  url        text NOT NULL CHECK (char_length(url) > 0),
  -- UploadThing file key, kept so the object can be deleted when replaced.
  file_key   text,
  alt_text   text NOT NULL DEFAULT '',
  sort_order integer NOT NULL DEFAULT 0,
  is_primary boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS venue_images_venue_idx ON venue_images (venue_id, sort_order);
CREATE UNIQUE INDEX IF NOT EXISTS venue_images_primary_key
  ON venue_images (venue_id) WHERE is_primary;
