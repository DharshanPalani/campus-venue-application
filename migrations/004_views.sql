-- 004_views.sql
-- Convenience views that keep the "primary venue image" lookup in one place.
-- venue_images already supports a gallery; these views expose the image that
-- should be shown on cards, detail pages and the booking pass.

CREATE OR REPLACE VIEW venue_primary_images AS
SELECT DISTINCT ON (vi.venue_id)
       vi.venue_id,
       vi.id   AS image_id,
       vi.url,
       vi.file_key,
       vi.alt_text
FROM venue_images vi
ORDER BY vi.venue_id, vi.is_primary DESC, vi.sort_order ASC, vi.created_at ASC;

CREATE OR REPLACE VIEW venue_overview AS
SELECT v.*,
       pi.url      AS image_url,
       pi.file_key AS image_file_key,
       pi.image_id,
       COALESCE(pi.alt_text, '') AS image_alt
FROM venues v
LEFT JOIN venue_primary_images pi ON pi.venue_id = v.id;
