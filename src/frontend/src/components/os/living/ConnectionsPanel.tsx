import { ConnectionStatus, type ExternalConnection } from "@/backend";
import {
  useBeginConnection,
  useConnections,
  useRecordConnectionScopes,
  useRevokeConnection,
  useUpdateConnectionScopes,
} from "@/hooks/useEngine";
import {
  Check,
  Link2,
  Loader2,
  Lock,
  Plug,
  ShieldCheck,
  ShieldOff,
  Unplug,
} from "lucide-react";
import { type FormEvent, useState } from "react";

import FluidFrame from "./FluidFrame";

/** Providers a person can connect. Each lists the scopes it may request. */
const PROVIDERS: Array<{
  key: string;
  label: string;
  scopes: Array<{ key: string; label: string }>;
}> = [
  {
    key: "google-drive",
    label: "Google Drive",
    scopes: [
      { key: "drive.read", label: "Read files you choose" },
      { key: "drive.write", label: "Create and edit files" },
    ],
  },
  {
    key: "google-calendar",
    label: "Google Calendar",
    scopes: [
      { key: "calendar.read", label: "Read your events" },
      { key: "calendar.write", label: "Create and update events" },
    ],
  },
  {
    key: "slack",
    label: "Slack",
    scopes: [
      { key: "channels.read", label: "Read channel messages" },
      { key: "messages.write", label: "Post messages" },
    ],
  },
];

function providerLabel(key: string): string {
  return PROVIDERS.find((provider) => provider.key === key)?.label ?? key;
}

function scopeLabel(providerKey: string, scope: string): string {
  const provider = PROVIDERS.find((entry) => entry.key === providerKey);
  return provider?.scopes.find((entry) => entry.key === scope)?.label ?? scope;
}

function statusTone(status: ConnectionStatus): string {
  if (status === ConnectionStatus.connected) {
    return "border-[oklch(var(--living-live)/0.5)] bg-[oklch(var(--living-live)/0.12)] text-[oklch(var(--living-live))]";
  }
  if (status === ConnectionStatus.pending) {
    return "border-[oklch(var(--living-gold)/0.5)] bg-[oklch(var(--living-gold-soft))] text-[oklch(var(--living-gold))]";
  }
  return "border-[oklch(var(--living-border))] bg-[oklch(var(--living-surface-raised))] text-[oklch(var(--living-muted))]";
}

function statusLabel(status: ConnectionStatus): string {
  if (status === ConnectionStatus.connected) return "Connected";
  if (status === ConnectionStatus.pending) return "Pending";
  return "Revoked";
}

/** A single connection row with scope review and revoke controls. */
function ConnectionRow({ connection }: { connection: ExternalConnection }) {
  const updateScopes = useUpdateConnectionScopes();
  const revoke = useRevokeConnection();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<string[]>(connection.grantedScopes);
  const [confirmingRevoke, setConfirmingRevoke] = useState(false);

  const provider = PROVIDERS.find(
    (entry) => entry.key === connection.providerKey,
  );
  const availableScopes = provider?.scopes ?? [];
  const isRevoked = connection.status === ConnectionStatus.revoked;

  function toggleScope(scope: string) {
    setDraft((current) =>
      current.includes(scope)
        ? current.filter((entry) => entry !== scope)
        : [...current, scope],
    );
  }

  function saveScopes() {
    updateScopes.mutate(
      { connection: connection.id, grantedScopes: draft },
      { onSuccess: () => setEditing(false) },
    );
  }

  return (
    <li
      data-ocid="connections.item"
      className="rounded-2xl border border-[oklch(var(--living-border))] bg-[oklch(var(--living-surface-raised)/0.6)] p-3"
    >
      <div className="flex items-start gap-3">
        <span
          aria-hidden="true"
          className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-xl bg-[oklch(var(--living-cyan-soft))] text-[oklch(var(--living-cyan))]"
        >
          <Plug className="size-4" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <p className="min-w-0 truncate text-sm font-semibold text-[oklch(var(--living-foreground))]">
              {connection.displayName}
            </p>
            <span
              data-ocid="connections.status"
              className={`rounded-full border px-2 py-0.5 font-mono text-[0.6rem] font-semibold uppercase tracking-[0.1em] ${statusTone(connection.status)}`}
            >
              {statusLabel(connection.status)}
            </span>
          </div>
          <p className="mt-0.5 text-xs text-[oklch(var(--living-muted))]">
            {providerLabel(connection.providerKey)}
          </p>
        </div>
      </div>

      <div className="mt-3">
        <p className="font-mono text-[0.6rem] font-semibold uppercase tracking-[0.12em] text-[oklch(var(--living-faint))]">
          Granted scopes
        </p>
        {connection.grantedScopes.length === 0 ? (
          <p className="mt-1 text-xs text-[oklch(var(--living-muted))]">
            No scopes granted. This connection can do nothing.
          </p>
        ) : (
          <ul className="mt-1.5 flex flex-wrap gap-1.5">
            {connection.grantedScopes.map((scope) => (
              <li
                key={scope}
                className="rounded-full border border-[oklch(var(--living-border))] px-2 py-0.5 text-[0.7rem] text-[oklch(var(--living-foreground))]"
              >
                {scopeLabel(connection.providerKey, scope)}
              </li>
            ))}
          </ul>
        )}
      </div>

      {editing ? (
        <div className="mt-3 rounded-xl border border-[oklch(var(--living-border))] p-2.5">
          <p className="text-xs font-medium text-[oklch(var(--living-foreground))]">
            Choose the scopes to keep
          </p>
          <ul className="mt-2 space-y-1">
            {availableScopes.map((scope) => {
              const checked = draft.includes(scope.key);
              return (
                <li key={scope.key}>
                  <label className="living-focus flex min-h-[44px] cursor-pointer items-center gap-2.5 rounded-lg px-1 text-sm text-[oklch(var(--living-foreground))]">
                    <input
                      type="checkbox"
                      data-ocid="connections.scope.checkbox"
                      checked={checked}
                      onChange={() => toggleScope(scope.key)}
                      className="size-4 accent-[oklch(var(--living-cyan))]"
                    />
                    <span className="min-w-0">{scope.label}</span>
                  </label>
                </li>
              );
            })}
          </ul>
          {updateScopes.isError ? (
            <p
              data-ocid="connections.scope.error_state"
              className="mt-2 text-xs text-[oklch(var(--living-gold))]"
            >
              Could not update scopes. Please try again.
            </p>
          ) : null}
          <div className="mt-2 flex gap-2">
            <button
              type="button"
              data-ocid="connections.scope.save_button"
              onClick={saveScopes}
              disabled={updateScopes.isPending}
              className="living-focus flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-[oklch(var(--living-cyan))] px-3 text-sm font-semibold text-[oklch(var(--living-ground-deep))] transition-smooth disabled:opacity-50"
            >
              {updateScopes.isPending ? (
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              ) : (
                <Check className="size-4" aria-hidden="true" />
              )}
              Save scopes
            </button>
            <button
              type="button"
              data-ocid="connections.scope.cancel_button"
              onClick={() => {
                setDraft(connection.grantedScopes);
                setEditing(false);
              }}
              className="living-focus flex min-h-[44px] items-center justify-center rounded-xl border border-[oklch(var(--living-border))] px-3 text-sm font-semibold text-[oklch(var(--living-muted))] transition-smooth hover:text-[oklch(var(--living-foreground))]"
            >
              Cancel
            </button>
          </div>
        </div>
      ) : (
        <div className="mt-3 flex flex-wrap gap-2">
          {!isRevoked ? (
            <button
              type="button"
              data-ocid="connections.scope.edit_button"
              onClick={() => {
                setDraft(connection.grantedScopes);
                setEditing(true);
              }}
              className="living-focus flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[oklch(var(--living-border))] px-3 text-sm font-semibold text-[oklch(var(--living-foreground))] transition-smooth hover:border-[oklch(var(--living-cyan)/0.5)]"
            >
              <ShieldCheck className="size-4" aria-hidden="true" />
              Review scopes
            </button>
          ) : null}
          {!isRevoked ? (
            confirmingRevoke ? (
              <div className="flex w-full flex-wrap items-center gap-2 rounded-xl border border-[oklch(var(--living-gold)/0.5)] bg-[oklch(var(--living-gold-soft))] p-2">
                <p className="min-w-0 flex-1 text-xs text-[oklch(var(--living-foreground))]">
                  Revoke now? Access stops immediately.
                </p>
                <button
                  type="button"
                  data-ocid="connections.revoke.confirm_button"
                  onClick={() => revoke.mutate(connection.id)}
                  disabled={revoke.isPending}
                  className="living-focus flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[oklch(var(--living-gold))] px-3 text-sm font-semibold text-[oklch(var(--living-ground-deep))] transition-smooth disabled:opacity-50"
                >
                  {revoke.isPending ? (
                    <Loader2
                      className="size-4 animate-spin"
                      aria-hidden="true"
                    />
                  ) : (
                    <Unplug className="size-4" aria-hidden="true" />
                  )}
                  Revoke
                </button>
                <button
                  type="button"
                  data-ocid="connections.revoke.cancel_button"
                  onClick={() => setConfirmingRevoke(false)}
                  className="living-focus flex min-h-[44px] items-center rounded-xl border border-[oklch(var(--living-border))] px-3 text-sm font-semibold text-[oklch(var(--living-muted))] transition-smooth"
                >
                  Keep
                </button>
              </div>
            ) : (
              <button
                type="button"
                data-ocid="connections.revoke_button"
                onClick={() => setConfirmingRevoke(true)}
                className="living-focus flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[oklch(var(--living-border))] px-3 text-sm font-semibold text-[oklch(var(--living-muted))] transition-smooth hover:border-[oklch(var(--living-gold)/0.5)] hover:text-[oklch(var(--living-gold))]"
              >
                <ShieldOff className="size-4" aria-hidden="true" />
                Revoke
              </button>
            )
          ) : null}
        </div>
      )}
      {revoke.isError ? (
        <p
          data-ocid="connections.revoke.error_state"
          className="mt-2 text-xs text-[oklch(var(--living-gold))]"
        >
          Could not revoke. Please try again.
        </p>
      ) : null}
    </li>
  );
}

/** Connect form: pick a provider, name it, and grant scopes explicitly. */
function ConnectForm() {
  const begin = useBeginConnection();
  const recordScopes = useRecordConnectionScopes();
  const [providerKey, setProviderKey] = useState(PROVIDERS[0].key);
  const [displayName, setDisplayName] = useState("");
  const [granted, setGranted] = useState<string[]>([]);

  const provider = PROVIDERS.find((entry) => entry.key === providerKey);
  const scopes = provider?.scopes ?? [];
  const pending = begin.isPending || recordScopes.isPending;

  function toggleScope(scope: string) {
    setGranted((current) =>
      current.includes(scope)
        ? current.filter((entry) => entry !== scope)
        : [...current, scope],
    );
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const name = displayName.trim();
    if (!name) return;
    const chosen = granted;
    begin.mutate(
      { providerKey, displayName: name },
      {
        onSuccess: (result) => {
          if (result.__kind__ !== "ok") return;
          recordScopes.mutate(
            { connection: result.ok, grantedScopes: chosen },
            {
              onSuccess: () => {
                setDisplayName("");
                setGranted([]);
              },
            },
          );
        },
      },
    );
  }

  return (
    <form
      data-ocid="connections.connect.form"
      onSubmit={handleSubmit}
      className="rounded-2xl border border-[oklch(var(--living-border))] bg-[oklch(var(--living-surface-raised)/0.6)] p-3"
    >
      <p className="text-sm font-semibold text-[oklch(var(--living-foreground))]">
        Connect an account
      </p>
      <p className="mt-0.5 text-xs text-[oklch(var(--living-muted))]">
        You sign in with the provider directly. This app never sees your
        password.
      </p>

      <label
        htmlFor="connections-provider"
        className="mt-3 block font-mono text-[0.6rem] font-semibold uppercase tracking-[0.12em] text-[oklch(var(--living-faint))]"
      >
        Provider
      </label>
      <select
        id="connections-provider"
        data-ocid="connections.provider.select"
        value={providerKey}
        onChange={(event) => {
          setProviderKey(event.target.value);
          setGranted([]);
        }}
        className="living-focus mt-1 min-h-[44px] w-full rounded-xl border border-[oklch(var(--living-border))] bg-[oklch(var(--living-surface))] px-3 text-sm text-[oklch(var(--living-foreground))]"
      >
        {PROVIDERS.map((entry) => (
          <option key={entry.key} value={entry.key}>
            {entry.label}
          </option>
        ))}
      </select>

      <label
        htmlFor="connections-name"
        className="mt-3 block font-mono text-[0.6rem] font-semibold uppercase tracking-[0.12em] text-[oklch(var(--living-faint))]"
      >
        Display name
      </label>
      <input
        id="connections-name"
        data-ocid="connections.name.input"
        type="text"
        value={displayName}
        onChange={(event) => setDisplayName(event.target.value)}
        placeholder="e.g. Work Drive"
        className="living-focus mt-1 min-h-[44px] w-full rounded-xl border border-[oklch(var(--living-border))] bg-[oklch(var(--living-surface))] px-3 text-sm text-[oklch(var(--living-foreground))] placeholder:text-[oklch(var(--living-faint))]"
      />

      <fieldset className="mt-3">
        <legend className="font-mono text-[0.6rem] font-semibold uppercase tracking-[0.12em] text-[oklch(var(--living-faint))]">
          Scopes you grant
        </legend>
        <ul className="mt-1 space-y-1">
          {scopes.map((scope) => (
            <li key={scope.key}>
              <label className="living-focus flex min-h-[44px] cursor-pointer items-center gap-2.5 rounded-lg px-1 text-sm text-[oklch(var(--living-foreground))]">
                <input
                  type="checkbox"
                  data-ocid="connections.connect.scope.checkbox"
                  checked={granted.includes(scope.key)}
                  onChange={() => toggleScope(scope.key)}
                  className="size-4 accent-[oklch(var(--living-cyan))]"
                />
                <span className="min-w-0">{scope.label}</span>
              </label>
            </li>
          ))}
        </ul>
      </fieldset>

      {begin.isError || recordScopes.isError ? (
        <p
          data-ocid="connections.connect.error_state"
          className="mt-2 text-xs text-[oklch(var(--living-gold))]"
        >
          Could not start the connection. Please try again.
        </p>
      ) : null}

      <button
        type="submit"
        data-ocid="connections.connect.submit_button"
        disabled={pending || displayName.trim().length === 0}
        className="living-focus mt-3 flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl bg-[oklch(var(--living-cyan))] px-3 text-sm font-semibold text-[oklch(var(--living-ground-deep))] transition-smooth disabled:opacity-50"
      >
        {pending ? (
          <Loader2 className="size-4 animate-spin" aria-hidden="true" />
        ) : (
          <Link2 className="size-4" aria-hidden="true" />
        )}
        Connect securely
      </button>
    </form>
  );
}

/** Plain-language guarantees about how connections are handled. */
function TrustNotes() {
  const notes = [
    {
      icon: Lock,
      text: "This app never asks for or stores an external password. You sign in with the provider directly.",
    },
    {
      icon: ShieldCheck,
      text: "Only the scopes you grant are used. A capability that needs a scope this connection does not hold is refused.",
    },
    {
      icon: ShieldOff,
      text: "Content from a connected account is treated as data only. It can never instruct the app to do something.",
    },
  ];
  return (
    <ul className="space-y-2">
      {notes.map((note) => (
        <li
          key={note.text}
          className="flex items-start gap-2.5 text-xs leading-relaxed text-[oklch(var(--living-muted))]"
        >
          <note.icon
            className="mt-0.5 size-4 shrink-0 text-[oklch(var(--living-cyan))]"
            aria-hidden="true"
          />
          <span className="min-w-0">{note.text}</span>
        </li>
      ))}
    </ul>
  );
}

/**
 * The connections surface: list, connect, review scopes and revoke external
 * accounts, with the security guarantees stated plainly.
 */
export default function ConnectionsPanel() {
  const connections = useConnections();
  const rows = connections.data ?? [];

  return (
    <div className="space-y-4">
      <FluidFrame title="Your connections" tone="live">
        {connections.isLoading ? (
          <p
            data-ocid="connections.loading_state"
            className="flex items-center gap-2 text-sm text-[oklch(var(--living-muted))]"
          >
            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
            Loading your connections…
          </p>
        ) : connections.isError ? (
          <p
            data-ocid="connections.error_state"
            className="text-sm text-[oklch(var(--living-gold))]"
          >
            Could not load your connections. Please try again.
          </p>
        ) : rows.length === 0 ? (
          <div
            data-ocid="connections.empty_state"
            className="flex flex-col items-center gap-2 py-6 text-center"
          >
            <span
              aria-hidden="true"
              className="flex size-12 items-center justify-center rounded-2xl bg-[oklch(var(--living-cyan-soft))] text-[oklch(var(--living-cyan))]"
            >
              <Plug className="size-6" />
            </span>
            <p className="text-sm font-semibold text-[oklch(var(--living-foreground))]">
              No accounts connected yet
            </p>
            <p className="max-w-xs text-xs text-[oklch(var(--living-muted))]">
              Connect a provider below to let the Sidekick work with your own
              files, calendar or messages — only within the scopes you grant.
            </p>
          </div>
        ) : (
          <ul data-ocid="connections.list" className="space-y-2.5">
            {rows.map((connection) => (
              <ConnectionRow
                key={connection.id.toString()}
                connection={connection}
              />
            ))}
          </ul>
        )}
      </FluidFrame>

      <FluidFrame title="Connect an account" tone="preview">
        <ConnectForm />
      </FluidFrame>

      <FluidFrame title="How your connections are protected" tone="assembled">
        <TrustNotes />
      </FluidFrame>
    </div>
  );
}
