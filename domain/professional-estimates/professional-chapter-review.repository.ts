import type { ProfessionalGeneralEstimateChapterNumber } from "./calculation/general-estimate";

export type ChapterReviewMode = "reviewed" | "not_applicable";

export interface ChapterReviewRecord {
  id: string;
  organizationId: string;
  generalEstimateId: string;
  chapterNumber: ProfessionalGeneralEstimateChapterNumber;
  mode: ChapterReviewMode;
  evidenceReference: string;
  basisNote: string;
  sourceSignature: string;
  updatedAt: Date;
}

export interface SaveChapterReviewInput {
  chapterNumber: ProfessionalGeneralEstimateChapterNumber;
  mode: ChapterReviewMode;
  evidenceReference: string;
  basisNote: string;
  sourceSignature: string;
}

export interface ProfessionalChapterReviewRepository {
  getGeneralEstimate(org: string, id: string): Promise<{
    id: string; organizationId: string; valuationDate: string; currency: string;
  } | null>;
  list(org: string, id: string): Promise<ChapterReviewRecord[]>;
  save(org: string, id: string, input: SaveChapterReviewInput): Promise<ChapterReviewRecord>;
}
