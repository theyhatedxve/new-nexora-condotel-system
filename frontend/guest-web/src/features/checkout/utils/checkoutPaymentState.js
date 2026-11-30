function reservationIsClosed(summary) {
  return ["CANCELLED", "EXPIRED", "CHECKED_IN", "CHECKED_OUT"].includes(
    summary.reservationStatus,
  );
}

function fullyPaid(summary) {
  return (
    summary.status === "PAID" &&
    !summary.requiresReview &&
    summary.balanceDueCentavos === 0 &&
    summary.reservationStatus === "CONFIRMED"
  );
}

export function paymentStateBeforeCheckout(summary, receipt) {
  if (summary.requiresReview) return "REVIEW_REQUIRED";
  if (fullyPaid(summary)) return "PAID";
  if (reservationIsClosed(summary)) return "CLOSED";
  if (receipt.paymentPreference === "PAY_AT_PROPERTY") return "PROPERTY";
  if (summary.status !== "UNPAID") return "REVIEW_REQUIRED";

  const pendingHoldEnded =
    summary.reservationStatus === "PENDING" &&
    (!receipt.holdExpiresAt || Date.parse(receipt.holdExpiresAt) <= Date.now());

  return pendingHoldEnded ? "REVIEW_REQUIRED" : null;
}

export function paymentStateAfterPaidCheckout(summary) {
  if (summary.requiresReview || summary.status === "REVIEW_REQUIRED") {
    return "REVIEW_REQUIRED";
  }
  if (reservationIsClosed(summary)) return "CLOSED";
  return fullyPaid(summary) ? "PAID" : "REVIEW_REQUIRED";
}
