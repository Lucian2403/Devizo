-- Member-only access, no DELETE privilege; changes are documented upserts.
REVOKE DELETE ON TABLE public.professional_vat_decisions
  FROM PUBLIC, anon, authenticated, service_role;
ALTER TABLE public.professional_vat_decisions ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS professional_vat_select_member
  ON public.professional_vat_decisions;
CREATE POLICY professional_vat_select_member
  ON public.professional_vat_decisions FOR SELECT
  USING (public.is_org_member(organization_id));
DROP POLICY IF EXISTS professional_vat_insert_member
  ON public.professional_vat_decisions;
CREATE POLICY professional_vat_insert_member
  ON public.professional_vat_decisions FOR INSERT
  WITH CHECK (public.is_org_member(organization_id));
DROP POLICY IF EXISTS professional_vat_update_member
  ON public.professional_vat_decisions;
CREATE POLICY professional_vat_update_member
  ON public.professional_vat_decisions FOR UPDATE
  USING (public.is_org_member(organization_id))
  WITH CHECK (public.is_org_member(organization_id));
