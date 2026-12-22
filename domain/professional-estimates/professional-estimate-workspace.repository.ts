import type {
  OrganizationId,
  SupportedCurrency,
} from "@/domain/shared/types";
import type { NormativeCalculationContext } from "./procurement-semantics";

export interface ProfessionalEstimateData {
  name: string;
  /** Required unless `constructionObjectId` selects an existing object. */
  objectName?: string;
  listName: string;
  valuationDate: string;
  currency: string;
  /** Existing construction object that receives the new local estimate. */
  constructionObjectId?: string;
  /** Project that owns a newly created construction object. */
  projectId?: string;
  objectCode?: string;
  objectAddress?: string;
  objectDescription?: string;
  sourceReference?: string;
  sourceDate?: string;
}

export type ValidatedProfessionalEstimateData = Omit<
  ProfessionalEstimateData,
  "currency"
> & { currency: SupportedCurrency };

export interface ConstructionObjectData {
  projectId: string;
  name: string;
  code?: string;
  address?: string;
  description?: string;
}

export class ConstructionObjectAccessError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ConstructionObjectAccessError";
  }
}

export class DuplicateWorkPositionError extends Error {
  constructor(positionNumber: number) {
    super(`Poziția ${positionNumber} există deja în această listă.`);
    this.name = "DuplicateWorkPositionError";
  }
}

export class DuplicateConstructionObjectCodeError extends Error {
  constructor(readonly objectCode: string) {
    super(`Codul obiectului «${objectCode}» este deja folosit în această companie.`);
    this.name = "DuplicateConstructionObjectCodeError";
  }
}

export interface WorkQuantityItemData {
  positionNumber: number;
  code?: string;
  description: string;
  unit: string;
  quantity: string;
  notes?: string;
}

export type WorkQuantityItemUpdate = Omit<
  WorkQuantityItemData,
  "positionNumber"
>;

export interface ProfessionalEstimateWorkspace {
  context: NormativeCalculationContext & {
    id: string;
    organizationId: OrganizationId;
    name: string;
    valuationDate: string;
    currency: SupportedCurrency;
    method: "resource";
  };
  constructionObject: {
    id: string;
    projectId: string | null;
    name: string;
    code: string | null;
    address: string | null;
    description: string | null;
  };
  workQuantityList: {
    id: string;
    name: string;
    revision: number;
    sourceReference: string | null;
    sourceDate: string | null;
    description: string | null;
  };
  items: WorkQuantityItem[];
}

export interface WorkQuantityItem {
  id: string;
  organizationId: OrganizationId;
  workQuantityListId: string;
  positionNumber: number;
  code: string | null;
  description: string;
  unit: string;
  quantity: string;
  notes: string | null;
}

export interface ProfessionalEstimateSummary {
  context: ProfessionalEstimateWorkspace["context"];
  constructionObject: ProfessionalEstimateWorkspace["constructionObject"];
  workQuantityList: ProfessionalEstimateWorkspace["workQuantityList"];
  itemCount: number;
}

export interface ProfessionalEstimateWorkspaceRepository {
  updateCalculationContext(
    organizationId: OrganizationId,
    calculationContextId: string,
    data: NormativeCalculationContext,
  ): Promise<boolean>;
  listProfessionalEstimates(
    organizationId: OrganizationId,
  ): Promise<ProfessionalEstimateSummary[]>;
  getProfessionalEstimate(
    organizationId: OrganizationId,
    calculationContextId: string,
  ): Promise<ProfessionalEstimateWorkspace | null>;
  createProfessionalEstimate(
    organizationId: OrganizationId,
    data: ValidatedProfessionalEstimateData,
  ): Promise<string>;
  createConstructionObject(
    organizationId: OrganizationId,
    data: ConstructionObjectData,
  ): Promise<string>;
  createWorkQuantityItem(
    organizationId: OrganizationId,
    calculationContextId: string,
    data: WorkQuantityItemData,
  ): Promise<WorkQuantityItem | null>;
  updateWorkQuantityItem(
    organizationId: OrganizationId,
    calculationContextId: string,
    itemId: string,
    data: WorkQuantityItemUpdate,
  ): Promise<WorkQuantityItem | null>;
}
