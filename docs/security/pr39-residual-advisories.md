# PR #39 — Residual dependency risk register

Security audit date: **December 16, 2026**.
Source: the `pnpm audit --audit-level moderate` step in the isolated
PR39 December security verification workflow (Node.js 22, pnpm 9.12.0).
This file is an *assessment of source-level exposure*, not an assurance
that the application cannot be exploited.

**Current verified count: 20 advisories = 9 High + 11 Moderate; 0 Critical.**
The December 15 preliminary audit counted 9 High + 10 Moderate.
The count changed when the full audit was rerun on the new lockfile;
`semver` is now an additional Moderate finding.
Do not repeat the old count as if it were still current.

## High — all 9 advisories

| Count | Package / path | Advisory and fixed version | Source-specific Devizo impact |
| --- | --- | --- | --- |
| 1 | `drizzle-orm@0.36.4` runtime | GHSA-gpj5-g38j-94v9, >=0.45.2 | The weakness is in SQL *identifier/alias* escaping when names are derived from untrusted input. Repo code search found **no direct `sql.identifier()` or `sql.raw()` usage**. Most query builders use static schema objects. This lowers apparent exploitability but does NOT certify the entire query graph, database permissions or dynamic aliases. Because Drizzle is in runtime DB access, **prioritize an isolated compatibility-tested ORM remediation**. |
| 2–4 | `brace-expansion` 1.x, 2.x, 4.x via ExcelJS/archiver and ESLint toolchain | GHSA-qhr7-859c-m2p7; fixed 1.1.20 / 2.1.6 / 5.0.11 | Regex/recursive expansion DoS depends on attacker-controlled glob patterns. ExcelJS import does not intentionally expose glob parameters, and ESLint is development tooling; no proven public attacker path, but these packages remain vulnerable in the lockfile. |
| 5–7 | Same `brace-expansion` branches | GHSA-6j4f-fj2g-mc7p; fixed 1.1.19 / 2.1.5 / 5.0.10 | Same broad reachability assessment. Multiple alerts on the same installed branches are not nine independent root causes. |
| 8 | `zod@3.25.76` runtime | GHSA-mrhx-c7xc-m3w5; fixed >=4.6.6 | `schemas/domain/quoteVersion.ts` has **`items: z.array(quoteItemSchema)` with no `.max()`**, fed by a parsed JSON form field in `app/(app)/quotes/actions.ts`. Other AI-extraction arrays are length-bounded. This is a concrete validation entry point for oversized collections, subject to Next Server Action request-body limits. **Keep as potentially applicable** until payload-size guards/array bounds and a supported Zod migration are regression-tested. |
| 9 | `unzipper@0.10.14` via `exceljs@4.4.0` | GHSA-2756-j7rr-9464; fixed >=0.12.5 | A user can upload a <=10 MB XLSX in `app/(app)/catalog/import/actions.ts`, which passes bytes to `workbook.xlsx.load(buffer)`. The specific Zip Slip advisory concerns filesystem extraction via `Extract` or `Open.directory`; **Devizo has no direct unzipper extraction call**. This limits the currently observed arbitrary-file-write path, but ExcelJS dependency behavior and compressed XLSX payload safety still need an isolated review. |

Source pages:
- https://github.com/advisories/GHSA-gpj5-g38j-94v9
- https://github.com/advisories/GHSA-mrhx-c7xc-m3w5
- https://github.com/advisories/GHSA-2756-j7rr-9464
- https://github.com/advisories/GHSA-qhr7-859c-m2p7
- https://github.com/advisories/GHSA-6j4f-fj2g-mc7p

## Moderate — all 11 advisories

| Count | Dependency / origin | Advisory | Preliminary exposure |
| --- | --- | --- | --- |
| 1 | `esbuild@0.19.12` via `drizzle-kit` | GHSA-67mh-4wv8-2f99 | Primarily development/administrative tool. Concern is exposed dev-server request access, not ordinary production web routes. |
| 2 | `uuid@8.3.2` via ExcelJS | GHSA-w5hq-g745-h8pq | Confirm whether affected buffer-writing API is invoked in ExcelJS; no direct use found in Devizo application code. |
| 3–5 | `brace-expansion` 1.x, 2.x, 4.x | GHSA-q2hr-2g5m-vwhr | Glob DoS; mostly ExcelJS/archiver and lint tooling; no direct public glob API observed. |
| 6 | `postcss-selector-parser` via TailwindCSS | GHSA-rj75-hqrm-r3gf | CSS build/development toolchain, not identified in request processing. |
| 7 | `minimatch` via ESLint toolchain | GHSA-g3hv-75wg-m249 | Development tooling; avoid untrusted glob input in tooling. |
| 8 | `minimatch` via ESLint toolchain | GHSA-c859-jr93-m5j4 | Same underlying package chain; separate advisory. |
| 9 | `glob` via ExcelJS/archiver | GHSA-c6wh-w8c3-cv3g | Check archive operations, potentially reachable through XLSX processing if a transitive code path uses attacker-defined glob/ignore patterns. |
| 10 | `semver@6.x` via ESLint toolchain | ReDoS advisory reported by pnpm | Development tooling; no direct public semver-expression evaluation identified. |
| 11 | Another Moderate finding is **not** independently listed by pnpm? | — | **Reconcile against the latest report before final sign-off**; listed rows above count 10 (1+1+3+1+1+1+1+1=10). |

The package audit reports **11 Moderate** in total. The table is intentionally
not a claim of complete identification without the raw JSON audit output;
extract an archived JSON/SARIF report before signing off this register.
No remediation is silently suppressed.

## Node.js runtime and Sharp

`sharp@0.35.6` requires **Node.js >=20.9.0**:
https://sharp.pixelplumbing.com/install/

The GitHub Actions build uses **Node.js 22** and passes dependency
installation/build checks. This proves only the CI environment.
The repository contains **no `engines.node` pin, `.nvmrc`,
`Dockerfile` or deployment config** establishing the production runtime.
**Production Node version: NOT VERIFIED.**

Required release gate: inspect the real hosting provider's runtime/build
configuration and a deployed-runtime version report without revealing
secrets; ensure Node >=20.9.0, preferably supported Node 22 LTS. Validate
that the deployed image has a compatible `sharp` native binary.

## Temporary PostgreSQL workflow failure — confirmed

Workflow **49583747580**, `pnpm test:normative:db`, failed with
`AssertionError: Do not use the application's database.` The temporary
workflow configured `DATABASE_URL` *equal to* `DATABASE_TEST_URL`.
`scripts/test-normative-database.ts` intentionally rejects that condition
**before running migrations or mutating data**. The guard worked as intended.
The regular CI run **49584162240** used a disposable PostgreSQL 16
fixture and passed. The current extended workflow also configures the two
URLs differently and tests a disposable instance. This was a temporary
test-harness configuration error, not a DB migration failure.

## Production exposure and deployment

The repository has no explicit deployed endpoint or production Node
configuration. Public GitHub source code and local screenshots do not
establish whether a vulnerable Next.js instance was publicly exposed,
or whether any attack occurred.

If publicly exposed, promptly deploy a tested artifact with
`next@15.5.31` (or later official patch), after manual smoke checks.
Review deployed SHA/version, internet exposure dates, provider alerts,
process restarts, spikes, `/_next/image` requests with unusual image
payloads, streaming-handler HEAD requests, redirect chains through Server
Actions, and unauthorized or abnormal access. Review any credential
exposure only with supporting indicators; rotate credentials according
to documented incident response and owner authorization. **This PR does
not perform a deployment, log investigation or credential rotation.**

## Controlled Next.js 16 upgrade — separate work

The supported, December-patched stable target is **Next.js 16.5.2**.
After PR #39, schedule a separate compatibility PR, without product
features or numerical changes:

1. Check production Node >=20.9, choose supported Node LTS.
2. Upgrade compatible Next/React/React DOM/@types and ESLint packages
   with a freshly generated pnpm lockfile; no canary.
3. Verify Supabase sessions, `middleware.ts` -> `proxy.ts`, App Router
   server actions, Next 16's async request APIs and Turbopack defaults.
4. Retain the existing separately bundled PDF renderer unless a
   measured incompatibility requires a minimal change. Compare PDF
   output and immutable quote snapshots.
5. Run all regression tests and disposable DB suite; fix the known
   terminology-test scope defect in PR #41, not this PR.
6. Validate with browser smoke tests for auth, local/object/general
   devizes, Form 9, commercial quote versioning and PDF export.
7. Do not merge without CI, manual tests and a rollback/deployment plan.

Official Next 16 migration reference:
https://nextjs.org/docs/app/guides/upgrading/version-16

## Remaining action ownership

| Owner | Action | Status |
| --- | --- | --- |
| PR #39 | Framework December patch + lockfile, full regression rerun | In progress |
| Hosting owner | Inspect actual production Node/version/exposure and redeploy if public | Not verified |
| Security follow-up | Isolated Drizzle and Zod hardening; ExcelJS/unzipper review | Open |
| PR #41 | Scope commercial terminology test correctly; include full CI/lint baseline | Planned |
| Separate framework PR | Controlled Next.js 16.5.2 migration | Planned |

Do not merge PR #39 as an assertion that remaining dependency findings
are resolved or that deployed runtime has been verified.
