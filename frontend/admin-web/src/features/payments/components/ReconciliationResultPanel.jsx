import { Link } from "react-router";
import { RECONCILIATION_OUTCOMES } from "../services/reconciliationApi.js";
import { formatPesos, formatStatus } from "../../../shared/utils/formatters.js";

export default function ReconciliationResultPanel({
  change,
  retryAcknowledged,
  heading,
  state,
  acknowledge,
  confirming,
  recovery,
  details,
  handleKeyDown,
  confirmAction,
  checkStatusAction,
  changeRetryAcknowledged,
  prepareRetryAction,
}) {
  return (
    <section
      className="action-review"
      aria-labelledby="reconciliation-request-title"
      onKeyDown={handleKeyDown}
    >
      <h3 id="reconciliation-request-title" ref={heading} tabIndex={-1}>
        {confirming
          ? state.retry
            ? "Review original request retry"
            : "Review reconciliation"
          : "Reconciliation result and recovery"}
      </h3>

      {state.intent && (
        <dl className="record-fields">
          <div>
            <dt>Operation</dt>
            <dd>{formatStatus(state.intent.kind)}</dd>
          </div>

          <div>
            <dt>Target record</dt>
            <dd>{state.intent.targetId}</dd>
          </div>

          <div>
            <dt>Request reference</dt>
            <dd>{state.intent.requestId}</dd>
          </div>

          {state.intent.kind === "payment" ? (
            <>
              <div>
                <dt>Event reference</dt>
                <dd>{state.intent.eventId}</dd>
              </div>

              <div>
                <dt>Late-payment acknowledgment</dt>
                <dd>{state.intent.acknowledgeLateCapture ? "Yes" : "No"}</dd>
              </div>
            </>
          ) : (
            <div>
              <dt>Provider refund reference</dt>
              <dd>{state.intent.providerRefundId || "Not supplied"}</dd>
            </div>
          )}
        </dl>
      )}

      {confirming && (
        <>
          <p>
            {state.retry
              ? "Retry the original request with " +
                "the same identifier and unchanged inputs."
              : "Check every reference and acknowledgment " + "before submitting."}
          </p>

          {!change.confirmationCurrent && (
            <p role="alert">
              Queue records changed or are loading. Go back and review again.
            </p>
          )}

          <div className="actions">
            <button type="button" onClick={change.back}>
              Back
            </button>

            <button
              type="button"
              disabled={!change.confirmationCurrent}
              onClick={confirmAction}
            >
              {state.retry
                ? "Retry original reconciliation"
                : "Confirm reconciliation"}
            </button>
          </div>
        </>
      )}

      {["pending", "checking"].includes(state.status) && (
        <p role="status">
          {state.status === "pending"
            ? "Reconciling. Do not submit again."
            : "Reading the original request status…"}
        </p>
      )}

      {state.message && <p role="status">{state.message}</p>}

      {recovery && (
        <button type="button" onClick={checkStatusAction}>
          Check original request status
        </button>
      )}

      {state.status === "absent" && (
        <>
          <label className="action-checkbox">
            <input
              type="checkbox"
              checked={retryAcknowledged}
              onChange={changeRetryAcknowledged}
            />
            <span>
              I am retrying the original request, using the same references and
              acknowledgment.
            </span>
          </label>

          <button
            type="button"
            disabled={!retryAcknowledged}
            onClick={prepareRetryAction}
          >
            Review original retry
          </button>
        </>
      )}

      {state.status === "done" && (
        <>
          <p role="status">
            <strong>{formatStatus(state.result.outcome)}</strong>
            {": "}
            {RECONCILIATION_OUTCOMES[state.result.outcome]}
          </p>

          {state.result.alreadyReconciled && (
            <p>The original saved result was returned.</p>
          )}

          <p>
            <Link to={"/payments/" + encodeURIComponent(state.intent.paymentId)}>
              Open related payment details
            </Link>
          </p>

          {state.details.status === "loading" && (
            <p role="status">Loading current financial records…</p>
          )}

          {state.details.status === "review" && (
            <p role="alert">
              Current financial records require review. The recorded reconciliation
              outcome does not establish financial completion.
            </p>
          )}

          {state.details.status === "error" && (
            <p role="alert">
              Current financial records could not be loaded. Reload them before
              acknowledging.
            </p>
          )}

          {details && (
            <>
              <p>
                <Link
                  to={
                    "/reservations/" +
                    encodeURIComponent(details.payment.reservation.id)
                  }
                >
                  Open related reservation
                </Link>
              </p>

              <dl className="record-fields">
                <div>
                  <dt>Current payment status</dt>
                  <dd>{formatStatus(details.payment.status)}</dd>
                </div>

                <div>
                  <dt>Current reservation status</dt>
                  <dd>{formatStatus(details.payment.reservation.status)}</dd>
                </div>

                {details.refundStatus && (
                  <div>
                    <dt>Current refund status</dt>
                    <dd>{formatStatus(details.refundStatus)}</dd>
                  </div>
                )}

                {details.payment.collection && (
                  <>
                    <div>
                      <dt>Receipt net collection</dt>
                      <dd>{formatPesos(details.payment.collection.netPaidCentavos)}</dd>
                    </div>

                    <div>
                      <dt>Receipt refunds awaiting completion</dt>
                      <dd>
                        {formatPesos(details.payment.collection.pendingRefundCentavos)}
                      </dd>
                    </div>
                  </>
                )}

                {details.payment.bookingSummary && (
                  <>
                    <div>
                      <dt>Booked total</dt>
                      <dd>
                        {formatPesos(details.payment.bookingSummary.bookedTotalCentavos)}
                      </dd>
                    </div>

                    <div>
                      <dt>Booking net collection across all receipts</dt>
                      <dd>
                        {formatPesos(details.payment.bookingSummary.netPaidCentavos)}
                      </dd>
                    </div>

                    <div>
                      <dt>Booking refunds awaiting completion</dt>
                      <dd>
                        {formatPesos(details.payment.bookingSummary.pendingRefundCentavos)}
                      </dd>
                    </div>

                    {details.payment.bookingSummary.overpaidCentavos !== null && (
                      <div>
                        <dt>Booking excess collection</dt>
                        <dd>
                          {formatPesos(details.payment.bookingSummary.overpaidCentavos)}
                        </dd>
                      </div>
                    )}
                  </>
                )}
              </dl>

              <p>
                Pending refunds have not reduced the net collection shown above.
                Reconciliation does not create a refund. Any financial correction
                requires the separate authorized refund workflow and its eligibility
                checks.
              </p>

              {["PENDING", "CANCELLED", "EXPIRED"].includes(
                details.payment.reservation.status,
              ) && (
                <p>
                  Recording money does not change this reservation status or
                  provide room access.
                </p>
              )}

              {(details.payment.requiresReview ||
                details.payment.bookingRequiresReview) && (
                <p role="alert">
                  Financial review remains required. A recorded receipt or pending
                  refund does not resolve the booking-level issue.
                </p>
              )}
            </>
          )}

          {state.recoveryMessage && <p role="alert">{state.recoveryMessage}</p>}

          <div className="actions">
            <button
              type="button"
              disabled={state.details.status === "loading"}
              onClick={change.reloadRecords}
            >
              Reload queues and financial records
            </button>

            <button
              type="button"
              disabled={state.details.status === "loading"}
              onClick={checkStatusAction}
            >
              Check saved request status
            </button>

            <button type="button" disabled={!change.reviewed} onClick={acknowledge}>
              I reviewed the recorded outcome
            </button>
          </div>
        </>
      )}
    </section>
  );
}
