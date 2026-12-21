import {
  calculateStandardVat2026,
  VatCalculationError,
  VAT_COST_COLUMNS,
  type Vat2026Calculation,
  type VatAmounts,
} from "./calculation/vat-2026";
import type {
  ProfessionalVatRepository,
  SaveVatDecisionInput,
  VatDecisionMode,
  VatDecisionRecord,
  VatPayerStatus,
  VatPriceBasis,
} from "./professional-vat.repository";
import type { ProfessionalGeneralEstimateView } from "./professional-general-estimate.service";

export const VAT_2026_LEGAL = {
  version: "MD-VAT-2026-CF96-CP-L0101",
  code: "Codul fiscal nr. 1163/1997, art. 96 lit. a); CP L.01.01-2012, pct. 6.13–6.15",
  taxCodeUrl: "https://www.legis.md/cautare/downloadpdf/149766",
  normsUrl: "https://ednc.gov.md/cp-l-01-01-2012/",
  fiscalPracticeUrl: "https://sfs.md/ro/intrebare-baza-de-date-generalizare/11",
} as const;

export interface VatEstimateContext {
  valuationDate: string;
  currency: string;
  withReserve: (VatAmounts & { total: string }) | null;
  /** Identities and provenance of every source behind `withReserve`; see vatSourceReferences. */
  sources: readonly string[];
}

type VatDecisionProvenance = { id: string; updatedAt: Date } | null;

/**
 * Included general-estimate entries, the local estimates reached through them
 * and the decisions (temporary works, winter, reserve) that shaped the amounts.
 * Any change here invalidates a VAT decision, even when totals are unchanged.
 */
export function vatSourceReferences(
  estimate: Pick<ProfessionalGeneralEstimateView, "entries">,
  decisions: Record<"temporaryWorks" | "winterConditions" | "generalReserve", VatDecisionProvenance>,
): string[] {
  const references: string[] = [];
  for (const entry of estimate.entries) {
    if (!entry.included) continue;
    references.push(`general:${entry.id}:${entry.objectEstimateId}:${entry.chapterNumber}`);
    for (const local of entry.objectEstimate?.entries ?? []) {
      if (!local.included) continue;
      references.push(
        `local:${entry.objectEstimateId}:${local.calculationContextId}:` +
          `${local.costCategory}:${local.localEstimate?.calculationFingerprint ?? ""}`,
      );
    }
  }
  for (const [kind, decision] of Object.entries(decisions)) {
    references.push(
      `decision:${kind}:${decision ? `${decision.id}:${decision.updatedAt.toISOString()}` : ""}`,
    );
  }
  return references.sort();
}

export interface VatDecisionInput {
  mode: string;
  payerStatus: string;
  priceBasis: string;
  taxableBases: VatAmounts;
  legalReference: string;
  supportingDocument: string;
  basisNote: string;
}

export interface VatView {
  savedDecision: VatDecisionRecord | null;
  calculation: Vat2026Calculation | null;
  ready: boolean;
  error: string | null;
}

export class ProfessionalVatError extends Error {
  constructor(readonly code: string, message: string) {
    super(message);
    this.name = "ProfessionalVatError";
  }
}
function fail(code: string, message: string): never {
  throw new ProfessionalVatError(code, message);
}
function requiredEvidence(raw: string, label: string): string {
  const value = raw.trim();
  if (!value || value.length > 4000) {
    fail("evidence_required", "Completați " + label + " (1–4000 caractere).");
  }
  return value;
}
const modes: VatDecisionMode[] = [
  "standard_20", "exempt_without_deduction", "exempt_with_deduction",
  "not_registered", "special_review",
];
const payerStatuses: VatPayerStatus[] = ["registered", "not_registered", "unverified"];
const priceBases: VatPriceBasis[] = ["net_confirmed", "vat_included", "mixed_or_unknown"];

/** Exact source-state reference; any amended chapter, reserve, date or source invalidates the decision. */
export function vatSourceSignature(context: VatEstimateContext): string {
  if (!context.withReserve) return "";
  return JSON.stringify([
    context.valuationDate, context.currency,
    ...VAT_COST_COLUMNS.map((key) => context.withReserve![key]),
    context.withReserve.total,
    context.sources,
  ]);
}

export class ProfessionalVatService {
  constructor(private readonly repository: ProfessionalVatRepository) {}

  async getView(org: string, id: string, context: VatEstimateContext): Promise<VatView> {
    const savedDecision = await this.repository.getDecision(org, id);
    const blocked = (message: string): VatView => ({
      savedDecision, calculation: null, ready: false, error: message,
    });
    if (!context.valuationDate.startsWith("2026-") || context.currency !== "MDL") {
      return blocked("Modulul TVA verificat acoperă numai devizele în MDL evaluate în 2026.");
    }
    if (!context.withReserve) return blocked(
      "Completați capitolele 1–12 și rezerva înainte de decizia TVA.");
    if (!savedDecision) return blocked("Nu există încă o decizie documentată privind TVA.");
    if (savedDecision.organizationId !== org ||
      savedDecision.generalEstimateId !== id ||
      savedDecision.legalVersion !== VAT_2026_LEGAL.version ||
      savedDecision.sourceSignature !== vatSourceSignature(context)) {
      return blocked("Devizul sau regimul legal s-a modificat. Revalidați decizia TVA.");
    }
    if (savedDecision.mode === "standard_20") {
      if (savedDecision.payerStatus !== "registered" ||
        savedDecision.priceBasis !== "net_confirmed" ||
        !savedDecision.taxableBases) {
        return blocked("Statutul plătitorului, prețurile fără TVA sau baza calculului lipsesc.");
      }
      try {
        return {
          savedDecision, ready: true, error: null,
          calculation: calculateStandardVat2026(savedDecision.taxableBases, context.withReserve),
        };
      } catch (error) {
        if (error instanceof VatCalculationError) return blocked(error.message);
        throw error;
      }
    }
    if (savedDecision.mode === "special_review") {
      return blocked("Regimul special trebuie verificat fiscal înainte de calcul.");
    }
    if (savedDecision.mode === "not_registered" &&
      savedDecision.payerStatus !== "not_registered") {
      return blocked("Statutul de neplătitor TVA necesită confirmare.");
    }
    // Exempt / not registered means no output-VAT estimate, not a promise that
    // the investment costs contain no irrecoverable input VAT.
    return { savedDecision, calculation: null, ready: true, error: null };
  }

  async saveDecision(
    org: string, id: string, context: VatEstimateContext, input: VatDecisionInput,
  ): Promise<VatDecisionRecord> {
    const estimate = await this.repository.getGeneralEstimate(org, id);
    if (!estimate || estimate.organizationId !== org ||
      estimate.valuationDate !== context.valuationDate ||
      estimate.currency !== context.currency) {
      fail("estimate_not_found", "Devizul General nu există sau datele nu corespund.");
    }
    if (!context.valuationDate.startsWith("2026-") || context.currency !== "MDL") {
      fail("unsupported_context", "TVA se poate verifica aici doar pentru MDL, anul 2026.");
    }
    if (!context.withReserve) {
      fail("incomplete_estimate", "Finalizați capitolele 1–12 și rezerva.");
    }
    if (!modes.includes(input.mode as VatDecisionMode) ||
      !payerStatuses.includes(input.payerStatus as VatPayerStatus) ||
      !priceBases.includes(input.priceBasis as VatPriceBasis)) {
      fail("invalid_selection", "Selectați explicit regimul, statutul fiscal și tratamentul prețurilor.");
    }
    const supportingDocument = requiredEvidence(input.supportingDocument, "documentul justificativ");
    const basisNote = requiredEvidence(input.basisNote, "motivarea tratamentului TVA");
    const mode = input.mode as VatDecisionMode;
    const payerStatus = input.payerStatus as VatPayerStatus;
    const priceBasis = input.priceBasis as VatPriceBasis;
    let taxableBases: VatAmounts | null = null;
    let legalReference: string | null = null;

    if (mode === "standard_20") {
      if (payerStatus !== "registered" || priceBasis !== "net_confirmed") {
        fail("vat_double_count_risk",
          "Cota-standard necesită confirmarea înregistrării TVA și a prețurilor fără TVA.");
      }
      taxableBases = calculateStandardVat2026(input.taxableBases, context.withReserve).taxableBases;
    } else {
      if (mode === "not_registered" && payerStatus !== "not_registered") {
        fail("invalid_payer", "Pentru neplătitor trebuie confirmat statutul fiscal.");
      }
      legalReference = requiredEvidence(input.legalReference, "temeiul fiscal concret");
    }
    const decision: SaveVatDecisionInput = {
      legalVersion: VAT_2026_LEGAL.version,
      mode, payerStatus, priceBasis, taxableBases, legalReference,
      supportingDocument, basisNote,
      sourceSignature: vatSourceSignature(context),
    };
    return this.repository.saveDecision(org, id, decision);
  }
}
