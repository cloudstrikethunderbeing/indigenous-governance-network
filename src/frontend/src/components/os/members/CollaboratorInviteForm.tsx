import { FileText, Folder, Loader2 } from "lucide-react";

import {
  type Nation,
  type NationId,
  ShareResourceKind,
  type WorkspacePermission,
} from "@/backend";
import { useNationProjects } from "@/hooks/useCollective";
import { useNationDocuments, useNationFiles } from "@/hooks/useSovereign";

import { inviteFieldClass, inviteLabelClass, permissionKey } from "./inviteUi";

export interface SelectedResource {
  permission: WorkspacePermission;
  name: string;
}

export interface CollaboratorFormState {
  recipientLabel: string;
  recipientEmail: string;
  workspace: string;
  resources: SelectedResource[];
  expiresInDays: string;
  message: string;
  deliverByEmail: boolean;
}

export const EMPTY_COLLABORATOR_FORM: CollaboratorFormState = {
  recipientLabel: "",
  recipientEmail: "",
  workspace: "",
  resources: [],
  expiresInDays: "7",
  message: "",
  deliverByEmail: true,
};

const EXPIRY_OPTIONS = [
  { value: "1", label: "1 day" },
  { value: "3", label: "3 days" },
  { value: "7", label: "7 days" },
  { value: "14", label: "14 days" },
  { value: "30", label: "30 days" },
];

/** The files, documents and projects of one workspace, each opt-in. */
function ResourcePicker({
  nation,
  selected,
  onToggle,
}: {
  nation: NationId;
  selected: SelectedResource[];
  onToggle: (resource: SelectedResource) => void;
}) {
  const documents = useNationDocuments(nation);
  const files = useNationFiles(nation, null);
  const projects = useNationProjects(nation);
  const loading = documents.isLoading || files.isLoading || projects.isLoading;
  const chosen = new Set(selected.map((r) => permissionKey(r.permission)));

  const options: SelectedResource[] = [
    ...(documents.data ?? []).map((d) => ({
      permission: {
        resourceKind: ShareResourceKind.document,
        resourceId: d.id,
      },
      name: d.title,
    })),
    ...(files.data ?? []).map((f) => ({
      permission: { resourceKind: ShareResourceKind.file, resourceId: f.id },
      name: f.name,
    })),
    ...(projects.data ?? []).map((p) => ({
      permission: {
        resourceKind: ShareResourceKind.project,
        resourceId: p.project.id,
      },
      name: p.project.title,
    })),
  ];

  if (loading) {
    return (
      <p
        data-ocid="invite.collaborator.resources.loading_state"
        className="flex items-center gap-2 text-sm text-muted-foreground"
      >
        <Loader2 className="size-4 animate-spin" aria-hidden="true" />
        Loading items…
      </p>
    );
  }
  if (options.length === 0) {
    return (
      <p
        data-ocid="invite.collaborator.resources.empty_state"
        className="text-sm text-muted-foreground"
      >
        This workspace has no files, documents or projects to share yet.
      </p>
    );
  }
  return (
    <ul
      data-ocid="invite.collaborator.resources.list"
      className="max-h-56 space-y-1 overflow-y-auto rounded-lg border border-border p-1"
    >
      {options.map((option, index) => {
        const key = permissionKey(option.permission);
        const Icon =
          option.permission.resourceKind === ShareResourceKind.project
            ? Folder
            : FileText;
        return (
          <li key={key}>
            <label className="flex min-h-[44px] cursor-pointer items-center gap-3 rounded-md px-2 hover:bg-muted">
              <input
                type="checkbox"
                data-ocid={`invite.collaborator.resources.checkbox.${index + 1}`}
                checked={chosen.has(key)}
                onChange={() => onToggle(option)}
                className="size-4 accent-[oklch(var(--primary))]"
              />
              <Icon
                className="size-4 shrink-0 text-muted-foreground"
                aria-hidden="true"
              />
              <span className="min-w-0 flex-1 truncate text-sm text-foreground">
                {option.name}
              </span>
              <span className="shrink-0 text-xs capitalize text-muted-foreground">
                {option.permission.resourceKind}
              </span>
            </label>
          </li>
        );
      })}
    </ul>
  );
}

/** The workspace collaborator form; it only edits a local draft. */
export default function CollaboratorInviteForm({
  form,
  nations,
  onChange,
}: {
  form: CollaboratorFormState;
  nations: Nation[];
  onChange: (next: CollaboratorFormState) => void;
}) {
  const workspace = nations.find((n) => n.id.toString() === form.workspace);
  const set = (patch: Partial<CollaboratorFormState>) =>
    onChange({ ...form, ...patch });

  function toggle(resource: SelectedResource) {
    const key = permissionKey(resource.permission);
    const exists = form.resources.some(
      (r) => permissionKey(r.permission) === key,
    );
    set({
      resources: exists
        ? form.resources.filter((r) => permissionKey(r.permission) !== key)
        : [...form.resources, resource],
    });
  }

  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="invite-recipient" className={inviteLabelClass}>
            Who is this for?
          </label>
          <input
            id="invite-recipient"
            data-ocid="invite.collaborator.recipient.input"
            value={form.recipientLabel}
            onChange={(e) => set({ recipientLabel: e.target.value })}
            placeholder="Their name"
            autoComplete="off"
            className={inviteFieldClass}
          />
        </div>
        <div>
          <label htmlFor="invite-email" className={inviteLabelClass}>
            Email (optional)
          </label>
          <input
            id="invite-email"
            type="email"
            inputMode="email"
            data-ocid="invite.collaborator.email.input"
            value={form.recipientEmail}
            onChange={(e) => set({ recipientEmail: e.target.value })}
            placeholder="name@example.com"
            autoComplete="off"
            className={inviteFieldClass}
          />
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="invite-workspace" className={inviteLabelClass}>
            Workspace
          </label>
          <select
            id="invite-workspace"
            data-ocid="invite.collaborator.workspace.select"
            value={form.workspace}
            onChange={(e) => set({ workspace: e.target.value, resources: [] })}
            className={inviteFieldClass}
          >
            <option value="">Choose a workspace</option>
            {nations.map((n) => (
              <option key={n.id.toString()} value={n.id.toString()}>
                {n.name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="invite-expiry" className={inviteLabelClass}>
            Link stays open for
          </label>
          <select
            id="invite-expiry"
            data-ocid="invite.collaborator.expiry.select"
            value={form.expiresInDays}
            onChange={(e) => set({ expiresInDays: e.target.value })}
            className={inviteFieldClass}
          >
            {EXPIRY_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {workspace ? (
        <fieldset>
          <legend className={inviteLabelClass}>
            Share specific items (optional)
          </legend>
          <p className="mb-2 text-xs text-muted-foreground">
            Nothing is shared unless you tick it here.
          </p>
          <ResourcePicker
            nation={workspace.id}
            selected={form.resources}
            onToggle={toggle}
          />
        </fieldset>
      ) : null}

      <div>
        <label htmlFor="invite-message" className={inviteLabelClass}>
          Message (optional)
        </label>
        <textarea
          id="invite-message"
          data-ocid="invite.collaborator.message.textarea"
          value={form.message}
          onChange={(e) => set({ message: e.target.value })}
          rows={3}
          placeholder="A short note about why you're inviting them"
          className={`${inviteFieldClass} py-2.5 leading-relaxed`}
        />
      </div>

      {form.recipientEmail.trim() ? (
        <label className="flex min-h-[44px] items-center gap-3 text-sm text-foreground">
          <input
            type="checkbox"
            data-ocid="invite.collaborator.email.checkbox"
            checked={form.deliverByEmail}
            onChange={(e) => set({ deliverByEmail: e.target.checked })}
            className="size-4 accent-[oklch(var(--primary))]"
          />
          Also send it by email when email is available
        </label>
      ) : null}
    </div>
  );
}
