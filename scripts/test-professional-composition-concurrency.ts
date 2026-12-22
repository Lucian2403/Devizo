import assert from "node:assert/strict";
import { config } from "dotenv";
import postgres from "postgres";

config({ path: ".env.local" });

// Runs after test-normative-database.ts on the same disposable database.
async function main() {
  const url = process.env.DATABASE_TEST_URL;
  assert.ok(url, "Set DATABASE_TEST_URL to the migrated disposable PostgreSQL 16 database.");
  assert.equal(process.env.CONFIRM_DISPOSABLE_DATABASE, "yes", "Disposable database confirmation is required.");
  assert.notEqual(url, process.env.DATABASE_URL, "Do not use the application's database.");
  const { assertDatabaseTargetAuthorized } = await import("../infrastructure/db/safety");
  assertDatabaseTargetAuthorized(url, "composition concurrency test");

  // The repositories bind to DATABASE_URL at import time: point them at the test database.
  process.env.DATABASE_URL = url;
  process.env.NEXT_PUBLIC_SITE_URL ??= "http://localhost:4000";
  process.env.NEXT_PUBLIC_SUPABASE_URL ??= "https://example.supabase.co";
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??= "sb_publishable_test_placeholder";
  process.env.SUPABASE_SECRET_KEY ??= "sb_secret_test_placeholder";
  const { DrizzleProfessionalObjectEstimateRepository } = await import(
    "../infrastructure/db/repositories/professionalObjectEstimate.repository"
  );
  const { DrizzleProfessionalGeneralEstimateRepository } = await import(
    "../infrastructure/db/repositories/professionalGeneralEstimate.repository"
  );
  const { DuplicateLocalEstimateError, CrossProjectAssociationError } = await import(
    "../infrastructure/db/repositories/professionalLocalEstimateGuard"
  );
  const { DrizzleProfessionalEstimateWorkspaceRepository } = await import(
    "../infrastructure/db/repositories/professionalEstimateWorkspace.repository"
  );
  const { ConstructionObjectAccessError } = await import(
    "../domain/professional-estimates/professional-estimate-workspace.repository"
  );
  const workspaces = new DrizzleProfessionalEstimateWorkspaceRepository();
  const objects = new DrizzleProfessionalObjectEstimateRepository();
  const generals = new DrizzleProfessionalGeneralEstimateRepository();
  const admin = postgres(url, { max: 1 });

  try {
    const [seed] = await admin`
      SELECT organization_id AS org, id AS object_id FROM public.construction_objects LIMIT 1`;
    assert.ok(seed, "Run test-normative-database.ts first: it leaves the legacy organization fixture.");
    const org = seed.org as string;
    const objectId = seed.object_id as string;
    const [list] = await admin`
      INSERT INTO public.work_quantity_lists (organization_id, construction_object_id, name)
      VALUES (${org}, ${objectId}, 'Composition concurrency list') RETURNING id`;

    async function context(name: string): Promise<string> {
      const [row] = await admin`
        INSERT INTO public.calculation_contexts
          (organization_id, construction_object_id, work_quantity_list_id, name, valuation_date, currency)
        VALUES (${org}, ${objectId}, ${list!.id}, ${name}, '2026-06-15', 'MDL') RETURNING id`;
      return row!.id as string;
    }
    const objectEstimate = (name: string) => objects.create(org, {
      constructionObjectId: objectId, name, valuationDate: "2026-06-15", currency: "MDL",
    });
    const generalEstimate = (name: string) => generals.create(org, {
      name, valuationDate: "2026-06-15", currency: "MDL",
    });
    const entryId = async (table: "professional_object_estimate_entries" | "professional_general_estimate_entries", key: string, parent: string, child: string) => {
      const [row] = table === "professional_object_estimate_entries"
        ? await admin`SELECT id FROM public.professional_object_estimate_entries WHERE object_estimate_id = ${parent} AND calculation_context_id = ${child}`
        : await admin`SELECT id FROM public.professional_general_estimate_entries WHERE general_estimate_id = ${parent} AND object_estimate_id = ${child}`;
      assert.ok(row, key);
      return row.id as string;
    };
    const outcome = async (operation: () => Promise<unknown>) => {
      try { await operation(); return "ok"; } catch (error) {
        assert.ok(error instanceof DuplicateLocalEstimateError, `unexpected failure: ${String(error)}`);
        return "duplicate";
      }
    };
    const summary = (results: string[]) => [...results].sort().join(",");

    // 1. Concurrent general-estimate additions that would share a local estimate.
    for (let round = 0; round < 8; round += 1) {
      const shared = await context(`shared ${round}`);
      const first = await objectEstimate(`first ${round}`);
      const second = await objectEstimate(`second ${round}`);
      assert.equal(await objects.addEntry(org, first, shared, "construction_works"), true);
      assert.equal(await objects.addEntry(org, second, shared, "construction_works"), true);
      const general = await generalEstimate(`general add ${round}`);
      const results = await Promise.all([
        outcome(() => generals.addEntry(org, general, first, 2)),
        outcome(() => generals.addEntry(org, general, second, 3)),
      ]);
      assert.equal(summary(results), "duplicate,ok", `concurrent general additions, round ${round}`);
      const [count] = await admin`
        SELECT count(*)::int AS n FROM public.professional_general_estimate_entries
        WHERE general_estimate_id = ${general}`;
      assert.equal(count!.n, 1);
    }

    // 2. Concurrent object-estimate additions into two object estimates of one general estimate.
    for (let round = 0; round < 8; round += 1) {
      const first = await objectEstimate(`obj first ${round}`);
      const second = await objectEstimate(`obj second ${round}`);
      const general = await generalEstimate(`general obj ${round}`);
      assert.equal(await generals.addEntry(org, general, first, 2), true);
      assert.equal(await generals.addEntry(org, general, second, 3), true);
      const shared = await context(`late shared ${round}`);
      const results = await Promise.all([
        outcome(() => objects.addEntry(org, first, shared, "construction_works")),
        outcome(() => objects.addEntry(org, second, shared, "construction_works")),
      ]);
      assert.equal(summary(results), "duplicate,ok", `concurrent object additions, round ${round}`);
    }

    // 3. Concurrent object-estimate addition racing a general-estimate addition.
    for (let round = 0; round < 8; round += 1) {
      const shared = await context(`cross ${round}`);
      const holder = await objectEstimate(`holder ${round}`);
      const adder = await objectEstimate(`adder ${round}`);
      assert.equal(await objects.addEntry(org, holder, shared, "construction_works"), true);
      const other = await context(`cross other ${round}`);
      assert.equal(await objects.addEntry(org, adder, other, "construction_works"), true);
      const general = await generalEstimate(`general cross ${round}`);
      assert.equal(await generals.addEntry(org, general, adder, 2), true);
      const results = await Promise.all([
        outcome(() => generals.addEntry(org, general, holder, 3)),
        outcome(() => objects.addEntry(org, adder, shared, "construction_works")),
      ]);
      assert.equal(summary(results), "duplicate,ok", `cross-path race, round ${round}`);
    }

    // 4. Concurrent re-inclusion of excluded entries.
    for (let round = 0; round < 8; round += 1) {
      const shared = await context(`toggle ${round}`);
      const first = await objectEstimate(`toggle first ${round}`);
      const second = await objectEstimate(`toggle second ${round}`);
      await objects.addEntry(org, first, shared, "construction_works");
      await objects.addEntry(org, second, shared, "construction_works");
      const general = await generalEstimate(`general toggle ${round}`);
      await generals.addEntry(org, general, first, 2);
      const firstEntry = await entryId("professional_general_estimate_entries", "first", general, first);
      await generals.updateEntry(org, general, firstEntry, { included: false });
      await generals.addEntry(org, general, second, 3);
      const secondEntry = await entryId("professional_general_estimate_entries", "second", general, second);
      assert.equal(await generals.updateEntry(org, general, secondEntry, { included: false }), true);
      const results = await Promise.all([
        outcome(() => generals.updateEntry(org, general, firstEntry, { included: true })),
        outcome(() => generals.updateEntry(org, general, secondEntry, { included: true })),
      ]);
      assert.equal(summary(results), "duplicate,ok", `concurrent re-inclusion, round ${round}`);
    }

    // 5. Object-entry re-inclusion is rejected; unrelated updates are not blocked.
    {
      const shared = await context("object toggle shared");
      const first = await objectEstimate("object toggle first");
      const second = await objectEstimate("object toggle second");
      await objects.addEntry(org, first, shared, "construction_works");
      await objects.addEntry(org, second, shared, "construction_works");
      const secondEntry = await entryId("professional_object_estimate_entries", "second", second, shared);
      await objects.updateEntry(org, second, secondEntry, { included: false });
      const general = await generalEstimate("general object toggle");
      await generals.addEntry(org, general, first, 2);
      await generals.addEntry(org, general, second, 3);
      assert.equal(
        await outcome(() => objects.updateEntry(org, second, secondEntry, { included: true })),
        "duplicate",
      );
      assert.equal(
        await objects.updateEntry(org, second, secondEntry, { costCategory: "installation_works" }),
        true,
        "cost category changes cannot introduce a duplicate",
      );
    }

    // 6. Existing conflicting data is preserved, still visible, and not rewritten.
    {
      const shared = await context("legacy conflict");
      const first = await objectEstimate("legacy first");
      const second = await objectEstimate("legacy second");
      await objects.addEntry(org, first, shared, "construction_works");
      const general = await generalEstimate("general legacy");
      await generals.addEntry(org, general, first, 2);
      await generals.addEntry(org, general, second, 3);
      // Written outside the guarded paths, as data created before the guard existed.
      await admin`
        INSERT INTO public.professional_object_estimate_entries
          (organization_id, object_estimate_id, calculation_context_id, position_number, cost_category)
        VALUES (${org}, ${second}, ${shared}, 1, 'construction_works')`;
      const secondGeneralEntry = await entryId("professional_general_estimate_entries", "second", general, second);
      assert.equal(
        await generals.updateEntry(org, general, secondGeneralEntry, { included: true }),
        true,
        "re-saving an already included conflicting entry is not blocked and not rewritten",
      );
      assert.equal(
        await generals.updateEntry(org, general, secondGeneralEntry, { chapterNumber: 4 }),
        true,
        "unrelated edits stay possible",
      );
      const rows = await admin`
        SELECT included FROM public.professional_general_estimate_entries WHERE general_estimate_id = ${general}`;
      assert.equal(rows.length, 2, "conflicting entries are not deleted");
      assert.ok(rows.every((row) => row.included === true), "conflicting entries are not excluded");
      const [conflict] = await admin`
        SELECT count(*)::int AS n
        FROM public.professional_object_estimate_entries a
        JOIN public.professional_object_estimate_entries b
          ON b.calculation_context_id = a.calculation_context_id AND b.object_estimate_id <> a.object_estimate_id
        WHERE a.object_estimate_id = ${first}`;
      assert.equal(conflict!.n, 1, "the conflict remains detectable");
    }
    // 7. Project workflow: relationships, source eligibility and organization isolation.
    {
      const [otherSeed] = await admin`
        SELECT DISTINCT organization_id AS org FROM public.construction_objects
        WHERE organization_id <> ${org} LIMIT 1`;
      assert.ok(otherSeed, "The legacy fixture provides a second organization.");
      const otherOrg = otherSeed.org as string;
      const project = async (owner: string, name: string) => {
        const [row] = await admin`
          INSERT INTO public.projects (organization_id, name) VALUES (${owner}, ${name}) RETURNING id`;
        return row!.id as string;
      };
      const projectA = await project(org, "Workflow project A");
      const projectB = await project(org, "Workflow project B");
      const foreignProject = await project(otherOrg, "Foreign project");
      const countObjects = async () => {
        const [row] = await admin`SELECT count(*)::int AS n FROM public.construction_objects`;
        return row!.n as number;
      };
      const localEstimate = (name: string, existing: { constructionObjectId: string; projectId: string }) =>
        workspaces.createProfessionalEstimate(org, {
          name, listName: `${name} list`, valuationDate: "2026-06-15", currency: "MDL", ...existing,
        });

      // Two construction objects inside one project, linked explicitly.
      const objectA1 = await workspaces.createConstructionObject(org, { projectId: projectA, name: "Workflow A1" });
      const objectA2 = await workspaces.createConstructionObject(org, { projectId: projectA, name: "Workflow A2" });
      const objectB1 = await workspaces.createConstructionObject(org, { projectId: projectB, name: "Workflow B1" });
      const linked = await admin`
        SELECT id FROM public.construction_objects WHERE project_id = ${projectA} AND organization_id = ${org}`;
      assert.equal(linked.length, 2);

      // Several local estimates on one existing object create no new object.
      const objectsBefore = await countObjects();
      const first = await localEstimate("Local 1", { constructionObjectId: objectA1, projectId: projectA });
      const second = await localEstimate("Local 2", { constructionObjectId: objectA1, projectId: projectA });
      assert.equal(await countObjects(), objectsBefore, "selecting an existing object does not create one");
      const contexts = await admin`
        SELECT id FROM public.calculation_contexts WHERE construction_object_id = ${objectA1}`;
      assert.deepEqual(contexts.map((row) => row.id).sort(), [first, second].sort());
      const third = await localEstimate("Local 3", { constructionObjectId: objectA2, projectId: projectA });
      assert.ok((await workspaces.getProfessionalEstimate(org, third))?.constructionObject.projectId === projectA);

      // Refused: another project, another organization, unknown ids. Nothing is created.
      const refused = async (operation: () => Promise<unknown>, label: string) => {
        const before = await countObjects();
        await assert.rejects(operation, ConstructionObjectAccessError, label);
        assert.equal(await countObjects(), before, `${label}: nothing is created`);
      };
      await refused(() => localEstimate("Wrong project", { constructionObjectId: objectA1, projectId: projectB }), "object of another project");
      await refused(() => workspaces.createProfessionalEstimate(otherOrg, {
        name: "Foreign", listName: "Foreign list", valuationDate: "2026-06-15", currency: "MDL",
        constructionObjectId: objectA1,
      }), "object of another organization");
      await refused(() => workspaces.createConstructionObject(otherOrg, { projectId: projectA, name: "Cross-tenant" }), "project of another organization");
      await refused(() => workspaces.createConstructionObject(org, { projectId: foreignProject, name: "Foreign project" }), "foreign project");
      assert.equal(await workspaces.getProfessionalEstimate(otherOrg, first), null, "local estimates are tenant-scoped");

      // Object estimates are bound to their own organization and object.
      const estimateA1 = await objects.create(org, {
        constructionObjectId: objectA1, name: "Object estimate A1", valuationDate: "2026-06-15", currency: "MDL",
      });
      const estimateA2 = await objects.create(org, {
        constructionObjectId: objectA2, name: "Object estimate A2", valuationDate: "2026-06-15", currency: "MDL",
      });
      const estimateB1 = await objects.create(org, {
        constructionObjectId: objectB1, name: "Object estimate B1", valuationDate: "2026-06-15", currency: "MDL",
      });
      const estimateLegacy = await objectEstimate("Object estimate legacy");
      await assert.rejects(
        () => objects.create(otherOrg, {
          constructionObjectId: objectA1, name: "Cross-tenant", valuationDate: "2026-06-15", currency: "MDL",
        }),
        /foreign key/i,
        "an object estimate cannot reference an object of another organization",
      );
      assert.equal(await objects.addEntry(org, estimateA1, first, "construction_works"), true);
      assert.equal(await objects.addEntry(org, estimateA1, second, "installation_works"), true);
      assert.equal(await objects.addEntry(org, estimateA2, third, "construction_works"), true);

      // A general estimate groups object estimates of one project only.
      const general = await generalEstimate("Workflow general");
      assert.equal(await generals.addEntry(org, general, estimateA1, 2), true);
      assert.equal(await generals.addEntry(org, general, estimateA2, 3), true);
      for (const [estimate, label] of [[estimateB1, "another project"], [estimateLegacy, "an unassigned legacy object"]] as const) {
        await assert.rejects(() => generals.addEntry(org, general, estimate, 4), CrossProjectAssociationError, label);
      }
      const [entries] = await admin`
        SELECT count(*)::int AS n FROM public.professional_general_estimate_entries WHERE general_estimate_id = ${general}`;
      assert.equal(entries!.n, 2, "rejected cross-project associations are not persisted");

      // Concurrent attempts to mix projects into an empty general estimate: exactly one project wins.
      for (let round = 0; round < 6; round += 1) {
        const mixed = await generalEstimate(`Workflow mixed ${round}`);
        const results = await Promise.all([
          (async () => { try { await generals.addEntry(org, mixed, estimateA1, 2); return "ok"; } catch (error) { assert.ok(error instanceof CrossProjectAssociationError); return "cross"; } })(),
          (async () => { try { await generals.addEntry(org, mixed, estimateB1, 3); return "ok"; } catch (error) { assert.ok(error instanceof CrossProjectAssociationError); return "cross"; } })(),
        ]);
        assert.equal(summary(results), "cross,ok", `concurrent mixed-project additions, round ${round}`);
      }

      // Another organization can neither see nor extend this general estimate.
      assert.equal(await generals.get(otherOrg, general), null);
      assert.equal(await generals.addEntry(otherOrg, general, estimateA1, 5), false);
      const foreignGeneral = await generals.create(otherOrg, {
        name: "Foreign general", valuationDate: "2026-06-15", currency: "MDL",
      });
      await assert.rejects(
        () => generals.addEntry(otherOrg, foreignGeneral, estimateA1, 2),
        /foreign key/i,
        "an object estimate of another organization cannot be composed",
      );
    }
    console.log("Professional composition concurrency checks passed.");
  } finally {
    await admin.end();
  }
}

void main()
  .then(() => process.exit(0))
  .catch((error: unknown) => {
    if (error instanceof Error) console.error(`${error.name}: ${error.message}`);
    else console.error("Composition concurrency test failed.");
    process.exit(1);
  });
