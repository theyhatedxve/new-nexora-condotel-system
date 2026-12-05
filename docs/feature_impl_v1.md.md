<!-- Prompt Version: v1.0 | Scope: Single UI feature + routing -->
/caveman

## Feature Spec (Swap this block per feature)
- **Target Screen**: `[EXISTING_SCREEN_NAME / FILE_PATH]`
- **Feature Summary**: `[1-2 SENTENCE DESCRIPTION OF WHAT TO ADD AND WHAT DATA IT DISPLAYS]`
- **Interaction & Navigation**:
  - **Trigger**: `[WHAT USER TAPS / CLICKS, e.g., preview card on Home Screen]`
  - **Destination**: `[NEW OR EXISTING SCREEN NAME / ROUTE PATH]` (`[read-only | interactive]`)
  - **Explicit Exclusion**: Do NOT route to `[SCREEN/ROUTE TO AVOID]` and do NOT alter its existing entry points.
- **Visual Constraints**:
  - Preserve existing brand color tokens (`[THEME_FILE_OR_TOKEN_SOURCE]`) — introduce zero new brand colors.
  - `[OPTIONAL: SPECIFIC LAYOUT / DENSITY / EMPTY-STATE REQUIREMENT]`
- **Non-Goals / Scope Guardrails**:
  - Do NOT modify existing behavior, state, or navigation on `[EXISTING_SCREENS_OR_FEATURES_TO_PROTECT]`.
  - `[OPTIONAL: ADDITIONAL OUT-OF-SCOPE ITEMS]`

---

## Execution Protocol

### Phase 1 — Design Spec (Visual Hierarchy First, No Code Yet)
Apply `/agency-ui-designer` and `/impeccable`.
- Define visual hierarchy for the new UI block and destination screen using 3 concrete levers only: typography scale/weight, spacing/grouping, and surface/elevation contrast.
- Add character through layout rhythm, iconography, or subtle structural accents—strictly within existing brand color tokens.
- Keep the design spec to ≤ 8 bullet points. Do not invent new design-system abstractions.

### Phase 2 — Surgical Implementation
Apply `/agency-frontend-developer` and `/karpathy-guidelines`.
- Implement the Phase 1 spec with the minimum clean code required.
- Reuse existing components, hooks, types, and theme tokens before creating anything new.
- Strictly forbid speculative logic, unused props, premature abstractions, and unrelated refactors.
- Keep all code changes scoped strictly to the files required by `## Feature Spec`.

### Phase 3 — Regression & Quality Verification
Before reporting completion, verify and report pass/fail for each item:
1. **New flow**: Trigger on `[EXISTING_SCREEN_NAME]` navigates to `[DESTINATION]` with expected `[read-only | interactive]` state.
2. **Routing exclusion**: `[SCREEN/ROUTE TO AVOID]` is untouched and still reachable via its original entry point.
3. **Existing features intact**: Confirm no unintended diffs or behavior regressions on `[EXISTING_SCREENS_OR_FEATURES_TO_PROTECT]`.
4. **Static checks**: Run project typecheck and lint (e.g., `npx tsc --noEmit` and `npx expo lint`) and confirm zero new errors.

## Output Rules
- Keep prose terse (`/caveman`), but never truncate code, file paths, or Phase 3 verification results.