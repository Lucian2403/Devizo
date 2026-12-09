import { Decimal, toDecimalString } from "./decimal";

/**
 * Preliminary output VAT estimate, not a tax return or a completed Form 9.
 * Legal basis: Fiscal Code 1163/1997 art. 96(a), standard rate in 2026.
 * The caller must independently verify the taxable amounts and price basis.
 */
export const VAT_2026_RATE = "20" as const;
export const VAT_COST_COLUMNS = [
  "constructionWorks",
  "installationWorks",
  "equipmentFurnitureInventory",
  "otherCosts",
] as const;
export type VatCostColumn = (typeof VAT_COST_COLUMNS)[number];
export type VatAmounts = Record<VatCostColumn, string>;

export class VatCalculationError extends Error {
  constructor(readonly code: string, message: string) {
    super(message);
    this.name = "VatCalculationError";
  }
}

function parseVatMoney(raw: string, name: string) {
  // No exponent, negative amount, implicit thousands separator or JS float.
  if (!/^\d{1,18}(?:[.,]\d{1,4})?$/.test(raw.trim())) {
    throw new VatCalculationError("invalid_amount",
      "Valoare invalidă pentru " + name + " (maximum 4 zecimale, fără semn negativ).");
  }
  return new Decimal(raw.trim().replace(",", "."));
}

export interface Vat2026Calculation {
  ratePercent: typeof VAT_2026_RATE;
  taxableBases: VatAmounts;
  totalTaxableBaseMdl: string;
  estimatedVatMdl: string;
}

/**
 * A taxable allocation may not exceed the matching live General Estimate
 * column (chapters 1-12 plus reserve). SDNC is intentionally absent.
 * Round only the aggregate result to bani, never intermediate components.
 */
export function calculateStandardVat2026(
  allocations: VatAmounts,
  available: VatAmounts,
): Vat2026Calculation {
  const normalized = {} as VatAmounts;
  let total = new Decimal(0);
  for (const key of VAT_COST_COLUMNS) {
    const amount = parseVatMoney(allocations[key], key);
    const ceiling = new Decimal(available[key]);
    if (!ceiling.isFinite() || ceiling.isNegative() || amount.gt(ceiling)) {
      throw new VatCalculationError("base_exceeds_source",
        "Baza TVA pentru " + key + " depășește suma disponibilă din deviz.");
    }
    normalized[key] = toDecimalString(amount);
    total = total.plus(amount);
  }
  return {
    ratePercent: VAT_2026_RATE,
    taxableBases: normalized,
    totalTaxableBaseMdl: toDecimalString(total),
    estimatedVatMdl: total.mul("0.20").toDecimalPlaces(2, Decimal.ROUND_HALF_UP).toFixed(2),
  };
}
