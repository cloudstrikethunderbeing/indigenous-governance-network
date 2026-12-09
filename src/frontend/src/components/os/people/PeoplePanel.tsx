import FluidFrame from "@/components/os/living/FluidFrame";
import {
  type PersonInput,
  peopleResultMessage,
  useAddMyPerson,
  useDeleteMyPerson,
  useLinkInvitationToPerson,
  useMyPendingInvitationMatches,
  useMyPeople,
  useMyPeopleSuggestions,
  useUpdateMyPerson,
} from "@/hooks/usePeople";
import { Link } from "@tanstack/react-router";
import { Lock, Plus, RotateCcw, UserPlus, Users } from "lucide-react";
import { useMemo, useState } from "react";

import InvitationMatches from "./InvitationMatches";
import PeopleSuggestions from "./PeopleSuggestions";
import PersonEditor from "./PersonEditor";
import PersonRow from "./PersonRow";
import { noticeClass, primaryButtonClass, quietButtonClass } from "./peopleUi";

const SKELETON_IDS = Array.from(
  { length: 3 },
  (_, i) => `people-skeleton-${i}`,
);

const emptyBoxClass =
  "rounded-xl border border-dashed border-[oklch(var(--living-border))] px-4 py-6 text-center text-sm text-[oklch(var(--living-muted))]";

/**
 * The private People section: Kin's pending suggestions first, then invitation
 * matches awaiting confirmation, then the person's own People records with
 * add, edit, link and delete. Everything here is private to the owner.
 */
export default function PeoplePanel({ signedIn }: { signedIn: boolean }) {
  const people = useMyPeople();
  const suggestions = useMyPeopleSuggestions();
  const matches = useMyPendingInvitationMatches();
  const add = useAddMyPerson();
  // Row mutations are created once here and passed down, never per row.
  const update = useUpdateMyPerson();
  const remove = useDeleteMyPerson();
  const link = useLinkInvitationToPerson();
  const [adding, setAdding] = useState(false);
  const [retryInput, setRetryInput] = useState<PersonInput | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const handleAdd = (input: PersonInput) => {
    setAdding(false);
    setNotice(null);
    const reopen = (message: string) => {
      setRetryInput(input);
      setAdding(true);
      setNotice(message);
    };
    add.mutate(input, {
      onSuccess: (result) => {
        const message = peopleResultMessage(result);
        if (message) reopen(message);
        else {
          setRetryInput(null);
          setNotice(`${input.name} added to your People.`);
        }
      },
      onError: () => reopen("That person could not be added. Try again."),
    });
  };

  const listResult = people.data;
  const suggestionData = suggestions.data;
  const suggestionList = useMemo(
    () =>
      suggestionData?.__kind__ === "success" ? suggestionData.success : [],
    [suggestionData],
  );
  const matchData = matches.data;
  const matchList = useMemo(
    () => (matchData?.__kind__ === "success" ? matchData.success : []),
    [matchData],
  );

  const renderList = () => {
    if (people.isError) {
      return (
        <div data-ocid="people.error_state" className={emptyBoxClass}>
          <p>Your People could not be loaded.</p>
          <button
            type="button"
            data-ocid="people.retry_button"
            onClick={() => void people.refetch()}
            className={`${quietButtonClass} mt-3`}
          >
            <RotateCcw className="size-4" aria-hidden="true" />
            Try again
          </button>
        </div>
      );
    }
    if (!listResult) {
      return (
        <ul
          data-ocid="people.loading_state"
          aria-busy="true"
          aria-label="Loading your People"
          className="space-y-3"
        >
          {SKELETON_IDS.map((id) => (
            <li key={id} className="space-y-2">
              <div className="h-4 w-2/5 animate-pulse rounded bg-[oklch(var(--living-border))]" />
              <div className="h-3 w-3/5 animate-pulse rounded bg-[oklch(var(--living-border)/0.6)]" />
            </li>
          ))}
        </ul>
      );
    }
    if (listResult.__kind__ !== "success") {
      return (
        <p data-ocid="people.denied_state" className={emptyBoxClass}>
          {listResult.permissionDenied.message}
        </p>
      );
    }
    if (listResult.success.length === 0) {
      return (
        <div data-ocid="people.empty_state" className={emptyBoxClass}>
          <Users
            className="mx-auto mb-2 size-6 text-[oklch(var(--living-faint))]"
            aria-hidden="true"
          />
          <p className="font-display text-base text-[oklch(var(--living-foreground))]">
            No people yet
          </p>
          <p className="mt-1">
            Add someone yourself, or save one of Kin's suggestions.
          </p>
        </div>
      );
    }
    return (
      <ul
        data-ocid="people.list"
        className="divide-y divide-[oklch(var(--living-border))]"
      >
        {listResult.success.map((person, index) => (
          <PersonRow
            key={person.id.toString()}
            person={person}
            position={index + 1}
            update={update}
            remove={remove}
            link={link}
          />
        ))}
      </ul>
    );
  };

  return (
    <div data-ocid="people.section">
      <FluidFrame title="People" tone="live">
        <p className="flex items-start gap-1.5 text-sm leading-relaxed text-[oklch(var(--living-muted))]">
          <Lock className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
          <span>
            Private to you. Kin suggests, you decide — nothing is merged or
            linked without your confirmation.
          </span>
        </p>

        {!signedIn ? (
          <p data-ocid="people.signed_out" className={`${emptyBoxClass} mt-3`}>
            Sign in to see and manage your People.
          </p>
        ) : (
          <div className="mt-3">
            <PeopleSuggestions suggestions={suggestionList} />
            <InvitationMatches matches={matchList} />

            {adding ? (
              <div className="mb-3">
                <PersonEditor
                  initial={retryInput ?? undefined}
                  idPrefix="person-new"
                  ocidPrefix="people.add_editor"
                  submitLabel="Add person"
                  pending={add.isPending}
                  onSubmit={handleAdd}
                  onCancel={() => {
                    setRetryInput(null);
                    setAdding(false);
                  }}
                />
              </div>
            ) : (
              <button
                type="button"
                data-ocid="people.add_button"
                onClick={() => setAdding(true)}
                disabled={add.isPending}
                className={`${primaryButtonClass} mb-3`}
              >
                <Plus className="size-4" aria-hidden="true" />
                {add.isPending ? "Adding…" : "Add person"}
              </button>
            )}

            {renderList()}

            <Link
              to="/os/members"
              hash="invite"
              data-ocid="people.invite_link"
              className={`${quietButtonClass} mt-3 w-full`}
            >
              <UserPlus className="size-4" aria-hidden="true" />
              Invite someone
            </Link>
          </div>
        )}

        {notice ? (
          <p
            data-ocid="people.notice"
            aria-live="polite"
            className={noticeClass}
          >
            {notice}
          </p>
        ) : null}
      </FluidFrame>
    </div>
  );
}
