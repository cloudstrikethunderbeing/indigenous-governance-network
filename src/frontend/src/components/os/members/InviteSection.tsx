import { useInternetIdentity } from "@caffeineai/core-infrastructure";
import { HeartHandshake, Lock, ShieldCheck, UserPlus } from "lucide-react";
import { useMemo } from "react";

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useMyNations } from "@/hooks/useSovereign";

import CollaboratorPathway from "./CollaboratorPathway";
import FoundingAuthorityPanel from "./FoundingAuthorityPanel";
import IntroductionInvitePathway from "./IntroductionInvitePathway";
import MyInvitationsList from "./MyInvitationsList";
import PersonalIntroductionPanel from "./PersonalIntroductionPanel";

/** The anchor id other screens link to. */
export const INVITE_SECTION_ID = "invite";

const PATHWAYS = [
  { value: "personal", label: "Introduce", icon: HeartHandshake },
  { value: "collaborator", label: "Collaborator", icon: UserPlus },
  { value: "founding", label: "Founding", icon: ShieldCheck },
] as const;

/**
 * The Invite section inside Members: three separate pathways — a personal
 * introduction, a workspace collaborator and founding authority — then the
 * invitations already sent. Nothing is sent or granted without a confirmation.
 */
export default function InviteSection() {
  const { isAuthenticated, login, isInitializing, isLoggingIn } =
    useInternetIdentity();

  return (
    <section
      id={INVITE_SECTION_ID}
      aria-labelledby="invite-section-heading"
      data-ocid="invite.section"
      className="shell-panel scroll-mt-4 space-y-4 p-4 md:p-5"
    >
      <header className="space-y-1">
        <p className="text-stamp text-accent">Invite</p>
        <h3
          id="invite-section-heading"
          className="font-display text-xl font-medium tracking-tight text-foreground"
        >
          Invite people
        </h3>
        <p className="flex items-start gap-1.5 text-sm text-muted-foreground">
          <Lock className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
          Private by default. You'll see exactly what is shared before anything
          is sent.
        </p>
      </header>

      {isAuthenticated ? (
        <SignedInInvite />
      ) : (
        <div
          data-ocid="invite.signed_out"
          className="rounded-lg border border-dashed border-border p-4 text-sm text-muted-foreground"
        >
          <p>Sign in to invite people and see your invitations.</p>
          <button
            type="button"
            data-ocid="invite.sign_in_button"
            disabled={isInitializing || isLoggingIn}
            onClick={() => login()}
            className="os-focus-ring mt-3 inline-flex min-h-[44px] items-center rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground transition-smooth hover:opacity-90 disabled:opacity-50"
          >
            {isLoggingIn ? "Signing in…" : "Sign in"}
          </button>
        </div>
      )}
    </section>
  );
}

function SignedInInvite() {
  const nationsQuery = useMyNations();
  const nations = useMemo(
    () => (nationsQuery.data ?? []).filter((n) => !n.isSample),
    [nationsQuery.data],
  );

  return (
    <div className="space-y-6">
      <Tabs defaultValue="personal" className="w-full">
        <TabsList
          aria-label="Ways to invite"
          className="grid h-auto w-full grid-cols-3 gap-1 p-1"
        >
          {PATHWAYS.map((pathway) => (
            <TabsTrigger
              key={pathway.value}
              value={pathway.value}
              data-ocid={`invite.${pathway.value}.tab`}
              className="min-h-[44px] gap-1.5 px-2 text-xs sm:text-sm"
            >
              <pathway.icon className="size-4 shrink-0" aria-hidden="true" />
              <span className="truncate">{pathway.label}</span>
            </TabsTrigger>
          ))}
        </TabsList>
        <TabsContent value="personal" className="mt-4">
          <PersonalIntroductionPanel />
          <div className="rule-accent my-6" />
          <IntroductionInvitePathway />
        </TabsContent>
        <TabsContent value="collaborator" className="mt-4">
          <CollaboratorPathway nations={nations} />
        </TabsContent>
        <TabsContent value="founding" className="mt-4">
          <FoundingAuthorityPanel nations={nations} />
        </TabsContent>
      </Tabs>

      <div className="rule-accent" />
      <MyInvitationsList nations={nations} />
    </div>
  );
}
