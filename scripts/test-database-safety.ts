import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { assertDatabaseTargetAuthorized as authorize } from "../infrastructure/db/safety";

const local = "postgresql://u:p@127.0.0.1:5432/devizo_ci";
const remote = "postgresql://u:p@db.example.supabase.co:5432/postgres";
const target = "db.example.supabase.co/postgres";

// Allowed: verifiable local, non-production targets.
assert.doesNotThrow(() => authorize(local, "t", {}));
assert.doesNotThrow(() => authorize("postgres://u:p@localhost/dev", "t", { NODE_ENV: "development" }));
assert.doesNotThrow(() => authorize("postgres://u:p@[::1]:5432/dev", "t", {}));

// Rejected: missing, malformed, wrong protocol, no database.
assert.throws(() => authorize(undefined, "t", {}), /not set/);
assert.throws(() => authorize("", "t", {}), /not set/);
assert.throws(() => authorize("not a url", "t", {}), /cannot be verified/);
assert.throws(() => authorize("mysql://u:p@127.0.0.1/db", "t", {}), /cannot be verified/);
assert.throws(() => authorize("postgresql://u:p@127.0.0.1:5432", "t", {}), /cannot be verified/);

// Rejected: remote targets without explicit, exact authorization.
assert.throws(() => authorize(remote, "t", {}), /refused/);
assert.throws(() => authorize(remote, "t", { CONFIRM_DATABASE_OPERATION: "yes" }), /refused/);
assert.throws(() => authorize(remote, "t", { CONFIRM_DATABASE_OPERATION: "other/postgres" }), /refused/);
assert.throws(() => authorize(remote, "t", { CONFIRM_DISPOSABLE_DATABASE: "yes" }), /refused/);

// Rejected: look-alike hosts are not loopback.
assert.throws(() => authorize("postgres://u:p@127.0.0.1.evil.example/db", "t", {}), /refused/);
assert.throws(() => authorize("postgres://u:p@localhost.evil.example/db", "t", {}), /refused/);

// Production environments need authorization even for loopback.
for (const key of ["NODE_ENV", "DEVIZO_ENV", "VERCEL_ENV"]) {
  assert.throws(() => authorize(local, "t", { [key]: "production" }), /refused/);
}
assert.doesNotThrow(() =>
  authorize(local, "t", { NODE_ENV: "production", CONFIRM_DATABASE_OPERATION: "127.0.0.1/devizo_ci" }),
);

// Explicit authorization naming the exact target is accepted.
assert.doesNotThrow(() => authorize(remote, "t", { CONFIRM_DATABASE_OPERATION: target }));

// The real commands refuse before opening any connection.
for (const script of ["migrate.ts", "applyPolicies.ts", "seed.ts", "seed-quotes.ts", "assert-target.ts"]) {
  const run = spawnSync(process.execPath, ["--import", "tsx", `infrastructure/db/${script}`], {
    env: { ...process.env, DATABASE_URL: remote, CONFIRM_DATABASE_OPERATION: "" },
    encoding: "utf8",
    timeout: 60_000,
  });
  assert.notEqual(run.status, 0, `${script} must refuse an unauthorized remote target`);
  assert.match(`${run.stdout}${run.stderr}`, /refused/, `${script} must explain the refusal`);
}

console.log("Database target safety checks passed.");
