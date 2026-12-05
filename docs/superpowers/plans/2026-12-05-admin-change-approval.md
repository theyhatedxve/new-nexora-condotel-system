# Admin configuration approval implementation plan

**Goal:** Hold Admin configuration changes until an active Super Admin approves them.

**Approval:** Owner approved the recommended configuration-only scope with `Yes, EggPie` on December 5, 2026. Daily operations, account management, Manager permissions, and Super Admin direct edits retain their existing behavior.

**Architecture:** Persist explicit configuration operations, submitted input, and a baseline snapshot in a new additive ChangeRequest table. Existing mutation controllers submit Admin requests; approval dispatches to existing business services in one inventory-protected transaction with the decision and audit entry. No HTTP replay, workflow engine, new dependency, or permission expansion.

**Scope:** Room type creation/update, physical room creation/metadata updates, rental pricing, amenity creation/update/link/unlink, and room image upload/update/removal. Housekeeping status, blocks, reservations, payments, users, and settings remain outside scope.

## Tasks

- [x] Add persisted requests and an additive SQLite migration; leave application of migrations and Prisma generation to the owner.
- [x] Allow the existing configuration services to participate in the approval transaction without changing direct-save semantics.
- [x] Add authenticated submission/list/detail/approve/reject endpoints, role and active-account checks, input validation, stale-record checks, and atomic decision/audit writes.
- [x] Keep image bytes private while pending; do not delete live files before approval commits.
- [x] Reuse existing frontend forms and review patterns; distinguish a queued result from a saved entity, and add a role-aware Change Requests page.
- [x] Prepare regression checks for direct API bypass, rejection, stale approval, double approval, rollback, Manager/Super Admin direct behavior, and pending images. Do not execute tests/builds/apps under owner-run instructions.
- [x] Review changes, document owner commands, and clearly report source-only verification.

Owner setup and verification remain pending. See [ADMIN_CHANGE_APPROVAL.md](../../md/ADMIN_CHANGE_APPROVAL.md) for exact commands and browser acceptance steps.

## Acceptance conditions

Admin submission does not change live records. Only an active Super Admin can decide a pending request. Approval revalidates the original Admin and current business invariants, rejects stale records, and commits the change and final request state together. Duplicate decisions cannot apply an operation twice. Admin can see only their own requests. Rejection does not change live data. Existing role restrictions and daily operations remain intact.

## Verification ownership

Frontend Developer owns frontend source. Primary agent owns backend, schema, migration, and documentation. Owner runs Prisma generation/migration, isolated tests, lint/builds, and browser acceptance. No development database, .env, generated client, commit, deployment, or Obsidian note is changed by this task.
