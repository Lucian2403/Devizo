import { createHash } from "node:crypto";
import { Decimal } from "./calculation/decimal";
import {
  PROFESSIONAL_GENERAL_ESTIMATE_CHAPTERS,
  type ProfessionalGeneralEstimateChapterNumber,
  type ProfessionalGeneralEstimateTotals,
} from "./calculation/general-estimate";
import type { ProfessionalGeneralEstimateView } from "./professional-general-estimate.service";
import type {
  ChapterReviewMode, ChapterReviewRecord, ProfessionalChapterReviewRepository,
} from "./professional-chapter-review.repository";

export interface ChapterReviewContext {
  valuationDate: string;
  currency: string;
  chapters: Array<{
    number: ProfessionalGeneralEstimateChapterNumber;
    label: string;
    amount: string;
    signature: string;
  }>;
}
export type ChapterReviewStatus = "pending" | "verified" | "stale";
export interface ChapterReviewItem extends ChapterReviewContext["chapters"][number] {
  status: ChapterReviewStatus;
  decision: ChapterReviewRecord | null;
}
export interface ChapterReviewView {
  items: ChapterReviewItem[];
  verifiedCount: number;
  remainingCount: number;
  allReviewed: boolean;
  error: string | null;
}

export class ProfessionalChapterReviewError extends Error {
  constructor(readonly code: string, message: string) {
    super(message);
    this.name = "ProfessionalChapterReviewError";
  }
}
function fail(code: string, message: string): never {
  throw new ProfessionalChapterReviewError(code, message);
}
function requiredText(value: string, field: string) {
  const normalized = value.trim();
  if (!normalized || normalized.length > 2000) {
    fail("invalid_evidence", field + " este obligatoriu (maximum 2000 caractere).");
  }
  return normalized;
}

/**
 * Snapshot of numbers AND source membership, not merely a number.
 * A changed source estimate, cost or Chapter 8/9 decision invalidates review.
 * A human review is evidence of examination, not statutory certification.
 */
export function makeChapterReviewContext(
  estimate: ProfessionalGeneralEstimateView,
  adjusted: ProfessionalGeneralEstimateTotals | null,
  normativeTags: { temporary: string; winter: string },
): ChapterReviewContext {
  const chapters = adjusted?.currency === estimate.currency
    ? PROFESSIONAL_GENERAL_ESTIMATE_CHAPTERS.map(({ number, label }) => {
        const amounts = adjusted.chapters[number];
        const origins = estimate.entries
          .filter((entry) => entry.chapterNumber === number)
          .map((entry) => [
            entry.id, entry.objectEstimateId, entry.included,
            entry.eligibilityError,
            entry.objectEstimate?.id ?? null,
            entry.objectEstimate?.complete ?? null,
            entry.objectEstimate?.totals?.total ?? null,
          ] as const)
          .sort((a, b) => String(a[0]).localeCompare(String(b[0])));
        const source = JSON.stringify([
          estimate.valuationDate, estimate.currency, number,
          amounts.constructionWorks, amounts.installationWorks,
          amounts.equipmentFurnitureInventory, amounts.otherCosts,
          amounts.total, origins,
          number === 8 ? normativeTags.temporary : null,
          number === 9 ? normativeTags.winter : null,
        ]);
        return {
          number, label, amount: amounts.total,
          signature: createHash("sha256").update(source).digest("hex"),
        };
      })
    : [];
  return {
    valuationDate: estimate.valuationDate,
    currency: estimate.currency,
    chapters,
  };
}

export class ProfessionalChapterReviewService {
  constructor(private readonly repository: ProfessionalChapterReviewRepository) {}

  async getView(org: string, id: string, context: ChapterReviewContext): Promise<ChapterReviewView> {
    const records = await this.repository.list(org, id);
    const byChapter = new Map(records.map((record) => [record.chapterNumber, record]));
    const items: ChapterReviewItem[] = context.chapters.map((chapter) => {
      const decision = byChapter.get(chapter.number) ?? null;
      const hasValue = new Decimal(chapter.amount).gt(0);
      const coherentMode = decision?.mode === (hasValue ? "reviewed" : "not_applicable");
      const status: ChapterReviewStatus = !decision ? "pending"
        : decision.sourceSignature === chapter.signature && coherentMode
          ? "verified" : "stale";
      return { ...chapter, decision, status };
    });
    const verifiedCount = items.filter((item) => item.status === "verified").length;
    const allReviewed = items.length === 12 && verifiedCount === 12;
    return {
      items,
      verifiedCount,
      remainingCount: 12 - verifiedCount,
      allReviewed,
      error: items.length === 12 ? null
        : "Capitolele și ajustările normative trebuie completate înainte de verificare.",
    };
  }

  async save(
    org: string, id: string, context: ChapterReviewContext,
    input: { chapterNumber: number; mode: string; evidenceReference: string; basisNote: string },
  ): Promise<ChapterReviewRecord> {
    const estimate = await this.repository.getGeneralEstimate(org, id);
    if (!estimate || estimate.organizationId !== org ||
      estimate.valuationDate !== context.valuationDate ||
      estimate.currency !== context.currency) {
      fail("estimate_changed", "Devizul General nu există sau datele lui s-au modificat.");
    }
    if (context.chapters.length !== 12) {
      fail("incomplete_context", "Finalizați capitolele 1–12 și ajustările normative.");
    }
    const chapter = context.chapters.find((item) => item.number === input.chapterNumber);
    if (!chapter) fail("invalid_chapter", "Capitolul trebuie să fie între 1 și 12.");
    const positive = new Decimal(chapter.amount).gt(0);
    const expectedMode: ChapterReviewMode = positive ? "reviewed" : "not_applicable";
    if (input.mode !== expectedMode) {
      fail("invalid_mode", positive
        ? "Capitolul are cheltuieli; verificați documentele și selectați «Verificat»."
        : "Capitolul este zero; justificați explicit «Nu se aplică».");
    }
    return this.repository.save(org, id, {
      chapterNumber: chapter.number,
      mode: expectedMode,
      evidenceReference: requiredText(input.evidenceReference, "Documentul sau sursa"),
      basisNote: requiredText(input.basisNote, "Justificarea verificării"),
      sourceSignature: chapter.signature,
    });
  }
}
