import { OrganizationService } from "@/domain/organizations/organization.service";
import { DrizzleOrganizationRepository } from "@/infrastructure/db/repositories/organization.repository";
import { CustomerService } from "@/domain/customers/customer.service";
import { DrizzleCustomerRepository } from "@/infrastructure/db/repositories/customer.repository";
import { ProjectService } from "@/domain/projects/project.service";
import { DrizzleProjectRepository } from "@/infrastructure/db/repositories/project.repository";
import { CatalogCategoryService } from "@/domain/catalog/category.service";
import { DrizzleCatalogCategoryRepository } from "@/infrastructure/db/repositories/catalogCategory.repository";
import { CatalogItemService } from "@/domain/catalog/item.service";
import { DrizzleCatalogItemRepository } from "@/infrastructure/db/repositories/catalogItem.repository";
import { QuoteService } from "@/domain/quotes/quote.service";
import { QuoteDecisionService } from "@/domain/quotes/quote-decision.service";
import { JoinedReadDrizzleQuoteRepository } from "@/infrastructure/db/repositories/quote-joined-read.repository";
import { DrizzleQuoteDecisionRepository } from "@/infrastructure/db/repositories/quoteDecision.repository";
import { EstimateAssistantService } from "@/domain/ai/estimate.service";
import { GeminiExtractionProvider } from "@/infrastructure/ai/gemini/extraction.provider";
import { CatalogEmbeddingService } from "@/domain/ai/catalogEmbedding";
import { CatalogEmbeddingSyncService } from "@/domain/catalog/embeddingSync.service";
import { GeminiEmbeddingProvider } from "@/infrastructure/ai/gemini/embedding.provider";
import { GeminiRerankProvider } from "@/infrastructure/ai/gemini/rerank.provider";
import { GeminiTranscriptionProvider } from "@/infrastructure/ai/gemini/transcription.provider";
import type { TranscriptionProvider } from "@/domain/ai/transcription.provider";
import type { SupportedCurrency } from "@/domain/shared/types";
import { NormativeIntelligenceService } from "@/domain/professional-estimates/normative-intelligence.service";
import { NormativeGovernanceService } from "@/domain/professional-estimates/normative-governance.service";
import { ProfessionalRuleDefinitionService } from "@/domain/professional-estimates/professional-rule-definitions.service";
import { CpL010720112RulePackInstaller } from "@/domain/professional-estimates/official-rule-packs/cp-l-01-07-2012";
import { DrizzleNormativeIntelligenceRepository } from "@/infrastructure/db/repositories/normativeIntelligence.repository";
import { DrizzleNormativeGovernanceRepository } from "@/infrastructure/db/repositories/normativeGovernance.repository";
import { DrizzleProfessionalRuleDefinitionRepository } from "@/infrastructure/db/repositories/professionalRuleDefinitions.repository";
import { HttpNormativeSourceMonitor } from "@/infrastructure/normative/http-source-monitor";
import { ProfessionalEstimateWorkspaceService } from "@/domain/professional-estimates/professional-estimate-workspace.service";
import { DrizzleProfessionalEstimateWorkspaceRepository } from "@/infrastructure/db/repositories/professionalEstimateWorkspace.repository";
import { ProfessionalNormLibraryService } from "@/domain/professional-estimates/professional-norm-library.service";
import { DrizzleProfessionalNormLibraryRepository } from "@/infrastructure/db/repositories/professionalNormLibrary.repository";
import { ProfessionalResourcePricesService } from "@/domain/professional-estimates/professional-resource-prices.service";
import { DrizzleProfessionalResourcePricesRepository } from "@/infrastructure/db/repositories/professionalResourcePrices.repository";
import { ProfessionalCostComponentDecisionService } from "@/domain/professional-estimates/professional-cost-component-decisions.service";
import { DrizzleProfessionalCostComponentDecisionRepository } from "@/infrastructure/db/repositories/professionalCostComponentDecisions.repository";
import {
  LocalProfessionalEstimateNotFoundError,
  ProfessionalObjectEstimateService,
} from "@/domain/professional-estimates/professional-object-estimate.service";
import { DrizzleProfessionalObjectEstimateRepository } from "@/infrastructure/db/repositories/professionalObjectEstimate.repository";
import { ProfessionalGeneralEstimateService } from "@/domain/professional-estimates/professional-general-estimate.service";
import { DrizzleProfessionalGeneralEstimateRepository } from "@/infrastructure/db/repositories/professionalGeneralEstimate.repository";
import { ProfessionalTemporaryWorksService } from "@/domain/professional-estimates/professional-temporary-works.service";
import { DrizzleProfessionalTemporaryWorksRepository } from "@/infrastructure/db/repositories/professionalTemporaryWorks.repository";
import { ProfessionalWinterRulesService } from "@/domain/professional-estimates/professional-winter-rules.service";
import { DrizzleProfessionalWinterRulesRepository } from "@/infrastructure/db/repositories/professionalWinterRules.repository";
import { ProfessionalWinterConditionsService } from "@/domain/professional-estimates/professional-winter-conditions.service";
import { DrizzleProfessionalWinterDecisionsRepository } from "@/infrastructure/db/repositories/professionalWinterDecisions.repository";
import { ProfessionalGeneralReserveService } from "@/domain/professional-estimates/professional-general-reserve.service";
import { DrizzleProfessionalGeneralReserveRepository } from "@/infrastructure/db/repositories/professionalGeneralReserve.repository";
import { ProfessionalSdncService } from "@/domain/professional-estimates/professional-sdnc.service";
import { DrizzleProfessionalSdncRepository } from "@/infrastructure/db/repositories/professionalSdnc.repository";
import { ProfessionalVatService } from "@/domain/professional-estimates/professional-vat.service";
import { DrizzleProfessionalVatRepository } from "@/infrastructure/db/repositories/professionalVat.repository";
import { ProfessionalEstimateNotFoundError } from "@/domain/professional-estimates/professional-estimate-workspace.service";
import { getProfessionalEstimateCalculation } from "@/server/professionalEstimateCalculation";
import { fingerprintCalculation } from "@/domain/professional-estimates/calculation-fingerprint";

/**
 * Wires domain services to their Drizzle adapters in one place,
 * so pages and actions stay thin.
 */
export function getOrganizationService(): OrganizationService {
  return new OrganizationService(new DrizzleOrganizationRepository());
}

export function getCustomerService(): CustomerService {
  return new CustomerService(new DrizzleCustomerRepository());
}

export function getProjectService(): ProjectService {
  return new ProjectService(new DrizzleProjectRepository());
}

export function getCatalogCategoryService(): CatalogCategoryService {
  return new CatalogCategoryService(new DrizzleCatalogCategoryRepository());
}

export function getCatalogItemService(): CatalogItemService {
  return new CatalogItemService(new DrizzleCatalogItemRepository());
}

// The import flow uses item bulk upsert directly on the repository.
export function getCatalogItemRepository(): DrizzleCatalogItemRepository {
  return new DrizzleCatalogItemRepository();
}

export function getQuoteService(): QuoteService {
  return new QuoteService(new JoinedReadDrizzleQuoteRepository());
}

export function getQuoteDecisionService(): QuoteDecisionService {
  return new QuoteDecisionService(new DrizzleQuoteDecisionRepository());
}

export function getNormativeIntelligenceService(): NormativeIntelligenceService {
  return new NormativeIntelligenceService(
    new DrizzleNormativeIntelligenceRepository(),
    new HttpNormativeSourceMonitor(),
  );
}

export function getNormativeGovernanceService(): NormativeGovernanceService {
  return new NormativeGovernanceService(
    new DrizzleNormativeGovernanceRepository(),
  );
}

export function getProfessionalRuleDefinitionService(): ProfessionalRuleDefinitionService {
  return new ProfessionalRuleDefinitionService(
    new DrizzleProfessionalRuleDefinitionRepository(),
  );
}

export function getProfessionalCostComponentDecisionService(): ProfessionalCostComponentDecisionService {
  return new ProfessionalCostComponentDecisionService(
    new DrizzleProfessionalCostComponentDecisionRepository(),
    getProfessionalRuleDefinitionService(),
  );
}

export function getProfessionalObjectEstimateService(): ProfessionalObjectEstimateService {
  const workspaceService = getProfessionalEstimateWorkspaceService();
  return new ProfessionalObjectEstimateService(
    new DrizzleProfessionalObjectEstimateRepository(),
    (organizationId) => workspaceService.listProfessionalEstimates(organizationId),
    async (organizationId, calculationContextId) => {
      let workspace;
      try {
        workspace = await workspaceService.getProfessionalEstimate(
          organizationId,
          calculationContextId,
        );
      } catch (error) {
        if (error instanceof ProfessionalEstimateNotFoundError) {
          throw new LocalProfessionalEstimateNotFoundError();
        }
        throw error;
      }
      const calculation = await getProfessionalEstimateCalculation(
        organizationId,
        workspace,
      );
      return {
        calculationContextId,
        constructionObjectId: workspace.constructionObject.id,
        name: workspace.context.name,
        valuationDate: workspace.context.valuationDate,
        currency: workspace.context.currency,
        subtotal:
          calculation.stackResult?.estimateSubtotalBeforeLimitedCostsAndVat ??
          null,
        calculationFingerprint: calculation.stackResult
          ? fingerprintCalculation(calculation.stackResult)
          : null,
        complete: calculation.stackResult !== null,
      };
    },
  );
}

export function getProfessionalGeneralEstimateService(): ProfessionalGeneralEstimateService {
  return new ProfessionalGeneralEstimateService(
    new DrizzleProfessionalGeneralEstimateRepository(),
    getProfessionalObjectEstimateService(),
  );
}

export function getProfessionalTemporaryWorksService(): ProfessionalTemporaryWorksService {
  return new ProfessionalTemporaryWorksService(
    new DrizzleProfessionalTemporaryWorksRepository(),
  );
}

export function getProfessionalWinterRulesService(): ProfessionalWinterRulesService {
  return new ProfessionalWinterRulesService(
    new DrizzleProfessionalWinterRulesRepository(),
  );
}

export function getProfessionalWinterConditionsService(): ProfessionalWinterConditionsService {
  return new ProfessionalWinterConditionsService(
    new DrizzleProfessionalWinterDecisionsRepository(),
    getProfessionalWinterRulesService(),
  );
}

export function getProfessionalGeneralReserveService(): ProfessionalGeneralReserveService {
  return new ProfessionalGeneralReserveService(
    new DrizzleProfessionalGeneralReserveRepository(),
  );
}

export function getProfessionalEstimateWorkspaceService(): ProfessionalEstimateWorkspaceService {
  return new ProfessionalEstimateWorkspaceService(
    new DrizzleProfessionalEstimateWorkspaceRepository(),
  );
}

export function getProfessionalNormLibraryService(): ProfessionalNormLibraryService {
  return new ProfessionalNormLibraryService(
    new DrizzleProfessionalNormLibraryRepository(),
  );
}

export function getProfessionalResourcePricesService(): ProfessionalResourcePricesService {
  return new ProfessionalResourcePricesService(
    new DrizzleProfessionalResourcePricesRepository(),
  );
}

export function getCpL010720112RulePackInstaller(): CpL010720112RulePackInstaller {
  return new CpL010720112RulePackInstaller(
    getNormativeIntelligenceService(),
    getProfessionalRuleDefinitionService(),
  );
}

// AI-assisted estimate extraction. When the quote currency is known, the
// repository applies it inside its database queries before result limits.
export function getEstimateAssistantService(
  quoteCurrency?: SupportedCurrency,
): EstimateAssistantService {
  return new EstimateAssistantService(
    new GeminiExtractionProvider(),
    new DrizzleCatalogItemRepository(quoteCurrency),
    // Semantic retrieval is best-effort inside the service; if the embedding
    // provider or key is unavailable, matching falls back to lexical-only.
    new GeminiEmbeddingProvider(),
    // LLM rerank is opt-in via env and also best-effort.
    process.env.AI_RERANK_ENABLED === "true"
      ? new GeminiRerankProvider()
      : undefined,
  );
}

// Voice transcription (M5.2). Created lazily so non-voice flows never require
// the AI key. Swap this line to use a different vendor (e.g. OpenAI
// gpt-4o-mini-transcribe) without touching the route handler or the UI.
export function getTranscriptionProvider(): TranscriptionProvider {
  return new GeminiTranscriptionProvider();
}

// Catalog semantic-embedding sync (M5.1). The embedding provider is created
// lazily here so catalog CRUD never depends on the AI key at import time.
export function getCatalogEmbeddingSyncService(): CatalogEmbeddingSyncService {
  return new CatalogEmbeddingSyncService(
    new DrizzleCatalogItemRepository(),
    new CatalogEmbeddingService(new GeminiEmbeddingProvider()),
  );
}

/**
 * Best-effort embedding refresh for an organization's catalog. Never throws:
 * embeddings are eventually-consistent, so a provider/key failure must not
 * break catalog create/update/import. Unembedded rows are picked up on the next
 * successful sync (or the backfill script).
 */
export async function syncCatalogEmbeddings(
  organizationId: string,
): Promise<void> {
  try {
    await getCatalogEmbeddingSyncService().syncOrganization(organizationId);
  } catch (error) {
    console.error("Catalog embedding sync failed:", error);
  }
}

export function getProfessionalSdncService(): ProfessionalSdncService {
  return new ProfessionalSdncService(new DrizzleProfessionalSdncRepository());
}

export function getProfessionalVatService(): ProfessionalVatService {
  return new ProfessionalVatService(new DrizzleProfessionalVatRepository());
}
