import assert from "node:assert/strict";
import {
  calculateProfessionalGeneralEstimate,
  calculateGeneralReserve,
} from "../domain/professional-estimates/calculation";
import {
  calculateStandardVat2026,
} from "../domain/professional-estimates/calculation/vat-2026";
import {
  buildForm9Draft, form9Thousands,
} from "../domain/professional-estimates/calculation/form9-draft";
import { calculateSdnc2026 } from "../domain/professional-estimates/calculation/sdnc";
import type { Form9DraftInput } from "../domain/professional-estimates/calculation/form9-draft";
import { Decimal } from "../domain/professional-estimates/calculation/decimal";

const totals = calculateProfessionalGeneralEstimate([
  {
    objectEstimateId: "object-1", chapterNumber: 2,
    constructionWorks: "1000.015", installationWorks: "250",
    equipmentFurnitureInventory: "100", otherCosts: "50",
    currency: "MDL",
  },
  {
    objectEstimateId: "object-2", chapterNumber: 9,
    constructionWorks: "100", installationWorks: "0",
    equipmentFurnitureInventory: "0", otherCosts: "0",
    currency: "MDL",
  },
]);
const reserve = calculateGeneralReserve(totals, "social");
const vatAllocation = {
  constructionWorks: "500", installationWorks: "200",
  equipmentFurnitureInventory: "0", otherCosts: "0",
};
const vatCalculation = calculateStandardVat2026(vatAllocation, reserve.withReserve);
const sdncResult = calculateSdnc2026("1000000", 2026);

const valid: Form9DraftInput = {
  valuationDate: "2026-12-10", currency: "MDL",
  adjustedTotals: totals, reserve,
  vat: { savedDecision: null, calculation: vatCalculation, ready: true, error: null },
  sdnc: { savedDecision: null, result: sdncResult, excluded: false, ready: true, error: null },
  recoverableTemporaryMdl: "15.000",
};
const model = buildForm9Draft(valid);
assert.equal(model.chapters.length, 12);
assert.equal(model.chapters[1]!.chapterNumber, 2);
assert.equal(model.chapters[1]!.amounts?.constructionWorks, "1000.015");
assert.equal(model.chapters[8]!.amounts?.constructionWorks, "100");
assert.equal(model.chapters[0]!.amounts?.total, "0");
assert.equal(model.chaptersTotal?.total, totals.totals.total);
assert.equal(model.reserveAmount?.total, reserve.reserve.total);
assert.equal(model.withReserve?.total, reserve.withReserve.total);
assert.equal(model.taxableBase, "700");
assert.equal(model.vatAmount, "140.00");
assert.equal(model.sdncAnnual, "5000");
assert.equal(model.recoverableTemporaryMdl, "15");
assert.equal(model.approvalAllowed, false);
assert.equal(model.indicativeWithVatExcludingSdnc,
  new Decimal(reserve.withReserve.total).plus("140").toString());
assert.notEqual(model.indicativeWithVatExcludingSdnc,
  new Decimal(reserve.withReserve.total).plus("140").plus("5000").toString());
assert.ok(model.blockers.some((x) => x.includes("SDNC")));
assert.ok(model.blockers.some((x) => x.includes("Document de lucru")));
assert.equal(form9Thousands("1255"), "1,26");
assert.equal(form9Thousands("1000000"), "1000,00");
assert.equal(form9Thousands("0"), "0,00");
assert.equal(form9Thousands("1"), "0,00");
assert.throws(() => form9Thousands("Infinity"));

const withoutVat = buildForm9Draft({
  ...valid, vat: { savedDecision: null, calculation: null, ready: false, error: "Lipsă decizie" },
});
assert.equal(withoutVat.indicativeWithVatExcludingSdnc, null);
assert.equal(withoutVat.vatAmount, null);
assert.ok(withoutVat.blockers.some((x) => x.includes("Lipsă decizie")));

const withExemption = buildForm9Draft({
  ...valid,
  vat: { savedDecision: null, calculation: null, ready: true, error: null },
});
assert.equal(withExemption.indicativeWithVatExcludingSdnc, null);
assert.ok(withExemption.blockers.some((x) => x.includes("Regimul TVA")));

const withoutReserve = buildForm9Draft({ ...valid, reserve: null });
assert.equal(withoutReserve.withReserve, null);
assert.equal(withoutReserve.indicativeWithVatExcludingSdnc, null);
assert.ok(withoutReserve.blockers.some((x) => x.includes("Rezerva")));

const withoutChapters = buildForm9Draft({ ...valid, adjustedTotals: null });
assert.equal(withoutChapters.chapters.length, 0);
assert.equal(withoutChapters.reserveAmount, null);
assert.ok(withoutChapters.blockers.some((x) => x.includes("Capitolele")));

const stale = buildForm9Draft({
  ...valid,
  reserve: {
    ...reserve,
    base: {
      ...reserve.base,
      constructionWorks: "1",
      total: new Decimal(reserve.base.total)
        .minus(reserve.base.constructionWorks).plus("1").toString(),
    },
  },
});
assert.equal(stale.chapters.length, 0);
assert.equal(stale.withReserve, null);
assert.ok(stale.blockers.some((x) => x.includes("nu mai corespunde")));

const corrupted = buildForm9Draft({
  ...valid,
  adjustedTotals: {
    ...totals,
    chapters: {
      ...totals.chapters,
      2: { ...totals.chapters[2], total: "0" },
    },
  },
});
assert.equal(corrupted.chapters.length, 0);
assert.equal(corrupted.chaptersTotal, null);
assert.ok(corrupted.blockers.some((x) => x.includes("nu corespunde")));

const notApplicable = buildForm9Draft({
  ...valid,
  sdnc: {
    savedDecision: null, result: null, excluded: true, ready: true, error: null,
  },
});
assert.equal(notApplicable.sdncNotApplicable, true);
assert.equal(notApplicable.sdncAnnual, null);
assert.equal(notApplicable.approvalAllowed, false);

const unsupported = buildForm9Draft({ ...valid, valuationDate: "2027-01-01" });
assert.ok(unsupported.blockers.some((x) => x.includes("2026")));
assert.equal(unsupported.approvalAllowed, false);

const foreignCurrency = buildForm9Draft({
  ...valid, currency: "EUR", adjustedTotals: { ...totals, currency: "EUR" },
});
assert.ok(foreignCurrency.blockers.some((x) => x.includes("MDL")));
assert.equal(foreignCurrency.approvalAllowed, false);
assert.equal(foreignCurrency.chapters.length, 0);
assert.equal(foreignCurrency.withReserve, null);

console.log("M8.5D4 Form 9 draft: chapter reconciliation, reserve, separate SDNC, VAT and approval guards: OK");
