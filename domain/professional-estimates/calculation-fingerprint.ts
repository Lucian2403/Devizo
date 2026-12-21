import { createHash } from "node:crypto";

/**
 * Deterministic fingerprint of a local estimate's calculation result: every
 * component amount, decision and applied rule with its source. Names, notes
 * and other presentation metadata are not part of the result, so cosmetic
 * edits do not change it.
 */
export function fingerprintCalculation(result: unknown): string {
  return createHash("sha256").update(JSON.stringify(result)).digest("hex");
}
