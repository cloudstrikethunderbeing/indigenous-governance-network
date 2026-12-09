import {
  BookmarkCheck,
  BookmarkPlus,
  History,
  ShieldCheck,
} from "lucide-react";
import { useState } from "react";

import { type LanguageEntry, LanguageEntryStatus } from "@/backend";
import { EntryHistory } from "@/components/os/languages/EntryHistory";
import { ReviewControls } from "@/components/os/languages/ReviewControls";
import {
  FIELD_CLASS,
  RecordingButton,
  VerifyChip,
  accessLabel,
  errorText,
  statusLabel,
} from "@/components/os/languages/languageUi";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { usePrincipalScope } from "@/hooks/useEngine";
import { useCustodianWithdrawEntry } from "@/hooks/useLanguages";

/** One archive entry: the word, its translation and meaning, chips and actions. */
export function LanguageEntryCard({
  entry,
  ocid,
  canReview = false,
  reviewOpen = false,
  saved = false,
  onSave,
}: {
  entry: LanguageEntry;
  ocid: string;
  canReview?: boolean;
  reviewOpen?: boolean;
  saved?: boolean;
  onSave?: () => void;
}) {
  const [showHistory, setShowHistory] = useState(false);
  const [showReview, setShowReview] = useState(reviewOpen);
  const [confirmWithdraw, setConfirmWithdraw] = useState(false);
  const [withdrawReason, setWithdrawReason] = useState("");
  const [withdrawError, setWithdrawError] = useState<string | null>(null);
  const [withdrawDone, setWithdrawDone] = useState(false);
  const withdraw = useCustodianWithdrawEntry();
  const principal = usePrincipalScope();
  const status = statusLabel(entry.status);
  const canSelfWithdraw =
    !canReview &&
    principal !== "visitor" &&
    entry.contributor.toText() === principal &&
    entry.status !== LanguageEntryStatus.withdrawn;

  const submitWithdraw = async () => {
    setWithdrawError(null);
    try {
      await withdraw.mutateAsync({
        id: entry.id,
        note: withdrawReason.trim() || "Withdrawn by contributor",
      });
      setWithdrawDone(true);
      setConfirmWithdraw(false);
      setWithdrawReason("");
    } catch (e) {
      setWithdrawError(
        errorText(e, "Your entry could not be withdrawn. Try again."),
      );
    }
  };

  return (
    <article data-ocid={ocid} className="sov-glass-panel">
      <div className="sov-lex py-2">
        <p className="sov-lex-source">
          {entry.language}
          {entry.dialect ? ` · ${entry.dialect}` : ""}
        </p>
        <h3 className="sov-lex-word !text-4xl sm:!text-5xl">{entry.term}</h3>
        {entry.pronunciation?.trim() ? (
          <p className="sov-lex-pron" data-ocid={`${ocid}.pronunciation`}>
            <span className="sov-lex-pron-label">Pronunciation</span>{" "}
            {entry.pronunciation.trim()}
          </p>
        ) : null}
        {entry.translation ? (
          <p className="sov-lex-pron">{entry.translation}</p>
        ) : null}
        {entry.meaning ? (
          <p className="sov-lex-meaning">{entry.meaning}</p>
        ) : null}
        {entry.notes ? (
          <p className="sov-glass-muted max-w-prose text-xs">{entry.notes}</p>
        ) : null}
        <div className="sov-lex-chips">
          <VerifyChip classification={entry.classification} />
          {status ? <span className="sov-lex-chip">{status}</span> : null}
          <span className="sov-lex-chip">{accessLabel(entry.accessLevel)}</span>
          {entry.consent.aiUseAllowed ? (
            <span className="sov-lex-chip">Kin may teach</span>
          ) : null}
        </div>
        <div className="sov-lex-actions">
          <RecordingButton entry={entry} ocid={`${ocid}.play_button`} />
          {onSave ? (
            <button
              type="button"
              className="sov-lex-action"
              aria-label={
                saved
                  ? `${entry.term} is in My words`
                  : `Save ${entry.term} to My words`
              }
              aria-pressed={saved}
              disabled={saved}
              data-ocid={`${ocid}.save_button`}
              onClick={onSave}
            >
              {saved ? <BookmarkCheck /> : <BookmarkPlus />}
            </button>
          ) : null}
          <button
            type="button"
            className="sov-lex-action"
            aria-label={`${showHistory ? "Hide" : "Show"} history of ${entry.term}`}
            aria-pressed={showHistory}
            data-ocid={`${ocid}.history_button`}
            onClick={() => setShowHistory((v) => !v)}
          >
            <History />
          </button>
          {canReview ? (
            <button
              type="button"
              className="sov-lex-action"
              aria-label={`${showReview ? "Hide" : "Show"} custodian review for ${entry.term}`}
              aria-pressed={showReview}
              data-ocid={`${ocid}.review_button`}
              onClick={() => setShowReview((v) => !v)}
            >
              <ShieldCheck />
            </button>
          ) : null}
        </div>
        {showHistory ? (
          <EntryHistory id={entry.id} ocid={`${ocid}.history`} />
        ) : null}
        {canReview && showReview ? (
          <ReviewControls entry={entry} ocid={`${ocid}.review`} />
        ) : null}
        {canSelfWithdraw ? (
          <div className="w-full space-y-2 text-left">
            {confirmWithdraw ? (
              <div data-ocid={`${ocid}.withdraw_dialog`} className="space-y-2">
                <p className="sov-glass-muted text-sm">
                  Withdraw your entry from the archive? It will no longer be
                  shared with the community.
                </p>
                <Input
                  aria-label="Reason for withdrawing (optional)"
                  value={withdrawReason}
                  maxLength={200}
                  onChange={(e) => setWithdrawReason(e.target.value)}
                  placeholder="Reason (optional)"
                  className={FIELD_CLASS}
                  data-ocid={`${ocid}.withdraw_reason_input`}
                />
                <div className="flex flex-col gap-2 sm:flex-row">
                  <Button
                    type="button"
                    disabled={withdraw.isPending}
                    className="min-h-11 rounded-full"
                    data-ocid={`${ocid}.withdraw_confirm_button`}
                    onClick={() => void submitWithdraw()}
                  >
                    {withdraw.isPending ? "Withdrawing…" : "Confirm withdraw"}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    disabled={withdraw.isPending}
                    className="min-h-11 rounded-full"
                    data-ocid={`${ocid}.withdraw_cancel_button`}
                    onClick={() => {
                      setConfirmWithdraw(false);
                      setWithdrawError(null);
                    }}
                  >
                    Keep my entry
                  </Button>
                </div>
              </div>
            ) : (
              <Button
                type="button"
                variant="outline"
                className="min-h-11 rounded-full"
                data-ocid={`${ocid}.withdraw_button`}
                onClick={() => {
                  setConfirmWithdraw(true);
                  setWithdrawDone(false);
                  setWithdrawError(null);
                }}
              >
                Withdraw my entry
              </Button>
            )}
          </div>
        ) : null}
        {withdrawError ? (
          <p
            role="alert"
            data-ocid={`${ocid}.withdraw_error_state`}
            className="text-sm text-destructive"
          >
            {withdrawError}
          </p>
        ) : null}
        {withdrawDone ? (
          <output
            data-ocid={`${ocid}.withdraw_success_state`}
            className="sov-glass-muted block text-sm"
          >
            Withdrawn from the archive.
          </output>
        ) : null}
      </div>
    </article>
  );
}
