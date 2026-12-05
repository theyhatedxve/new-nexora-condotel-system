/caveman

## Feature Spec
- **Target Screen**: `Home Screen`
- **Feature Summary**: Add a "Current Meeting Assigned Publisher" preview section for tasks on the Home Screen, backed by existing assignment data.
- **Interaction & Navigation**:
  - **Trigger**: Tapping the Current Meeting Assigned Publisher preview on the Home Screen.
  - **Destination**: New `Assigned Publishers` screen (`read-only` view).
  - **Explicit Exclusion**: Do NOT route to `Settings -> Received Schedules` and do NOT alter its existing entry points.
- **Visual Constraints**:
  - Preserve existing brand color tokens — introduce zero new brand colors.
  - Ensure clear separation between the preview card and surrounding Home Screen sections, plus a clean empty state if no publisher is assigned.
- **Non-Goals / Scope Guardrails**:
  - Do NOT modify existing behavior, state, or navigation on Home Screen's existing sections or `Settings -> Received Schedules`.

---

## Execution Protocol
(Use Phases 1–3 and Output Rules from `feature_impl_v1.md` unchanged.)