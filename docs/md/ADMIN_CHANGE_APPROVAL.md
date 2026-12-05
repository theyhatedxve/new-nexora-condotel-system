# Admin configuration approval

Status: source implemented under the owner's December 5, 2026 EggPie approval. Runtime verification, generated Prisma client, database migration, and browser acceptance are pending owner execution.

## Behavior

Admin changes to room types, base/rental rates, physical room definitions, amenities/associations, and room images now create pending requests. Existing mutation URLs return HTTP 202 with a pending request instead of a saved entity. No live configuration changes until an active Super Admin approves.

The Change Requests page shows Admins their own requests and Super Admins all requests. Details compare the submitted baseline, current configuration, and proposed input. Pending uploaded images use an authenticated preview and have no public gallery record. Super Admin may approve or reject once.

Approval rechecks both accounts, current configuration, and existing business rules in the same inventory-protected transaction as the live change, final request state, and audit entry. Stale requests and invalid changes remain pending; reject them and submit a corrected request. A request does not reserve inventory or freeze configuration. A requester whose account is disabled, no longer Admin, or requires a password change cannot have a request approved until eligible again; Super Admin can still reject it.

Manager and Super Admin direct edits retain their existing permission and save behavior. Housekeeping readiness, emergency blocks, reservations/check-in/out, payments, account management, settings, and Guest Website behavior are outside this feature. No additional editing screens were introduced for amenities/images; the existing APIs submit their requests and the shared queue reviews them.

Requests and their decisions persist in the additive ChangeRequest table. No secrets or uploaded bytes are stored in audit details. At most 50 requests per Admin may remain pending; identical ordinary pending submissions are rejected to avoid accidental duplicates. Different uploaded files are separate requests. File cleanup runs after committed rejection/removal; cleanup failures are logged for recovery and do not undo a committed decision.

## Files and ownership

- `backend/src/change-requests/`: operation validation, scoped queuing interceptor, snapshots, requests, explicit approval dispatch, API, and isolated HTTP regressions.
- Existing room/type/pricing/amenity/image mutation controllers: opt in to the Admin queue. Existing services accept the approval transaction and retain their business validations.
- `backend/prisma/schema.prisma` and migration `20261205000000_admin_configuration_approval`: additive request persistence and user relations.
- `frontend/admin-web/src/features/change-requests/`: list/detail/review and private image preview. Existing room/type/pricing forms distinguish pending submission from immediate save.

## Owner setup and verification

Stop the backend and take a consistent database backup using the project's existing procedure. From `D:\Web-JSX\NEXORA\backend`, regenerate the client and apply the additive migration to the intended backed-up database:

```powershell
npx prisma generate
npx prisma migrate deploy
```

These commands were prepared, not executed by the assistant. Do not reset the database. The new application requires the migration before it can serve requests.

From the same backend folder, run the focused isolated checks, then lint and build:

```powershell
npm test -- src/change-requests/change-requests.http.spec.ts src/rooms/rooms.authorization.spec.ts src/amenities/amenities.authorization.spec.ts src/room-images/room-images.authorization.spec.ts src/rooms/rooms.spec.ts src/room-types/room-types.spec.ts src/room-types/rental-pricing.spec.ts src/amenities/amenities.spec.ts src/room-images/room-images.spec.ts
npm run lint
npm run build
```

The new HTTP suite uses `createIsolatedTestDatabase()` and synthetic identities/files; it never targets the development database. It exercises production role guards, interceptors, request services, business services, and real database transactions. It prepares checks for direct API queuing, scoped visibility, rejection, stale records, requester eligibility, audit-failure rollback, input validation, rental rates, protected reservations, unchanged housekeeping, and private image publication/removal.

From `D:\Web-JSX\NEXORA\frontend\admin-web`:

```powershell
node --test src/features/change-requests/tests/changeRequests.test.js
npm run lint
npm run build
```

After restarting the backend and Admin Website, verify with separate Admin and Super Admin sessions:

1. Submit a room/type/rate edit as Admin. Check the live record is unchanged and the request appears as Pending.
2. Review the current/proposed values as Super Admin; approve, then verify the live result and Approved history.
3. Reject another request and verify the live record is unchanged. Verify another Admin cannot see it.
4. Change a target directly as Super Admin, then verify approval of its old pending request fails without overwriting it.
5. Verify Manager/Super Admin direct saves and daily housekeeping/check-in/payment operations retain their existing behavior.
6. Verify private pending-image previews and approved/rejected image behavior through the API if needed; no new image editor was added.
7. At desktop and mobile widths, verify table scrolling, keyboard focus, readable statuses, image preview, loading/empty/error states, and repeated-click protection.

No tests, lint, builds, migration, Prisma generation, app execution, or visual acceptance were run by the assistant. Source review and `git diff --check` are the only completed checks. The Frontend Developer implemented the interface; a separate Code Reviewer reported no important or critical source findings.

## Rollback

Stop staff writes before reverting application code. Keep the additive request table and migration history. An older app saves Admin changes immediately and therefore bypasses this policy: resolve pending requests or obtain an owner-approved fallback before reopening it to Admin users. Do not drop request history or restore an older database over subsequent financial/booking writes. No destructive down migration is supplied.
