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

export class CrossProjectAssociationError extends Error {
  constructor() {
    super("Devizul pe obiect aparține altui proiect decât devizul general.");
    this.name = "CrossProjectAssociationError";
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

/** A general estimate groups object estimates of one project; legacy objects without a project group together. */
export async function assertSameProject(
  tx: Transaction,
  organizationId: string,
  generalEstimateId: string,
  objectEstimateId: string,
): Promise<void> {
  const conflicts = await tx.execute(sql`
    select 1
    from professional_object_estimates candidate
    join construction_objects candidate_object
      on candidate_object.id = candidate.construction_object_id
     and candidate_object.organization_id = candidate.organization_id
    join professional_general_estimate_entries linked
      on linked.organization_id = candidate.organization_id
     and linked.general_estimate_id = ${generalEstimateId}::uuid
    join professional_object_estimates existing
      on existing.id = linked.object_estimate_id
     and existing.organization_id = linked.organization_id
    join construction_objects existing_object
      on existing_object.id = existing.construction_object_id
     and existing_object.organization_id = existing.organization_id
    where candidate.organization_id = ${organizationId}::uuid
      and candidate.id = ${objectEstimateId}::uuid
      and existing_object.project_id is distinct from candidate_object.project_id
    limit 1`);
  if (conflicts.length > 0) throw new CrossProjectAssociationError();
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
