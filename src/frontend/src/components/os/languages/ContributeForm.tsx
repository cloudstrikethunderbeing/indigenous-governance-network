import { ExternalBlob } from "@caffeineai/object-storage";
import { Mic } from "lucide-react";
import { type FormEvent, useState } from "react";

import {
  type LanguageAccessLevel,
  LanguageClassification,
  type LanguageNationId,
} from "@/backend";
import {
  FIELD_CLASS,
  errorText,
  parsePrincipals,
} from "@/components/os/languages/languageUi";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { useAddLanguageEntry, useLanguageLimits } from "@/hooks/useLanguages";

type Access = "private" | "communityOnly" | "restricted" | "public";
const ACCESS: { key: Access; label: string; hint: string }[] = [
  { key: "private", label: "Private", hint: "Only you and custodians" },
  {
    key: "communityOnly",
    label: "Community only",
    hint: "Members of this community",
  },
  {
    key: "restricted",
    label: "Named members",
    hint: "Only the people you list",
  },
  { key: "public", label: "Public", hint: "Anyone, once approved" },
];
const TEXT_FIELDS = [
  { key: "term", label: "Word or phrase", required: true },
  { key: "translation", label: "Translation" },
  { key: "meaning", label: "Meaning" },
  { key: "dialect", label: "Dialect" },
  { key: "pronunciation", label: "Pronunciation guidance (optional)" },
] as const;

interface Draft {
  language: string;
  term: string;
  translation: string;
  meaning: string;
  dialect: string;
  pronunciation: string;
  notes: string;
  speaker: string;
  members: string;
}
const EMPTY: Draft = {
  language: "",
  term: "",
  translation: "",
  meaning: "",
  dialect: "",
  pronunciation: "",
  notes: "",
  speaker: "",
  members: "",
};
const mb = (bytes: bigint) => (Number(bytes) / 1_048_576).toFixed(1);

function readDuration(file: File): Promise<number> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const audio = new Audio();
    audio.preload = "metadata";
    audio.onloadedmetadata = () => {
      URL.revokeObjectURL(url);
      resolve(Number.isFinite(audio.duration) ? Math.ceil(audio.duration) : 0);
    };
    audio.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(0);
    };
    audio.src = url;
  });
}

/** Contribute a word with consent, an access level and an optional recording. */
export function ContributeForm({
  nationId,
  languages,
}: { nationId: LanguageNationId; languages: string[] }) {
  const [draft, setDraft] = useState<Draft>({
    ...EMPTY,
    language: languages[0] ?? "",
  });
  const [access, setAccess] = useState<Access>("communityOnly");
  const [aiAllowed, setAiAllowed] = useState(false);
  const [consent, setConsent] = useState(false);
  const [audio, setAudio] = useState<{ file: File; seconds: number } | null>(
    null,
  );
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const limits = useLanguageLimits(nationId).data;
  const add = useAddLanguageEntry();
  const set = (key: keyof Draft) => (value: string) =>
    setDraft((d) => ({ ...d, [key]: value }));

  const pickAudio = async (file: File | undefined) => {
    setError(null);
    if (!file) return setAudio(null);
    const seconds = await readDuration(file);
    if (limits && BigInt(file.size) > limits.maxRecordingBytes)
      return setError(
        `This recording is ${mb(BigInt(file.size))} MB. The community allows up to ${mb(limits.maxRecordingBytes)} MB per recording.`,
      );
    if (limits && BigInt(seconds) > limits.maxRecordingSeconds)
      return setError(
        `This recording is ${seconds} seconds long. The community allows up to ${limits.maxRecordingSeconds.toString()} seconds.`,
      );
    setAudio({ file, seconds });
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setDone(false);
    if (!draft.language.trim() || !draft.term.trim())
      return setError("Add the language and the word.");
    if (!consent)
      return setError("Please confirm the speaker's consent first.");
    let accessLevel: LanguageAccessLevel;
    if (access === "restricted") {
      const allowed = parsePrincipals(draft.members);
      if (!allowed || allowed.length === 0)
        return setError("List at least one valid member ID.");
      accessLevel = { __kind__: "restricted", restricted: allowed };
    } else {
      accessLevel =
        access === "private"
          ? { __kind__: "private", private: null }
          : access === "public"
            ? { __kind__: "public", public: null }
            : { __kind__: "communityOnly", communityOnly: null };
    }
    setError(null);
    try {
      let recording: ExternalBlob | undefined;
      if (audio) {
        const bytes = new Uint8Array(await audio.file.arrayBuffer());
        setProgress(0);
        recording = ExternalBlob.fromBytes(
          bytes,
          audio.file.type || "audio/webm",
          audio.file.name,
        ).withUploadProgress((pct) => setProgress(pct));
      }
      await add.mutateAsync({
        nationId,
        language: draft.language.trim(),
        term: draft.term.trim(),
        translation: draft.translation.trim(),
        meaning: draft.meaning.trim(),
        dialect: draft.dialect.trim(),
        pronunciation: draft.pronunciation.trim() || undefined,
        notes: draft.notes.trim(),
        accessLevel,
        classification: LanguageClassification.contributed,
        consent: {
          consentGiven: true,
          aiUseAllowed: aiAllowed,
          scope:
            ACCESS.find((a) => a.key === access)?.label ?? "Community only",
          speakerName: draft.speaker.trim() || undefined,
        },
        recording,
        durationSeconds: BigInt(audio?.seconds ?? 0),
        sizeBytes: BigInt(audio?.file.size ?? 0),
      });
      setDraft((d) => ({ ...EMPTY, language: d.language }));
      setAudio(null);
      setConsent(false);
      setAiAllowed(false);
      setDone(true);
    } catch (e) {
      setError(
        errorText(
          e,
          "The word could not be saved. Check your connection and try again.",
        ),
      );
    } finally {
      setProgress(null);
    }
  };

  return (
    <form
      onSubmit={(e) => void submit(e)}
      data-ocid="languages.contribute.panel"
      className="sov-glass-panel space-y-4"
    >
      <div className="space-y-1">
        <Label htmlFor="lang-language">Language</Label>
        <Input
          id="lang-language"
          list="lang-language-options"
          value={draft.language}
          onChange={(e) => set("language")(e.target.value)}
          className={FIELD_CLASS}
          data-ocid="languages.contribute.language_input"
        />
        <datalist id="lang-language-options">
          {languages.map((l) => (
            <option key={l} value={l} />
          ))}
        </datalist>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        {TEXT_FIELDS.map((f) => (
          <div
            key={f.key}
            className={`space-y-1${f.key === "pronunciation" ? " sm:col-span-2" : ""}`}
          >
            <Label htmlFor={`lang-${f.key}`}>{f.label}</Label>
            <Input
              id={`lang-${f.key}`}
              value={draft[f.key]}
              required={"required" in f}
              maxLength={f.key === "pronunciation" ? 200 : undefined}
              placeholder={
                f.key === "pronunciation"
                  ? "How a speaker says it, in your own words"
                  : undefined
              }
              onChange={(e) => set(f.key)(e.target.value)}
              className={FIELD_CLASS}
              data-ocid={`languages.contribute.${f.key}_input`}
            />
          </div>
        ))}
      </div>
      <div className="space-y-1">
        <Label htmlFor="lang-notes">Notes</Label>
        <Textarea
          id="lang-notes"
          value={draft.notes}
          onChange={(e) => set("notes")(e.target.value)}
          className="bg-background/60"
          data-ocid="languages.contribute.notes_textarea"
        />
      </div>
      <div className="space-y-1">
        <Label htmlFor="lang-audio" className="flex items-center gap-2">
          <Mic aria-hidden="true" className="size-4" /> Recording (optional)
        </Label>
        <Input
          id="lang-audio"
          type="file"
          accept="audio/*"
          onChange={(e) => void pickAudio(e.target.files?.[0])}
          className={FIELD_CLASS}
          data-ocid="languages.contribute.upload_button"
        />
        {limits ? (
          <p className="sov-glass-muted text-xs">
            Up to {mb(limits.maxRecordingBytes)} MB and{" "}
            {limits.maxRecordingSeconds.toString()} seconds.
          </p>
        ) : null}
        {progress !== null ? (
          <Progress
            value={progress}
            aria-label="Upload progress"
            data-ocid="languages.contribute.loading_state"
          />
        ) : null}
      </div>
      <fieldset className="space-y-2">
        <legend className="text-sm font-medium">Who may see it</legend>
        <RadioGroup
          value={access}
          onValueChange={(v) => setAccess(v as Access)}
          className="grid gap-2 sm:grid-cols-2"
        >
          {ACCESS.map((a) => (
            <Label
              key={a.key}
              htmlFor={`lang-access-${a.key}`}
              className="flex min-h-11 cursor-pointer items-center gap-3 rounded-xl border border-border px-3 py-2 font-normal"
            >
              <RadioGroupItem
                id={`lang-access-${a.key}`}
                value={a.key}
                data-ocid={`languages.contribute.access_${a.key}.radio`}
              />
              <span>
                <span className="block font-medium">{a.label}</span>
                <span className="sov-glass-muted text-xs">{a.hint}</span>
              </span>
            </Label>
          ))}
        </RadioGroup>
        {access === "restricted" ? (
          <Textarea
            aria-label="Member IDs who may see it"
            placeholder="Member IDs, one per line"
            value={draft.members}
            onChange={(e) => set("members")(e.target.value)}
            className="bg-background/60"
            data-ocid="languages.contribute.members_textarea"
          />
        ) : null}
      </fieldset>
      <div className="space-y-1">
        <Label htmlFor="lang-speaker">Speaker name (optional)</Label>
        <Input
          id="lang-speaker"
          value={draft.speaker}
          onChange={(e) => set("speaker")(e.target.value)}
          className={FIELD_CLASS}
          data-ocid="languages.contribute.speaker_input"
        />
      </div>
      <Label
        htmlFor="lang-ai"
        className="flex min-h-11 items-center justify-between gap-3 font-normal"
      >
        <span>Allow Kin to teach this word</span>
        <Switch
          id="lang-ai"
          checked={aiAllowed}
          onCheckedChange={setAiAllowed}
          data-ocid="languages.contribute.ai_switch"
        />
      </Label>
      <Label
        htmlFor="lang-consent"
        className="flex min-h-11 items-start gap-3 font-normal"
      >
        <Checkbox
          id="lang-consent"
          checked={consent}
          onCheckedChange={(v) => setConsent(v === true)}
          className="mt-0.5"
          data-ocid="languages.contribute.consent_checkbox"
        />
        <span>
          The speaker agreed to share this, and I may share it as chosen above.
        </span>
      </Label>
      {error ? (
        <p
          role="alert"
          data-ocid="languages.contribute.error_state"
          className="text-sm text-destructive"
        >
          {error}
        </p>
      ) : null}
      {done ? (
        <p
          data-ocid="languages.contribute.success_state"
          className="sov-glass-muted text-sm"
        >
          Shared. Custodians will review it before it is approved.
        </p>
      ) : null}
      <Button
        type="submit"
        disabled={add.isPending || !consent}
        className="min-h-11 w-full rounded-full"
        data-ocid="languages.contribute.submit_button"
      >
        {add.isPending
          ? "Sharing…"
          : consent
            ? "Share word"
            : "Confirm consent to share"}
      </Button>
    </form>
  );
}
