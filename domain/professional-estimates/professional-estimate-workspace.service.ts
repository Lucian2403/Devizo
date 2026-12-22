import {
  isSupportedCurrency,
  type OrganizationId,
} from "@/domain/shared/types";
import { DecimalParseError, parseDecimal } from "./calculation/decimal";
import { isWorkspaceUuid } from "./workspace-identifiers";
import { ESTIMATE_PERSPECTIVES, PROFESSIONAL_WORK_KINDS } from "./calculation";
import type {
  ProfessionalEstimateData,
  ProfessionalEstimateSummary,
  ProfessionalEstimateWorkspace,
  ConstructionObjectData,
  ProfessionalEstimateWorkspaceRepository,
  ValidatedProfessionalEstimateData,
  WorkQuantityItem,
  WorkQuantityItemData,
  WorkQuantityItemUpdate,
} from "./professional-estimate-workspace.repository";

export class ProfessionalEstimateValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ProfessionalEstimateValidationError";
  }
}

export class ProfessionalEstimateNotFoundError extends Error {
  constructor() {
    super("Devizul profesional nu a fost găsit.");
    this.name = "ProfessionalEstimateNotFoundError";
  }
}

function requiredText(value: string, label: string): string {
  const normalized = value.trim();
  if (!normalized) {
    throw new ProfessionalEstimateValidationError(`${label} este obligatoriu.`);
  }
  return normalized;
}

function optionalText(value: string | undefined): string | undefined {
  const normalized = value?.trim();
  return normalized || undefined;
}

function validateDate(value: string, label: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw new ProfessionalEstimateValidationError(`${label} nu este validă.`);
  }
  const date = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) {
    throw new ProfessionalEstimateValidationError(`${label} nu este validă.`);
  }
  return value;
}

function validateQuantity(value: string): string {
  if (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(value.trim())) {
    throw new ProfessionalEstimateValidationError(
      "Cantitatea trebuie să fie un număr zecimal valid.",
    );
  }

  let parsed: ReturnType<typeof parseDecimal>;
  try {
    parsed = parseDecimal(value.trim(), "quantity");
  } catch (error) {
    if (error instanceof DecimalParseError) {
      throw new ProfessionalEstimateValidationError(
        "Cantitatea trebuie să fie un număr zecimal valid.",
      );
    }
    throw error;
  }
  if (!parsed.isFinite() || parsed.lte(0)) {
    throw new ProfessionalEstimateValidationError(
      "Cantitatea trebuie să fie mai mare decât zero.",
    );
  }
  const [integerPart = "", fractionalPart = ""] = value
    .trim()
    .replace(/^[+-]/, "")
    .split(".");
  const significantIntegerPart =
    integerPart.replace(/^0+(?=\d)/, "") || "0";
  const significantFractionalPart = fractionalPart.replace(/0+$/, "");
  if (
    significantIntegerPart.length > 12 ||
    significantFractionalPart.length > 6
  ) {
    throw new ProfessionalEstimateValidationError(
      "Cantitatea poate avea maximum 12 cifre întregi și 6 zecimale.",
    );
  }
  return value.trim();
}

function validatePositionNumber(value: number): number {
  if (!Number.isSafeInteger(value) || value <= 0) {
    throw new ProfessionalEstimateValidationError(
      "Numărul poziției trebuie să fie un număr întreg mai mare decât zero.",
    );
  }
  return value;
}

function validatedNewItem(data: WorkQuantityItemData): WorkQuantityItemData {
  return {
    positionNumber: validatePositionNumber(data.positionNumber),
    code: optionalText(data.code),
    description: requiredText(data.description, "Denumirea lucrării"),
    unit: requiredText(data.unit, "Unitatea de măsură"),
    quantity: validateQuantity(data.quantity),
    notes: optionalText(data.notes),
  };
}

function validatedItemUpdate(data: WorkQuantityItemUpdate): WorkQuantityItemUpdate {
  return {
    code: optionalText(data.code),
    description: requiredText(data.description, "Denumirea lucrării"),
    unit: requiredText(data.unit, "Unitatea de măsură"),
    quantity: validateQuantity(data.quantity),
    notes: optionalText(data.notes),
  };
}

export class ProfessionalEstimateWorkspaceService {
  constructor(
    private readonly repository: ProfessionalEstimateWorkspaceRepository,
  ) {}

  async updateCalculationContext(
    organizationId: OrganizationId,
    calculationContextId: string,
    data: { estimatePerspective: string; workKind: string },
  ): Promise<void> {
    if (!isWorkspaceUuid(calculationContextId)) {
      throw new ProfessionalEstimateNotFoundError();
    }
    const estimatePerspective = ESTIMATE_PERSPECTIVES.find(
      (value) => value === data.estimatePerspective,
    );
    const workKind = PROFESSIONAL_WORK_KINDS.find(
      (value) => value === data.workKind,
    );
    if (!estimatePerspective || !workKind) {
      throw new ProfessionalEstimateValidationError(
        "Selectați perspectiva devizului și tipul lucrărilor.",
      );
    }
    const updated = await this.repository.updateCalculationContext(
      organizationId, calculationContextId, { estimatePerspective, workKind },
    );
    if (!updated) throw new ProfessionalEstimateNotFoundError();
  }

  listProfessionalEstimates(
    organizationId: OrganizationId,
  ): Promise<ProfessionalEstimateSummary[]> {
    return this.repository.listProfessionalEstimates(organizationId);
  }

  async getProfessionalEstimate(
    organizationId: OrganizationId,
    calculationContextId: string,
  ): Promise<ProfessionalEstimateWorkspace> {
    if (!isWorkspaceUuid(calculationContextId)) {
      throw new ProfessionalEstimateNotFoundError();
    }
    const workspace = await this.repository.getProfessionalEstimate(
      organizationId,
      calculationContextId,
    );
    if (!workspace) throw new ProfessionalEstimateNotFoundError();
    return workspace;
  }

  createProfessionalEstimate(
    organizationId: OrganizationId,
    data: ProfessionalEstimateData,
  ): Promise<string> {
    const name = requiredText(data.name, "Denumirea devizului");
    const existingObjectId = optionalText(data.constructionObjectId);
    const projectId = optionalText(data.projectId);
    if (existingObjectId && !isWorkspaceUuid(existingObjectId)) {
      throw new ProfessionalEstimateValidationError("Selectați un obiect de construcție valid.");
    }
    if (projectId && !isWorkspaceUuid(projectId)) {
      throw new ProfessionalEstimateValidationError("Selectați un proiect valid.");
    }
    // Selecting an existing object never creates one, so its name is not needed.
    const objectName = existingObjectId
      ? undefined
      : requiredText(data.objectName ?? "", "Denumirea obiectului");
    const listName = requiredText(data.listName, "Denumirea listei de cantități");
    const valuationDate = validateDate(data.valuationDate, "Data evaluării");
    if (!isSupportedCurrency(data.currency)) {
      throw new ProfessionalEstimateValidationError("Moneda selectată nu este acceptată.");
    }
    const sourceDate = data.sourceDate
      ? validateDate(data.sourceDate, "Data sursei")
      : undefined;

    const validatedData: ValidatedProfessionalEstimateData = {
      name,
      objectName,
      constructionObjectId: existingObjectId,
      projectId,
      listName,
      valuationDate,
      currency: data.currency,
      objectCode: existingObjectId ? undefined : optionalText(data.objectCode),
      objectAddress: existingObjectId ? undefined : optionalText(data.objectAddress),
      objectDescription: existingObjectId ? undefined : optionalText(data.objectDescription),
      sourceReference: optionalText(data.sourceReference),
      sourceDate,
    };
    return this.repository.createProfessionalEstimate(
      organizationId,
      validatedData,
    );
  }

  createConstructionObject(
    organizationId: OrganizationId,
    data: ConstructionObjectData,
  ): Promise<string> {
    if (!isWorkspaceUuid(data.projectId)) {
      throw new ProfessionalEstimateValidationError("Selectați un proiect valid.");
    }
    return this.repository.createConstructionObject(organizationId, {
      projectId: data.projectId,
      name: requiredText(data.name, "Denumirea obiectului"),
      code: optionalText(data.code),
      address: optionalText(data.address),
      description: optionalText(data.description),
    });
  }

  async createWorkQuantityItem(
    organizationId: OrganizationId,
    calculationContextId: string,
    data: WorkQuantityItemData,
  ): Promise<WorkQuantityItem> {
    if (!isWorkspaceUuid(calculationContextId)) {
      throw new ProfessionalEstimateNotFoundError();
    }
    const created = await this.repository.createWorkQuantityItem(
      organizationId,
      calculationContextId,
      validatedNewItem(data),
    );
    if (!created) throw new ProfessionalEstimateNotFoundError();
    return created;
  }

  async updateWorkQuantityItem(
    organizationId: OrganizationId,
    calculationContextId: string,
    itemId: string,
    data: WorkQuantityItemUpdate,
  ): Promise<WorkQuantityItem> {
    if (!isWorkspaceUuid(calculationContextId) || !isWorkspaceUuid(itemId)) {
      throw new ProfessionalEstimateNotFoundError();
    }
    const updated = await this.repository.updateWorkQuantityItem(
      organizationId,
      calculationContextId,
      itemId,
      validatedItemUpdate(data),
    );
    if (!updated) throw new ProfessionalEstimateNotFoundError();
    return updated;
  }
}
