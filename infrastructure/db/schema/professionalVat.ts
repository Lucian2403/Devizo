import { sql } from "drizzle-orm";
import {
  check, foreignKey, numeric, pgTable, text, timestamp, unique, uuid,
} from "drizzle-orm/pg-core";
import { organizations } from "./organizations";
import { professionalGeneralEstimates } from "./professionalEstimates";

/** A reviewable output-VAT decision, bound to the live chapter/reserve snapshot. */
export const professionalVatDecisions = pgTable("professional_vat_decisions", {
  id: uuid("id").primaryKey().defaultRandom(),
  organizationId: uuid("organization_id").notNull()
    .references(() => organizations.id, { onDelete: "cascade" }),
  generalEstimateId: uuid("general_estimate_id").notNull(),
  legalVersion: text("legal_version").notNull(),
  mode: text("mode").notNull(),
  payerStatus: text("payer_status").notNull(),
  priceBasis: text("price_basis").notNull(),
  taxableConstruction: numeric("taxable_construction", { precision: 22, scale: 4 }),
  taxableInstallation: numeric("taxable_installation", { precision: 22, scale: 4 }),
  taxableEquipment: numeric("taxable_equipment", { precision: 22, scale: 4 }),
  taxableOther: numeric("taxable_other", { precision: 22, scale: 4 }),
  legalReference: text("legal_reference"),
  supportingDocument: text("supporting_document").notNull(),
  basisNote: text("basis_note").notNull(),
  sourceSignature: text("source_signature").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => ({
  estimateOrgFk: foreignKey({
    columns: [t.generalEstimateId, t.organizationId],
    foreignColumns: [professionalGeneralEstimates.id, professionalGeneralEstimates.organizationId],
    name: "professional_vat_estimate_org_fkey",
  }).onDelete("cascade"),
  estimateUnique: unique("professional_vat_estimate_unique")
    .on(t.organizationId, t.generalEstimateId),
  legalCheck: check("professional_vat_legal_check",
    sql`${t.legalVersion} = 'MD-VAT-2026-CF96-CP-L0101'`),
  payerCheck: check("professional_vat_payer_check",
    sql`${t.payerStatus} in ('registered','not_registered','unverified')`),
  pricesCheck: check("professional_vat_prices_check",
    sql`${t.priceBasis} in ('net_confirmed','vat_included','mixed_or_unknown')`),
  documentsCheck: check("professional_vat_documents_check", sql`(
    length(trim(${t.supportingDocument})) between 1 and 4000
    and length(trim(${t.basisNote})) between 1 and 4000
    and length(${t.sourceSignature}) between 1 and 1000
  )`),
  shapeCheck: check("professional_vat_mode_shape_check", sql`(
    (${t.mode} = 'standard_20'
      and ${t.payerStatus} = 'registered'
      and ${t.priceBasis} = 'net_confirmed'
      and ${t.taxableConstruction} is not null and ${t.taxableConstruction} >= 0
      and ${t.taxableInstallation} is not null and ${t.taxableInstallation} >= 0
      and ${t.taxableEquipment} is not null and ${t.taxableEquipment} >= 0
      and ${t.taxableOther} is not null and ${t.taxableOther} >= 0
      and ${t.legalReference} is null)
    or
    (${t.mode} in ('exempt_without_deduction','exempt_with_deduction','not_registered','special_review')
      and (${t.mode} != 'not_registered' or ${t.payerStatus} = 'not_registered')
      and ${t.taxableConstruction} is null and ${t.taxableInstallation} is null
      and ${t.taxableEquipment} is null and ${t.taxableOther} is null
      and ${t.legalReference} is not null
      and length(trim(${t.legalReference})) between 1 and 4000)
  )`),
}));
