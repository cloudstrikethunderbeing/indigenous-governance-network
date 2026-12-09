import Array "mo:core/Array";
import Collective "../types/collective";
import Engine "../types/engine";
import EngineLib "../domains/capability-engine";

// ---------------------------------------------------------------------
// SOVEREIGN OS — capability registry seed.
//
// The registry is a structured catalogue of the capabilities the
// conversational layer can reach. Each entry has a stable capability key, a
// display name, a description, the permission it requires, its availability
// state and the route it is reached by.
//
// This module holds the seed list only: one entry per existing application in
// the operating system. It mirrors the real app registry in
// src/frontend/src/components/os/appRegistry.ts — every app, its route, its
// one-line description and whether it is a working feature or a labelled
// Preview. It is deterministic and side-effect free; the stateful seeding and
// read endpoints live in mixins/capability-api.mo.
// ---------------------------------------------------------------------

module {
  // One seed entry, without the allocated id or timestamp.
  public type CapabilitySeed = {
    capabilityKey : Text;
    displayName : Text;
    description : Text;
    requiredPermission : Text;
    availability : Collective.CapabilityAvailability;
    route : Text;
  };

  // Every application in the operating system, in registry order. The
  // availability state matches what the app actually offers today: `#available`
  // for working apps, `#preview` for apps labelled Preview. The route is the
  // real route the app is reached by, so a member can open it from the
  // registry.
  public func seeds() : [CapabilitySeed] {
    [
      {
        capabilityKey = "dashboard";
        displayName = "Dashboard";
        description = "The Nation's workspace at a glance.";
        requiredPermission = "member";
        availability = #available;
        route = "/os/nation";
      },
      {
        capabilityKey = "files";
        displayName = "Files";
        description = "Folders and files the Nation stores.";
        requiredPermission = "member";
        availability = #available;
        route = "/os/files";
      },
      {
        capabilityKey = "governance";
        displayName = "Governance";
        description = "Proposals, votes and decisions.";
        requiredPermission = "member";
        availability = #available;
        route = "/os/governance";
      },
      {
        capabilityKey = "constitution";
        displayName = "DAO Constitution";
        description = "Write and confirm your organization's rules.";
        requiredPermission = "member";
        availability = #available;
        route = "/os/constitution";
      },
      {
        capabilityKey = "governance-control-center";
        displayName = "Governance Control Center";
        description = "The Nation's state, succession plan and recovery.";
        requiredPermission = "member";
        availability = #available;
        route = "/os/governance/control-center";
      },
      {
        capabilityKey = "discussions";
        displayName = "Discussions";
        description = "Community conversation threads.";
        requiredPermission = "member";
        availability = #available;
        route = "/os/discussions";
      },
      {
        capabilityKey = "members";
        displayName = "Members";
        description = "Who belongs to the Nation and their roles.";
        requiredPermission = "member";
        availability = #available;
        route = "/os/members";
      },
      {
        capabilityKey = "documents";
        displayName = "Documents";
        description = "Shared records and community knowledge.";
        requiredPermission = "member";
        availability = #available;
        route = "/os/documents";
      },
      {
        capabilityKey = "calendar";
        displayName = "Calendar";
        description = "Meetings, gatherings and events.";
        requiredPermission = "member";
        availability = #available;
        route = "/os/calendar";
      },
      {
        capabilityKey = "treasury";
        displayName = "Treasury";
        description = "Community income, spending and balance.";
        requiredPermission = "member";
        availability = #available;
        route = "/os/treasury";
      },
      {
        capabilityKey = "copilot";
        displayName = "AI Copilot";
        description = "Ask questions about the workspace.";
        requiredPermission = "member";
        availability = #preview;
        route = "/os/copilot";
      },
      {
        capabilityKey = "projects";
        displayName = "Projects";
        description = "Research and community initiatives.";
        requiredPermission = "member";
        availability = #preview;
        route = "/os/projects";
      },
      {
        capabilityKey = "conservation";
        displayName = "Conservation";
        description = "Land, water and stewardship records.";
        requiredPermission = "member";
        availability = #preview;
        route = "/os/conservation";
      },
      {
        capabilityKey = "settings";
        displayName = "Nation Settings";
        description = "Governance model, roles and privacy.";
        requiredPermission = "member";
        availability = #available;
        route = "/os/settings";
      },
      {
        capabilityKey = "network";
        displayName = "SOVEREIGN Network";
        description = "Nations open to collaboration.";
        requiredPermission = "member";
        availability = #preview;
        route = "/os/network";
      },
      {
        capabilityKey = "launcher";
        displayName = "Start an organization";
        description = "Create a Nation, business, nonprofit, cooperative, community or team in five guided steps.";
        requiredPermission = "member";
        availability = #available;
        route = "/os/launcher";
      },
      {
        capabilityKey = "sample";
        displayName = "Sample Nation";
        description = "Explore a fully populated example Nation.";
        requiredPermission = "member";
        availability = #available;
        route = "/os/sample";
      },
      {
        capabilityKey = "savings";
        displayName = "Cost Savings";
        description = "Estimate what self-hosting could save.";
        requiredPermission = "member";
        availability = #available;
        route = "/os/savings";
      },
      {
        capabilityKey = "discovery";
        displayName = "Discovery";
        description = "Find the people, teams and Nations relevant to your work.";
        requiredPermission = "member";
        availability = #available;
        route = "/os/discovery";
      },
      {
        capabilityKey = "messages";
        displayName = "Messages";
        description = "Direct and group conversations with your collaborators.";
        requiredPermission = "member";
        availability = #available;
        route = "/os/messages";
      },
      {
        capabilityKey = "shared-with-me";
        displayName = "Shared with me";
        description = "Files, tasks and documents others have shared with you.";
        requiredPermission = "member";
        availability = #available;
        route = "/os/shared-with-me";
      },
      {
        capabilityKey = "action-log";
        displayName = "Action Log";
        description = "A transparent record of shares, checks and role changes.";
        requiredPermission = "member";
        availability = #available;
        route = "/os/action-log";
      },
      {
        capabilityKey = "capabilities";
        displayName = "Capabilities";
        description = "What the workspace can do, and what each action needs.";
        requiredPermission = "member";
        availability = #available;
        route = "/os/capabilities";
      },
      {
        capabilityKey = "sidekick";
        displayName = "Nation Sidekick";
        description = "The Living Mode home — talk to your Nation.";
        requiredPermission = "member";
        availability = #available;
        route = "/os/sidekick";
      },
      {
        capabilityKey = "onboarding";
        displayName = "Onboarding";
        description = "A guided, resumable start for your Nation.";
        requiredPermission = "member";
        availability = #available;
        route = "/os/onboarding";
      },
      {
        capabilityKey = "memory";
        displayName = "Memory";
        description = "What the Sidekick remembers, and your control over it.";
        requiredPermission = "member";
        availability = #available;
        route = "/os/memory";
      },
      {
        capabilityKey = "connections";
        displayName = "Connections";
        description = "Securely connect, review and revoke outside services.";
        requiredPermission = "member";
        availability = #available;
        route = "/os/connections";
      },
      {
        capabilityKey = "execution-log";
        displayName = "Execution Log";
        description = "Every action the Sidekick ran on your behalf.";
        requiredPermission = "member";
        availability = #available;
        route = "/os/execution-log";
      },
    ].concat(guidanceSeeds());
  };

  // Kin guidance capabilities: step-by-step walkthroughs for invitations,
  // participation, collaboration and permission management. Kin only prepares
  // drafts and highlights controls; every send, grant or revoke waits for the
  // person's explicit confirmation and runs through the existing endpoints.
  public func guidanceSeeds() : [CapabilitySeed] {
    guidance().map(
      func(d : Engine.CapabilityDescriptor) : CapabilitySeed {
        {
          capabilityKey = d.capabilityKey;
          displayName = d.displayName;
          description = d.description;
          requiredPermission = d.requiredPermission;
          availability = d.availability;
          route = "/os/members";
        };
      }
    );
  };

  // Guidance descriptors. All require confirmation; none acts on its own.
  public func guidance() : [Engine.CapabilityDescriptor] {
    let draftOut : [Engine.CapabilityOutput] = [
      { outputKey = "draft"; outputType = "draft"; description = "A prepared draft shown for review; nothing is sent or granted until confirmed." },
    ];
    [
      {
        capabilityKey = "guide-personal-introduction";
        displayName = "Guide: introduce someone to SOV";
        description = "Step by step: choose who to introduce, share your referral link or prepare an invitation, confirm the recipient and purpose, then send only after you confirm. The person gets their own independent account and Kin; nothing of yours is shared.";
        category = "invitations";
        requiredPermission = "member";
        requiresConfirmation = true;
        inputs = [
          { inputKey = "recipientLabel"; inputType = "text"; description = "Who you are introducing"; required = true },
          { inputKey = "recipientEmail"; inputType = "email"; description = "Email, when email delivery is configured; otherwise a shareable link"; required = false },
          { inputKey = "message"; inputType = "text"; description = "Optional personal note"; required = false },
        ];
        outputs = draftOut;
        dependencies = ["previewInvitation", "sendInvitation", "getMyReferralCode"];
        renderableComponents = ["invitationDraft", "referralLink"];
        availability = #available;
      },
      {
        capabilityKey = "guide-workspace-collaborator";
        displayName = "Guide: invite a workspace collaborator";
        description = "Step by step: pick the workspace, pick each file, document or project to share, confirm the recipient and those individual permissions, then send only after you confirm. Private by default; access applies only once they accept.";
        category = "invitations";
        requiredPermission = "member";
        requiresConfirmation = true;
        inputs = [
          { inputKey = "workspace"; inputType = "nationId"; description = "The workspace to invite into"; required = true },
          { inputKey = "recipientLabel"; inputType = "text"; description = "Who you are inviting"; required = true },
          { inputKey = "permissions"; inputType = "resourceList"; description = "Individually chosen resources to share"; required = false },
        ];
        outputs = draftOut;
        dependencies = ["previewInvitation", "sendInvitation", "listMyWorkspaceCollaborators"];
        renderableComponents = ["invitationDraft", "permissionPicker"];
        availability = #available;
      },
      {
        capabilityKey = "guide-founding-authority";
        displayName = "Guide: invite founding authorities";
        description = "Step by step: prepare invitations for the second and third founding authorities, confirm each recipient, and share the secure links. Each authority accepts independently with Internet Identity; ratification and activation rules are unchanged.";
        category = "governance";
        requiredPermission = "founder";
        requiresConfirmation = true;
        inputs = [
          { inputKey = "nation"; inputType = "nationId"; description = "The pending organization"; required = true },
          { inputKey = "seat"; inputType = "number"; description = "Founding seat 2 or 3"; required = true },
        ];
        outputs = draftOut;
        dependencies = ["getFoundingInvitationSummary"];
        renderableComponents = ["foundingCouncil", "invitationLink"];
        availability = #available;
      },
      {
        capabilityKey = "guide-participation";
        displayName = "Guide: participate";
        description = "Step by step: find open discussions and decisions, explain eligibility, and prepare a comment or vote for you to review. Kin never votes or submits on your behalf.";
        category = "participation";
        requiredPermission = "member";
        requiresConfirmation = true;
        inputs = [];
        outputs = draftOut;
        dependencies = [];
        renderableComponents = ["proposal", "ballot"];
        availability = #available;
      },
      {
        capabilityKey = "guide-collaboration";
        displayName = "Guide: collaborate";
        description = "Step by step: review collaborators, shared items, messages and projects, and prepare a share or message draft for you to confirm.";
        category = "collaboration";
        requiredPermission = "member";
        requiresConfirmation = true;
        inputs = [];
        outputs = draftOut;
        dependencies = ["listMyWorkspaceCollaborators"];
        renderableComponents = ["collaborators", "messageDraft"];
        availability = #available;
      },
      {
        capabilityKey = "guide-permission-management";
        displayName = "Guide: manage permissions";
        description = "Step by step: show who can access what, and prepare a grant, revoke or invitation revocation for you to confirm. Kin never grants or revokes on its own; authority changes follow the constitution.";
        category = "permissions";
        requiredPermission = "member";
        requiresConfirmation = true;
        inputs = [];
        outputs = draftOut;
        dependencies = ["listMyInvitations", "revokeInvitation"];
        renderableComponents = ["permissionList"];
        availability = #available;
      },
    ];
  };

  // The full capability descriptors for every seeded application, in the same
  // order as `seeds()`. Each descriptor extends the seed entry with the
  // metadata the conversational layer needs to plan and explain an invocation:
  // its category, whether it needs confirmation, its declared inputs and
  // outputs, its dependencies, the visual components it can render and its
  // availability. The descriptors are the single source of truth for the
  // capability engine; `seeds()` stays the registry seed and the two are kept
  // one-to-one by construction.
  public func descriptors() : [Engine.CapabilityDescriptor] {
    EngineLib.catalogue().concat(guidance());
  };
};
