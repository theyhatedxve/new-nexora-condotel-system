<!-- Prompt Version: v1.0 | Scope: Behavior-preserving code simplification & LOC reduction -->

## Target Spec (Swap this block per task)
- **Target Files / Modules**: `[FILE_PATH_1]`, `[FILE_PATH_2]`
- **Layer(s) Involved**: `[Frontend | Backend / Logic / Storage | Both]`
- **Known Bloat to Target**: `[OPTIONAL: e.g., redundant wrappers, unused helpers, duplicated state, speculative abstractions]`
- **Contracts & Behaviors to Preserve**:
  - External exports, function signatures, and route/component props: `[EXACT_CONTRACTS_OR_"All public exports"]`
  - Existing user-facing behavior and edge cases: `[LIST_CRITICAL_FLOWS_OR_"All existing behavior"]`
- **Hard Exclusions**:
  - Do NOT modify files outside `Target Files / Modules` (except updating direct imports if an internal-only file is deleted).
  - Do NOT add new dependencies, new abstraction layers, or unrelated feature changes.

---

## Execution Protocol

### Phase 1 — Deletion & Simplification Plan (No Edits Yet)
Apply `/karpathy-guidelines` as the primary authority.
- Inspect `Target Files / Modules` and list every concrete simplification in ≤ 8 bullets:
  - Dead code, unused exports/props/parameters, and unreachable branches
  - Single-use wrappers, pass-through helpers, and speculative abstractions
  - Redundant state, duplicate transformations, or overly verbose control flow
- Flag any risky deletion that could alter an edge case before touching code.

### Phase 2 — Surgical Reduction (Skill-Scoped by Layer)
Execute the Phase 1 plan under `/karpathy-guidelines` (minimum clean code required):
- **Data / Logic / Repository / API code** → Apply `/agency-backend-architect`:
  - Collapse unnecessary indirection and boilerplate while strictly preserving data integrity, persistence contracts, and error handling.
  - Do NOT introduce new architectural layers, factories, or "future-proofing" patterns.
- **UI / Components / Hooks / State code** → Apply `/agency-frontend-developer`:
  - Flatten redundant component wrappers, derive state instead of duplicating it, and keep render/hook logic direct and idiomatic.
  - Preserve existing visual output, accessibility, and navigation behavior.

#### Anti-Code-Golf Guardrails (Mandatory)
Reduce LOC by removing **unnecessary concepts and indirection**, NEVER by:
- Cramming logic into nested ternaries or unreadable one-liners
- Renaming descriptive identifiers into cryptic abbreviations
- Weakening TypeScript types (`any`, non-null `!`, type assertions)
- Removing real error handling, null guards, or edge-case checks

### Phase 3 — Behavior Preservation & Diff Verification
Before reporting completion, verify and report:
1. **LOC Delta**: Line count before → after per modified file (and net lines removed).
2. **Scope Check**: Confirm zero edits outside `Target Files / Modules`.
3. **Behavior Check**: Confirm all items in `Contracts & Behaviors to Preserve` remain intact.
4. **Static & Test Checks**: Run project typecheck, lint, and relevant tests (e.g., `npx tsc --noEmit`, `npx expo lint`, test suite) and report pass/fail.