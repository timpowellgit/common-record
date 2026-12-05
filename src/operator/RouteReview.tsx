import { useState, type FormEvent } from "react";
import type { FilingRouteReviewWrite } from "./request-api";
import type { OperatorRequest } from "./types";

type ReviewInput = Omit<FilingRouteReviewWrite, "requestVersion" | "routeVersion">;

export function RouteReview({
  request,
  disabled,
  onReview,
}: {
  request: OperatorRequest;
  disabled: boolean;
  onReview: (input: ReviewInput) => Promise<boolean>;
}) {
  const route = request.filingRoute;
  const [submissionKind, setSubmissionKind] = useState<ReviewInput["submissionKind"]>(
    route && ["mail", "email", "online-portal"].includes(request.filingMethod)
      ? request.filingMethod as ReviewInput["submissionKind"] : "mail",
  );
  const [destination, setDestination] = useState(request.filingDestination);
  const [instructions, setInstructions] = useState(route?.instructions ?? "");
  const [fee, setFee] = useState(request.applicationFee.toFixed(2));
  const [sourceUrl, setSourceUrl] = useState(route?.sourceUrl ?? "");
  const [reviewNote, setReviewNote] = useState("");
  const [confirmedSource, setConfirmedSource] = useState(false);
  const [confirmedFee, setConfirmedFee] = useState(false);

  if (!route) {
    return <p className="operator-gate-error" role="alert">The server did not provide route evidence. Reload before reviewing.</p>;
  }
  const cents = Math.round(Number(fee) * 100);
  const validFee = fee.trim() !== "" && Number.isSafeInteger(cents) && cents >= 0 && cents <= 100000;
  const canSubmit = !disabled && request.version !== undefined && validFee &&
    destination.trim().length >= 5 && reviewNote.trim().length >= 15 &&
    confirmedSource && confirmedFee;

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canSubmit) return;
    void onReview({
      submissionKind,
      destination: destination.trim(),
      instructions: instructions.trim() || null,
      applicationFeeCents: cents,
      sourceUrl: sourceUrl.trim(),
      reviewNote: reviewNote.trim(),
      confirmedOfficialSource: true,
      confirmedFeeAndContact: true,
    });
  }

  return <details className="operator-package operator-route-review">
    <summary>Review and refresh filing route</summary>
    <p className="operator-package-note">
      Current version {route.version}; reviewed {route.verifiedOn}; expires {route.expiresOn}.
      Fee and contact: {route.feeStatus} / {route.contactStatus}.{" "}
      <a href={route.sourceUrl} target="_blank" rel="noopener noreferrer">Open the recorded official source</a>.
    </p>
    <p className="operator-package-note">
      Check the institution’s official source today. Saving creates a new route version and resets route and fee preflight on unfiled requests for this institution. It does not file anything.
    </p>
    <form onSubmit={submit} className="operator-route-review-form">
      <div className="operator-fields">
        <label>Filing method
          <select value={submissionKind} disabled={disabled} onChange={(event) => setSubmissionKind(event.target.value as ReviewInput["submissionKind"])}>
            <option value="mail">Postal mail</option>
            <option value="email">Email</option>
            <option value="online-portal">Online portal</option>
          </select>
        </label>
        <label>Application fee (CAD)
          <input type="number" min="0" max="1000" step="0.01" required value={fee} disabled={disabled} onChange={(event) => setFee(event.target.value)} />
        </label>
      </div>
      <label>Filing destination
        <textarea required minLength={5} maxLength={500} value={destination} disabled={disabled} onChange={(event) => setDestination(event.target.value)} />
      </label>
      <label>Instructions
        <textarea maxLength={2000} value={instructions} disabled={disabled} onChange={(event) => setInstructions(event.target.value)} />
      </label>
      <label>Official source URL
        <input type="url" required maxLength={1000} value={sourceUrl} disabled={disabled} onChange={(event) => setSourceUrl(event.target.value)} />
      </label>
      <label>What did you check?
        <textarea required minLength={15} maxLength={1000} value={reviewNote} disabled={disabled} onChange={(event) => setReviewNote(event.target.value)} />
      </label>
      <label><input type="checkbox" checked={confirmedSource} disabled={disabled} onChange={(event) => setConfirmedSource(event.target.checked)} /> I checked the linked official institution source today.</label>
      <label><input type="checkbox" checked={confirmedFee} disabled={disabled} onChange={(event) => setConfirmedFee(event.target.checked)} /> I checked the filing contact and fee against that source.</label>
      <button type="submit" disabled={!canSubmit}>Save verified route version</button>
    </form>
  </details>;
}
