# Devizo — Development Efficiency Protocol

## Core Principles

- Prioritize product correctness, usability, security and maintainability over theoretical code perfection.
- Follow DRY, KISS, YAGNI and single-source-of-truth principles.
- Make the smallest complete change that satisfies the approved requirements.
- Preserve the existing architecture unless a demonstrated problem requires modification.
- Do not introduce speculative abstractions, unnecessary dependencies or competing implementations.
- Refactor only when it removes demonstrated duplication or a concrete defect, or is required by the current task. Do not schedule standalone refactoring without a demonstrable functional benefit.
- The product specification, commercial-vs-professional boundaries and Normative Intelligence guardrails in [Claude.md](../Claude.md) remain authoritative; this file adds the working protocol and does not replace them.

## Implementation

- Read only the documentation and source files relevant to the assigned task.
- Treat approved specifications and architectural decisions as authoritative.
- Reuse existing services, components, validation schemas and calculation engines.
- Do not redesign approved functionality without explicit authorization.
- Keep one implementation owner, one branch and one PR per task.
- Do not expand the task into unrelated refactoring.

## Professional and Regulatory Integrity

- Preserve the distinction between commercial quotations and professional construction estimates.
- Never invent normative references, resource consumption rates, prices, fiscal rules or calculation formulas.
- Use verified official sources for regulatory changes.
- Keep normative and fiscal rules versioned and traceable: each rule or price states its source, version, validity period and basis; never hard-code a rate or percentage.
- Preserve deterministic monetary calculations and established rounding rules.
- Keep one shared aggregation path for each total. Do not duplicate source records into totals, and invalidate dependent decisions (for example VAT) when their inputs change.
- AI never calculates, approves or invents monetary, normative or fiscal values.
- Never modify historical or approved documents retroactively.
- Never confuse mathematical validation with professional approval.
- Preserve human verification wherever professional judgment is required.
- Keep all user-facing Romanian terminology accurate and consistent.

## Verification

- Run targeted tests during implementation.
- Run the applicable regression suite before final acceptance.
- Do not repeatedly rerun successful checks unless subsequent changes invalidate their results.
- Use automated tests to verify deterministic behavior.
- Never weaken, disable or manipulate tests to obtain passing results.
- Retain temporary CI workflows until a permanent workflow demonstrably covers the same checks.
- Verify the latest commit and its existing CI results before re-running checks.
- Distinguish blocking defects from non-blocking technical debt.
- Do not require unrelated warnings to be eliminated before completing a task.

## Security and Data Safety

- Preserve organization (tenant) isolation, authorization checks and historical data integrity.
- Derive the organization from the authenticated session. Scope every query and mutation by it, never trust a client-supplied organization identifier, and keep RLS policies in step with schema changes.
- Never execute migrations against an unverified production database. Database commands (`db:migrate`, `db:policies`, `db:push`, seeds) fail closed through `infrastructure/db/safety.ts`; remote or production targets require `CONFIRM_DATABASE_OPERATION=<host>/<database>` with explicit owner authorization.
- Test database changes using isolated environments.
- Never execute destructive Git or database commands without explicit authorization.
- Never expose credentials, secrets or sensitive customer data.
- Evaluate security findings according to actual exposure, severity and exploitability.
- Never merge or deploy without owner approval.

## AI Resource Efficiency

- Avoid unnecessary repository-wide investigations.
- Do not repeatedly read unchanged documentation.
- Do not reproduce large source files or specifications in chat.
- Resolve routine implementation decisions independently.
- Avoid redundant reasoning, repeated audits and speculative investigations.
- Stop and report genuine blockers instead of entering repeated unsuccessful repair loops.
- Do not delegate work to additional agents without explicit approval.
- Select the model in proportion to the task: the default model for routine, well-specified work; a stronger model only for high-risk or ambiguous work (calculation kernels, fiscal/normative rules, migrations, tenant isolation, security review).
- Recommend escalation to a stronger model only when the complexity or risk justifies it.

## Execution Limits

- Implement exactly what is requested; nothing more.
- Do not perform repository-wide audits or exploratory investigations. Read only files directly relevant to the task.
- Do not revisit previously approved architectural decisions or introduce speculative improvements.
- Do not launch additional agents.
- Target a maximum of 20 minutes of active work. If the task cannot be completed within that budget, stop at a safe checkpoint and report the remaining work.
- Limit unsuccessful repair attempts to two per issue; if the issue persists, stop and report the blocker.
- Do not repeatedly execute successful tests unless later changes invalidate their results.
- Stop immediately once the acceptance criteria are satisfied.

## Reporting

Keep completion reports under 150 words unless a critical issue requires additional explanation.

Report only:

1. What was implemented.
2. Verification results.
3. Actual blockers and unresolved risks.
4. Required manual testing.
5. PR and commit references.
6. READY TO MERGE or NOT READY TO MERGE.

Keep detailed technical evidence in repository documentation.

Do not confuse extensive reporting with implementation quality.

## Definition of Done

A task is complete when the approved requirements are implemented, relevant tests pass, material risks are addressed, and the change is ready for owner acceptance.

Do not pursue unrelated improvements merely because they are technically possible.