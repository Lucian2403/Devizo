"use server";

import { revalidatePath } from "next/cache";
import { requireCurrentOrg } from "@/lib/auth/current-org";
import { getProfessionalVatService } from "@/server/container";
import { getProfessionalVatContext } from "@/server/professionalVatContext";
import { ProfessionalVatError } from "@/domain/professional-estimates/professional-vat.service";
import { VatCalculationError } from "@/domain/professional-estimates/calculation/vat-2026";

export type VatFormState = { error: string } | { success: string } | null;

export async function saveVatDecision(
  generalEstimateId: string,
  _previous: VatFormState,
  formData: FormData,
): Promise<VatFormState> {
  const { org } = await requireCurrentOrg();
  const field = (key: string) => String(formData.get(key) ?? "");
  try {
    const context = await getProfessionalVatContext(org.id, generalEstimateId);
    await getProfessionalVatService().saveDecision(org.id, generalEstimateId, context, {
      mode: field("mode"),
      payerStatus: field("payerStatus"),
      priceBasis: field("priceBasis"),
      taxableBases: {
        constructionWorks: field("constructionWorks"),
        installationWorks: field("installationWorks"),
        equipmentFurnitureInventory: field("equipmentFurnitureInventory"),
        otherCosts: field("otherCosts"),
      },
      legalReference: field("legalReference"),
      supportingDocument: field("supportingDocument"),
      basisNote: field("basisNote"),
    });
    revalidatePath("/professional-estimates/general-estimates/" + generalEstimateId);
    return { success: "Decizia TVA a fost salvată; verificarea rămâne preliminară." };
  } catch (error) {
    if (error instanceof ProfessionalVatError || error instanceof VatCalculationError) {
      return { error: error.message };
    }
    throw error;
  }
}
