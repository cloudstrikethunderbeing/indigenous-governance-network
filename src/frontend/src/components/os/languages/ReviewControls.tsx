import { useState } from "react";

import type { LanguageEntry } from "@/backend";
import {
  FIELD_CLASS,
  errorText,
  parsePrincipals,
} from "@/components/os/languages/languageUi";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  useCustodianApproveEntry,
  useCustodianCorrectEntry,
  useCustodianRestrictEntry,
  useCustodianWithdrawEntry,
} from "@/hooks/useLanguages";

type ReviewAction = "approve" | "correct" | "restrict" | "withdraw";

const ACTIONS: { key: ReviewAction; label: string; done: string }[] = [
  { key: "approve", label: "Approve", done: "Approved for the community." },
  { key: "correct", label: "Correct", done: "Correction saved." },
  { key: "restrict", label: "Restrict", done: "Now limited to named members." },
  { key: "withdraw", label: "Withdraw", done: "Withdrawn from the archive." },
];

/** Custodian approve, correct, restrict and withdraw, each with a reason. */
export function ReviewControls({
  entry,
  ocid,
}: {
  entry: LanguageEntry;
  ocid: string;
}) {
  const [action, setAction] = useState<ReviewAction | null>(null);
  const [reason, setReason] = useState("");
  const [term, setTerm] = useState(entry.term);
  const [translation, setTranslation] = useState(entry.translation);
  const [meaning, setMeaning] = useState(entry.meaning);
  const [members, setMembers] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);

  const approve = useCustodianApproveEntry();
  const correct = useCustodianCorrectEntry();
  const restrict = useCustodianRestrictEntry();
  const withdraw = useCustodianWithdrawEntry();
  const pending =
    approve.isPending ||
    correct.isPending ||
    restrict.isPending ||
    withdraw.isPending;

  const choose = (next: ReviewAction) => {
    setAction(action === next ? null : next);
    setError(null);
    setDone(null);
  };

  const submit = async () => {
    if (!action) return;
    const note = reason.trim();
    if (!note)
      return setError("Add a short reason so the community can see why.");
    setError(null);
    try {
      if (action === "approve")
        await approve.mutateAsync({ id: entry.id, note });
      if (action === "withdraw")
        await withdraw.mutateAsync({ id: entry.id, note });
      if (action === "correct") {
        if (!term.trim())
          return setError("The corrected word cannot be empty.");
        await correct.mutateAsync({
          id: entry.id,
          correction: {
            term: term.trim(),
            translation: translation.trim(),
            meaning: meaning.trim(),
            note,
          },
        });
      }
      if (action === "restrict") {
        const allowed = parsePrincipals(members);
        if (!allowed || allowed.length === 0)
          return setError("Enter at least one valid member ID.");
        await restrict.mutateAsync({ id: entry.id, allowed, note });
      }
      setDone(ACTIONS.find((a) => a.key === action)?.done ?? "Saved.");
      setAction(null);
      setReason("");
    } catch (e) {
      setError(errorText(e, "That review could not be saved. Try again."));
    }
  };

  return (
    <div data-ocid={`${ocid}.panel`} className="w-full space-y-3 text-left">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {ACTIONS.map((a) => (
          <Button
            key={a.key}
            type="button"
            variant={action === a.key ? "default" : "outline"}
            aria-pressed={action === a.key}
            className="min-h-11 rounded-full"
            data-ocid={`${ocid}.${a.key}_button`}
            onClick={() => choose(a.key)}
          >
            {a.label}
          </Button>
        ))}
      </div>

      {action === "correct" ? (
        <div className="space-y-2">
          <div className="grid gap-2 sm:grid-cols-3">
            <Input
              aria-label="Corrected word"
              value={term}
              onChange={(e) => setTerm(e.target.value)}
              className={FIELD_CLASS}
              data-ocid={`${ocid}.term_input`}
            />
            <Input
              aria-label="Corrected translation"
              value={translation}
              onChange={(e) => setTranslation(e.target.value)}
              className={FIELD_CLASS}
              data-ocid={`${ocid}.translation_input`}
            />
            <Input
              aria-label="Corrected meaning"
              value={meaning}
              onChange={(e) => setMeaning(e.target.value)}
              className={FIELD_CLASS}
              data-ocid={`${ocid}.meaning_input`}
            />
          </div>
          {entry.pronunciation?.trim() ? (
            <p
              className="sov-glass-muted text-xs"
              data-ocid={`${ocid}.pronunciation`}
            >
              The contributor's pronunciation guidance is kept with the
              correction: {entry.pronunciation.trim()}
            </p>
          ) : null}
        </div>
      ) : null}

      {action === "restrict" ? (
        <div className="space-y-1">
          <Label htmlFor={`${ocid}-members`}>Member IDs who may see it</Label>
          <Textarea
            id={`${ocid}-members`}
            value={members}
            onChange={(e) => setMembers(e.target.value)}
            placeholder="One per line or separated by commas"
            className="bg-background/60"
            data-ocid={`${ocid}.members_textarea`}
          />
        </div>
      ) : null}

      {action ? (
        <div className="flex flex-col gap-2 sm:flex-row">
          <Input
            aria-label="Reason"
            value={reason}
            maxLength={200}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Short reason"
            className={`${FIELD_CLASS} flex-1`}
            data-ocid={`${ocid}.reason_input`}
          />
          <Button
            type="button"
            disabled={pending}
            className="min-h-11 rounded-full"
            data-ocid={`${ocid}.confirm_button`}
            onClick={() => void submit()}
          >
            {pending ? "Saving…" : `Confirm ${action}`}
          </Button>
        </div>
      ) : null}

      {error ? (
        <p
          role="alert"
          data-ocid={`${ocid}.error_state`}
          className="text-sm text-destructive"
        >
          {error}
        </p>
      ) : null}
      {done ? (
        <p
          data-ocid={`${ocid}.success_state`}
          className="sov-glass-muted text-sm"
        >
          {done}
        </p>
      ) : null}
    </div>
  );
}
