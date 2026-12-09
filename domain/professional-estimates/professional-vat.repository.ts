import type { VatAmounts } from "./calculation/vat-2026";

export type VatDecisionMode =
  | "standard_20"
  | "exempt_without_deduction"
  | "exempt_with_deduction"
  | "not_registered"
  | "special_review";
export type VatPayerStatus = "registered" | "not_registered" | "unverified";
export type VatPriceBasis = "net_confirmed" | "vat_included" | "mixed_or_unknown";

export interface VatDecisionRecord {
  id: string;
  organizationId: string;
  generalEstimateId: string;
  legalVersion: string;
  mode: VatDecisionMode;
  payerStatus: VatPayerStatus;
  priceBasis: VatPriceBasis;
  taxableBases: VatAmounts | null;
  legalReference: string | null;
  supportingDocument: string;
  basisNote: string;
  sourceSignature: string;
  updatedAt: Date;
}

export type SaveVatDecisionInput = Omit<VatDecisionRecord,
  "id" | "organizationId" | "generalEstimateId" | "updatedAt">;

export interface ProfessionalVatRepository {
  getGeneralEstimate(org: string, id: string): Promise<{
    id: string; organizationId: string; valuationDate: string; currency: string;
  } | null>;
  getDecision(org: string, id: string): Promise<VatDecisionRecord | null>;
  saveDecision(org: string, id: string, input: SaveVatDecisionInput): Promise<VatDecisionRecord>;
}
