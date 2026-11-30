export default function ReconciliationRequestForm({
  disabled,
  kind,
  targetId,
  eventId,
  providerReference,
  lateAcknowledged,
  paymentIds,
  selectedRefund,
  linkedEvents,
  prepare,
  handleChooseKind,
  handleChooseTarget,
  changeEventId,
  changeLateAcknowledged,
  changeProviderReference,
}) {
  return (
    <form onSubmit={prepare}>
      <fieldset
        className="action-fields"
        disabled={disabled}
      >
        <legend>Reconciliation request</legend>

        <label htmlFor="reconciliation-kind">Operation</label>
        <select id="reconciliation-kind" value={kind} onChange={handleChooseKind}>
          <option value="payment">Payment</option>
          <option value="refund">Existing PayMongo refund</option>
        </select>

        <label htmlFor="reconciliation-target">
          {kind === "payment" ? "Payment record" : "Refund record"}
        </label>
        <select
          id="reconciliation-target"
          required
          value={targetId}
          onChange={handleChooseTarget}
        >
          <option value="">Choose an existing record</option>

          {kind === "payment"
            ? paymentIds.map((id) => (
                <option key={id} value={id}>
                  {id}
                </option>
              ))
            : data?.refunds.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.id}
                </option>
              ))}
        </select>

        {kind === "payment" ? (
          <>
            <label htmlFor="reconciliation-event">Existing paid-event reference</label>
            <input
              id="reconciliation-event"
              aria-describedby="reconciliation-event-help"
              list="reconciliation-linked-events"
              required
              maxLength={100}
              pattern="evt_[A-Za-z0-9_]{1,96}"
              value={eventId}
              onChange={changeEventId}
            />

            <datalist id="reconciliation-linked-events">
              {linkedEvents.map((item) => (
                <option key={item.providerEventId} value={item.providerEventId} />
              ))}
            </datalist>

            <p id="reconciliation-event-help">
              Use an existing provider paid-event reference belonging to this payment.
              The backend verifies its authenticity and financial details. Internal
              financial notices cannot be submitted as paid-event evidence.
            </p>

            <label className="action-checkbox">
              <input
                type="checkbox"
                checked={lateAcknowledged}
                onChange={changeLateAcknowledged}
              />
              <span>
                I acknowledge handling a delayed payment, including a retired checkout
                attempt. This does not confirm a booking, reopen a cancelled or expired
                booking, or authorize a refund.
              </span>
            </label>
          </>
        ) : (
          <>
            <label htmlFor="reconciliation-provider-refund">
              Existing provider refund reference
            </label>
            <input
              id="reconciliation-provider-refund"
              maxLength={100}
              pattern="ref_[A-Za-z0-9_]{1,96}"
              value={selectedRefund?.providerRefundId || providerReference}
              readOnly={Boolean(selectedRefund?.providerRefundId)}
              onChange={changeProviderReference}
            />

            <p>
              Use an existing provider reference. Leave it empty if unavailable; the
              backend may return Provider reference required.
            </p>
          </>
        )}

        <button type="submit">Review reconciliation</button>
      </fieldset>
    </form>
  );
}
