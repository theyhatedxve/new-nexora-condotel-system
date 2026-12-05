import api from "../../../shared/services/api.js";

function requestPath(id) {
  return `/change-requests/${encodeURIComponent(id)}`;
}

export async function listChangeRequests(page, signal) {
  const response = await api.get("/change-requests", {
    signal, params: { page, limit: 20 },
  });
  const data = response.data?.data;
  if (!Array.isArray(data?.items) || !Number.isInteger(data.totalPages)) {
    throw new Error("Change requests could not be read.");
  }
  return data;
}

export async function readChangeRequest(id, signal) {
  const response = await api.get(requestPath(id), { signal });
  const data = response.data?.data;
  if (data?.id !== id || !data.requested || typeof data.requested !== "object") {
    throw new Error("The change request could not be read.");
  }
  return data;
}

export async function readChangeRequestImage(id, signal) {
  const response = await api.get(`${requestPath(id)}/image`, {
    signal, responseType: "blob",
  });
  if (!(response.data instanceof Blob) || response.data.type !== "image/webp") {
    throw new Error("The requested image could not be read.");
  }
  return response.data;
}

export async function reviewChangeRequest(id, action) {
  if (!["approve", "reject"].includes(action)) throw new Error("Invalid review action.");
  const response = await api.post(`${requestPath(id)}/${action}`);
  const data = response.data?.data;
  if (data?.id !== id || data.status !== (action === "approve" ? "APPROVED" : "REJECTED")) {
    throw new Error("The review result could not be confirmed. Reload the request before trying again.");
  }
  return data;
}
