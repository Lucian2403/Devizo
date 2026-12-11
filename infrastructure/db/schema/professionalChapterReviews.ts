import { sql } from "drizzle-orm";
import {
  check, foreignKey, integer, pgTable, text, timestamp, unique, uuid,
} from "drizzle-orm/pg-core";
import { organizations } from "./organizations";
import { professionalGeneralEstimates } from "./professionalEstimates";

export const professionalChapterReviews = pgTable("professional_chapter_reviews", {
  id: uuid("id").primaryKey().defaultRandom(),
  organizationId: uuid("organization_id").notNull()
    .references(() => organizations.id, { onDelete: "cascade" }),
  generalEstimateId: uuid("general_estimate_id").notNull(),
  chapterNumber: integer("chapter_number").notNull(),
  mode: text("mode").notNull(),
  evidenceReference: text("evidence_reference").notNull(),
  basisNote: text("basis_note").notNull(),
  sourceSignature: text("source_signature").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => ({
  estimateOrgFk: foreignKey({
    columns: [t.generalEstimateId, t.organizationId],
    foreignColumns: [professionalGeneralEstimates.id, professionalGeneralEstimates.organizationId],
    name: "professional_chapter_review_estimate_org_fkey",
  }).onDelete("cascade"),
  estimateUnique: unique("professional_chapter_review_unique")
    .on(t.organizationId, t.generalEstimateId, t.chapterNumber),
  chapterCheck: check("professional_chapter_review_chapter_check",
    sql`${t.chapterNumber} between 1 and 12`),
  modeCheck: check("professional_chapter_review_mode_check",
    sql`${t.mode} in ('reviewed','not_applicable')`),
  evidenceCheck: check("professional_chapter_review_evidence_check",
    sql`length(trim(${t.evidenceReference})) between 1 and 2000
      and length(trim(${t.basisNote})) between 1 and 2000`),
  signatureCheck: check("professional_chapter_review_signature_check",
    sql`${t.sourceSignature} ~ '^[0-9a-f]{64}$'`),
}));
