import assert from "node:assert/strict";
import {
  calculateStandardVat2026, VatCalculationError,
  type VatAmounts,
} from "../domain/professional-estimates/calculation/vat-2026";
import {
  ProfessionalVatError, ProfessionalVatService, VAT_2026_LEGAL, vatSourceReferences,
  type VatDecisionInput, type VatEstimateContext,
} from "../domain/professional-estimates/professional-vat.service";
import { fingerprintCalculation } from "../domain/professional-estimates/calculation-fingerprint";
import type {
  ProfessionalVatRepository, SaveVatDecisionInput, VatDecisionRecord,
} from "../domain/professional-estimates/professional-vat.repository";

const allocations: VatAmounts = {
  constructionWorks: "1000",
  installationWorks: "200",
  equipmentFurnitureInventory: "0",
  otherCosts: "0",
};
const ceiling: VatAmounts = {
  constructionWorks: "1500",
  installationWorks: "500",
  equipmentFurnitureInventory: "100",
  otherCosts: "200",
};
const computed = calculateStandardVat2026(allocations, ceiling);
assert.equal(computed.totalTaxableBaseMdl, "1200");
assert.equal(computed.estimatedVatMdl, "240.00");
assert.equal(computed.ratePercent, "20");
assert.equal(calculateStandardVat2026({
  ...allocations, constructionWorks: "0,03", installationWorks: "0",
}, ceiling).estimatedVatMdl, "0.01");
assert.equal(calculateStandardVat2026({
  ...allocations, constructionWorks: "0", installationWorks: "0",
}, ceiling).estimatedVatMdl, "0.00");
for (const invalid of ["", "-1", "1e3", "1.00000", "1,2,3", "NaN", "Infinity",
  "9999999999999999999", "1 000"]) {
  assert.throws(() => calculateStandardVat2026({
    ...allocations, constructionWorks: invalid,
  }, ceiling), VatCalculationError, invalid);
}
assert.throws(() => calculateStandardVat2026({
  ...allocations, constructionWorks: "1500.0001",
}, ceiling), VatCalculationError);
assert.throws(() => calculateStandardVat2026(
  allocations, { ...ceiling, constructionWorks: "-1" }), VatCalculationError);
// Rounding occurs on the total VAT once, not once for every column.
assert.equal(calculateStandardVat2026({
  constructionWorks: "0.03", installationWorks: "0.03",
  equipmentFurnitureInventory: "0", otherCosts: "0",
}, ceiling).estimatedVatMdl, "0.01");

const ORG = "10000000-0000-4000-8000-000000000001";
const ESTIMATE = "20000000-0000-4000-8000-000000000001";
type SourceEstimate = Parameters<typeof vatSourceReferences>[0];
function sourceEstimate(localIds: string[], fingerprint = fingerprintCalculation(baseResult)): SourceEstimate {
  return {
    entries: [{
      id: "40000000-0000-4000-8000-000000000001",
      objectEstimateId: "50000000-0000-4000-8000-000000000001",
      chapterNumber: 2,
      included: true,
      objectEstimate: {
        entries: localIds.map((calculationContextId) => ({
          calculationContextId, costCategory: "construction_works", included: true,
          localEstimate: { subtotal: "1150", calculationFingerprint: fingerprint },
        })),
      },
    }],
  } as unknown as SourceEstimate;
}
// Same subtotal, different internal components or rules => different fingerprint.
const baseResult = {
  estimateSubtotalBeforeLimitedCostsAndVat: "1150",
  laborCost: "400", materialCost: "600", overhead: "150",
  appliedRules: [{ component: "overhead", professionalRuleDefinitionId: "rule-1", ratePercent: "15" }],
};
const reshapedResult = {
  ...baseResult, laborCost: "450", materialCost: "550",
};
const otherRuleResult = {
  ...baseResult,
  appliedRules: [{ component: "overhead", professionalRuleDefinitionId: "rule-2", ratePercent: "15" }],
};
assert.equal(reshapedResult.estimateSubtotalBeforeLimitedCostsAndVat,
  baseResult.estimateSubtotalBeforeLimitedCostsAndVat);
assert.equal(fingerprintCalculation(baseResult), fingerprintCalculation(structuredClone(baseResult)));
assert.notEqual(fingerprintCalculation(baseResult), fingerprintCalculation(reshapedResult));
assert.notEqual(fingerprintCalculation(baseResult), fingerprintCalculation(otherRuleResult));
const reserveDecision = {
  id: "60000000-0000-4000-8000-000000000001",
  updatedAt: new Date("2026-12-09T10:00:00Z"),
};
const decisions = { temporaryWorks: null, winterConditions: null, generalReserve: reserveDecision };
const context: VatEstimateContext = {
  valuationDate: "2026-12-09",
  currency: "MDL",
  withReserve: { ...ceiling, total: "2300" },
  sources: vatSourceReferences(sourceEstimate(["local-a", "local-b"]), decisions),
};
const taxable: VatDecisionInput = {
  mode: "standard_20",
  payerStatus: "registered",
  priceBasis: "net_confirmed",
  taxableBases: allocations,
  legalReference: "",
  supportingDocument: "Verificare baze fără TVA, lista de prețuri nr. 10",
  basisNote: "Construcții 1000 și montaj 200 documentate; alte coloane excluse.",
};
class MemoryRepository implements ProfessionalVatRepository {
  record: VatDecisionRecord | null = null;
  async getGeneralEstimate(org: string, id: string) {
    if (org !== ORG || id !== ESTIMATE) return null;
    return { id, organizationId: org, valuationDate: "2026-12-09", currency: "MDL" };
  }
  async getDecision(org: string, id: string) {
    return this.record?.organizationId === org && this.record.generalEstimateId === id
      ? this.record : null;
  }
  async saveDecision(org: string, id: string, input: SaveVatDecisionInput) {
    const row: VatDecisionRecord = {
      id: this.record?.id ?? "30000000-0000-4000-8000-000000000001",
      organizationId: org, generalEstimateId: id, ...input,
      updatedAt: new Date("2026-12-09T12:00:00Z"),
    };
    this.record = row;
    return row;
  }
}

async function main() {
  const repo = new MemoryRepository();
  const service = new ProfessionalVatService(repo);
  assert.equal((await service.getView(ORG, ESTIMATE, context)).ready, false);
  await assert.rejects(service.saveDecision("other", ESTIMATE, context, taxable),
    ProfessionalVatError);
  for (const [ctx, data] of [
    [{ ...context, valuationDate: "2027-01-01" }, taxable],
    [{ ...context, currency: "EUR" }, taxable],
    [{ ...context, withReserve: null }, taxable],
    [context, { ...taxable, mode: "" }],
    [context, { ...taxable, payerStatus: "unverified" }],
    [context, { ...taxable, payerStatus: "not_registered" }],
    [context, { ...taxable, priceBasis: "vat_included" }],
    [context, { ...taxable, priceBasis: "mixed_or_unknown" }],
    [context, { ...taxable, supportingDocument: " " }],
    [context, { ...taxable, basisNote: "" }],
  ] as Array<[VatEstimateContext, VatDecisionInput]>) {
    await assert.rejects(service.saveDecision(ORG, ESTIMATE, ctx, data),
      ProfessionalVatError, JSON.stringify(data));
  }
  for (const base of ["-1", "9999", "1e4"]) {
    await assert.rejects(service.saveDecision(ORG, ESTIMATE, context, {
      ...taxable, taxableBases: { ...allocations, constructionWorks: base },
    }), VatCalculationError, base);
  }
  assert.equal(await repo.getDecision(ORG, ESTIMATE), null);
  await service.saveDecision(ORG, ESTIMATE, context, taxable);
  const saved = await repo.getDecision(ORG, ESTIMATE);
  assert.ok(saved);
  assert.equal(saved.legalVersion, VAT_2026_LEGAL.version);
  assert.equal((await service.getView(ORG, ESTIMATE, context)).calculation?.estimatedVatMdl,
    "240.00");
  const changed = {
    ...context,
    withReserve: { ...context.withReserve!, constructionWorks: "1600", total: "2400" },
  };
  const stale = await service.getView(ORG, ESTIMATE, changed);
  assert.equal(stale.ready, false);
  assert.equal(stale.calculation, null);
  // Source provenance: same totals, different or re-decided sources => invalid.
  const unchangedSources = {
    ...context,
    sources: vatSourceReferences(sourceEstimate(["local-b", "local-a"]), { ...decisions }),
  };
  assert.equal((await service.getView(ORG, ESTIMATE, unchangedSources)).ready, true,
    "identical sources in another order keep the VAT decision valid");
  for (const [label, sources] of [
    ["replaced local estimate", vatSourceReferences(sourceEstimate(["local-a", "local-c"]), decisions)],
    ["local components shifted with unchanged subtotal", vatSourceReferences(
      sourceEstimate(["local-a", "local-b"], fingerprintCalculation(reshapedResult)), decisions)],
    ["local applied rule replaced with unchanged subtotal", vatSourceReferences(
      sourceEstimate(["local-a", "local-b"], fingerprintCalculation(otherRuleResult)), decisions)],
    ["reserve decision updated", vatSourceReferences(sourceEstimate(["local-a", "local-b"]), {
      ...decisions,
      generalReserve: { ...reserveDecision, updatedAt: new Date("2026-12-10T10:00:00Z") },
    })],
    ["winter decision added", vatSourceReferences(sourceEstimate(["local-a", "local-b"]), {
      ...decisions, winterConditions: reserveDecision,
    })],
  ] as const) {
    const view = await service.getView(ORG, ESTIMATE, { ...context, sources });
    assert.equal(view.ready, false, `${label} with unchanged totals invalidates VAT`);
    assert.equal(view.calculation, null, label);
  }
  assert.ok(await repo.getDecision(ORG, ESTIMATE), "the historical decision is preserved");
  assert.equal((await service.getView(ORG, ESTIMATE, {
    ...context, withReserve: null,
  })).ready, false);
  assert.equal((await service.getView(ORG, ESTIMATE, {
    ...context, valuationDate: "2027-01-01",
  })).ready, false);
  assert.equal((await service.getView("other", ESTIMATE, context)).ready, false);
  saved.legalVersion = "outdated";
  assert.equal((await service.getView(ORG, ESTIMATE, context)).ready, false);
  saved.legalVersion = VAT_2026_LEGAL.version;

  const exempt: VatDecisionInput = {
    ...taxable,
    mode: "exempt_without_deduction",
    payerStatus: "registered",
    priceBasis: "mixed_or_unknown",
    legalReference: "Art. 103 Cod fiscal, act justificativ",
  };
  await assert.rejects(service.saveDecision(ORG, ESTIMATE, context, {
    ...exempt, legalReference: " ",
  }), ProfessionalVatError);
  await service.saveDecision(ORG, ESTIMATE, context, exempt);
  assert.equal((await repo.getDecision(ORG, ESTIMATE))?.taxableBases, null);
  assert.equal((await service.getView(ORG, ESTIMATE, context)).ready, true);
  assert.equal((await service.getView(ORG, ESTIMATE, context)).calculation, null);
  await service.saveDecision(ORG, ESTIMATE, context, {
    ...exempt, mode: "exempt_with_deduction",
    legalReference: "Art. 104 Cod fiscal",
  });
  assert.equal((await service.getView(ORG, ESTIMATE, context)).ready, true);

  await assert.rejects(service.saveDecision(ORG, ESTIMATE, context, {
    ...exempt, mode: "not_registered",
  }), ProfessionalVatError);
  await service.saveDecision(ORG, ESTIMATE, context, {
    ...exempt, mode: "not_registered", payerStatus: "not_registered",
    legalReference: "Statut fiscal documentat prin confirmare SFS",
  });
  assert.equal((await service.getView(ORG, ESTIMATE, context)).ready, true);

  await service.saveDecision(ORG, ESTIMATE, context, {
    ...exempt, mode: "special_review", payerStatus: "unverified",
    legalReference: "Temei de regim special în verificare",
  });
  assert.equal((await service.getView(ORG, ESTIMATE, context)).ready, false);
  console.log("M8.5D3 TVA 2026 allocations, double-count blocking, legal evidence and stale guard: OK");
}
void main();
