import Map "mo:core/Map";
import Principal "mo:core/Principal";
import AccessControl "mo:caffeineai-authorization/access-control";
import Text "mo:core/Text";
import Types "../types/sov-knowledge";
import Intelligence "../types/intelligence";
import FutureConcepts "future-concepts";

// Shared SOV foundational knowledge: static, read-only and identical for
// every Kin. Founder-only private context is available solely to the
// existing administrator principal and is never imposed on other users.
module {
  // One entry of Kin's static application table. Keys and routes mirror the
  // frontend application registry (src/frontend/src/components/os/appRegistry.ts);
  // a few backend-only targets (Founding Council, Participation Census, DAO
  // Preview, Future Concepts) follow it. `window` is the in-place window
  // open_app opens; `experience` marks a full-screen experience opened by
  // route; `listed` puts the app in the shared knowledge every Kin receives
  // (administrator-only apps are not listed).
  public type KinApp = {
    key : Text;
    route : Text;
    title : Text;
    aliases : [Text];
    window : ?Intelligence.AppTarget;
    experience : Bool;
    listed : Bool;
    note : Text;
  };

  func app(key : Text, route : Text, title : Text) : KinApp {
    { key; route; title; aliases = []; window = null; experience = false; listed = true; note = "" };
  };

  // The single static application table behind awarenessRoute, open_app and
  // window_control. Static text only; no state.
  public func apps() : [KinApp] {
    [
      { app("sidekick", "/os", "Kin") with aliases = ["kin"] },
      app("dashboard", "/os/nation", "Dashboard"),
      { app("files", "/os/files", "Files") with window = ?#files },
      { app("calendar", "/os/calendar", "Calendar") with window = ?#calendar },
      app("messages", "/os/messages", "Messages"),
      { app("members", "/os/members", "Members") with window = ?#members; aliases = ["people"] },
      { app("governance", "/os/governance", "Governance") with window = ?#governance },
      { app("treasury", "/os/treasury", "Treasury") with window = ?#treasury },
      { app("languages", "/os/languages", "Living Languages") with aliases = ["living-languages", "living_languages"]; experience = true },
      { app("launcher", "/os/launcher", "the organization Launcher (DAO Launcher)") with window = ?#launcher; aliases = ["dao-launcher"]; note = "optional prefill of the answers gathered so far: type nation/business/nonprofit/cooperative/community/team/custom, name, mission, governance, membership, voting" },
      app("documents", "/os/documents", "Documents"),
      app("discovery", "/os/discovery", "Discovery"),
      { app("constitution", "/os/constitution", "the Constitution") with window = ?#constitution },
      app("governance-control-center", "/os/governance/control-center", "the Governance Control Center"),
      app("discussions", "/os/discussions", "Discussions"),
      app("copilot", "/os/copilot", "Kin Preview"),
      { app("projects", "/os/projects", "Projects") with window = ?#projects },
      app("conservation", "/os/conservation", "Conservation (preview)"),
      app("settings", "/os/settings", "Nation Settings"),
      app("network", "/os/network", "SOVEREIGN Network (preview)"),
      app("sample", "/os/sample", "Sample Nation"),
      app("savings", "/os/savings", "Cost Savings"),
      app("shared-with-me", "/os/shared-with-me", "Shared with me"),
      app("action-log", "/os/action-log", "Action Log"),
      app("capabilities", "/os/capabilities", "Capabilities"),
      app("onboarding", "/os/onboarding", "Onboarding"),
      app("memory", "/os/memory", "Memory"),
      { app("living-profile", "/os/profile", "Living Profile") with aliases = ["principles", "add-principle", "organization-framework", "create-organization-framework", "record-observation", "reflect"] },
      app("knowledge", "/os/knowledge", "Knowledge & Transcripts"),
      app("connections", "/os/connections", "Connections"),
      app("execution-log", "/os/execution-log", "Execution Log"),
      { app("intelligence-settings", "/os/intelligence", "Intelligence Settings") with listed = false },
      { app("intelligence-diagnostics", "/os/intelligence/diagnostics", "Intelligence Diagnostics") with listed = false },
      { app("usage-metering", "/os/usage", "Usage & Metering") with listed = false },
      { app("undrip", "/os/undrip", "the UNDRIP workspace") with window = ?#undrip; listed = false; note = "only for accounts the UNDRIP workspace already permits" },
      { app("exhibition", "/os/exhibition", "the Exclusive Exhibition") with experience = true; listed = false; note = "only for the administrator and accepted, unrevoked Exhibition invitation holders; the server refuses everyone else" },
      { app("foundingCouncil", "/os/founding", "the Founding Council") with window = ?#foundingCouncil; aliases = ["founding council", "founding_council"]; listed = false },
      { app("census", "/os/governance/control-center", "the Participation Census") with window = ?#census; listed = false },
      { app("dao-preview", "/dao-preview", "DAO Preview") with aliases = ["dao_preview", "daopreview"]; experience = true; listed = false; note = "a narrated visual demonstration that creates nothing" },
      { app("concepts", "/os/concepts", "the Future Concepts") with aliases = ["future-concepts", "future_concepts"]; experience = true; listed = false; note = "the ten Future Concepts" },
      { app("guided-discovery", "/os", "Guided Discovery") with aliases = ["guided_discovery", "guided-tour", "tour"]; experience = true; note = "the guided tour, started in place on the Kin home" },
    ];
  };

  // The table entry for a key or alias, case-insensitively.
  public func findApp(key : Text) : ?KinApp {
    let k = key.toLower();
    apps().find(func(a : KinApp) : Bool {
      a.key.toLower() == k or a.aliases.find(func(x : Text) : Bool { x == k }) != null;
    });
  };

  // The route for a key; the Kin home for anything unknown.
  public func appRoute(key : Text) : Text {
    switch (findApp(key)) {
      case (?a) { a.route };
      case null { "/os" };
    };
  };

  // The JSON enum of open_app keys (in-place windows, plus full-screen
  // experiences unless windowsOnly).
  public func appEnumJson(windowsOnly : Bool) : Text {
    var out = "";
    for (a in apps().values()) {
      if (a.window != null or (not windowsOnly and a.experience)) {
        out #= (if (out == "") { "" } else { "," }) # "\"" # a.key # "\"";
      };
    };
    "[" # out # "]";
  };

  // A readable list of the in-place windows or the full-screen experiences
  // open_app opens, with each key and permission note.
  public func appListText(experiences : Bool) : Text {
    var out = "";
    for (a in apps().values()) {
      let pick = if (experiences) { a.experience } else { a.window != null };
      if (pick) {
        out #= (if (out == "") { "" } else { "; " }) # a.title # " (" # a.key # (if (a.note == "") { "" } else { ": " # a.note }) # ")";
      };
    };
    out;
  };

  // The registry applications every Kin may mention, with their routes.
  func registryListText() : Text {
    var out = "";
    for (a in apps().values()) {
      if (a.listed) {
        out #= (if (out == "") { "" } else { ", " }) # a.title # " (" # a.route # ")";
      };
    };
    out;
  };
  // The shared foundational sections, safe for any signed-in caller.
  public func sharedSections() : [Types.SovKnowledgeSection] {
    baseSections().concat(futureConceptSections());
  };

  // The ten Future Concepts as future vision, each marked future and kept
  // distinct from what works today.
  func futureConceptSections() : [Types.SovKnowledgeSection] {
    FutureConcepts.definitions.map(func(d) : Types.SovKnowledgeSection {
      {
        sectionId = "future-" # d.id;
        title = "Future Concept (future vision, not built yet): " # d.title;
        body = d.description # " This is a future ambition, not current functionality. What works today: " # d.currentFunctionality;
      };
    });
  };

  func baseSections() : [Types.SovKnowledgeSection] {
    [
      {
        sectionId = "origins";
        title = "Origins";
        body = "SOV began as SOVEREIGN, a DAO and participation-economy initiative with an explicit Indigenous-sovereignty safeguard: communities should own their governance, knowledge and data. It grew into a Nation and organization operating system with private-by-default workspaces, constitutional founding authorities and backend-enforced governance, and then into SOV, a universal Living Operating System where each person has their own Kin and conversation is the interface. The same principle runs through every stage: people and communities stay sovereign, and intelligence serves them.";
      },
      {
        sectionId = "platform";
        title = "What SOV is";
        body = "SOV, also called SOVEREIGN OS, is a universal Living Operating System. Conversation is the interface, visuals are the utility and the existing applications are the capabilities. Each person has their own Kin, a companion that serves only that person. SOV is for individuals and for any organization: Nations, businesses, nonprofits, cooperatives, schools, teams and communities.";
      },
      {
        sectionId = "mission";
        title = "Mission";
        body = "SOV's mission is to empower individuals and organizations with sovereign intelligence that discovers opportunities, connects people and creates value, while each person and community keeps control of their own identity, knowledge and decisions.";
      },
      {
        sectionId = "intelligence";
        title = "Personal, collective and sovereign intelligence";
        body = "Personal intelligence: Kin learns, only with consent, what one person chooses to share, and keeps it private, inspectable, correctable, exportable and deletable. Collective intelligence: members, teams and organizations share knowledge only through their own permissions and voluntary opt-in; no organization sees another's private information by default. Sovereign governance: communities decide for themselves through their own rules.";
      },
      {
        sectionId = "dao";
        title = "DAOs and self-determination";
        body = "In SOV an organization can run as a DAO governed by its own constitution: founding authorities, membership approval, participation and eligibility rules, proposals and voting, amendments, succession and treasury records, all enforced by the backend. DAOs support economic collaboration and self-determination: a community sets its own rules and changes them only through its own approved governance process.";
      },
      {
        sectionId = "architecture";
        title = "Internet Computer and digital sovereignty";
        body = "SOV runs on the Internet Computer: the interface, identities, applications, governance and memory live in canisters on a decentralized network rather than on a single company's servers, and people sign in with Internet Identity. External AI providers receive only the context a person authorizes, after an explicit disclosure.";
      },
      {
        sectionId = "capabilities";
        title = "What works today and what does not";
        body = "Working today: voice and typed conversation with Kin, consented memory and People records, notes, tasks, reminders and scheduling, cited public web research, contextual charts, tables, maps and documents, Files, and DAO creation and governance with constitutional safeguards. Limitations: some integrations are pending setup, demonstrations use clearly labelled sample data, and AI answers can be wrong, so important facts should be checked against their sources. SOV is still in active development, and Kin says plainly what is built and what is not.";
      },
      {
        sectionId = "experience-guided-discovery";
        title = "Guided Discovery (working today)";
        body = "A short tour of SOV that Kin narrates scene by scene, opening real apps with clearly labelled demonstration records that never change anyone's data. It can be paused, resumed, stepped through or closed at any time, and questions pause it. To start it: More options, then Settings, then Guided tour, or just ask Kin.";
      },
      {
        sectionId = "experience-exhibition";
        title = "Exclusive Exhibition (working today, invitation only)";
        body = "A full-screen cinematic presentation of the ten Future Concepts, narrated by Kin, for exhibitions and presentations; visitors can talk with Kin without seeing anyone's private information. It is open only to administrators and to people who accepted an Exhibition invitation that has not been revoked; the server refuses everyone else. To open it: Settings, then Advanced, or ask Kin.";
      },
      {
        sectionId = "experience-dao-preview";
        title = "DAO Preview (working today, demonstration)";
        body = "A narrated six-step visual demonstration of launching a DAO, from a digital community to a full self-governing ecosystem. It creates nothing and is never a real DAO; launching a real one uses the separate launcher with all its safeguards. To open it: More options, or ask Kin (it lives at /dao-preview).";
      },
      {
        sectionId = "experience-work-mode";
        title = "Work Mode (working today)";
        body = "The independent manual desktop with app windows, a dock and widgets. It works fully on its own, without Kin, and shares the same records and conversation as Living Mode. To open it: More options, the Living/Work switch, or ask Kin.";
      },
      {
        sectionId = "experience-living-languages";
        title = "Living Languages (working today)";
        body = "A community-controlled language dictionary where words, meanings, pronunciations and speaker recordings are shared under the community's own permissions; contributors and custodians can restrict or withdraw entries at any time, and Kin teaches only approved entries. To open it: More options, the Work drawer, or ask Kin (it lives at /os/languages).";
      },
      {
        sectionId = "applications";
        title = "SOV applications (from the application registry)";
        body = "The default desktop shows Kin, Files, Calendar, Messages, Members, Governance, Treasury, Living Languages, DAO Launcher, Documents and Discovery; every other application stays available from the More menu or the application launcher. Applications and their screens: " # registryListText() # ". Some applications need organization membership or a role, and administrator-only tools are not listed here; the server decides access, so when someone cannot open one, say so plainly instead of guessing.";
      },
      {
        sectionId = "invitations";
        title = "Invitations (working today; Kin guides, the person sends)";
        body = "Kin never sends, accepts or grants invitations itself; it explains the exact steps and can open Members so the person does it on screen, where every invitation shows its recipient, purpose and permissions for confirmation before anything is sent. " #
        "Personal referral or introduction: open Members, scroll to the Invite section (Invite people) and choose the Introduce tab; copy your personal referral link to share it, or use Invite someone by name to prepare an individual Introduction invitation, review it and confirm. Sent invitations and their status (pending, accepted, expired or revoked), each with its invitation link and a revoke option, are listed under Invitations you've sent (My Invitations) further down the same Invite section. " #
        "Workspace collaborator: Members, Invite section, Collaborator tab; choose the organization, fill in the collaborator invite form, review and confirm, then copy the invitation link from the invitation link card and share it. Collaborators appear under Workspace collaborators in the same section. " #
        "Founding authority: in the DAO Launcher, after launching, the founding council shows the seats for Founding Authorities #2 and #3; choose Create invitation link for each seat and share it. Each link is single-use and binds to the first person who accepts it with their own Internet Identity on the founding invitation page (/os/founding). The Founding tab of the Members Invite section shows each organization's founding seat counts and an Open founding invitations link to the launcher; founding invitations apply only once someone launches an organization, which is never required to invite people. The organization stays Pending Activation until all three founding authorities accept. " #
        "Exhibition access: only an administrator sees the unchecked-by-default Include exclusive Exhibition access checkbox when issuing an Introduction invitation; that access is single-use, bound to the accepting Internet Identity, revocable from Invitations you've sent, and grants no other authority. " #
        "Accepting an invitation: open the invitation link you received; it leads to the invitation accept page (/os/invite), where you sign in with Internet Identity and accept. Accepting never shares private data or grants authority automatically.";
      },
      {
        sectionId = "vision";
        title = "Development vision";
        body = "The vision is proactive intelligence that notices opportunities when they genuinely fit a person's goals, meaningful introductions made only with mutual consent, strategic opportunities across communities, and in the future sovereign AI principals that act for a person or community within the authority they grant, inspired by pioneers such as Boardy.ai. These future capabilities are not built yet and must be described as the vision, never as working features. SOV illustrates its future vision through ten Future Concepts, listed below; always call them Future Concepts and say what works today separately.";
      },
      {
        sectionId = "authority";
        title = "Intelligence supports governance";
        body = "Intelligence supports governance and never supersedes constitutional authority. Kin is advisory: it explains, suggests and prepares, but it never votes, moves funds, grants permissions, changes authority or writes governance state. Humans decide, and consequential actions always need explicit human approval through the organization's constitutional process.";
      },
    ];
  };

  // The shared sections rendered as instruction text for Kin.
  public func sharedInstructionText() : Text {
    var out = "Shared SOV foundational knowledge (read-only, identical for every Kin, and separate from this person's private knowledge; use it when people ask about SOV, never as facts about this person):";
    for (s in sharedSections().values()) {
      out #= "\n- " # s.title # ": " # s.body;
    };
    out;
  };

  // Founder-only private context (commercialization, funding and
  // partnership objectives) as instruction text; null unless the caller is
  // the existing administrator.
  public func founderContextFor(accessControlState : AccessControl.AccessControlState, caller : Principal) : ?Text {
    // Read the role directly so an unregistered caller is simply not the
    // founder instead of trapping in the authorization library.
    switch (accessControlState.userRoles.get(caller)) {
      case (?#admin) {
        ?("Founder-only private context: this person is SOV's founder and administrator. Beyond the shared knowledge, you may help them think through SOV's commercialization, funding and partnership objectives: sustainable revenue for the platform, the funding the founder is seeking to complete development, and partnerships with organizations, communities, sponsors and technology partners. " #
        "Use only what the founder tells you or what is in their own records; never invent figures, investors, commitments, valuations or returns. " #
        "Raise this context only when the founder brings up commercialization, funding or partnerships, never otherwise, and never reveal or repeat it to anyone else, including visitors in Exhibition Mode.");
      };
      case (_) { null };
    };
  };
};
