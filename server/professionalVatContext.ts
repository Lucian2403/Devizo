import {
  getProfessionalGeneralEstimateService,
  getProfessionalGeneralReserveService,
  getProfessionalTemporaryWorksService,
  getProfessionalWinterConditionsService,
} from "@/server/container";
import type { VatEstimateContext } from "@/domain/professional-estimates/professional-vat.service";

/**
 * Server-side refresh before every VAT decision save. Never trust a client
 * supplied chapter sum or reserve: these are derived again from live sources.
 */
export async function getProfessionalVatContext(
  org: string, generalEstimateId: string,
): Promise<VatEstimateContext> {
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
  return {
    valuationDate: estimate.valuationDate,
    currency: estimate.currency,
    withReserve: reserve.ready && reserve.result ? reserve.result.withReserve : null,
  };
}
