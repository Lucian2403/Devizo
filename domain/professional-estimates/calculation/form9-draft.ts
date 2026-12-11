import { Decimal, parseDecimal, toDecimalString } from "./decimal";
import {
  PROFESSIONAL_GENERAL_ESTIMATE_CHAPTERS,
  type ProfessionalGeneralEstimateChapterTotals,
  type ProfessionalGeneralEstimateTotals,
} from "./general-estimate";
import type { GeneralReserveResult } from "./general-reserve";
import type { VatView } from "../professional-vat.service";
import type { SdncView } from "../professional-sdnc.service";

/**
 * A working, read-only Form 9 reconciliation. NOT an approved General Estimate.
 * CP L.01.01-2012, Form no. 9 (printed pp. 28-29), clauses 6.11-6.16.
 * The 2012 example does not override current SDNC fiscal legislation.
 */
export const FORM9_SOURCE = {
  code: "CP L.01.01-2012",
  reference: "Formular nr. 9, pag. 28–29",
  url: "https://ednc.gov.md/cp-l-01-01-2012/",
} as const;

export const FORM9_COLUMNS = [
  "constructionWorks",
  "installationWorks",
  "equipmentFurnitureInventory",
  "otherCosts",
] as const;
export type Form9Column = (typeof FORM9_COLUMNS)[number];
export type Form9Amounts = ProfessionalGeneralEstimateChapterTotals;
const FORM9_TOTAL_KEYS = [...FORM9_COLUMNS, "total"] as const;

export type Form9Row = {
  id: string;
  description: string;
  reference: string;
  amounts: Form9Amounts | null;
};

export interface Form9DraftInput {
  valuationDate: string;
  currency: string;
  adjustedTotals: ProfessionalGeneralEstimateTotals | null;
  reserve: GeneralReserveResult | null;
  vat: VatView;
  sdnc: SdncView;
  recoverableTemporaryMdl: string | null;
}

export interface Form9Draft {
  chapters: Array<Form9Row & { chapterNumber: number }>;
  chaptersTotal: Form9Amounts | null;
  reserveAmount: Form9Amounts | null;
  withReserve: Form9Amounts | null;
  taxableBase: string | null;
  vatAmount: string | null;
  /** Informative arithmetic only. SDNC is deliberately not silently added. */
  indicativeWithVatExcludingSdnc: string | null;
  sdncAnnual: string | null;
  sdncNotApplicable: boolean;
  sdncExclusionReason: string | null;
  recoverableTemporaryMdl: string | null;
  blockers: string[];
  approvalAllowed: false;
}

function checkedAmounts(amounts: Form9Amounts, name: string): Form9Amounts {
  let total = new Decimal(0);
  const normalized = {} as Form9Amounts;
  for (const column of FORM9_COLUMNS) {
    const value = parseDecimal(amounts[column], name + " " + column);
    if (value.isNegative()) throw new Error(name + ": suma negativă nu este permisă.");
    total = total.plus(value);
    normalized[column] = toDecimalString(value);
  }
  const sourceTotal = parseDecimal(amounts.total, name + " total");
  if (!sourceTotal.eq(total)) {
    throw new Error(name + ": totalul nu corespunde celor patru coloane.");
  }
  normalized.total = toDecimalString(total);
  return normalized;
}

function sameAmounts(a: Form9Amounts, b: Form9Amounts): boolean {
  return FORM9_TOTAL_KEYS.every((key) =>
    new Decimal(a[key]).eq(new Decimal(b[key])));
}

/** Official display uses thousands of MDL with two decimal places. */
export function form9Thousands(value: string): string {
  const amount = parseDecimal(value, "mii lei");
  return amount.div(1000).toDecimalPlaces(2, Decimal.ROUND_HALF_UP)
    .toFixed(2).replace(".", ",");
}

export function buildForm9Draft(input: Form9DraftInput): Form9Draft {
  const blockers: string[] = [];
  if (!input.valuationDate.startsWith("2026-")) {
    blockers.push("Regulile fiscale din această versiune sunt verificate numai pentru 2026.");
  }
  const validCurrency = input.currency === "MDL" &&
    (!input.adjustedTotals || input.adjustedTotals.currency === "MDL");
  if (!validCurrency) {
    blockers.push("Formularul în mii lei necesită un deviz consecvent în MDL.");
  }

  let chaptersTotal: Form9Amounts | null = null;
  let reserveAmount: Form9Amounts | null = null;
  let withReserve: Form9Amounts | null = null;
  let chapters: Form9Draft["chapters"] = [];
  try {
    if (input.adjustedTotals && validCurrency) {
      chapters = PROFESSIONAL_GENERAL_ESTIMATE_CHAPTERS.map(({ number, label }) => ({
        id: "chapter-" + number,
        chapterNumber: number,
        description: "Capitolul " + number + ". " + label,
        reference: number === 8 ? "NCM L.02.05-2012 / devize pe obiect"
          : number === 9 ? "NCM L.02.06-2012 / devize pe obiect"
          : "Devize pe obiect și calcule justificate",
        amounts: checkedAmounts(input.adjustedTotals!.chapters[number],
          "Capitolul " + number),
      }));
      chaptersTotal = checkedAmounts(input.adjustedTotals.totals, "Capitolele 1–12");
      const summed = Object.fromEntries(
        FORM9_TOTAL_KEYS.map((key) => [key, toDecimalString(
          chapters.reduce((sum, row) => sum.plus(row.amounts![key]), new Decimal(0)),
        )]),
      ) as unknown as Form9Amounts;
      if (!sameAmounts(summed, chaptersTotal)) {
        throw new Error("Suma capitolelor 1–12 nu corespunde subtotalului ajustat.");
      }
    } else {
      if (validCurrency) blockers.push("Capitolele 1–12 și ajustările normative nu sunt complete.");
    }

    if (input.reserve && chaptersTotal) {
      if (!sameAmounts(checkedAmounts(input.reserve.base, "Baza rezervei"), chaptersTotal)) {
        throw new Error("Rezerva nu mai corespunde capitolelor 1–12.");
      }
      reserveAmount = checkedAmounts(input.reserve.reserve, "Rezerva");
      withReserve = checkedAmounts(input.reserve.withReserve, "Total cu rezervă");
      for (const key of FORM9_TOTAL_KEYS) {
        const expected = new Decimal(chaptersTotal[key]).plus(reserveAmount[key]);
        if (!expected.eq(withReserve[key])) {
          throw new Error("Totalul cu rezervă nu este egal cu baza plus rezerva.");
        }
      }
    } else {
      blockers.push("Rezerva normativă nu este validată.");
    }
  } catch (error) {
    // Never print amounts from an inconsistent source as validated figures.
    blockers.push(error instanceof Error ? error.message : "Datele capitolelor sunt incoerente.");
    chapters = [];
    chaptersTotal = null;
    reserveAmount = null;
    withReserve = null;
  }

  if (!input.vat.ready) {
    blockers.push("TVA: " + (input.vat.error || "decizia fiscală nu este validată."));
  }
  if (!input.sdnc.ready) {
    blockers.push("SDNC: " + (input.sdnc.error || "aplicabilitatea nu este documentată."));
  }

  // A VAT estimate is only a reviewed calculation, not a legal proof that all
  // cost components and irrecoverable input VAT are complete.
  const validVat = input.vat.ready && withReserve &&
    input.vat.calculation && input.currency === "MDL";
  const taxableBase = validVat ? input.vat.calculation!.totalTaxableBaseMdl : null;
  const vatAmount = validVat ? input.vat.calculation!.estimatedVatMdl : null;
  const indicativeWithVatExcludingSdnc = validVat
    ? toDecimalString(new Decimal(withReserve!.total).plus(vatAmount!))
    : null;
  if (input.vat.ready && !input.vat.calculation) {
    blockers.push("Regimul TVA nu permite calcularea automată a unei sume pentru totalul de deviz.");
  }

  const sdncAnnual = input.sdnc.ready && input.sdnc.result
    ? input.sdnc.result.annualContributionMdl : null;
  const sdncNotApplicable = input.sdnc.ready && input.sdnc.excluded;
  const exclusionLabels: Record<string, string> = {
    public_budget: "Finanțare din bugetul public național",
    no_building_permit: "Lucrare fără autorizație de construire",
    personal_individual_house: "Casă individuală pentru uz personal (1–2 familii)",
    outside_eligible_works: "Tip de lucrare neeligibil",
  };
  const exclusionKey = input.sdnc.savedDecision?.exclusionReason;
  const sdncExclusionReason = sdncNotApplicable && exclusionKey
    ? exclusionLabels[exclusionKey] ?? "Motiv documentat" : null;
  if (sdncAnnual !== null) {
    blockers.push("Tratamentul includerii SDNC anual 2026 în total și în baza TVA necesită confirmare fiscală.");
  }

  // Old Form 9 and current annual SDNC legislation are not interchangeable.
  blockers.push("Document de lucru: lipsește validarea tuturor celorlalte cheltuieli, a TVA nedeductibile și aprobarea.");

  let recoverableTemporaryMdl: string | null = null;
  if (input.recoverableTemporaryMdl !== null) {
    try {
      const value = parseDecimal(input.recoverableTemporaryMdl, "rambursare materiale");
      if (value.isNegative()) throw new Error("Rambursarea materialelor nu poate fi negativă.");
      recoverableTemporaryMdl = toDecimalString(value);
    } catch {
      blockers.push("Valoarea rambursărilor materialelor este invalidă.");
    }
  }
  return {
    chapters, chaptersTotal, reserveAmount, withReserve,
    taxableBase, vatAmount, indicativeWithVatExcludingSdnc,
    sdncAnnual, sdncNotApplicable, sdncExclusionReason, recoverableTemporaryMdl,
    blockers, approvalAllowed: false,
  };
}
