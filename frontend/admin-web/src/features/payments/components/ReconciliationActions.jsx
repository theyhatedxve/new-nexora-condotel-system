import useReconciliationActions from "../hooks/useReconciliationActions.js";
import ReconciliationRequestForm from "./ReconciliationRequestForm.jsx";
import ReconciliationResultPanel from "./ReconciliationResultPanel.jsx";

export default function ReconciliationActions({ queue }) {
  const {
    change,
    kind,
    targetId,
    eventId,
    providerReference,
    lateAcknowledged,
    retryAcknowledged,
    error,
    heading,
    state,
    paymentIds,
    selectedRefund,
    linkedEvents,
    prepare,
    acknowledge,
    confirming,
    recovery,
    details,
    handleChooseKind,
    handleChooseTarget,
    changeEventId,
    changeLateAcknowledged,
    changeProviderReference,
    handleKeyDown,
    confirmAction,
    checkStatusAction,
    changeRetryAcknowledged,
    prepareRetryAction,
  } = useReconciliationActions({ queue });

  return (
    <section
      className="record-section room-management"
      aria-labelledby="reconciliation-actions-title"
    >
      <h2 id="reconciliation-actions-title">Reconcile existing test records</h2>

      <p>
        Check existing payment or refund evidence. Reconciliation can update local
        financial records; it does not create a new charge or refund.
      </p>

      {error && <p role="alert">{error}</p>}

      <ReconciliationRequestForm
        disabled={state.status !== "idle" || !change.ready}
        kind={kind}
        targetId={targetId}
        eventId={eventId}
        providerReference={providerReference}
        lateAcknowledged={lateAcknowledged}
        paymentIds={paymentIds}
        selectedRefund={selectedRefund}
        linkedEvents={linkedEvents}
        prepare={prepare}
        handleChooseKind={handleChooseKind}
        handleChooseTarget={handleChooseTarget}
        changeEventId={changeEventId}
        changeLateAcknowledged={changeLateAcknowledged}
        changeProviderReference={changeProviderReference}
      />

      {state.status === "loading" && <p role="status">Checking request recovery…</p>}

      {state.status !== "idle" && state.status !== "loading" && (
        <ReconciliationResultPanel
          change={change}
          retryAcknowledged={retryAcknowledged}
          heading={heading}
          state={state}
          acknowledge={acknowledge}
          confirming={confirming}
          recovery={recovery}
          details={details}
          handleKeyDown={handleKeyDown}
          confirmAction={confirmAction}
          checkStatusAction={checkStatusAction}
          changeRetryAcknowledged={changeRetryAcknowledged}
          prepareRetryAction={prepareRetryAction}
        />
      )}
    </section>
  );
}
