-- Documented human completeness review per General Estimate chapter.
-- Revalidation is required when any source fingerprint changes.
CREATE TABLE "professional_chapter_reviews" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "organization_id" uuid NOT NULL,
  "general_estimate_id" uuid NOT NULL,
  "chapter_number" integer NOT NULL,
  "mode" text NOT NULL,
  "evidence_reference" text NOT NULL,
  "basis_note" text NOT NULL,
  "source_signature" text NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT "professional_chapter_review_unique"
    UNIQUE ("organization_id","general_estimate_id","chapter_number"),
  CONSTRAINT "professional_chapter_review_chapter_check"
    CHECK ("chapter_number" BETWEEN 1 AND 12),
  CONSTRAINT "professional_chapter_review_mode_check"
    CHECK ("mode" IN ('reviewed','not_applicable')),
  CONSTRAINT "professional_chapter_review_evidence_check"
    CHECK (length(trim("evidence_reference")) BETWEEN 1 AND 2000
      AND length(trim("basis_note")) BETWEEN 1 AND 2000),
  CONSTRAINT "professional_chapter_review_signature_check"
    CHECK ("source_signature" ~ '^[0-9a-f]{64}$')
);
--> statement-breakpoint
ALTER TABLE "professional_chapter_reviews"
  ADD CONSTRAINT "professional_chapter_review_org_fkey"
  FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id")
  ON DELETE cascade;
--> statement-breakpoint
ALTER TABLE "professional_chapter_reviews"
  ADD CONSTRAINT "professional_chapter_review_estimate_org_fkey"
  FOREIGN KEY ("general_estimate_id","organization_id")
  REFERENCES "public"."professional_general_estimates"("id","organization_id")
  ON DELETE cascade;
