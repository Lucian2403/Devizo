# PR #39 — Residual dependency risk register

Security audit date: **December 16, 2026**.
Source: the `pnpm audit --audit-level moderate` step in the isolated
PR39 December security verification workflow (Node.js 22, pnpm 9.12.0).
This file is an *assessment of source-level exposure*, not an assurance
that the application cannot be exploited.

**Reconciled JSON audit on `d3de192c`: 20 affected-version findings = 9 High + 11 Moderate; 0 Critical, across 19 advisory IDs.** `esbuild` has two findings under one advisory ID; this is not an undisclosed additional advisory.
The December 15 preliminary audit counted 9 High + 10 Moderate.
The latest JSON is authoritative for this register. The previous text-only table omitted the second affected `esbuild` version. Do not repeat the old count as if it were current.

## High — all 9 advisories

| Count | Package / path | Advisory and fixed version | Source-specific Devizo impact |
| --- | --- | --- | --- |
| 1 | `drizzle-orm@0.36.4` runtime | GHSA-gpj5-g38j-94v9, >=0.45.2 | The weakness is in SQL *identifier/alias* escaping when names are derived from untrusted input. Repo code search found **no direct `sql.identifier()` or `sql.raw()` usage**. Most query builders use static schema objects. This lowers apparent exploitability but does NOT certify the entire query graph, database permissions or dynamic aliases. Because Drizzle is in runtime DB access, **prioritize an isolated compatibility-tested ORM remediation**. |
| 2–4 | `brace-expansion` 1.x, 2.x, 5.x (advisory range also includes 4.x) via ExcelJS/archiver and ESLint toolchain | GHSA-qhr7-859c-m2p7; fixed 1.1.20 / 2.1.6 / 5.0.11 | Regex/recursive expansion DoS depends on attacker-controlled glob patterns. ExcelJS import does not intentionally expose glob parameters, and ESLint is development tooling; no proven public attacker path, but these packages remain vulnerable in the lockfile. |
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
| 1–2 | `esbuild@0.19.12` via `drizzle-kit`; `esbuild@0.18.20` direct and via `@esbuild-kit/core-utils` | GHSA-67mh-4wv8-2f99; advisory 1102341; fixed >=0.25.0 | Two affected-version findings under one advisory ID. Development/administrative tooling; never expose the esbuild dev server. No ordinary production route identified. |
| 3 | `uuid@8.3.2` via ExcelJS | GHSA-w5hq-g745-h8pq | Confirm whether affected buffer-writing API is invoked in ExcelJS; no direct use found in Devizo application code. |
| 4–6 | `brace-expansion` 1.x, 2.x, 5.x (advisory range also includes 4.x) | GHSA-q2hr-2g5m-vwhr | Glob DoS; mostly ExcelJS/archiver and lint tooling; no direct public glob API observed. |
| 7 | `postcss-selector-parser` via TailwindCSS | GHSA-rj75-hqrm-r3gf | CSS build/development toolchain, not identified in request processing. |
| 8 | `minimatch` via ESLint toolchain | GHSA-g3hv-75wg-m249 | Development tooling; avoid untrusted glob input in tooling. |
| 9 | `minimatch` via ESLint toolchain | GHSA-c859-jr93-m5j4 | Same underlying package chain; separate advisory. |
| 10 | `glob` via ExcelJS/archiver | GHSA-c6wh-w8c3-cv3g | Check archive operations, potentially reachable through XLSX processing if a transitive code path uses attacker-defined glob/ignore patterns. |
| 11 | `semver@6.3.1` via ESLint toolchain | GHSA-rfgr-cjwv-66j6; fixed >=6.3.2 | Development tooling; no direct public semver-expression evaluation identified. |

The full report was generated by `pnpm audit --json` in run 49839737376, job 153569815148, on `d3de192c`. `Object.values(report.advisories)` contains 19 records (9 High, 10 Moderate); summing `findings.length` by severity yields 9 High and 11 Moderate, matching metadata. Advisory 1102341 has two affected versions. The audit command exited 1 as expected; report and artifact upload succeeded.

- Run: https://github.com/Lucian2403/Devizo/actions/runs/49839737376
- Raw JSON ZIP: https://github.com/Lucian2403/Devizo/actions/runs/49839737376/artifacts/17018218489 (expires January 15, 2027)
- Artifact SHA-256: `bfd0100077065d1af6efd3eed855b2d2ec6bb4ba6f8a03b434dbca22d8cc9a82`

### Complete advisory-ID inventory from JSON

| ID | Severity | Package | Installed version(s) | Patched range | GHSA |
| --- | --- | --- | --- | --- | --- |
| 1102341 | moderate | `esbuild` | `0.19.12`, `0.18.20` | `>=0.25.0` | [GHSA-67mh-4wv8-2f99](https://github.com/advisories/GHSA-67mh-4wv8-2f99) |
| 1116251 | high | `drizzle-orm` | `0.36.4` | `>=0.45.2` | [GHSA-gpj5-g38j-94v9](https://github.com/advisories/GHSA-gpj5-g38j-94v9) |
| 1119441 | moderate | `uuid` | `8.3.2` | `>=11.1.1` | [GHSA-w5hq-g745-h8pq](https://github.com/advisories/GHSA-w5hq-g745-h8pq) |
| 1240100 | moderate | `brace-expansion` | `1.1.18` | `>=1.1.21` | [GHSA-q2hr-2g5m-vwhr](https://github.com/advisories/GHSA-q2hr-2g5m-vwhr) |
| 1240101 | moderate | `brace-expansion` | `2.1.4` | `>=2.1.7` | [GHSA-q2hr-2g5m-vwhr](https://github.com/advisories/GHSA-q2hr-2g5m-vwhr) |
| 1240103 | moderate | `brace-expansion` | `5.0.9` | `>=5.0.12` | [GHSA-q2hr-2g5m-vwhr](https://github.com/advisories/GHSA-q2hr-2g5m-vwhr) |
| 1240104 | high | `brace-expansion` | `1.1.18` | `>=1.1.20` | [GHSA-qhr7-859c-m2p7](https://github.com/advisories/GHSA-qhr7-859c-m2p7) |
| 1240105 | high | `brace-expansion` | `2.1.4` | `>=2.1.6` | [GHSA-qhr7-859c-m2p7](https://github.com/advisories/GHSA-qhr7-859c-m2p7) |
| 1240107 | high | `brace-expansion` | `5.0.9` | `>=5.0.11` | [GHSA-qhr7-859c-m2p7](https://github.com/advisories/GHSA-qhr7-859c-m2p7) |
| 1240108 | high | `brace-expansion` | `1.1.18` | `>=1.1.19` | [GHSA-6j4f-fj2g-mc7p](https://github.com/advisories/GHSA-6j4f-fj2g-mc7p) |
| 1240109 | high | `brace-expansion` | `2.1.4` | `>=2.1.5` | [GHSA-6j4f-fj2g-mc7p](https://github.com/advisories/GHSA-6j4f-fj2g-mc7p) |
| 1240111 | high | `brace-expansion` | `5.0.9` | `>=5.0.10` | [GHSA-6j4f-fj2g-mc7p](https://github.com/advisories/GHSA-6j4f-fj2g-mc7p) |
| 1243066 | high | `zod` | `3.25.76` | `>=4.6.6` | [GHSA-mrhx-c7xc-m3w5](https://github.com/advisories/GHSA-mrhx-c7xc-m3w5) |
| 1243379 | moderate | `postcss-selector-parser` | `6.1.4` | `>=6.1.5` | [GHSA-rj75-hqrm-r3gf](https://github.com/advisories/GHSA-rj75-hqrm-r3gf) |
| 1244623 | moderate | `minimatch` | `10.2.6` | `>=11.0.1` | [GHSA-g3hv-75wg-m249](https://github.com/advisories/GHSA-g3hv-75wg-m249) |
| 1251034 | moderate | `minimatch` | `10.2.6` | `>=11.0.8` | [GHSA-c859-jr93-m5j4](https://github.com/advisories/GHSA-c859-jr93-m5j4) |
| 1251594 | moderate | `glob` | `7.2.3` | `>=14.0.6` | [GHSA-c6wh-w8c3-cv3g](https://github.com/advisories/GHSA-c6wh-w8c3-cv3g) |
| 1252759 | high | `unzipper` | `0.10.14` | `>=0.12.5` | [GHSA-2756-j7rr-9464](https://github.com/advisories/GHSA-2756-j7rr-9464) |
| 1253089 | moderate | `semver` | `6.3.1` | `>=6.3.2` | [GHSA-rfgr-cjwv-66j6](https://github.com/advisories/GHSA-rfgr-cjwv-66j6) |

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
| Roadmap PR 1 (was PR #41) | Scope commercial terminology test correctly; permanent CI with lint/build/audit | Planned |
| Separate framework PR | Controlled Next.js 16.5.2 migration | Planned |

Do not merge PR #39 as an assertion that remaining dependency findings
are resolved or that deployed runtime has been verified.

## Closure review: lint baseline and temporary controls

CI run 49836216253 on `068ba6b4` used Node v22.23.5 and Next.js v15.5.31; lint exited 1. Three localized corrections preserve the JSX text and replace two redundant interfaces with equivalent aliases. Required lint no longer uses continue-on-error. The 15 warning locations from the baseline are unchanged in the original PR diff; whether the previous ESLint version emitted the exact same diagnostics is not established.

| File | Lines / rule | Count |
| --- | --- | --- |
| temporary-works-forms.tsx | 125, exhaustive-deps | 1 |
| winter-conditions-forms.tsx | 86, exhaustive-deps | 1 |
| app/(app)/quotes/actions.ts | 148, 149, 194, 195, no-unused-vars | 4 |
| calculation/temporary-works.ts | 167, no-unused-vars | 1 |
| transcription.provider.ts | 91, no-unused-vars | 1 |
| postcss.config.mjs | 2, no-anonymous-default-export | 1 |
| scripts/embed-catalog.ts | 26, no-unused-vars | 1 |
| scripts/test-quotes.ts | 379, 380, 381, 389, 390, no-unused-vars | 5 |

- Drizzle: retain static schema identifiers and parameterized values; do not accept user-supplied identifiers, aliases or raw SQL. Restrict DB privileges, verify tenant isolation and complete query-path review; no demonstrated unauthenticated injection path in reviewed code, not proof of safety.
- Zod: `saveDraft` authenticates and checks organization before parsing. Reject non-array and over 5,000 items before Zod element validation (same row ceiling as catalog import, provisional defensive limit); default Next server-action body limit remains in effect. Public sign-in/up schemas accept scalar strings, not arrays. Review all remaining collection validators (including AI and client-supplied records) before claiming mitigation is complete. Rate limiting and supported Zod upgrade remain open.
- ExcelJS/unzipper: `parseUpload` checks authenticated organization, extension and compressed size, then uses `workbook.xlsx.load`, not a direct filesystem extractor. The row limit is applied after parsing and does not bound decompressed size. Verify ExcelJS dependency execution paths and add bounded archive processing or disable untrusted XLSX intake at deployment until reviewed; prefer CSV for untrusted sources. No claim of full remediation.
- Permanent `postgres-integration.yml` covers frozen install, typecheck, professional/normative/UI and disposable DB tests only. It lacks lint, build, AI, quotes, PDF and audit. Keep the temporary workflow until equivalent permanent coverage is demonstrated. Only terminology may continue on error (PR #41).
- Production: no runtime evidence; CI is not hosting. Verify actual deployed SHA, Node and Next versions from hosting logs/runtime, plus Sharp compatibility.

## Manual checklist (pending, test environment only)

- Sign in/out; refresh and check protected pages and tenant isolation.
- Catalog: create/edit item; import valid CSV/XLSX and reject invalid file/rows; preview then confirm.
- Commercial quote: create, edit, calculate, save, send/freeze and create new version; reject oversize items without save.
- PDF: download frozen quote, compare metadata, totals, fonts, diacritics and filenames; check unauthenticated access denied.
- Local estimate: create, add resource/norm, set quantities, recalculate, reopen and compare totals.
- General Estimate: aggregate local/object estimates, verify temporary works, winter, reserve, SDNC, VAT and Form 9.
- Normative: browse/search sources, open evidence and check permissions and decision persistence.

CI evidence for `d3de192c`: run 49839737376 passed frozen install, runtime version report, typecheck, required lint (0 errors, 15 warnings), production build, professional/normative/UI/AI/quotes/PDF regressions and disposable DB tests. Terminology exited 1 (known exception); required audit exited 1 (20 findings). Permanent integration run 49839755911 passed. The documentation-only follow-up must have its own CI evidence; no dependency or runtime source changes are made in it. Manual tests and production runtime evidence remain pending. Do not mark ready or merge automatically.

Upstream ExcelJS 4.4.0 source verifies that `workbook.xlsx.load()` calls `JSZip.loadAsync`, not `unzipper.Extract` or `Open.directory`; the separate streaming workbook reader uses `unzipper.Parse`. This narrows the specific Zip Slip reachability for the current import action. It does not address decompression resource exhaustion. References: https://github.com/exceljs/exceljs/blob/v4.4.0/lib/xlsx/xlsx.js#L238-L259 and https://github.com/exceljs/exceljs/blob/v4.4.0/lib/stream/xlsx/workbook-reader.js#L73-L77.

## Pragmatic PR #39 merge policy (December 16, 2026)

The audit remains enabled and its complete JSON is archived on every PR39 run.
`docs/security/pr39-reviewed-audit.json` lists only the 19 reviewed advisory IDs,
their severity, package and affected versions. CI **fails** for new IDs, new affected
versions, changed severity/package, inconsistent counts or any Critical.
Known residual findings are visible in CI but are not automatic merge blockers.
This is a temporary PR39-specific exception, **not** a claim that the dependencies
are fixed and not a permanent policy to ignore vulnerabilities.

Risk decisions:
- Drizzle ORM (runtime, High): no `sql.identifier()` / `sql.raw()` call found
  in repository search. Current query code uses static schema identifiers;
  keep tenant scoping and parameterization. No observed user-controlled
  identifier entry point. Reevaluate if dynamic SQL identifiers are introduced.
- Zod (runtime, High): before `safeParse`, quote saving rejects non-arrays and
  collections above 5,000 items; access requires an authenticated organization.
  Next Server Actions retain default body limits. The Zod dependency remains
  vulnerable; this is a targeted mitigation for the identified quote entry point.
- unzipper (High): ExcelJS `workbook.xlsx.load()` follows JSZip memory processing,
  not unzipper filesystem extraction, so the reported Zip Slip path is not
  observed in the current import action. XLSX decompression exhaustion is a
  **separate, unresolved operational risk**: limit intake to authenticated,
  trusted users and enforce hosting memory/request controls until bounded
  archive parsing is implemented. The current 10 MB compressed limit does not
  cap expanded bytes. If untrusted or self-service XLSX uploads are enabled
  without resource isolation, resolve that exposure **before deployment**.
- The remaining brace-expansion, minimatch, glob, uuid, esbuild, PostCSS
  selector-parser and semver findings have no demonstrated public exploit
  path in the reviewed Devizo usage. Continue tracking them without forcing
  major-version overrides in this security patch.
- Fifteen ESLint warnings are documented and are **not merge blockers**.
  Only the pre-existing terminology test remains intentionally nonblocking
  for PR #41.

Before merge: verify the final commit's required lint, build, domain/UI/PDF
regressions, PostgreSQL tests and the audit-baseline gate. Execute seven
manual smoke checks (auth, catalog XLSX/CSV, quote, PDF, local estimate,
general estimate, Normative). Verify hosting Node/Next/deployed SHA before
**production rollout**, not by assuming GitHub Actions reflects Production.

## Product Owner acceptance (head `9f40b46`)

CI on `9f40b46`: PR39 verification (install, typecheck, lint, build, regressions,
disposable DB, audit-baseline gate) and permanent PostgreSQL integration both
**success**; PR is mergeable, no conflicts. No merge-blocking defect found. The
only non-passing step is the known terminology test (`continue-on-error`,
roadmap PR 1). The temporary workflow stays until the permanent one covers the
same checks ([roadmap](../roadmap.md)).

| Risk | Class | Condition |
| --- | --- | --- |
| Next.js December advisories | Fixed (15.5.31) | Deployed version unverified; check before rollout. |
| Drizzle, Zod | Accepted, mitigated | No dynamic identifiers; quote input bounded. Re-review on change. |
| ExcelJS/unzipper decompression exhaustion | **Open, deployment-gating** | Resolve before enabling untrusted/self-service XLSX; prefer CSV. |
| Other transitive findings (brace-expansion, minimatch, glob, uuid, esbuild, PostCSS, semver) | Accepted, non-blocking | No demonstrated reachable path; baseline gate fails on new IDs. |
| 15 ESLint warnings | Accepted, non-blocking | Unchanged baseline. |
| Production exposure, Node/Sharp | Unverified, deployment-gating | Owner checks hosting; no deployment here. |
| Rate limiting, Next 16 upgrade | Deferred | Outside Phase 1. |

### Manual acceptance (test environment, two organizations A and B)

1. Open `/sign-in`, click **Autentificare**. Reload `/catalog`: still signed in. Click **Ieși**, open `/catalog`: redirected to sign-in. Sign in as B: A's catalog, customers and projects are not visible.
2. **Catalog** → open `/catalog/import`. Upload a valid CSV, **Continuă**, map columns, **Validează**: preview shows counts. Click **Importă**: items appear in **Catalog**. Repeat with a .txt file and a CSV with an empty price: both rejected, nothing imported.
3. **Proiecte** → open a project → open a draft quote. Change a quantity, click **Salvează modificările**, reload: values and totals persist.
4. On a quote version page click **Creează versiune nouă**, then **Descarcă PDF**: totals, diacritics and filename match; the previous version is unchanged. Open the PDF URL signed out: access denied.
5. **Devize** → **Deviz profesional nou**: create a local estimate, add a norm/resource, set quantities, save, reopen: totals identical.
6. **Devize** → **Devize generale** → open a 2026 MDL deviz → click **Verifică completitudinea devizului**, then back and **Deschide Formularul nr. 9**: state remains NEAPROBAT; changing an included estimate invalidates the reserve/VAT until reconfirmed.
7. **Normative**: search a source, open its evidence, confirm B cannot see A's decisions.

