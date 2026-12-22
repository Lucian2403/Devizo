import { sql } from "drizzle-orm";
import type { Database } from "@/infrastructure/db";

type Transaction = Parameters<Parameters<Database["transaction"]>[0]>[0];

export class DuplicateLocalEstimateError extends Error {
  constructor() {
    super(
      "Același deviz local ar fi inclus de două ori în devizul general, " +
        "prin devize pe obiect diferite.",
    );
    this.name = "DuplicateLocalEstimateError";
  }
}

/**
 * Serializes every mutation that can change which local estimates a general
 * estimate includes. Transaction-scoped: released on commit or rollback. Take
 * it before any row lock so all paths acquire locks in the same order.
 */
export async function lockProfessionalComposition(
  tx: Transaction,
  organizationId: string,
): Promise<void> {
  await tx.execute(
    sql`select pg_advisory_xact_lock(hashtextextended(${`professional-composition:${organizationId}`}, 0))`,
  );
}

/** Including `objectEstimateId` in the general estimate must not repeat a local estimate. */
export async function assertObjectEstimateIncludable(
  tx: Transaction,
  organizationId: string,
  generalEstimateId: string,
  objectEstimateId: string,
  ignoredGeneralEntryId: string | null,
): Promise<void> {
  const conflicts = await tx.execute(sql`
    select 1
    from professional_object_estimate_entries candidate
    join professional_object_estimate_entries shared
      on shared.organization_id = candidate.organization_id
     and shared.calculation_context_id = candidate.calculation_context_id
     and shared.object_estimate_id <> candidate.object_estimate_id
     and shared.included
    join professional_general_estimate_entries linked
      on linked.organization_id = candidate.organization_id
     and linked.general_estimate_id = ${generalEstimateId}::uuid
     and linked.object_estimate_id = shared.object_estimate_id
     and linked.included
    where candidate.organization_id = ${organizationId}::uuid
      and candidate.object_estimate_id = ${objectEstimateId}::uuid
      and candidate.included
      and (${ignoredGeneralEntryId}::uuid is null or linked.id <> ${ignoredGeneralEntryId}::uuid)
    limit 1`);
  if (conflicts.length > 0) throw new DuplicateLocalEstimateError();
}

/** Including a local estimate in `objectEstimateId` must not repeat it in any general estimate using that object estimate. */
export async function assertLocalEstimateIncludable(
  tx: Transaction,
  organizationId: string,
  objectEstimateId: string,
  calculationContextId: string,
): Promise<void> {
  const conflicts = await tx.execute(sql`
    select 1
    from professional_general_estimate_entries mine
    join professional_general_estimate_entries other
      on other.organization_id = mine.organization_id
     and other.general_estimate_id = mine.general_estimate_id
     and other.object_estimate_id <> mine.object_estimate_id
     and other.included
    join professional_object_estimate_entries shared
      on shared.organization_id = other.organization_id
     and shared.object_estimate_id = other.object_estimate_id
     and shared.calculation_context_id = ${calculationContextId}::uuid
     and shared.included
    where mine.organization_id = ${organizationId}::uuid
      and mine.object_estimate_id = ${objectEstimateId}::uuid
      and mine.included
    limit 1`);
  if (conflicts.length > 0) throw new DuplicateLocalEstimateError();
}
