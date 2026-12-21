import {
  getProfessionalGeneralEstimateService,
  getProfessionalGeneralReserveService,
  getProfessionalTemporaryWorksService,
  getProfessionalWinterConditionsService,
} from "@/server/container";
import {
  vatSourceReferences,
  type VatEstimateContext,
} from "@/domain/professional-estimates/professional-vat.service";

/**
 * Single source of truth for general-estimate aggregation: chapters, temporary
 * works, winter conditions, reserve and the VAT context are always derived
 * from live organization data in this order. Never trust client amounts.
 */
export async function loadProfessionalGeneralEstimateChain(
  org: string, generalEstimateId: string,
) {
  const estimate = await getProfessionalGeneralEstimateService().get(org, generalEstimateId);
  const common = {
    id: estimate.id,
    valuationDate: estimate.valuationDate,
    currency: estimate.currency,
    complete: estimate.complete,
    totals: estimate.totals,
  };
  const temporary = await getProfessionalTemporaryWorksService().getView(org, common);
  const winter = await getProfessionalWinterConditionsService().getView(org, common, temporary);
  const reserve = await getProfessionalGeneralReserveService().getView(
    org, estimate.id, estimate.valuationDate,
    winter.complete ? winter.adjustedTotals : null,
  );
  const vatContext: VatEstimateContext = {
    valuationDate: estimate.valuationDate,
    currency: estimate.currency,
    withReserve: reserve.ready && reserve.result ? reserve.result.withReserve : null,
    sources: vatSourceReferences(estimate, {
      temporaryWorks: temporary.decision,
      winterConditions: winter.decision,
      generalReserve: reserve.savedDecision,
    }),
  };
  return { estimate, temporary, winter, reserve, vatContext };
}
