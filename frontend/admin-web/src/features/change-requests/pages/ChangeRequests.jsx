import { useEffect, useRef, useState } from "react";
import { useAuth } from "../../auth/useAuth.js";
import { getSession } from "../../auth/services/authApi.js";
import { useStaffData } from "../../../shared/hooks/useStaffData.js";
import StaffDataState from "../../../shared/components/StaffDataState.jsx";
import { formatPesos } from "../../../shared/utils/formatters.js";
import {
  listChangeRequests, readChangeRequest, readChangeRequestImage, reviewChangeRequest,
} from "../services/changeRequestsApi.js";
import { changeLabel } from "../utils/changeRequests.js";
import "../../../shared/styles/admin-management.css";
import "../styles/change-requests.css";

function date(value) {
  return value ? new Date(value).toLocaleString() : "—";
}

function Value({ value, field }) {
  if (value === null || value === undefined) return "—";
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (typeof value === "number" && field?.endsWith("Centavos")) return formatPesos(value);
  if (Array.isArray(value)) {
    return value.length ? <ul>{value.map((item, index) => <li key={index}><Value value={item} /></li>)}</ul> : "None";
  }
  if (typeof value === "object") {
    return <dl>{Object.entries(value).map(([key, item]) => (
      <div key={key}><dt>{changeLabel(key)}</dt><dd><Value value={item} field={key} /></dd></div>
    ))}</dl>;
  }
  return String(value);
}

function RequestedImage({ id, altText }) {
  const [revision, setRevision] = useState(0);
  const [state, setState] = useState({ status: "loading" });

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    let objectUrl;
    setState({ status: "loading" });

    readChangeRequestImage(id, controller.signal).then(
      (blob) => {
        if (!active) return;
        objectUrl = URL.createObjectURL(blob);
        setState({ status: "ready", url: objectUrl });
      },
      () => {
        if (active) setState({ status: "error" });
      },
    );

    return () => {
      active = false;
      controller.abort();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [id, revision]);

  return (
    <section className="change-requests__image" aria-labelledby="requested-image-title" aria-busy={state.status === "loading"}>
      <h3 id="requested-image-title">Requested image</h3>
      {state.status === "loading" && <p role="status">Loading the requested image…</p>}
      {state.status === "error" && (
        <>
          <p role="alert">The requested image could not be loaded. Try again before reviewing this upload.</p>
          <button type="button" onClick={() => setRevision((value) => value + 1)}>Reload image</button>
        </>
      )}
      {state.status === "ready" && (
        <img src={state.url} alt={altText || "Image submitted for approval"} onError={() => setState({ status: "error" })} />
      )}
    </section>
  );
}

function RequestDetails({ id, user, onReviewed }) {
  const details = useStaffData(readChangeRequest, id);
  const [confirming, setConfirming] = useState(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [blocked, setBlocked] = useState(false);
  const sending = useRef(false);
  const heading = useRef(null);
  const item = details.data;

  useEffect(() => {
    heading.current?.focus();
  }, [id]);

  function reload() {
    setConfirming(null);
    setBlocked(false);
    details.reload();
  }

  async function review() {
    if (!confirming || sending.current || blocked || details.status !== "ready") return;
    const session = getSession();
    if (session.status !== "authenticated" || session.user?.id !== user.id || session.user?.role !== "SUPER_ADMIN") return;
    sending.current = true;
    setBusy(true);
    setMessage("");
    try {
      const result = await reviewChangeRequest(id, confirming);
      if (getSession().user?.id !== user.id) return;
      setMessage(result.status === "APPROVED" ? "Approved. The change has been applied." : "Rejected. Current values remain unchanged.");
      details.reload();
      onReviewed();
    } catch (error) {
      if (getSession().user?.id !== user.id) return;
      const received = error.response?.data?.message;
      setMessage(error.response?.status === 409
        ? "This request or its records changed. Reload and review the current values before continuing."
        : typeof received === "string" ? received
          : "The result could not be confirmed. Reload this request before reviewing it again.");
      setBlocked(true);
    } finally {
      sending.current = false;
      setBusy(false);
      setConfirming(null);
    }
  }

  return (
    <section className="change-requests__detail" aria-labelledby="change-request-title" aria-busy={busy}>
      <div className="change-requests__heading">
        <h2 id="change-request-title" ref={heading} tabIndex={-1}>Request details</h2>
        <button type="button" disabled={busy} onClick={reload}>Reload request</button>
      </div>
      {message && <p role={blocked ? "alert" : "status"}>{message}</p>}
      <StaffDataState state={details} label="request details" />
      {details.status === "ready" && (
        <>
          <h3>{changeLabel(item.operation)}</h3>
          {item.targetId && <p>Record: {item.targetId}</p>}
          {item.parentId && <p>Room type: {item.parentId}</p>}
          <p><strong>{changeLabel(item.status)}</strong> · Requested by {item.requesterName || "Admin"} on {date(item.createdAt)}</p>
          {item.reviewedAt && <p>Reviewed by {item.reviewerName || "Super Admin"} on {date(item.reviewedAt)}</p>}
          {item.operation === "image.upload" && item.status !== "REJECTED" && (
            <RequestedImage key={id} id={id} altText={item.requested.altText} />
          )}
          <div className="change-requests__table" role="region" aria-label="Requested changes" tabIndex={0}>
            <table>
              <thead><tr><th scope="col">Field</th><th scope="col">At submission</th><th scope="col">Current</th><th scope="col">Requested</th></tr></thead>
              <tbody>{[...new Set([
                ...Object.keys(item.before || {}),
                ...Object.keys(item.current || {}),
                ...Object.keys(item.requested),
              ])].filter((key) => key !== "previewUrl").map((key) => (
                <tr key={key}>
                  <th scope="row">{changeLabel(key)}</th>
                  <td><Value value={item.before?.[key]} field={key} /></td>
                  <td><Value value={item.current?.[key]} field={key} /></td>
                  <td><Value value={item.requested[key]} field={key} /></td>
                </tr>
              ))}</tbody>
            </table>
          </div>
          {item.status === "PENDING" && <p>Current values remain in use until Super Admin approves this request.</p>}
          {user.role === "SUPER_ADMIN" && item.status === "PENDING" && (
            <div className="change-requests__review">
              {confirming ? (
                <>
                  <p>{confirming === "approve" ? "Approve and apply this change? Current records will be checked again." : "Reject this request? Current values will remain unchanged."}</p>
                  <div className="actions">
                    <button type="button" disabled={busy || blocked} onClick={review}>{busy ? "Submitting…" : confirming === "approve" ? "Approve and apply" : "Confirm rejection"}</button>
                    <button type="button" disabled={busy} onClick={() => setConfirming(null)}>Back</button>
                  </div>
                </>
              ) : (
                <div className="actions">
                  <button type="button" disabled={busy || blocked} onClick={() => setConfirming("approve")}>Approve</button>
                  <button type="button" disabled={busy || blocked} onClick={() => setConfirming("reject")}>Reject</button>
                </div>
              )}
            </div>
          )}
        </>
      )}
    </section>
  );
}

function RequestWorkspace({ user }) {
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState(null);
  const requests = useStaffData(listChangeRequests, page);

  return (
    <div className="management-ui change-requests">
      <header>
        <h1>Change Requests</h1>
        <p>{user.role === "SUPER_ADMIN" ? "Review Admin configuration changes before they take effect." : "Track your configuration changes awaiting Super Admin approval."}</p>
      </header>
      <section aria-labelledby="change-requests-list-title">
        <div className="change-requests__heading">
          <h2 id="change-requests-list-title">{user.role === "SUPER_ADMIN" ? "Admin requests" : "Your requests"}</h2>
          <button type="button" onClick={requests.reload}>Refresh list</button>
        </div>
        <StaffDataState state={requests} label="change requests" />
        {requests.status === "ready" && (
          <>
            <div className="change-requests__table" role="region" aria-label="Change requests" tabIndex={0}>
              <table>
                <thead><tr><th scope="col">Change</th><th scope="col">Requested by</th><th scope="col">Submitted</th><th scope="col">Status</th><th scope="col">Action</th></tr></thead>
                <tbody>{requests.data.items.map((item) => (
                  <tr key={item.id}>
                    <td>{changeLabel(item.operation)}</td><td>{item.requesterName || "Admin"}</td>
                    <td>{date(item.createdAt)}</td><td>{changeLabel(item.status)}</td>
                    <td><button type="button" aria-pressed={selected === item.id} onClick={() => setSelected(item.id)}>View request<span className="change-requests__sr-only">: {changeLabel(item.operation)} submitted {date(item.createdAt)}</span></button></td>
                  </tr>
                ))}{requests.data.items.length === 0 && <tr><td colSpan={5}>No change requests yet.</td></tr>}</tbody>
              </table>
            </div>
            <div className="change-requests__pagination" aria-label="Request pages">
              <button type="button" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button>
              <p>Page {page} of {Math.max(1, requests.data.totalPages)}</p>
              <button type="button" disabled={page >= requests.data.totalPages} onClick={() => setPage(page + 1)}>Next</button>
            </div>
          </>
        )}
      </section>
      {selected && <RequestDetails key={selected} id={selected} user={user} onReviewed={requests.reload} />}
    </div>
  );
}

export default function ChangeRequests() {
  const { user } = useAuth();
  return user ? <RequestWorkspace key={`${user.id}:${user.role}`} user={user} /> : null;
}
