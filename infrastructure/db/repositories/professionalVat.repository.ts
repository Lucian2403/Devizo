import { and, eq } from "drizzle-orm";
import { db } from "@/infrastructure/db";
import { professionalVatDecisions } from "@/infrastructure/db/schema";
import { DrizzleProfessionalTemporaryWorksRepository } from "./professionalTemporaryWorks.repository";
import type {
  ProfessionalVatRepository, SaveVatDecisionInput, VatDecisionRecord,
} from "@/domain/professional-estimates/professional-vat.repository";

function rowToRecord(row: typeof professionalVatDecisions.$inferSelect): VatDecisionRecord {
  const taxableBases = row.taxableConstruction !== null &&
    row.taxableInstallation !== null &&
    row.taxableEquipment !== null && row.taxableOther !== null
    ? {
        constructionWorks: row.taxableConstruction,
        installationWorks: row.taxableInstallation,
        equipmentFurnitureInventory: row.taxableEquipment,
        otherCosts: row.taxableOther,
      }
    : null;
  return {
    id: row.id, organizationId: row.organizationId,
    generalEstimateId: row.generalEstimateId,
    legalVersion: row.legalVersion,
    mode: row.mode as VatDecisionRecord["mode"],
    payerStatus: row.payerStatus as VatDecisionRecord["payerStatus"],
    priceBasis: row.priceBasis as VatDecisionRecord["priceBasis"],
    taxableBases,
    legalReference: row.legalReference,
    supportingDocument: row.supportingDocument,
    basisNote: row.basisNote, sourceSignature: row.sourceSignature,
    updatedAt: row.updatedAt,
  };
}

export class DrizzleProfessionalVatRepository implements ProfessionalVatRepository {
  private readonly general = new DrizzleProfessionalTemporaryWorksRepository();

  getGeneralEstimate(org: string, id: string) {
    return this.general.getGeneralEstimate(org, id);
  }

  async getDecision(org: string, generalEstimateId: string) {
    const [row] = await db.select().from(professionalVatDecisions).where(and(
      eq(professionalVatDecisions.organizationId, org),
      eq(professionalVatDecisions.generalEstimateId, generalEstimateId),
    )).limit(1);
    return row ? rowToRecord(row) : null;
  }

  async saveDecision(org: string, generalEstimateId: string, input: SaveVatDecisionInput) {
    const values = {
      legalVersion: input.legalVersion, mode: input.mode,
      payerStatus: input.payerStatus, priceBasis: input.priceBasis,
      taxableConstruction: input.taxableBases?.constructionWorks ?? null,
      taxableInstallation: input.taxableBases?.installationWorks ?? null,
      taxableEquipment: input.taxableBases?.equipmentFurnitureInventory ?? null,
      taxableOther: input.taxableBases?.otherCosts ?? null,
      legalReference: input.legalReference,
      supportingDocument: input.supportingDocument,
      basisNote: input.basisNote, sourceSignature: input.sourceSignature,
    };
    const [row] = await db.insert(professionalVatDecisions)
      .values({ organizationId: org, generalEstimateId, ...values })
      .onConflictDoUpdate({
        target: [professionalVatDecisions.organizationId, professionalVatDecisions.generalEstimateId],
        set: { ...values, updatedAt: new Date() },
      }).returning();
    if (!row) throw new Error("Decizia TVA nu a putut fi salvată.");
    return rowToRecord(row);
  }
}
