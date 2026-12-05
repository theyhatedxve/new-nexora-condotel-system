export function isPendingChangeRequest(value) {
  return Boolean(
    value && typeof value.id === "string" && value.id &&
    value.status === "PENDING" && typeof value.operation === "string" &&
    typeof value.requestedByUserId === "string" &&
    typeof value.createdAt === "string",
  );
}

export function pendingChangeResponse(response) {
  if (response.status !== 202) return null;
  const request = response.data?.data;
  if (!isPendingChangeRequest(request)) {
    throw new Error("The approval request could not be confirmed. Check Change Requests before submitting again.");
  }
  return request;
}

export function changeLabel(value) {
  return String(value).replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/[_.-]/g, " ").toLowerCase()
    .replace(/^./, (letter) => letter.toUpperCase());
}
