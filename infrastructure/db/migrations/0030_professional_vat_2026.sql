-- Reviewed VAT allocation only. Does not add a final Form 9 amount.
CREATE TABLE "professional_vat_decisions" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "organization_id" uuid NOT NULL,
  "general_estimate_id" uuid NOT NULL,
  "legal_version" text NOT NULL,
  "mode" text NOT NULL,
  "payer_status" text NOT NULL,
  "price_basis" text NOT NULL,
  "taxable_construction" numeric(22,4),
  "taxable_installation" numeric(22,4),
  "taxable_equipment" numeric(22,4),
  "taxable_other" numeric(22,4),
  "legal_reference" text,
  "supporting_document" text NOT NULL,
  "basis_note" text NOT NULL,
  "source_signature" text NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT "professional_vat_estimate_unique" UNIQUE ("organization_id","general_estimate_id"),
  CONSTRAINT "professional_vat_legal_check"
    CHECK ("legal_version" = 'MD-VAT-2026-CF96-CP-L0101'),
  CONSTRAINT "professional_vat_payer_check"
    CHECK ("payer_status" IN ('registered','not_registered','unverified')),
  CONSTRAINT "professional_vat_prices_check"
    CHECK ("price_basis" IN ('net_confirmed','vat_included','mixed_or_unknown')),
  CONSTRAINT "professional_vat_documents_check"
    CHECK (
      length(trim("supporting_document")) BETWEEN 1 AND 4000
      AND length(trim("basis_note")) BETWEEN 1 AND 4000
      AND length("source_signature") BETWEEN 1 AND 1000
    ),
  CONSTRAINT "professional_vat_mode_shape_check"
    CHECK (
      ("mode" = 'standard_20'
        AND "payer_status" = 'registered'
        AND "price_basis" = 'net_confirmed'
        AND "taxable_construction" IS NOT NULL AND "taxable_construction" >= 0
        AND "taxable_installation" IS NOT NULL AND "taxable_installation" >= 0
        AND "taxable_equipment" IS NOT NULL AND "taxable_equipment" >= 0
        AND "taxable_other" IS NOT NULL AND "taxable_other" >= 0
        AND "legal_reference" IS NULL)
      OR
      ("mode" IN ('exempt_without_deduction','exempt_with_deduction','not_registered','special_review')
        AND ("mode" != 'not_registered' OR "payer_status" = 'not_registered')
        AND "taxable_construction" IS NULL AND "taxable_installation" IS NULL
        AND "taxable_equipment" IS NULL AND "taxable_other" IS NULL
        AND "legal_reference" IS NOT NULL
        AND length(trim("legal_reference")) BETWEEN 1 AND 4000)
    )
);
--> statement-breakpoint
ALTER TABLE "professional_vat_decisions"
  ADD CONSTRAINT "professional_vat_org_fkey"
  FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id")
  ON DELETE cascade;
--> statement-breakpoint
ALTER TABLE "professional_vat_decisions"
  ADD CONSTRAINT "professional_vat_estimate_org_fkey"
  FOREIGN KEY ("general_estimate_id","organization_id")
  REFERENCES "public"."professional_general_estimates"("id","organization_id")
  ON DELETE cascade;
