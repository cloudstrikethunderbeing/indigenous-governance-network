import { type FormEvent, useEffect, useState } from "react";

import type { LanguageNationId } from "@/backend";
import { FIELD_CLASS, errorText } from "@/components/os/languages/languageUi";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { useLanguageLimits, useSetLanguageLimits } from "@/hooks/useLanguages";

const MB = 1_048_576;
interface LimitsDraft {
  recordingMb: string;
  seconds: string;
  storageMb: string;
}
const FIELDS: { key: keyof LimitsDraft; label: string; unit: string }[] = [
  { key: "recordingMb", label: "Largest recording", unit: "MB" },
  { key: "seconds", label: "Longest recording", unit: "seconds" },
  { key: "storageMb", label: "Total archive storage", unit: "MB" },
];

/** Custodian settings for one community's recording and storage limits. */
export function LimitsSettings({ nationId }: { nationId: LanguageNationId }) {
  const limits = useLanguageLimits(nationId);
  const save = useSetLanguageLimits();
  const [draft, setDraft] = useState<LimitsDraft | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (limits.data && draft === null) {
      setDraft({
        recordingMb: (Number(limits.data.maxRecordingBytes) / MB).toString(),
        seconds: limits.data.maxRecordingSeconds.toString(),
        storageMb: (Number(limits.data.maxStorageBytes) / MB).toString(),
      });
    }
  }, [limits.data, draft]);

  if (limits.isLoading || (!draft && !limits.isError)) {
    return (
      <Skeleton
        data-ocid="languages.limits.loading_state"
        className="h-56 w-full rounded-[1.25rem]"
      />
    );
  }
  if (limits.isError || !draft) {
    return (
      <p
        data-ocid="languages.limits.error_state"
        className="text-sm text-destructive"
      >
        {errorText(limits.error, "The limits could not be loaded.")}
      </p>
    );
  }

  const submit = (event: FormEvent) => {
    event.preventDefault();
    setDone(false);
    const values = FIELDS.map((f) => Number(draft[f.key]));
    if (values.some((v) => !Number.isFinite(v) || v <= 0)) {
      setError("Each limit must be a number above zero.");
      return;
    }
    setError(null);
    const [recordingMb, seconds, storageMb] = values;
    save.mutate(
      {
        nationId,
        limits: {
          maxRecordingBytes: BigInt(Math.round(recordingMb * MB)),
          maxRecordingSeconds: BigInt(Math.round(seconds)),
          maxStorageBytes: BigInt(Math.round(storageMb * MB)),
        },
      },
      {
        onSuccess: () => setDone(true),
        onError: (e) =>
          setError(errorText(e, "The limits could not be saved.")),
      },
    );
  };

  return (
    <form
      onSubmit={submit}
      data-ocid="languages.limits.panel"
      className="sov-glass-panel space-y-4"
    >
      <p className="sov-glass-muted text-sm">
        Keep recordings within what your community wants to store.
      </p>
      {FIELDS.map((f) => (
        <div key={f.key} className="space-y-1">
          <Label htmlFor={`limit-${f.key}`}>
            {f.label} <span className="sov-glass-muted">({f.unit})</span>
          </Label>
          <Input
            id={`limit-${f.key}`}
            type="number"
            inputMode="decimal"
            min="0"
            step="any"
            value={draft[f.key]}
            onChange={(e) => setDraft({ ...draft, [f.key]: e.target.value })}
            className={FIELD_CLASS}
            data-ocid={`languages.limits.${f.key}_input`}
          />
        </div>
      ))}
      {error ? (
        <p
          role="alert"
          data-ocid="languages.limits.error_state"
          className="text-sm text-destructive"
        >
          {error}
        </p>
      ) : null}
      {done ? (
        <p
          data-ocid="languages.limits.success_state"
          className="sov-glass-muted text-sm"
        >
          Limits saved.
        </p>
      ) : null}
      <Button
        type="submit"
        disabled={save.isPending}
        className="min-h-11 w-full rounded-full"
        data-ocid="languages.limits.save_button"
      >
        {save.isPending ? "Saving…" : "Save limits"}
      </Button>
    </form>
  );
}
