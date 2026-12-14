-- Pickup and return photos: pictures of the car taken at handoff and at
-- return, kept with the booking so damage questions can be settled later.
--
-- kind  'pickup' (at handoff) or 'return' (when the car comes back)
-- path  object path in the private rental-photos bucket: <tenant_id>/<reservation_id>/<file>

CREATE TABLE IF NOT EXISTS reservation_photos (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  reservation_id  uuid NOT NULL REFERENCES reservations(id) ON DELETE CASCADE,
  kind            text NOT NULL CHECK (kind IN ('pickup', 'return')),
  path            text NOT NULL UNIQUE,
  created_by      uuid REFERENCES profiles(id) ON DELETE SET NULL,
  created_at      timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_reservation_photos_reservation ON reservation_photos (reservation_id, kind, created_at);
CREATE INDEX IF NOT EXISTS idx_reservation_photos_tenant ON reservation_photos (tenant_id);
CREATE INDEX IF NOT EXISTS idx_reservation_photos_created_by ON reservation_photos (created_by);

ALTER TABLE reservation_photos ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS reservation_photos_tenant ON reservation_photos;
CREATE POLICY reservation_photos_tenant ON reservation_photos
  FOR ALL TO authenticated
  USING (tenant_id = (SELECT current_tenant_id()))
  WITH CHECK (tenant_id = (SELECT current_tenant_id()));

DROP POLICY IF EXISTS superuser_reservation_photos_all ON reservation_photos;
CREATE POLICY superuser_reservation_photos_all ON reservation_photos
  FOR ALL TO authenticated
  USING ((SELECT is_superuser()));

COMMENT ON TABLE reservation_photos IS 'Photos of the car taken at pickup and at return, per booking.';

-- Private bucket, same pattern as expense-receipts: only the company's own
-- signed-in users reach their folder, and previews use short-lived signed URLs.
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'rental-photos', 'rental-photos', false, 15728640,
  array['image/jpeg','image/png','image/webp','image/heic','image/heif']
)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "rental_photos_tenant_select" ON storage.objects;
CREATE POLICY "rental_photos_tenant_select" ON storage.objects
  FOR SELECT TO authenticated
  USING (bucket_id = 'rental-photos' AND (storage.foldername(name))[1] = (SELECT public.current_tenant_id())::text);

DROP POLICY IF EXISTS "rental_photos_tenant_insert" ON storage.objects;
CREATE POLICY "rental_photos_tenant_insert" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'rental-photos' AND (storage.foldername(name))[1] = (SELECT public.current_tenant_id())::text);

DROP POLICY IF EXISTS "rental_photos_tenant_delete" ON storage.objects;
CREATE POLICY "rental_photos_tenant_delete" ON storage.objects
  FOR DELETE TO authenticated
  USING (bucket_id = 'rental-photos' AND (storage.foldername(name))[1] = (SELECT public.current_tenant_id())::text);
