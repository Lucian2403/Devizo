BEGIN;

DO $$
BEGIN
  IF to_regclass('public.professional_vat_decisions') IS NULL THEN
    RAISE EXCEPTION 'VAT migration 0030 missing';
  END IF;
  IF (SELECT relrowsecurity FROM pg_class
      WHERE oid='public.professional_vat_decisions'::regclass) IS NOT TRUE THEN
    RAISE EXCEPTION 'VAT RLS missing';
  END IF;
  IF (SELECT count(*) FROM pg_policies
      WHERE schemaname='public' AND tablename='professional_vat_decisions'
      AND policyname IN ('professional_vat_select_member',
        'professional_vat_insert_member','professional_vat_update_member')) <> 3 THEN
    RAISE EXCEPTION 'VAT member policies missing';
  END IF;
END
$$;

CREATE TEMP TABLE vat_fixture AS
SELECT org_id, actor_id, gen_random_uuid() AS general_id
FROM procurement_legacy_fixture;

INSERT INTO public.professional_general_estimates
  (id, organization_id, name, valuation_date, currency)
SELECT general_id, org_id, 'VAT fixture', '2026-12-09', 'MDL' FROM vat_fixture;

INSERT INTO public.professional_vat_decisions
  (organization_id, general_estimate_id, legal_version, mode,
    payer_status, price_basis, taxable_construction, taxable_installation,
    taxable_equipment, taxable_other, supporting_document, basis_note,
    source_signature)
SELECT org_id, general_id, 'MD-VAT-2026-CF96-CP-L0101', 'standard_20',
  'registered', 'net_confirmed', 1000, 200, 0, 0,
  'Tax base source', 'Documented VAT basis', 'fixture-live-signature'
FROM vat_fixture;

DO $$
DECLARE
  own_row record;
  other_row record;
  scratch_id uuid := gen_random_uuid();
BEGIN
  SELECT * INTO own_row FROM vat_fixture ORDER BY org_id LIMIT 1;
  SELECT * INTO other_row FROM vat_fixture
    WHERE org_id <> own_row.org_id LIMIT 1;

  INSERT INTO public.professional_general_estimates
    (id, organization_id, name, valuation_date, currency)
  VALUES (scratch_id,own_row.org_id,'VAT scratch','2026-12-09','MDL');

  BEGIN
    INSERT INTO public.professional_vat_decisions
      (organization_id,general_estimate_id,legal_version,mode,
       payer_status,price_basis,taxable_construction,taxable_installation,
       taxable_equipment,taxable_other,supporting_document,basis_note,source_signature)
    VALUES (own_row.org_id,own_row.general_id,'MD-VAT-2026-CF96-CP-L0101',
      'standard_20','registered','net_confirmed',1,0,0,0,'Evidence','Duplicate','sig');
    RAISE EXCEPTION 'VAT uniqueness missing';
  EXCEPTION WHEN unique_violation THEN NULL;
  END;

  BEGIN
    INSERT INTO public.professional_vat_decisions
      (organization_id,general_estimate_id,legal_version,mode,
       payer_status,price_basis,taxable_construction,taxable_installation,
       taxable_equipment,taxable_other,supporting_document,basis_note,source_signature)
    VALUES (own_row.org_id,scratch_id,'MD-VAT-2026-CF96-CP-L0101',
      'standard_20','registered','vat_included',1,0,0,0,'Evidence','Double VAT','sig');
    RAISE EXCEPTION 'Gross price incorrectly accepted for standard VAT';
  EXCEPTION WHEN check_violation THEN NULL;
  END;

  BEGIN
    INSERT INTO public.professional_vat_decisions
      (organization_id,general_estimate_id,legal_version,mode,
       payer_status,price_basis,taxable_construction,taxable_installation,
       taxable_equipment,taxable_other,supporting_document,basis_note,source_signature)
    VALUES (own_row.org_id,scratch_id,'MD-VAT-2026-CF96-CP-L0101',
      'standard_20','registered','net_confirmed',-1,0,0,0,'Evidence','Negative base','sig');
    RAISE EXCEPTION 'Negative taxable base accepted';
  EXCEPTION WHEN check_violation THEN NULL;
  END;

  BEGIN
    INSERT INTO public.professional_vat_decisions
      (organization_id,general_estimate_id,legal_version,mode,
       payer_status,price_basis,taxable_construction,taxable_installation,
       taxable_equipment,taxable_other,supporting_document,basis_note,source_signature)
    VALUES (own_row.org_id,scratch_id,'MD-VAT-2026-CF96-CP-L0101',
      'standard_20','registered','net_confirmed',null,0,0,0,'Evidence','Null base','sig');
    RAISE EXCEPTION 'Missing taxable base accepted';
  EXCEPTION WHEN check_violation THEN NULL;
  END;

  BEGIN
    INSERT INTO public.professional_vat_decisions
      (organization_id,general_estimate_id,legal_version,mode,
       payer_status,price_basis,legal_reference,supporting_document,basis_note,source_signature)
    VALUES (own_row.org_id,scratch_id,'MD-VAT-2026-CF96-CP-L0101',
      'not_registered','registered','mixed_or_unknown','SFS proof',
      'Evidence','Bad status','sig');
    RAISE EXCEPTION 'Unregistered mode accepted registered payer';
  EXCEPTION WHEN check_violation THEN NULL;
  END;

  BEGIN
    INSERT INTO public.professional_vat_decisions
      (organization_id,general_estimate_id,legal_version,mode,
       payer_status,price_basis,legal_reference,supporting_document,basis_note,source_signature)
    VALUES (own_row.org_id,scratch_id,'MD-VAT-2026-CF96-CP-L0101',
      'exempt_without_deduction','registered','mixed_or_unknown',null,
      'Evidence','No legal basis','sig');
    RAISE EXCEPTION 'Exemption accepted with missing legal reference';
  EXCEPTION WHEN check_violation THEN NULL;
  END;

  BEGIN
    INSERT INTO public.professional_vat_decisions
      (organization_id,general_estimate_id,legal_version,mode,
       payer_status,price_basis,legal_reference,supporting_document,basis_note,source_signature)
    VALUES (own_row.org_id,other_row.general_id,'MD-VAT-2026-CF96-CP-L0101',
      'exempt_with_deduction','registered','mixed_or_unknown','Art. 104',
      'Evidence','Wrong tenant','sig');
    RAISE EXCEPTION 'VAT cross-tenant estimate FK absent';
  EXCEPTION WHEN foreign_key_violation THEN NULL;
  END;

  INSERT INTO public.professional_vat_decisions
    (organization_id,general_estimate_id,legal_version,mode,
     payer_status,price_basis,legal_reference,supporting_document,basis_note,source_signature)
  VALUES (own_row.org_id,scratch_id,'MD-VAT-2026-CF96-CP-L0101',
    'exempt_with_deduction','registered','mixed_or_unknown','Art. 104',
    'Evidence','Documented legal exemption','sig');
END
$$;

CREATE ROLE devizo_vat_rls_test NOLOGIN NOSUPERUSER NOBYPASSRLS;
GRANT USAGE ON SCHEMA public, auth TO devizo_vat_rls_test;
GRANT SELECT ON public.organization_members, vat_fixture TO devizo_vat_rls_test;
GRANT SELECT, INSERT, UPDATE ON public.professional_vat_decisions TO devizo_vat_rls_test;

SELECT set_config('request.jwt.claim.sub', actor_id::text, true)
FROM vat_fixture ORDER BY org_id LIMIT 1;
SET LOCAL ROLE devizo_vat_rls_test;

DO $$
DECLARE
  own_org uuid;
  other_org uuid;
  changed integer;
BEGIN
  SELECT org_id INTO own_org FROM vat_fixture WHERE actor_id=auth.uid() LIMIT 1;
  SELECT org_id INTO other_org FROM vat_fixture WHERE actor_id<>auth.uid() LIMIT 1;
  IF (SELECT count(*) FROM public.professional_vat_decisions
      WHERE organization_id=own_org) <> 2 THEN
    RAISE EXCEPTION 'Own VAT decisions invisible';
  END IF;
  IF EXISTS (SELECT 1 FROM public.professional_vat_decisions
      WHERE organization_id=other_org) THEN
    RAISE EXCEPTION 'Cross-tenant VAT disclosure';
  END IF;
  UPDATE public.professional_vat_decisions SET basis_note='Member update'
    WHERE organization_id=own_org;
  GET DIAGNOSTICS changed = ROW_COUNT;
  IF changed <> 2 THEN RAISE EXCEPTION 'Own VAT edits denied'; END IF;
  UPDATE public.professional_vat_decisions SET basis_note='Foreign edit'
    WHERE organization_id=other_org;
  GET DIAGNOSTICS changed = ROW_COUNT;
  IF changed <> 0 THEN RAISE EXCEPTION 'Foreign VAT edits allowed'; END IF;
  IF has_table_privilege(current_user,'public.professional_vat_decisions','DELETE') THEN
    RAISE EXCEPTION 'VAT DELETE privilege incorrectly granted';
  END IF;
END
$$;
RESET ROLE;
ROLLBACK;
