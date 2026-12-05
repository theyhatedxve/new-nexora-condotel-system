import test from "node:test";
import assert from "node:assert/strict";
import { isPendingChangeRequest, pendingChangeResponse, changeLabel } from "../utils/changeRequests.js";

const request = {
  id: "request-1", status: "PENDING", operation: "pricing.update",
  requestedByUserId: "admin-1", createdAt: "2026-12-05T00:00:00.000Z",
};

test("only HTTP 202 with an acknowledged pending request enters the approval path", () => {
  assert.equal(pendingChangeResponse({ status: 202, data: { data: request } }), request);
  assert.equal(pendingChangeResponse({ status: 200, data: { data: request } }), null);
  assert.equal(pendingChangeResponse({ status: 201, data: { data: { id: "room-1" } } }), null);
  assert.throws(() => pendingChangeResponse({ status: 202, data: { data: { id: "room-1" } } }), /could not be confirmed/);
});

test("ordinary room readiness results are not pending approval requests", () => {
  assert.equal(isPendingChangeRequest({ id: "room-1", status: "READY" }), false);
  assert.equal(isPendingChangeRequest({ ...request, status: "APPROVED" }), false);
  assert.equal(isPendingChangeRequest(request), true);
});

test("operation and field labels use readable words", () => {
  assert.equal(changeLabel("room-type.update"), "Room type update");
  assert.equal(changeLabel("includedOccupancy"), "Included occupancy");
});
