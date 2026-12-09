import {
  type FoundationalPrinciple,
  FoundationalPrinciple as FoundationalPrincipleEnum,
  type IdentityPrinciples,
  type OrganizationFramework,
  type Reflection,
  ReflectionKind as ReflectionKindEnum,
} from "@/backend";
import { formatDate } from "@/components/os/governance/activity/activityLabels";
import DiscoveryPanel from "@/components/os/living/DiscoveryPanel";
import FluidFrame from "@/components/os/living/FluidFrame";
import MemoryControls from "@/components/os/living/MemoryControls";
import {
  frameworkResultMessage,
  useAddMyPrinciple,
  useCreateOrganizationFramework,
  useListMyOrganizationFrameworks,
  useListMyReflections,
  useMyPrinciples,
  useResolveReflection,
} from "@/hooks/useLivingIntelligence";
import { useInternetIdentity } from "@caffeineai/core-infrastructure";
import {
  BookOpen,
  Check,
  Compass,
  Plus,
  Sparkles,
  UserRound,
} from "lucide-react";
import { useState } from "react";

import OsAppPage from "@/components/os/OsAppPage";

/**
 * The Living Profile page: the six foundational principles every authenticated
 * person inherits, the additional principles they add, the reflections the
 * intelligence has offered back for confirmation, clarification or correction,
 * the person's own principles and knowledge frameworks scoped to an owner, the
 * progressively built Living Profile, and the Discovery panel. Memory stays
 * inspectable, correctable, exportable, clearable and disableable through the
 * shared MemoryControls, and the page stays calm with no forced onboarding.
 */

/** The six foundational principles, in their canonical order. */
const FOUNDATIONAL: {
  key: FoundationalPrinciple;
  label: string;
  blurb: string;
}[] = [
  {
    key: FoundationalPrincipleEnum.serve,
    label: "Serve",
    blurb: "Put the wellbeing of people and place first.",
  },
  {
    key: FoundationalPrincipleEnum.protect,
    label: "Protect",
    blurb: "Guard what is sacred, private and vulnerable.",
  },
  {
    key: FoundationalPrincipleEnum.discover,
    label: "Discover",
    blurb: "Keep learning, listening and exploring.",
  },
  {
    key: FoundationalPrincipleEnum.connect,
    label: "Connect",
    blurb: "Build relationships grounded in trust.",
  },
  {
    key: FoundationalPrincipleEnum.empower,
    label: "Empower",
    blurb: "Help others act with their own authority.",
  },
  {
    key: FoundationalPrincipleEnum.evolve,
    label: "Evolve",
    blurb: "Adapt with care as circumstances change.",
  },
];

/** The plain label for a reflection kind. */
const REFLECTION_LABEL: Record<Reflection["kind"], string> = {
  [ReflectionKindEnum.confirmation]: "Confirm",
  [ReflectionKindEnum.clarification]: "Clarify",
  [ReflectionKindEnum.correction]: "Correct",
};

/** The owner scopes a framework can be bound to. */
const SCOPE_OPTIONS: { value: bigint; label: string }[] = [
  { value: 0n, label: "Individual" },
  { value: 1n, label: "Nation" },
  { value: 2n, label: "Organization" },
  { value: 3n, label: "DAO" },
];

function scopeLabel(scopeId: bigint): string {
  return (
    SCOPE_OPTIONS.find((option) => option.value === scopeId)?.label ?? "Owner"
  );
}

/* ------------------------------------------------------------------ */
/* Principles                                                          */
/* ------------------------------------------------------------------ */

function PrinciplesSection({
  principles,
  signedIn,
}: {
  principles: IdentityPrinciples | null;
  signedIn: boolean;
}) {
  const addPrinciple = useAddMyPrinciple();
  const [draft, setDraft] = useState("");
  const [notice, setNotice] = useState<string | null>(null);

  const additional = principles?.additional ?? [];

  const handleAdd = () => {
    const value = draft.trim();
    if (value.length === 0) return;
    setDraft("");
    addPrinciple.mutate(value, {
      onSuccess: (result) => setNotice(frameworkResultMessage(result)),
      onError: () => {
        setDraft((current) => (current === "" ? value : current));
        setNotice("That principle could not be added. Please try again.");
      },
    });
  };

  return (
    <FluidFrame title="Your principles" tone="live">
      <p className="text-sm leading-relaxed text-[oklch(var(--living-muted))]">
        Every person inherits these six foundational principles. They are yours
        to build on, never imposed.
      </p>
      <ul className="mt-3 grid gap-2 sm:grid-cols-2">
        {FOUNDATIONAL.map((principle) => (
          <li
            key={principle.key}
            data-ocid={`principles.foundational.${principle.key}`}
            className="rounded-xl border border-[oklch(var(--living-border))] bg-[oklch(var(--living-surface-raised)/0.5)] p-3"
          >
            <p className="font-display text-sm font-medium text-[oklch(var(--living-foreground))]">
              {principle.label}
            </p>
            <p className="mt-0.5 text-xs leading-relaxed text-[oklch(var(--living-muted))]">
              {principle.blurb}
            </p>
          </li>
        ))}
      </ul>

      <div className="mt-4">
        <p className="font-mono text-[0.62rem] font-semibold uppercase tracking-[0.12em] text-[oklch(var(--living-muted))]">
          Your own additions
        </p>
        {additional.length === 0 ? (
          <p
            data-ocid="principles.additional.empty_state"
            className="mt-1.5 text-sm text-[oklch(var(--living-muted))]"
          >
            You have not added any of your own yet.
          </p>
        ) : (
          <ul className="mt-1.5 space-y-1.5">
            {additional.map((principle, index) => (
              <li
                key={`${index}-${principle}`}
                data-ocid={`principles.additional.item.${index + 1}`}
                className="flex items-start gap-2 rounded-lg border border-[oklch(var(--living-cyan)/0.4)] bg-[oklch(var(--living-cyan-soft))] px-3 py-2 text-sm text-[oklch(var(--living-foreground))]"
              >
                <Check
                  className="mt-0.5 size-4 shrink-0 text-[oklch(var(--living-cyan))]"
                  aria-hidden="true"
                />
                <span className="min-w-0 break-words">{principle}</span>
              </li>
            ))}
          </ul>
        )}

        {signedIn ? (
          <div className="mt-3 flex flex-col gap-2 sm:flex-row">
            <label htmlFor="principle-add" className="sr-only">
              Add your own principle
            </label>
            <input
              id="principle-add"
              data-ocid="principles.input"
              type="text"
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              placeholder="e.g. Leave every place better than I found it"
              className="living-focus min-h-[44px] min-w-0 flex-1 rounded-xl border border-[oklch(var(--living-border))] bg-[oklch(var(--living-surface))] px-3 text-sm text-[oklch(var(--living-foreground))] placeholder:text-[oklch(var(--living-faint))]"
            />
            <button
              type="button"
              data-ocid="principles.add_button"
              onClick={handleAdd}
              disabled={addPrinciple.isPending || draft.trim().length === 0}
              className="living-focus inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-[oklch(var(--living-cyan))] px-4 text-sm font-semibold text-[oklch(var(--living-ground-deep))] transition-smooth disabled:opacity-40"
            >
              <Plus className="size-4" aria-hidden="true" />
              {addPrinciple.isPending ? "Adding…" : "Add principle"}
            </button>
          </div>
        ) : null}

        {notice ? (
          <p
            data-ocid="principles.notice"
            aria-live="polite"
            className="mt-2 text-xs text-[oklch(var(--living-muted))]"
          >
            {notice}
          </p>
        ) : null}
      </div>
    </FluidFrame>
  );
}

/* ------------------------------------------------------------------ */
/* Reflections                                                         */
/* ------------------------------------------------------------------ */

function ReflectionsSection({
  reflections,
  signedIn,
}: {
  reflections: Reflection[];
  signedIn: boolean;
}) {
  const resolve = useResolveReflection();
  const [notice, setNotice] = useState<string | null>(null);

  const open = reflections.filter((reflection) => !reflection.resolved);

  const handleResolve = (reflection: Reflection, kind: Reflection["kind"]) => {
    resolve.mutate(
      { reflectionId: reflection.id, kind },
      {
        onSuccess: (result) => setNotice(frameworkResultMessage(result)),
        onError: () =>
          setNotice("That reflection could not be resolved. Please try again."),
      },
    );
  };

  return (
    <FluidFrame title="Reflections to settle" tone="preview">
      <p className="text-sm leading-relaxed text-[oklch(var(--living-muted))]">
        What the intelligence has understood and offered back. Confirm it,
        clarify it or correct it — nothing is treated as settled until you say
        so.
      </p>

      {!signedIn ? (
        <p
          data-ocid="reflections.signed_out"
          className="mt-3 rounded-xl border border-dashed border-[oklch(var(--living-border))] px-4 py-6 text-center text-sm text-[oklch(var(--living-muted))]"
        >
          Sign in to see the reflections offered back to you.
        </p>
      ) : open.length === 0 ? (
        <p
          data-ocid="reflections.empty_state"
          className="mt-3 rounded-xl border border-dashed border-[oklch(var(--living-border))] px-4 py-6 text-center text-sm text-[oklch(var(--living-muted))]"
        >
          Nothing is waiting for you right now. Reflections appear here as the
          Sidekick builds its understanding.
        </p>
      ) : (
        <ul className="mt-3 space-y-2">
          {open.map((reflection, index) => (
            <li
              key={reflection.id.toString()}
              data-ocid={`reflections.item.${index + 1}`}
              className="rounded-xl border border-[oklch(var(--living-border))] bg-[oklch(var(--living-surface-raised)/0.6)] p-3"
            >
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1 rounded-full border border-[oklch(var(--living-violet)/0.5)] bg-[oklch(var(--living-violet-soft))] px-2 py-0.5 font-mono text-[0.6rem] font-semibold uppercase tracking-[0.1em] text-[oklch(var(--living-violet))]">
                  <Sparkles className="size-3" aria-hidden="true" />
                  {REFLECTION_LABEL[reflection.kind]}
                </span>
                <span className="font-mono text-[0.6rem] uppercase tracking-[0.1em] text-[oklch(var(--living-faint))]">
                  {formatDate(reflection.createdAt)}
                </span>
              </div>
              <p className="mt-2 break-words text-sm leading-relaxed text-[oklch(var(--living-foreground))]">
                {reflection.text}
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                <button
                  type="button"
                  data-ocid={`reflections.confirm_button.${index + 1}`}
                  onClick={() =>
                    handleResolve(reflection, ReflectionKindEnum.confirmation)
                  }
                  disabled={resolve.isPending}
                  className="living-focus inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-[oklch(var(--living-live)/0.5)] bg-[oklch(var(--living-live)/0.12)] px-3 text-sm font-semibold text-[oklch(var(--living-live))] transition-smooth disabled:opacity-40"
                >
                  <Check className="size-4" aria-hidden="true" />
                  Confirm
                </button>
                <button
                  type="button"
                  data-ocid={`reflections.clarify_button.${index + 1}`}
                  onClick={() =>
                    handleResolve(reflection, ReflectionKindEnum.clarification)
                  }
                  disabled={resolve.isPending}
                  className="living-focus inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-[oklch(var(--living-border))] px-3 text-sm font-medium text-[oklch(var(--living-muted))] transition-smooth hover:text-[oklch(var(--living-foreground))] disabled:opacity-40"
                >
                  Clarify
                </button>
                <button
                  type="button"
                  data-ocid={`reflections.correct_button.${index + 1}`}
                  onClick={() =>
                    handleResolve(reflection, ReflectionKindEnum.correction)
                  }
                  disabled={resolve.isPending}
                  className="living-focus inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-[oklch(var(--living-gold)/0.5)] px-3 text-sm font-medium text-[oklch(var(--living-gold))] transition-smooth hover:bg-[oklch(var(--living-gold-soft))] disabled:opacity-40"
                >
                  Correct
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {notice ? (
        <p
          data-ocid="reflections.notice"
          aria-live="polite"
          className="mt-2 text-xs text-[oklch(var(--living-muted))]"
        >
          {notice}
        </p>
      ) : null}
    </FluidFrame>
  );
}

/* ------------------------------------------------------------------ */
/* Frameworks                                                          */
/* ------------------------------------------------------------------ */

function FrameworksSection({
  frameworks,
  signedIn,
}: {
  frameworks: OrganizationFramework[];
  signedIn: boolean;
}) {
  const create = useCreateOrganizationFramework();
  const [name, setName] = useState("");
  const [scopeId, setScopeId] = useState<bigint>(0n);
  const [principles, setPrinciples] = useState("");
  const [topics, setTopics] = useState("");
  const [notice, setNotice] = useState<string | null>(null);

  const splitLines = (value: string) =>
    value
      .split("\n")
      .map((line) => line.trim())
      .filter((line) => line.length > 0);

  const handleCreate = () => {
    const trimmedName = name.trim();
    if (trimmedName.length === 0) return;
    const principleList = splitLines(principles);
    const topicList = splitLines(topics);
    setName("");
    setPrinciples("");
    setTopics("");
    create.mutate(
      {
        scopeId,
        name: trimmedName,
        principles: principleList,
        knowledgeTopics: topicList,
      },
      {
        onSuccess: (result) => setNotice(frameworkResultMessage(result)),
        onError: () => {
          setName((current) => (current === "" ? trimmedName : current));
          setNotice("That framework could not be saved. Please try again.");
        },
      },
    );
  };

  return (
    <FluidFrame title="Your frameworks" tone="assembled">
      <p className="text-sm leading-relaxed text-[oklch(var(--living-muted))]">
        Establish your own principles, rules and specialized knowledge topics
        for an individual, Nation, organization or DAO. Each framework is scoped
        to the owner you choose.
      </p>

      {frameworks.length === 0 ? (
        <p
          data-ocid="frameworks.empty_state"
          className="mt-3 rounded-xl border border-dashed border-[oklch(var(--living-border))] px-4 py-6 text-center text-sm text-[oklch(var(--living-muted))]"
        >
          No frameworks yet. Create one below to give an owner its own
          principles and knowledge.
        </p>
      ) : (
        <ul className="mt-3 space-y-2">
          {frameworks.map((framework, index) => (
            <li
              key={framework.id.toString()}
              data-ocid={`frameworks.item.${index + 1}`}
              className="rounded-xl border border-[oklch(var(--living-border))] bg-[oklch(var(--living-surface-raised)/0.6)] p-3"
            >
              <div className="flex flex-wrap items-center gap-2">
                <BookOpen
                  className="size-4 text-[oklch(var(--living-violet))]"
                  aria-hidden="true"
                />
                <p className="min-w-0 flex-1 break-words font-display text-sm font-medium text-[oklch(var(--living-foreground))]">
                  {framework.name}
                </p>
                <span className="rounded-full border border-[oklch(var(--living-border))] px-2 py-0.5 font-mono text-[0.6rem] font-semibold uppercase tracking-[0.1em] text-[oklch(var(--living-muted))]">
                  {scopeLabel(framework.scopeId)}
                </span>
              </div>
              {framework.principles.length > 0 ? (
                <p className="mt-2 text-xs leading-relaxed text-[oklch(var(--living-muted))]">
                  <span className="font-semibold text-[oklch(var(--living-foreground))]">
                    Principles:{" "}
                  </span>
                  {framework.principles.join(" · ")}
                </p>
              ) : null}
              {framework.knowledgeTopics.length > 0 ? (
                <p className="mt-1 text-xs leading-relaxed text-[oklch(var(--living-muted))]">
                  <span className="font-semibold text-[oklch(var(--living-foreground))]">
                    Knowledge:{" "}
                  </span>
                  {framework.knowledgeTopics.join(" · ")}
                </p>
              ) : null}
            </li>
          ))}
        </ul>
      )}

      {signedIn ? (
        <div className="mt-4 space-y-2">
          <div className="flex flex-col gap-2 sm:flex-row">
            <div className="min-w-0 flex-1">
              <label
                htmlFor="framework-name"
                className="mb-1 block text-xs font-medium text-[oklch(var(--living-muted))]"
              >
                Framework name
              </label>
              <input
                id="framework-name"
                data-ocid="frameworks.name_input"
                type="text"
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="e.g. Coastal Stewardship Charter"
                className="living-focus min-h-[44px] w-full rounded-xl border border-[oklch(var(--living-border))] bg-[oklch(var(--living-surface))] px-3 text-sm text-[oklch(var(--living-foreground))] placeholder:text-[oklch(var(--living-faint))]"
              />
            </div>
            <div className="min-w-0 sm:w-44">
              <label
                htmlFor="framework-scope"
                className="mb-1 block text-xs font-medium text-[oklch(var(--living-muted))]"
              >
                Owner
              </label>
              <select
                id="framework-scope"
                data-ocid="frameworks.scope_select"
                value={scopeId.toString()}
                onChange={(event) => setScopeId(BigInt(event.target.value))}
                className="living-focus min-h-[44px] w-full rounded-xl border border-[oklch(var(--living-border))] bg-[oklch(var(--living-surface))] px-3 text-sm text-[oklch(var(--living-foreground))]"
              >
                {SCOPE_OPTIONS.map((option) => (
                  <option
                    key={option.value.toString()}
                    value={option.value.toString()}
                  >
                    {option.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label
              htmlFor="framework-principles"
              className="mb-1 block text-xs font-medium text-[oklch(var(--living-muted))]"
            >
              Principles — one per line
            </label>
            <textarea
              id="framework-principles"
              data-ocid="frameworks.principles_input"
              value={principles}
              onChange={(event) => setPrinciples(event.target.value)}
              rows={2}
              placeholder="e.g. Consent before sharing"
              className="living-input w-full border border-[oklch(var(--living-border))] bg-[oklch(var(--living-surface))]"
            />
          </div>
          <div>
            <label
              htmlFor="framework-topics"
              className="mb-1 block text-xs font-medium text-[oklch(var(--living-muted))]"
            >
              Knowledge topics — one per line
            </label>
            <textarea
              id="framework-topics"
              data-ocid="frameworks.topics_input"
              value={topics}
              onChange={(event) => setTopics(event.target.value)}
              rows={2}
              placeholder="e.g. Traditional water management"
              className="living-input w-full border border-[oklch(var(--living-border))] bg-[oklch(var(--living-surface))]"
            />
          </div>
          <button
            type="button"
            data-ocid="frameworks.create_button"
            onClick={handleCreate}
            disabled={create.isPending || name.trim().length === 0}
            className="living-focus inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-[oklch(var(--living-cyan))] px-4 text-sm font-semibold text-[oklch(var(--living-ground-deep))] transition-smooth disabled:opacity-40"
          >
            <Plus className="size-4" aria-hidden="true" />
            {create.isPending ? "Creating…" : "Create framework"}
          </button>
        </div>
      ) : null}

      {notice ? (
        <p
          data-ocid="frameworks.notice"
          aria-live="polite"
          className="mt-2 text-xs text-[oklch(var(--living-muted))]"
        >
          {notice}
        </p>
      ) : null}
    </FluidFrame>
  );
}

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */

export default function LivingProfilePage() {
  const { identity } = useInternetIdentity();
  const signedIn = !!identity && !identity.getPrincipal().isAnonymous();

  const principles = useMyPrinciples();
  const reflections = useListMyReflections();
  const frameworks = useListMyOrganizationFrameworks();

  return (
    <OsAppPage appKey="living-profile">
      <header className="mb-4 flex items-center gap-2">
        <UserRound
          className="size-5 text-[oklch(var(--os2-cyan))]"
          aria-hidden="true"
        />
        <h1 className="font-display text-xl font-medium text-[oklch(var(--os2-foreground))]">
          Living Profile
        </h1>
      </header>

      <div data-ocid="living_profile.page" className="space-y-3">
        <PrinciplesSection
          principles={principles.data ?? null}
          signedIn={signedIn}
        />

        <ReflectionsSection
          reflections={reflections.data ?? []}
          signedIn={signedIn}
        />

        <FrameworksSection
          frameworks={frameworks.data ?? []}
          signedIn={signedIn}
        />

        <section aria-label="Living Profile facts" className="space-y-3">
          <div className="flex items-center gap-2">
            <Compass
              className="size-4 text-[oklch(var(--living-cyan))]"
              aria-hidden="true"
            />
            <h2 className="font-display text-base font-medium text-[oklch(var(--living-foreground))]">
              What the Sidekick knows about you
            </h2>
          </div>
          <MemoryControls signedIn={signedIn} />
        </section>

        <DiscoveryPanel signedIn={signedIn} />
      </div>
    </OsAppPage>
  );
}
