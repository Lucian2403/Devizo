import type { VatEstimateContext } from "@/domain/professional-estimates/professional-vat.service";
import { loadProfessionalGeneralEstimateChain } from "@/server/professionalGeneralEstimateChain";

/**
 * Server-side refresh before every VAT decision save. Never trust a client
 * supplied chapter sum or reserve: these are derived again from live sources.
 */
export async function getProfessionalVatContext(
  org: string, generalEstimateId: string,
): Promise<VatEstimateContext> {
  return (await loadProfessionalGeneralEstimateChain(org, generalEstimateId)).vatContext;
}
