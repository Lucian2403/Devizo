import assert from "node:assert/strict";
import {
  calculateProfessionalGeneralEstimate,
  calculateGeneralReserve,
} from "../domain/professional-estimates/calculation";
import { calculateStandardVat2026 } from "../domain/professional-estimates/calculation/vat-2026";
import { buildForm9Draft } from "../domain/professional-estimates/calculation/form9-draft";
import {
  buildReadinessAudit, type ReadinessAuditInput,
} from "../domain/professional-estimates/general-readiness-audit";

const totals = calculateProfessionalGeneralEstimate([{
  objectEstimateId: "object-a", chapterNumber: 2,
  constructionWorks: "1000", installationWorks: "0",
  equipmentFurnitureInventory: "0", otherCosts: "0", currency: "MDL",
}]);
const reserve = calculateGeneralReserve(totals, "social");
const taxableBases = {
  constructionWorks: "500", installationWorks: "0",
  equipmentFurnitureInventory: "0", otherCosts: "0",
};
const vatCalculation = calculateStandardVat2026(taxableBases, reserve.withReserve);
const form9 = buildForm9Draft({
  valuationDate: "2026-10-15", currency: "MDL",
  adjustedTotals: totals, reserve,
  vat: { savedDecision: null, calculation: vatCalculation, ready: true, error: null },
  sdnc: { savedDecision: null, result: null, excluded: true, ready: true, error: null },
  recoverableTemporaryMdl: "0",
});
const exampleIncludedEntry = {
  included: true, eligibilityError: null,
  objectEstimate: { complete: true, totals: totals.totals },
} as ReadinessAuditInput["estimate"]["entries"][number];

const good: ReadinessAuditInput = {
  estimate: {
    id: "20000000-0000-4000-8000-000000000001",
    name: "Construcție demonstrativă", code: "D-01",
    valuationDate: "2026-10-15", currency: "MDL",
    complete: true, includedCount: 1, aggregationError: null,
    entries: [exampleIncludedEntry],
  },
  temporary: { temporaryWorksComplete: true, error: null },
  winter: { complete: true, error: null },
  reserve: { ready: true, error: null },
  vat: { ready: true, error: null, calculation: vatCalculation, savedDecision: null },
  sdnc: { ready: true, error: null, result: null, excluded: true },
  form9,
};
const get = (data: ReturnType<typeof buildReadinessAudit>, id: string) => {
  const check = data.checks.find((candidate) => candidate.id === id);
  assert.ok(check, "Check missing: " + id);
  return check;
};

const result = buildReadinessAudit(good);
assert.equal(result.approvalAllowed, false);
assert.equal(result.blocked, 0);
assert.equal(get(result, "reconciliation").status, "checked");
assert.equal(get(result, "objects").status, "checked");
assert.equal(get(result, "vat").status, "checked");
assert.equal(get(result, "sdnc").status, "checked");
assert.equal(get(result, "chapter-12").status, "review");
assert.match(get(result, "chapter-12").detail, /Zero nu confirmă automat/);
assert.equal(get(result, "vat-input").status, "review");
assert.equal(get(result, "supporting-docs").status, "review");
assert.equal(result.review, 7);
assert.equal(result.checked + result.review + result.blocked, result.checks.length);
assert.ok(result.checks.every((check) => check.href.startsWith(
  "/professional-estimates/general-estimates/" + good.estimate.id,
)));

const incomplete = buildReadinessAudit({
  ...good,
  estimate: {
    ...good.estimate, code: "", complete: false, includedCount: 0,
    entries: [], aggregationError: "Lipsește devizul pe obiect.",
  },
  temporary: { temporaryWorksComplete: false, error: "Nu sunt norme valide." },
  winter: { complete: false, error: "Lipsește decizia." },
  reserve: { ready: false, error: "Rezerva nu a fost calculată." },
  vat: { ready: false, error: "TVA nevalidat.", calculation: null, savedDecision: null },
  sdnc: { ready: false, error: "SDNC nedecis.", result: null, excluded: false },
  form9: buildForm9Draft({
    valuationDate: "2026-10-15", currency: "MDL",
    adjustedTotals: null, reserve: null,
    vat: { savedDecision: null, calculation: null, ready: false, error: "TVA nevalidat." },
    sdnc: { savedDecision: null, result: null, ready: false, error: "SDNC nedecis.", excluded: false },
    recoverableTemporaryMdl: null,
  }),
});
assert.equal(get(incomplete, "identity").status, "review");
for (const id of ["objects", "temporary", "winter", "reserve", "vat", "sdnc", "reconciliation"]) {
  assert.equal(get(incomplete, id).status, "blocked", id);
}
assert.equal(incomplete.approvalAllowed, false);

const liable = buildReadinessAudit({
  ...good, sdnc: { ready: true, error: null, result: {
    annualEligibleInvestmentMdl: "1000000", annualContributionMdl: "5000", ratePercent: "0.5",
    fiscalYear: 2026,
  }, excluded: false },
});
assert.equal(get(liable, "sdnc-total").status, "review");

const unsupported = buildReadinessAudit({
  ...good, estimate: { ...good.estimate, valuationDate: "2027-01-01", currency: "EUR" },
});
assert.equal(get(unsupported, "period").status, "blocked");
assert.equal(unsupported.approvalAllowed, false);

console.log("M8.5D5 Deviz General readiness audit: blockers, unknown costs, and no auto-approval OK");
