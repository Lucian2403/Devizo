-- Review records belong only to organization members; no deletion privileges.
REVOKE DELETE ON TABLE public.professional_chapter_reviews
  FROM PUBLIC, anon, authenticated, service_role;
ALTER TABLE public.professional_chapter_reviews ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS professional_chapter_review_select_member
  ON public.professional_chapter_reviews;
CREATE POLICY professional_chapter_review_select_member
  ON public.professional_chapter_reviews FOR SELECT
  USING (public.is_org_member(organization_id));
DROP POLICY IF EXISTS professional_chapter_review_insert_member
  ON public.professional_chapter_reviews;
CREATE POLICY professional_chapter_review_insert_member
  ON public.professional_chapter_reviews FOR INSERT
  WITH CHECK (public.is_org_member(organization_id));
DROP POLICY IF EXISTS professional_chapter_review_update_member
  ON public.professional_chapter_reviews;
CREATE POLICY professional_chapter_review_update_member
  ON public.professional_chapter_reviews FOR UPDATE
  USING (public.is_org_member(organization_id))
  WITH CHECK (public.is_org_member(organization_id));
