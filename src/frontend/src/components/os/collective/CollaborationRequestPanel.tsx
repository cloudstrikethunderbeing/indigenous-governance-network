import { useInternetIdentity } from "@caffeineai/core-infrastructure";
import { Check, Loader2, Send, X } from "lucide-react";
import { useState } from "react";

import {
  type CollaborationRequest,
  CollaborationRequestStatus,
  type CollectiveError,
  type NationId,
  type NetworkNationProfile,
} from "@/backend";
import { SignInButton } from "@/components/InternetIdentity";
import {
  useApproveCollaborationRequest,
  useCollaborationRequests,
  useCreateCollaborationRequest,
  useDeclineCollaborationRequest,
} from "@/hooks/useCollective";

/** Plain-language message for each refusal the backend can return. */
function refusalMessage(error: CollectiveError): string {
  const max = (limit: bigint) =>
    `${Number(limit).toLocaleString()} characters maximum`;
  switch (error.__kind__) {
    case "notAuthorized":
      return "Only an authorized member of the Nation can do this.";
    case "invalidStatus":
      return "This request has already been answered.";
    case "unknownCollaborationRequest":
      return "This request could not be found.";
    case "missingBody":
      return "Describe what would be shared before sending the request.";
    case "invalidRecipient":
      return "A Nation cannot request collaboration with itself.";
    case "titleTooLong":
      return `That title is too long (${max(error.titleTooLong)}).`;
    case "bodyTooLong":
      return `That description is too long (${max(error.bodyTooLong)}).`;
    case "labelTooLong":
      return `That label is too long (${max(error.labelTooLong)}).`;
    case "descriptionTooLong":
      return `That description is too long (${max(error.descriptionTooLong)}).`;
    case "noteTooLong":
      return `That note is too long (${max(error.noteTooLong)}).`;
    default:
      return "The request could not be saved. Please try again.";
  }
}

/** The status chip label and tone for a request. */
function statusChip(status: CollaborationRequestStatus): {
  label: string;
  className: string;
} {
  switch (status) {
    case CollaborationRequestStatus.approved:
      return { label: "Approved by both", className: "status-won" };
    case CollaborationRequestStatus.declined:
      return { label: "Declined", className: "status-closed" };
    default:
      return { label: "Pending approval", className: "status-progress" };
  }
}

/**
 * The collaboration requests between Nations. Each request stays pending until
 * an authorized member of each Nation approves it, and the scope of the
 * information to be shared is always shown. An authorized member can open a new
 * request, or approve or decline a pending one on behalf of their Nation.
 */
export default function CollaborationRequestPanel({
  nationId,
  nationName,
  readOnly,
  nations,
}: {
  nationId: NationId;
  nationName: string;
  readOnly: boolean;
  nations: NetworkNationProfile[];
}) {
  const { identity } = useInternetIdentity();
  const signedIn = !!identity && !identity.getPrincipal().isAnonymous();

  const requestsQuery = useCollaborationRequests(nationId);
  const createRequest = useCreateCollaborationRequest();
  const approveRequest = useApproveCollaborationRequest();
  const declineRequest = useDeclineCollaborationRequest();

  const [targetNation, setTargetNation] = useState<string>("");
  const [scope, setScope] = useState("");

  const requests = requestsQuery.data ?? [];
  const nameById = new Map(
    nations.map((nation) => [nation.nation.toString(), nation.name]),
  );
  const nationLabel = (id: NationId) =>
    nameById.get(id.toString()) ?? `Nation #${id.toString()}`;

  const targets = nations.filter((nation) => nation.nation !== nationId);

  const createError = createRequest.isError
    ? createRequest.error instanceof Error
      ? createRequest.error.message
      : "The request could not be saved. Please try again."
    : createRequest.data && createRequest.data.__kind__ === "err"
      ? refusalMessage(createRequest.data.err)
      : null;

  const actionError = approveRequest.isError
    ? "The approval could not be saved. Please try again."
    : declineRequest.isError
      ? "The decline could not be saved. Please try again."
      : approveRequest.data && approveRequest.data.__kind__ === "err"
        ? refusalMessage(approveRequest.data.err)
        : declineRequest.data && declineRequest.data.__kind__ === "err"
          ? refusalMessage(declineRequest.data.err)
          : null;

  function submitRequest() {
    const trimmed = scope.trim();
    if (targetNation === "" || trimmed.length === 0) return;
    const captured = trimmed;
    setScope("");
    createRequest.mutate(
      {
        requestingNation: nationId,
        targetNation: BigInt(targetNation),
        sharedScope: captured,
      },
      {
        onError: () =>
          setScope((current) => (current === "" ? captured : current)),
      },
    );
  }

  return (
    <section
      data-ocid="os.network.requests_section"
      aria-label="Collaboration requests"
      className="shell-panel flex flex-col gap-4 p-4"
    >
      <div className="flex flex-col gap-1">
        <p className="text-stamp text-accent">Collaboration requests</p>
        <h3 className="font-display text-lg font-medium tracking-tight text-foreground">
          Requests between Nations
        </h3>
        <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground">
          A request stays pending until an authorized member of each Nation
          approves it. Nothing is shared until both Nations agree, and the scope
          below is exactly what would be shared.
        </p>
      </div>

      {requestsQuery.isLoading ? (
        <output
          data-ocid="os.network.requests_loading_state"
          className="flex items-center gap-2 text-sm text-muted-foreground"
        >
          <Loader2 className="size-4 animate-spin" aria-hidden="true" />
          Loading requests…
        </output>
      ) : requests.length === 0 ? (
        <p
          data-ocid="os.network.requests_empty_state"
          className="rounded-md border border-dashed border-border bg-muted/40 p-4 text-sm text-muted-foreground"
        >
          No collaboration requests yet. Open one below to invite another Nation
          to work together.
        </p>
      ) : (
        <ul
          data-ocid="os.network.requests_list"
          className="flex flex-col gap-3"
        >
          {requests.map((request, index) => (
            <RequestRow
              key={request.id.toString()}
              request={request}
              index={index}
              nationId={nationId}
              nationLabel={nationLabel}
              signedIn={signedIn}
              readOnly={readOnly}
              approving={approveRequest.isPending}
              declining={declineRequest.isPending}
              onApprove={() =>
                approveRequest.mutate({ request: request.id, nation: nationId })
              }
              onDecline={() =>
                declineRequest.mutate({ request: request.id, nation: nationId })
              }
            />
          ))}
        </ul>
      )}

      {actionError && (
        <p
          role="alert"
          data-ocid="os.network.requests_action_error_state"
          className="text-xs text-destructive"
        >
          {actionError}
        </p>
      )}

      {readOnly ? (
        <p className="text-xs text-muted-foreground">
          Sign in as a member of a Nation to open, approve or decline a request.
        </p>
      ) : !signedIn ? (
        <div className="flex flex-col items-start gap-3">
          <p className="text-sm text-muted-foreground">
            Sign in as a member of {nationName} to open a collaboration request.
          </p>
          <SignInButton className="min-h-11 rounded-full bg-primary px-5 py-2.5 text-sm font-medium text-primary-foreground transition-smooth hover:bg-primary/90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:opacity-60" />
        </div>
      ) : (
        <form
          data-ocid="os.network.request_form"
          className="flex flex-col gap-3 rounded-md border border-border bg-muted/40 p-3"
          onSubmit={(event) => {
            event.preventDefault();
            submitRequest();
          }}
        >
          <p className="text-sm font-medium text-foreground">
            Open a new request from {nationName}
          </p>
          <label className="flex flex-col gap-1.5">
            <span className="text-stamp text-muted-foreground">
              Nation to invite
            </span>
            <select
              data-ocid="os.network.request_target_select"
              value={targetNation}
              onChange={(event) => setTargetNation(event.target.value)}
              className="min-h-11 rounded-md border border-input bg-card px-3 py-2 text-sm text-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              <option value="">Choose a Nation…</option>
              {targets.map((nation) => (
                <option
                  key={nation.nation.toString()}
                  value={nation.nation.toString()}
                >
                  {nation.name}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="text-stamp text-muted-foreground">
              What would be shared
            </span>
            <textarea
              data-ocid="os.network.request_scope_textarea"
              value={scope}
              onChange={(event) => setScope(event.target.value)}
              rows={3}
              placeholder="e.g. Shared water-quality research notes and a joint stewardship proposal."
              className="min-h-11 rounded-md border border-input bg-card px-3 py-2 text-sm text-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            />
          </label>
          <button
            type="submit"
            data-ocid="os.network.request_submit_button"
            disabled={
              createRequest.isPending ||
              targetNation === "" ||
              scope.trim().length === 0
            }
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-primary px-5 py-2.5 text-sm font-medium text-primary-foreground transition-smooth hover:bg-primary/90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:opacity-60"
          >
            {createRequest.isPending ? (
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
            ) : (
              <Send className="size-4" aria-hidden="true" />
            )}
            {createRequest.isPending ? "Sending…" : "Send request"}
          </button>
          {createError && (
            <p
              role="alert"
              data-ocid="os.network.request_error_state"
              className="text-xs text-destructive"
            >
              {createError}
            </p>
          )}
        </form>
      )}
    </section>
  );
}

/** One collaboration request with its scope and the caller's pending actions. */
function RequestRow({
  request,
  index,
  nationId,
  nationLabel,
  signedIn,
  readOnly,
  approving,
  declining,
  onApprove,
  onDecline,
}: {
  request: CollaborationRequest;
  index: number;
  nationId: NationId;
  nationLabel: (id: NationId) => string;
  signedIn: boolean;
  readOnly: boolean;
  approving: boolean;
  declining: boolean;
  onApprove: () => void;
  onDecline: () => void;
}) {
  const chip = statusChip(request.status);
  const isPending = request.status === CollaborationRequestStatus.pending;
  const callerApproved =
    request.requestingNation === nationId
      ? request.requestingApprover !== undefined
      : request.targetApprover !== undefined;
  const canAct = isPending && signedIn && !readOnly && !callerApproved;

  return (
    <li
      data-ocid={`os.network.request.item.${index + 1}`}
      className="flex flex-col gap-3 rounded-md border border-border bg-card p-3"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <p className="min-w-0 text-sm font-medium text-foreground">
          {nationLabel(request.requestingNation)}
          <span className="mx-1.5 text-muted-foreground" aria-hidden="true">
            →
          </span>
          {nationLabel(request.targetNation)}
        </p>
        <span
          data-ocid={`os.network.request.status.${index + 1}`}
          className={`status-chip ${chip.className}`}
        >
          {chip.label}
        </span>
      </div>

      <div className="flex flex-col gap-1">
        <span className="text-stamp text-muted-foreground">
          Information to be shared
        </span>
        <p className="text-sm leading-relaxed text-foreground">
          {request.sharedScope}
        </p>
      </div>

      <div className="flex flex-wrap gap-1.5">
        <span className="network-chip">
          {request.requestingApprover !== undefined
            ? "Requesting Nation approved"
            : "Requesting Nation pending"}
        </span>
        <span className="network-chip">
          {request.targetApprover !== undefined
            ? "Target Nation approved"
            : "Target Nation pending"}
        </span>
      </div>

      {canAct && (
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            data-ocid={`os.network.request.approve_button.${index + 1}`}
            disabled={approving || declining}
            onClick={onApprove}
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-smooth hover:bg-primary/90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:opacity-60"
          >
            <Check className="size-4" aria-hidden="true" />
            Approve for {nationLabel(nationId)}
          </button>
          <button
            type="button"
            data-ocid={`os.network.request.decline_button.${index + 1}`}
            disabled={approving || declining}
            onClick={onDecline}
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-input bg-card px-4 py-2 text-sm font-medium text-foreground transition-smooth hover:border-primary/50 hover:bg-muted focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:opacity-60"
          >
            <X className="size-4" aria-hidden="true" />
            Decline
          </button>
        </div>
      )}

      {isPending && callerApproved && (
        <p className="text-xs text-muted-foreground">
          Your Nation has approved. Waiting for the other Nation.
        </p>
      )}
    </li>
  );
}
