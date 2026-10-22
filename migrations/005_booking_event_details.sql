-- Event fields and administrator-managed booking classifications.
CREATE TABLE IF NOT EXISTS booking_event_options (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kind       text NOT NULL CHECK (kind IN ('LEVEL', 'TYPE')),
  name       text NOT NULL CHECK (char_length(btrim(name)) BETWEEN 1 AND 120),
  deleted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS booking_event_options_kind_name_key
  ON booking_event_options (kind, lower(name));

ALTER TABLE bookings
  ADD COLUMN IF NOT EXISTS title text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS department_event_id text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS event_level_id uuid
    REFERENCES booking_event_options (id) ON DELETE RESTRICT,
  ADD COLUMN IF NOT EXISTS event_type_id uuid
    REFERENCES booking_event_options (id) ON DELETE RESTRICT;

UPDATE bookings SET title = purpose WHERE title = '';
