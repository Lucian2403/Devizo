import { and, eq } from "drizzle-orm";
import { db } from "@/infrastructure/db";
import { professionalChapterReviews } from "@/infrastructure/db/schema";
import { DrizzleProfessionalTemporaryWorksRepository } from "./professionalTemporaryWorks.repository";
import type {
  ChapterReviewRecord, ProfessionalChapterReviewRepository,
  SaveChapterReviewInput,
} from "@/domain/professional-estimates/professional-chapter-review.repository";

function mapRow(row: typeof professionalChapterReviews.$inferSelect): ChapterReviewRecord {
  return {
    id: row.id, organizationId: row.organizationId,
    generalEstimateId: row.generalEstimateId,
    chapterNumber: row.chapterNumber as ChapterReviewRecord["chapterNumber"],
    mode: row.mode as ChapterReviewRecord["mode"],
    evidenceReference: row.evidenceReference,
    basisNote: row.basisNote,
    sourceSignature: row.sourceSignature,
    updatedAt: row.updatedAt,
  };
}

export class DrizzleProfessionalChapterReviewRepository
  implements ProfessionalChapterReviewRepository {
  private readonly general = new DrizzleProfessionalTemporaryWorksRepository();

  getGeneralEstimate(org: string, id: string) {
    return this.general.getGeneralEstimate(org, id);
  }

  async list(org: string, id: string) {
    const rows = await db.select().from(professionalChapterReviews).where(and(
      eq(professionalChapterReviews.organizationId, org),
      eq(professionalChapterReviews.generalEstimateId, id),
    ));
    return rows.map(mapRow);
  }

  async save(org: string, id: string, input: SaveChapterReviewInput) {
    const values = {
      chapterNumber: input.chapterNumber, mode: input.mode,
      evidenceReference: input.evidenceReference, basisNote: input.basisNote,
      sourceSignature: input.sourceSignature,
    };
    const [row] = await db.insert(professionalChapterReviews)
      .values({ organizationId: org, generalEstimateId: id, ...values })
      .onConflictDoUpdate({
        target: [
          professionalChapterReviews.organizationId,
          professionalChapterReviews.generalEstimateId,
          professionalChapterReviews.chapterNumber,
        ],
        set: {
          mode: input.mode, evidenceReference: input.evidenceReference,
          basisNote: input.basisNote, sourceSignature: input.sourceSignature,
          updatedAt: new Date(),
        },
      }).returning();
    if (!row) throw new Error("Nu s-a putut salva verificarea capitolului.");
    return mapRow(row);
  }
}
