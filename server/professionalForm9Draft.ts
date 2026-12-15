import {
  getProfessionalGeneralEstimateService,
  getProfessionalTemporaryWorksService,
  getProfessionalWinterConditionsService,
  getProfessionalGeneralReserveService,
  getProfessionalSdncService,
  getProfessionalVatService,
} from "@/server/container";
import { buildForm9Draft } from "@/domain/professional-estimates/calculation/form9-draft";
import { buildReadinessAudit } from "@/domain/professional-estimates/general-readiness-audit";

/**
 * Recompute every amount from the current organization and live source
 * documents. Nothing numerical comes from route params or browser input.
 */
export async function getProfessionalForm9Draft(org: string, id: string) {
  const estimate = await getProfessionalGeneralEstimateService().get(org, id);
  const common = {
    id: estimate.id, valuationDate: estimate.valuationDate,
    currency: estimate.currency, complete: estimate.complete, totals: estimate.totals,
  };
  const temporary = await getProfessionalTemporaryWorksService().getView(org, common);
  const winter = await getProfessionalWinterConditionsService().getView(org, common, temporary);
  const reserve = await getProfessionalGeneralReserveService().getView(
    org, estimate.id, estimate.valuationDate,
    winter.complete ? winter.adjustedTotals : null,
  );
  const [vat, sdnc] = await Promise.all([
    getProfessionalVatService().getView(org, estimate.id, {
      valuationDate: estimate.valuationDate,
      currency: estimate.currency,
      withReserve: reserve.ready && reserve.result ? reserve.result.withReserve : null,
    }),
    getProfessionalSdncService().getView(
      org, estimate.id, estimate.valuationDate, reserve.ready,
    ),
  ]);
  const draft = buildForm9Draft({
    valuationDate: estimate.valuationDate, currency: estimate.currency,
    adjustedTotals: winter.complete ? winter.adjustedTotals : null,
    reserve: reserve.ready ? reserve.result : null,
    vat, sdnc,
    recoverableTemporaryMdl: temporary.result?.recoverableAmount ?? null,
  });
  const audit = buildReadinessAudit({
    estimate, temporary, winter, reserve, vat, sdnc, form9: draft,
  });
  return { estimate, draft, audit };
}
