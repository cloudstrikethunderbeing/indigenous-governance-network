import { useActor, useInternetIdentity } from "@caffeineai/core-infrastructure";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, ChevronRight, Loader2, Users } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import type { Principal } from "@icp-sdk/core/principal";

import {
  type MemberAffiliation,
  type MemberAvailability,
  type NationId,
  type NationMember,
  createActor,
} from "@/backend";
import OsAppPage from "@/components/os/OsAppPage";
import { useActiveNation } from "@/components/os/attachments/useActiveNation";
import MemberExpertisePanel from "@/components/os/collective/MemberExpertisePanel";
import RelationshipPanel from "@/components/os/collective/RelationshipPanel";
import {
  labelSlug,
  memberInitials,
  shortPrincipal,
} from "@/components/os/governance/members/membersCopy";
import InviteSection from "@/components/os/members/InviteSection";
import { TOUR_TARGETS } from "@/components/os/tour/tourTargets";
import { reportTourAppMounted } from "@/components/os/tour/useSceneReadiness";
import {
  guardianDemoLabel,
  guardianMembers,
  useGuardianDemoActive,
} from "@/data/guardianProgramDemo";
import { useNationExpertise } from "@/hooks/useCollective";
import { useNationMembers } from "@/hooks/useSovereign";

/**
 * The fictional Guardian Program members, shown only during the guided
 * Discovery. Read-only and never mixed with the real roster.
 */
export function GuardianMembersDemo() {
  useEffect(() => {
    reportTourAppMounted("members");
    return () => reportTourAppMounted("members", false);
  }, []);

  return (
    <div className="space-y-3" data-ocid="os.members.guardian_demo">
      <p
        role="note"
        data-ocid="os.members.guardian_demo_label"
        className="rounded-md border border-dashed border-accent bg-accent/10 px-3 py-2 text-xs font-medium text-accent-foreground"
      >
        {guardianDemoLabel}
      </p>
      <ul
        data-tour-target={TOUR_TARGETS.membersList}
        aria-label="Guardian Program members"
        className="space-y-3"
      >
        {guardianMembers.map((member, index) => (
          <li
            key={member.id}
            data-ocid={`os.members.guardian_demo.item.${index + 1}`}
            className="shell-panel flex min-h-[44px] items-center gap-3 p-4"
          >
            <span className="avatar-chip shrink-0" aria-hidden="true">
              {memberInitials(member.name)}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-medium text-foreground">
                {member.name}
              </span>
              <span className="block truncate text-xs text-muted-foreground">
                {member.role}
              </span>
            </span>
            <span className="network-chip shrink-0">Fictional</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** A member's availability records in a Nation. */
function useMemberAvailability(nation: NationId, member: Principal) {
  const { actor, isFetching } = useActor(createActor);
  return useQuery({
    queryKey: [
      "collective",
      "memberAvailability",
      nation.toString(),
      member.toText(),
    ],
    queryFn: async () => {
      if (!actor) return [];
      return actor.listMemberAvailability(nation, member);
    },
    enabled: !!actor && !isFetching,
  });
}

/** A member's affiliation records in a Nation. */
function useMemberAffiliations(nation: NationId, member: Principal) {
  const { actor, isFetching } = useActor(createActor);
  return useQuery({
    queryKey: [
      "collective",
      "memberAffiliations",
      nation.toString(),
      member.toText(),
    ],
    queryFn: async () => {
      if (!actor) return [];
      return actor.listMemberAffiliations(nation, member);
    },
    enabled: !!actor && !isFetching,
  });
}

/**
 * The Members app: the real Nation roster with each member's expertise labels,
 * availability and affiliations, plus a detail view where a member edits their
 * own expertise and manages their relationships.
 */
export default function MembersAppPage() {
  const { nationId, readOnly } = useActiveNation();
  const { identity } = useInternetIdentity();
  const [selectedText, setSelectedText] = useState<string | null>(null);
  const demoActive = useGuardianDemoActive();

  const membersQuery = useNationMembers(nationId);
  const expertiseQuery = useNationExpertise(nationId);

  const members = useMemo(() => membersQuery.data ?? [], [membersQuery.data]);
  const expertise = useMemo(
    () => expertiseQuery.data ?? [],
    [expertiseQuery.data],
  );

  const caller = useMemo<Principal | null>(() => {
    if (!identity) return null;
    const principal = identity.getPrincipal();
    return principal.isAnonymous() ? null : principal;
  }, [identity]);
  const callerText = caller?.toText() ?? null;

  const expertiseByMember = useMemo(() => {
    const map = new Map<string, string[]>();
    for (const entry of expertise) {
      const key = entry.member.toText();
      const list = map.get(key) ?? [];
      list.push(entry.labelText);
      map.set(key, list);
    }
    return map;
  }, [expertise]);

  const selectedMember = useMemo<NationMember | null>(() => {
    if (selectedText === null) return null;
    return (
      members.find((entry) => entry.member.toText() === selectedText) ?? null
    );
  }, [members, selectedText]);

  return (
    <OsAppPage appKey="members">
      <div className="space-y-4">
        <header className="space-y-2">
          <p className="text-stamp text-accent">Members</p>
          <h2 className="font-display text-2xl font-medium tracking-tight text-foreground">
            Nation members
          </h2>
          <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground">
            Who belongs to the Nation, what they know and how they work
            together. Select a member to see their expertise, availability and
            relationships.
          </p>
          <div className="rule-accent" />
        </header>

        {demoActive ? (
          <GuardianMembersDemo />
        ) : selectedMember ? (
          <MemberDetailView
            nationId={nationId}
            member={selectedMember}
            isSelf={
              callerText !== null &&
              selectedMember.member.toText() === callerText
            }
            readOnly={readOnly}
            members={members}
            onBack={() => setSelectedText(null)}
          />
        ) : membersQuery.isLoading ? (
          <p
            data-ocid="os.members.loading_state"
            className="flex items-center gap-2 text-sm text-muted-foreground"
          >
            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
            Loading members…
          </p>
        ) : members.length === 0 ? (
          <div
            data-ocid="os.members.empty_state"
            className="shell-panel flex flex-col items-center gap-3 p-8 text-center"
          >
            <span
              className="flex size-12 items-center justify-center rounded-full bg-muted text-muted-foreground"
              aria-hidden="true"
            >
              <Users className="size-6" />
            </span>
            <p className="text-sm font-medium text-foreground">
              No members yet
            </p>
            <p className="max-w-sm text-sm text-muted-foreground">
              Members appear here once they join this Nation.
            </p>
          </div>
        ) : (
          <ul data-ocid="os.members.list" className="space-y-3">
            {members.map((member, index) => {
              const labels =
                expertiseByMember.get(member.member.toText()) ?? [];
              const isSelf =
                callerText !== null && member.member.toText() === callerText;
              return (
                <li key={member.id.toString()}>
                  <button
                    type="button"
                    data-ocid={`os.members.item.${index + 1}`}
                    onClick={() => setSelectedText(member.member.toText())}
                    className="shell-panel os-focus-ring flex w-full min-h-[44px] items-center gap-3 p-4 text-left transition-smooth hover:border-primary/50"
                  >
                    <span className="avatar-chip shrink-0" aria-hidden="true">
                      {memberInitials(member.displayName)}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-2">
                        <span className="truncate text-sm font-medium text-foreground">
                          {member.displayName ||
                            shortPrincipal(member.member.toText())}
                        </span>
                        {isSelf ? (
                          <span className="network-chip shrink-0">You</span>
                        ) : null}
                      </span>
                      <span className="block truncate text-xs text-muted-foreground">
                        {member.roleLabel || "Member"}
                      </span>
                      {labels.length > 0 ? (
                        <span className="mt-2 flex flex-wrap gap-1.5">
                          {labels.slice(0, 4).map((label) => (
                            <span
                              key={label}
                              className="network-chip"
                              data-ocid={`os.members.expertise_chip.${index + 1}.${labelSlug(label)}`}
                            >
                              {label}
                            </span>
                          ))}
                          {labels.length > 4 ? (
                            <span className="network-chip">
                              +{labels.length - 4}
                            </span>
                          ) : null}
                        </span>
                      ) : null}
                    </span>
                    <ChevronRight
                      className="size-4 shrink-0 text-muted-foreground"
                      aria-hidden="true"
                    />
                  </button>
                </li>
              );
            })}
          </ul>
        )}

        {demoActive || selectedMember ? null : <InviteSection />}
      </div>
    </OsAppPage>
  );
}

/**
 * The detail view for one member: their expertise, availability, affiliations
 * and relationships. A member viewing their own profile can edit it.
 */
function MemberDetailView({
  nationId,
  member,
  isSelf,
  readOnly,
  members,
  onBack,
}: {
  nationId: NationId;
  member: NationMember;
  isSelf: boolean;
  readOnly: boolean;
  members: NationMember[];
  onBack: () => void;
}) {
  const availabilityQuery = useMemberAvailability(nationId, member.member);
  const affiliationsQuery = useMemberAffiliations(nationId, member.member);

  const availability = useMemo<MemberAvailability[]>(
    () => availabilityQuery.data ?? [],
    [availabilityQuery.data],
  );
  const affiliations = useMemo<MemberAffiliation[]>(
    () => affiliationsQuery.data ?? [],
    [affiliationsQuery.data],
  );

  return (
    <section
      data-ocid="os.members.detail"
      aria-label={`${member.displayName} details`}
      className="shell-panel space-y-5 p-4 md:p-5"
    >
      <button
        type="button"
        data-ocid="os.members.detail.back_button"
        onClick={onBack}
        className="os-focus-ring inline-flex min-h-[44px] items-center gap-2 rounded-lg px-2 text-sm font-medium text-muted-foreground transition-smooth hover:bg-muted hover:text-foreground"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        All members
      </button>

      <header className="flex items-center gap-3">
        <span className="avatar-chip size-12 shrink-0" aria-hidden="true">
          {memberInitials(member.displayName)}
        </span>
        <div className="min-w-0">
          <h3 className="truncate font-display text-xl font-medium tracking-tight text-foreground">
            {member.displayName || shortPrincipal(member.member.toText())}
          </h3>
          <p className="truncate text-sm text-muted-foreground">
            {member.roleLabel || "Member"}
          </p>
        </div>
      </header>

      <MemberExpertisePanel
        nationId={nationId}
        member={member.member}
        isSelf={isSelf}
        readOnly={readOnly}
        availability={availability}
        affiliations={affiliations}
      />

      <RelationshipPanel
        nationId={nationId}
        member={member.member}
        isSelf={isSelf}
        readOnly={readOnly}
        members={members}
      />
    </section>
  );
}
