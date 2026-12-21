# Roadmap — Phase 1 (remaining work)

Phase 1 completes the professional estimate workflow on top of the merged
foundation (through PR #39). Remaining work is consolidated into four PRs, one
owner and one branch each. Scope per PR follows the protocol in
[copilot-instructions.md](../.github/copilot-instructions.md): smallest complete
change, no speculative abstraction, no unrelated refactoring.

| # | PR | Scope | Done when |
| --- | --- | --- | --- |
| 1 | Database Safety + Permanent CI | Move every check of `pr39-december-security-verification.yml` into the permanent workflow: lint, build, AI, quotes, PDF, audit-baseline gate. Scope the terminology test to commercial text (former PR #41) and make it blocking. Keep the disposable-database guard and RLS/tenant-isolation tests in the permanent suite. | Permanent CI covers every temporary check; only then delete the temporary workflow. |
| 2 | Calculation Integrity | One shared aggregation path for local, object and general totals. Prevent the same source being counted twice. Invalidate VAT (and dependent) decisions when their inputs change. | Deterministic tests prove single counting, stable totals and VAT invalidation. |
| 3 | Project, construction object and local estimate workflow | Project → construction object → local estimate flow in the UI. A project does not imply a construction object. | A user creates the chain from the UI and reopens it with identical totals. |
| 4 | Versioned fiscal rules and professional governance | Fiscal rules (VAT, SDNC, non-deductible VAT) as versioned, source-traceable records with validity. Saved professional approvals and frozen versions. Rules come from verified official sources only. | Historical calculations stay reproducible after a rule change; approvals are explicit human actions. |

## Removed

Standalone refactoring tasks with no demonstrable functional benefit are no
longer scheduled. Refactor only inside the PR that needs it.

## Outside Phase 1

- Controlled Next.js 16.5.2 upgrade: separate compatibility PR, see
  [pr39-residual-advisories.md](security/pr39-residual-advisories.md).
- Hosting verification of deployed SHA, Node and Next versions before any
  production rollout.
- ExcelJS bounded archive parsing and Zod/Drizzle upgrades: tracked in the PR #39
  risk register.
