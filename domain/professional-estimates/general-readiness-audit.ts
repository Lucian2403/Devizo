import { Decimal } from "./calculation/decimal";
import { PROFESSIONAL_GENERAL_ESTIMATE_CHAPTERS } from "./calculation/general-estimate";
import type { ProfessionalGeneralEstimateView } from "./professional-general-estimate.service";
import type { TemporaryWorksView } from "./professional-temporary-works.service";
import type { WinterConditionsView } from "./professional-winter-conditions.service";
import type { GeneralReserveView } from "./professional-general-reserve.service";
import type { VatView } from "./professional-vat.service";
import type { SdncView } from "./professional-sdnc.service";
import type { Form9Draft } from "./calculation/form9-draft";

export type AuditStatus = "checked" | "review" | "blocked";

export interface AuditCheck {
  id: string;
  title: string;
  status: AuditStatus;
  detail: string;
  /** Only existing pages; no claims about absent editing workflows. */
  href: string;
}
export interface ReadinessAudit {
  checks: AuditCheck[];
  checked: number;
  review: number;
  blocked: number;
  /** Full legal approval is not available in this milestone. */
  approvalAllowed: false;
}

export interface ReadinessAuditInput {
  estimate: Pick<ProfessionalGeneralEstimateView,
    "id" | "name" | "code" | "valuationDate" | "currency" |
    "complete" | "includedCount" | "aggregationError" | "entries">;
  temporary: Pick<TemporaryWorksView, "temporaryWorksComplete" | "error">;
  winter: Pick<WinterConditionsView, "complete" | "error">;
  reserve: Pick<GeneralReserveView, "ready" | "error">;
  vat: Pick<VatView, "ready" | "error" | "calculation" | "savedDecision">;
  sdnc: Pick<SdncView, "ready" | "error" | "result" | "excluded">;
  form9: Form9Draft;
}

const REVIEW_CHAPTERS = [
  { number: 1, explanation: "pregătirea terenului și lucrările preliminare" },
  { number: 9, explanation: "alte cheltuieli, dincolo de lucrările pe timp friguros" },
  { number: 10, explanation: "întreținerea direcției și supravegherea tehnică" },
  { number: 11, explanation: "pregătirea personalului de exploatare" },
  { number: 12, explanation: "proiectări, prospectări și controlul de autor" },
] as const;

function nonZero(value: string): boolean {
  return !new Decimal(value).isZero();
}

/**
 * A read-only diagnostic, not a checklist of confirmed professional judgments.
 * A zero chapter cannot prove a cost is legally inapplicable.
 */
export function buildReadinessAudit(input: ReadinessAuditInput): ReadinessAudit {
  const { estimate, temporary, winter, reserve, vat, sdnc, form9 } = input;
  const detailPath = "/professional-estimates/general-estimates/" + estimate.id;
  const formPath = detailPath + "/form9";
  const checks: AuditCheck[] = [];
  const add = (id: string, title: string, status: AuditStatus,
    detail: string, href = detailPath) => {
    checks.push({ id, title, status, detail, href });
  };

  if (!estimate.name.trim() || !estimate.code?.trim()) {
    add("identity", "Identificarea investiției", "review",
      "Denumirea și codul investiției trebuie verificate înainte de emiterea documentelor.");
  } else {
    add("identity", "Identificarea investiției", "checked",
      "Denumirea și codul sunt prezente; nu reprezintă verificarea autenticității.");
  }

  if (estimate.currency !== "MDL" || !estimate.valuationDate.startsWith("2026-")) {
    add("period", "Perioadă și monedă", "blocked",
      "Regulile fiscale implementate aici sunt limitate la evaluări 2026 în MDL.");
  } else {
    add("period", "Perioadă și monedă", "checked",
      "Data și moneda sunt în domeniul de validare al modulului 2026.");
  }

  const badSource = estimate.entries.some((entry) => entry.included &&
    (!entry.objectEstimate?.complete || !entry.objectEstimate.totals ||
      entry.eligibilityError));
  if (!estimate.complete || !estimate.includedCount || badSource) {
    add("objects", "Devizele pe obiect", "blocked",
      estimate.aggregationError ||
      "Există devize incluse incomplete, incompatibile sau nu există devize incluse.");
  } else {
    add("objects", "Devizele pe obiect", "checked",
      estimate.includedCount + " deviz(e) pe obiect incluse în agregarea curentă.");
  }

  add("temporary", "Construcții provizorii — cap. 8",
    temporary.temporaryWorksComplete ? "checked" : "blocked",
    temporary.temporaryWorksComplete
      ? "Decizia și calculul pentru lucrări provizorii sunt disponibile."
      : temporary.error || "Calculul pentru construcții provizorii nu este complet.");

  add("winter", "Lucrări pe timp friguros — cap. 9",
    winter.complete ? "checked" : "blocked",
    winter.complete
      ? "Decizia pentru timp friguros este calculată."
      : winter.error || "Decizia pentru timp friguros nu este completă.");

  add("reserve", "Rezerva normativă",
    reserve.ready ? "checked" : "blocked",
    reserve.ready
      ? "Rezerva este calculată pe capitolele curente."
      : reserve.error || "Rezerva necesită verificare.");

  add("vat", "Regimul TVA",
    vat.ready ? "checked" : "blocked",
    vat.ready
      ? vat.calculation
        ? "Există un calcul TVA preliminar documentat."
        : "Regim TVA documentat, fără TVA colectată calculată automat."
      : vat.error || "Decizia TVA nu este validată.");

  add("vat-input", "TVA nedeductibilă în costurile investiției", "review",
    "Nu există încă o verificare completă a TVA nedeductibile din achiziții. " +
    "O decizie TVA colectată nu dovedește că această cheltuială este zero.");

  add("sdnc", "Aplicabilitatea contribuției SDNC",
    sdnc.ready ? "checked" : "blocked",
    sdnc.ready
      ? sdnc.excluded
        ? "Neaplicabilitate documentată în modulul SDNC."
        : "Contribuție anuală calculată; nu este inclusă automat în deviz."
      : sdnc.error || "Decizia SDNC lipsește.");

  if (sdnc.ready && sdnc.result) {
    add("sdnc-total", "Integrarea SDNC în Formularul nr. 9", "review",
      "Tratamentul contribuției anuale în total și în baza TVA cere clarificare fiscală.");
  }

  if (form9.chapters.length !== PROFESSIONAL_GENERAL_ESTIMATE_CHAPTERS.length ||
    !form9.chaptersTotal || !form9.withReserve) {
    add("reconciliation", "Reconcilierea Formularului nr. 9", "blocked",
      form9.blockers.find((reason) =>
        /capitole|rezerv|corespunde|incoerente/i.test(reason)) ||
      "Capitolele, rezerva sau totalurile nu sunt coerente.", formPath);
  } else {
    add("reconciliation", "Reconcilierea Formularului nr. 9", "checked",
      "Cele 12 capitole, rezerva și totalurile sunt reconciliate matematic.", formPath);
  }

  for (const { number, explanation } of REVIEW_CHAPTERS) {
    const row = form9.chapters.find((chapter) => chapter.chapterNumber === number);
    const amount = row?.amounts?.total;
    add("chapter-" + number, "Revizuire profesională — capitolul " + number, "review",
      amount === undefined || amount === null
        ? "Nu există sume validate pentru " + explanation + "."
        : nonZero(amount)
          ? "Există costuri în capitol; verificați documentele și dacă acoperă toate cheltuielile pentru " + explanation + "."
          : "Suma este zero. Zero nu confirmă automat neaplicabilitatea cheltuielilor pentru " + explanation + ".");
  }

  add("supporting-docs", "Documente, temeiuri și aprobări", "review",
    "Trebuie verificată proveniența tuturor cheltuielilor și completate documentele/semnăturile de aprobare.");
  const checked = checks.filter((x) => x.status === "checked").length;
  const review = checks.filter((x) => x.status === "review").length;
  const blocked = checks.filter((x) => x.status === "blocked").length;
  return { checks, checked, review, blocked, approvalAllowed: false };
}
