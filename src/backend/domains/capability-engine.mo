import Text "mo:core/Text";
import Nat "mo:core/Nat";
import List "mo:core/List";
import Order "mo:core/Order";
import Principal "mo:core/Principal";
import Engine "../types/engine";
import Intelligence "../types/intelligence";
import Common "../types/common";

// ---------------------------------------------------------------------
// SOVEREIGN OS — Phase 2 capability engine (pure logic).
//
// This module is deterministic and side-effect free. It turns the existing
// application registry into callable capability descriptors, searches them by
// natural-language text, resolves a natural-language request into an ordered
// workflow plan of real capability steps, and decides whether a step is
// consequential (needs human confirmation) and how a duplicate invocation is
// suppressed.
//
// Sovereignty model: AI facilitates, humans govern. Nothing here grants a
// permission, infers authority, casts a vote, moves funds or writes
// governance state. Resolving a plan never executes anything; execution and
// every authorization re-check live in the mixin, against the real backend
// functions.
// ---------------------------------------------------------------------

module {
  // The capability catalogue: one descriptor per existing application, in the
  // same order as the capability registry seed (lib/capabilities.mo) and the
  // frontend app registry. Each descriptor declares the inputs it accepts, the
  // outputs it produces, the permission it requires, its dependencies, whether
  // it needs confirmation, and the trusted visual components it can render.
  public func catalogue() : [Engine.CapabilityDescriptor] {
    [
      {
        capabilityKey = "dashboard";
        displayName = "Dashboard";
        description = "The Nation's workspace at a glance.";
        category = "workspace";
        requiredPermission = "member";
        requiresConfirmation = false;
        inputs = [];
        outputs = [
          { outputKey = "summary"; outputType = "text"; description = "A plain-language summary of the workspace." },
        ];
        dependencies = [];
        renderableComponents = ["summaryCard"];
        availability = #available;
      },
      {
        capabilityKey = "files";
        displayName = "Files";
        description = "Folders and files the Nation stores.";
        category = "documents";
        requiredPermission = "member";
        requiresConfirmation = false;
        inputs = [
          { inputKey = "nationId"; inputType = "nationId"; description = "The Nation whose files to read."; required = true },
        ];
        outputs = [
          { outputKey = "files"; outputType = "list"; description = "The Nation's files and folders." },
        ];
        dependencies = [];
        renderableComponents = ["fileList"];
        availability = #available;
      },
      {
        capabilityKey = "governance";
        displayName = "Governance";
        description = "Proposals, votes and decisions.";
        category = "governance";
        requiredPermission = "member";
        requiresConfirmation = false;
        inputs = [
          { inputKey = "nationId"; inputType = "nationId"; description = "The Nation whose proposals to read."; required = true },
        ];
        outputs = [
          { outputKey = "proposals"; outputType = "list"; description = "The Nation's governance proposals." },
        ];
        dependencies = [];
        renderableComponents = ["proposalList"];
        availability = #available;
      },
      {
        capabilityKey = "constitution";
        displayName = "DAO Constitution";
        description = "Write and confirm your organization's rules.";
        category = "governance";
        requiredPermission = "member";
        requiresConfirmation = false;
        inputs = [
          { inputKey = "nationId"; inputType = "nationId"; description = "The Nation whose constitution to read."; required = true },
        ];
        outputs = [
          { outputKey = "constitution"; outputType = "text"; description = "The active constitution and its rule set." },
        ];
        dependencies = ["governance"];
        renderableComponents = ["constitutionView"];
        availability = #available;
      },
      {
        capabilityKey = "governance-control-center";
        displayName = "Governance Control Center";
        description = "The Nation's state, succession plan and recovery.";
        category = "governance";
        requiredPermission = "member";
        requiresConfirmation = false;
        inputs = [
          { inputKey = "nationId"; inputType = "nationId"; description = "The Nation whose control center to read."; required = true },
        ];
        outputs = [
          { outputKey = "lifecycle"; outputType = "text"; description = "The Nation's lifecycle state and activation requirements." },
        ];
        dependencies = ["governance", "constitution"];
        renderableComponents = ["lifecycleView"];
        availability = #available;
      },
      {
        capabilityKey = "discussions";
        displayName = "Discussions";
        description = "Community conversation threads.";
        category = "messaging";
        requiredPermission = "member";
        requiresConfirmation = false;
        inputs = [
          { inputKey = "nationId"; inputType = "nationId"; description = "The Nation whose threads to read."; required = true },
        ];
        outputs = [
          { outputKey = "threads"; outputType = "list"; description = "The Nation's discussion threads." },
        ];
        dependencies = [];
        renderableComponents = ["threadList"];
        availability = #available;
      },
      {
        capabilityKey = "members";
        displayName = "Members";
        description = "Who belongs to the Nation and their roles.";
        category = "membership";
        requiredPermission = "member";
        requiresConfirmation = false;
        inputs = [
          { inputKey = "nationId"; inputType = "nationId"; description = "The Nation whose members to read."; required = true },
        ];
        outputs = [
          { outputKey = "members"; outputType = "list"; description = "The Nation's member roster." },
        ];
        dependencies = [];
        renderableComponents = ["memberList"];
        availability = #available;
      },
      {
        capabilityKey = "documents";
        displayName = "Documents";
        description = "Shared records and community knowledge.";
        category = "documents";
        requiredPermission = "member";
        requiresConfirmation = false;
        inputs = [
          { inputKey = "nationId"; inputType = "nationId"; description = "The Nation whose documents to read."; required = true },
        ];
        outputs = [
          { outputKey = "documents"; outputType = "list"; description = "The Nation's documents." },
        ];
        dependencies = [];
        renderableComponents = ["documentList"];
        availability = #available;
      },
      {
        capabilityKey = "calendar";
        displayName = "Calendar";
        description = "Meetings, gatherings and events.";
        category = "calendar";
        requiredPermission = "member";
        requiresConfirmation = false;
        inputs = [
          { inputKey = "nationId"; inputType = "nationId"; description = "The Nation whose events to read."; required = true },
        ];
        outputs = [
          { outputKey = "events"; outputType = "list"; description = "The Nation's calendar events." },
        ];
        dependencies = [];
        renderableComponents = ["eventList"];
        availability = #available;
      },
      {
        capabilityKey = "treasury";
        displayName = "Treasury";
        description = "Community income, spending and balance.";
        category = "treasury";
        requiredPermission = "member";
        requiresConfirmation = false;
        inputs = [
          { inputKey = "nationId"; inputType = "nationId"; description = "The Nation whose treasury to read."; required = true },
        ];
        outputs = [
          { outputKey = "summary"; outputType = "text"; description = "The Nation's treasury summary." },
        ];
        dependencies = [];
        renderableComponents = ["treasurySummary"];
        availability = #available;
      },
      {
        capabilityKey = "copilot";
        displayName = "AI Copilot";
        description = "Ask questions about the workspace.";
        category = "assistant";
        requiredPermission = "member";
        requiresConfirmation = false;
        inputs = [
          { inputKey = "nationId"; inputType = "nationId"; description = "The Nation to ask about."; required = true },
          { inputKey = "question"; inputType = "text"; description = "The question to ask."; required = true },
        ];
        outputs = [
          { outputKey = "answer"; outputType = "text"; description = "An advisory answer citing its sources." },
        ];
        dependencies = [];
        renderableComponents = ["copilotAnswer"];
        availability = #preview;
      },
      {
        capabilityKey = "projects";
        displayName = "Projects";
        description = "Research and community initiatives.";
        category = "projects";
        requiredPermission = "member";
        requiresConfirmation = false;
        inputs = [
          { inputKey = "nationId"; inputType = "nationId"; description = "The Nation whose projects to read."; required = true },
        ];
        outputs = [
          { outputKey = "projects"; outputType = "list"; description = "The Nation's projects and tasks." },
        ];
        dependencies = [];
        renderableComponents = ["projectList"];
        availability = #preview;
      },
      {
        capabilityKey = "conservation";
        displayName = "Conservation";
        description = "Land, water and stewardship records.";
        category = "conservation";
        requiredPermission = "member";
        requiresConfirmation = false;
        inputs = [
          { inputKey = "nationId"; inputType = "nationId"; description = "The Nation whose records to read."; required = true },
        ];
        outputs = [
          { outputKey = "records"; outputType = "list"; description = "The Nation's stewardship records." },
        ];
        dependencies = [];
        renderableComponents = ["recordList"];
        availability = #preview;
      },
      {
        capabilityKey = "settings";
        displayName = "Nation Settings";
        description = "Governance model, roles and privacy.";
        category = "settings";
        requiredPermission = "member";
        requiresConfirmation = false;
        inputs = [
          { inputKey = "nationId"; inputType = "nationId"; description = "The Nation whose settings to read."; required = true },
        ];
        outputs = [
          { outputKey = "settings"; outputType = "text"; description = "The Nation's governance, role and privacy settings." },
        ];
        dependencies = [];
        renderableComponents = ["settingsView"];
        availability = #available;
      },
      {
        capabilityKey = "network";
        displayName = "SOVEREIGN Network";
        description = "Nations open to collaboration.";
        category = "network";
        requiredPermission = "member";
        requiresConfirmation = false;
        inputs = [];
        outputs = [
          { outputKey = "nations"; outputType = "list"; description = "Nations open to collaboration." },
        ];
        dependencies = [];
        renderableComponents = ["networkList"];
        availability = #preview;
      },
      {
        capabilityKey = "launcher";
        displayName = "Create an organization";
        description = "Start a business, nonprofit, cooperative, team, community, Nation or custom organization in five guided steps.";
        category = "workspace";
        requiredPermission = "member";
        requiresConfirmation = true;
        inputs = [
          { inputKey = "name"; inputType = "text"; description = "The new organization's name."; required = true },
        ];
        outputs = [
          { outputKey = "nationId"; outputType = "nationId"; description = "The created organization's id." },
        ];
        dependencies = [];
        renderableComponents = ["launcherWizard"];
        availability = #available;
      },
      {
        capabilityKey = "sample";
        displayName = "Sample Nation";
        description = "Explore a fully populated example Nation.";
        category = "workspace";
        requiredPermission = "member";
        requiresConfirmation = false;
        inputs = [];
        outputs = [
          { outputKey = "nation"; outputType = "text"; description = "The sample Nation's workspace." },
        ];
        dependencies = [];
        renderableComponents = ["sampleWorkspace"];
        availability = #available;
      },
      {
        capabilityKey = "savings";
        displayName = "Cost Savings";
        description = "Estimate what self-hosting could save.";
        category = "workspace";
        requiredPermission = "member";
        requiresConfirmation = false;
        inputs = [];
        outputs = [
          { outputKey = "estimate"; outputType = "text"; description = "An estimated annual saving." },
        ];
        dependencies = [];
        renderableComponents = ["savingsEstimate"];
        availability = #available;
      },
      {
        capabilityKey = "discovery";
        displayName = "Discovery";
        description = "Find the people, teams and Nations relevant to your work.";
        category = "discovery";
        requiredPermission = "member";
        requiresConfirmation = false;
        inputs = [
          { inputKey = "term"; inputType = "text"; description = "What to search for."; required = true },
        ];
        outputs = [
          { outputKey = "matches"; outputType = "list"; description = "Relevant members, teams and Nations." },
        ];
        dependencies = [];
        renderableComponents = ["matchList"];
        availability = #available;
      },
      {
        capabilityKey = "messages";
        displayName = "Messages";
        description = "Direct and group conversations with your collaborators.";
        category = "messaging";
        requiredPermission = "member";
        requiresConfirmation = true;
        inputs = [
          { inputKey = "nationId"; inputType = "nationId"; description = "The Nation the conversation belongs to."; required = true },
          { inputKey = "conversationId"; inputType = "nat"; description = "The conversation to send to."; required = true },
          { inputKey = "body"; inputType = "text"; description = "The message text."; required = true },
        ];
        outputs = [
          { outputKey = "messageId"; outputType = "nat"; description = "The sent message's id." },
        ];
        dependencies = [];
        renderableComponents = ["messageThread"];
        availability = #available;
      },
      {
        capabilityKey = "shared-with-me";
        displayName = "Shared with me";
        description = "Files, tasks and documents others have shared with you.";
        category = "sharing";
        requiredPermission = "member";
        requiresConfirmation = false;
        inputs = [];
        outputs = [
          { outputKey = "items"; outputType = "list"; description = "Resources shared with the caller." },
        ];
        dependencies = [];
        renderableComponents = ["sharedList"];
        availability = #available;
      },
      {
        capabilityKey = "action-log";
        displayName = "Action Log";
        description = "A transparent record of shares, checks and role changes.";
        category = "audit";
        requiredPermission = "member";
        requiresConfirmation = false;
        inputs = [
          { inputKey = "nationId"; inputType = "nationId"; description = "The Nation whose log to read."; required = true },
        ];
        outputs = [
          { outputKey = "entries"; outputType = "list"; description = "The Nation's action log entries." },
        ];
        dependencies = [];
        renderableComponents = ["actionLogList"];
        availability = #available;
      },
      {
        capabilityKey = "capabilities";
        displayName = "Capabilities";
        description = "What the workspace can do, and what each action needs.";
        category = "workspace";
        requiredPermission = "member";
        requiresConfirmation = false;
        inputs = [];
        outputs = [
          { outputKey = "catalogue"; outputType = "list"; description = "Every capability and what it needs." },
        ];
        dependencies = [];
        renderableComponents = ["capabilityCatalogue"];
        availability = #available;
      },
      {
        capabilityKey = "sidekick";
        displayName = "Nation Sidekick";
        description = "The Living Mode home — talk to your Nation.";
        category = "assistant";
        requiredPermission = "member";
        requiresConfirmation = false;
        inputs = [
          { inputKey = "nationId"; inputType = "nationId"; description = "The Nation to talk to."; required = true },
          { inputKey = "question"; inputType = "text"; description = "What to ask the Sidekick."; required = true },
        ];
        outputs = [
          { outputKey = "answer"; outputType = "text"; description = "The Sidekick's plain-language reply." },
        ];
        dependencies = [];
        renderableComponents = ["sidekickConversation"];
        availability = #available;
      },
      {
        capabilityKey = "onboarding";
        displayName = "Onboarding";
        description = "A guided, resumable start for your Nation.";
        category = "workspace";
        requiredPermission = "member";
        requiresConfirmation = false;
        inputs = [];
        outputs = [
          { outputKey = "session"; outputType = "text"; description = "The onboarding session and its progress." },
        ];
        dependencies = [];
        renderableComponents = ["onboardingFlow"];
        availability = #available;
      },
      {
        capabilityKey = "memory";
        displayName = "Memory";
        description = "What the Sidekick remembers, and your control over it.";
        category = "workspace";
        requiredPermission = "member";
        requiresConfirmation = false;
        inputs = [];
        outputs = [
          { outputKey = "entries"; outputType = "list"; description = "The memory entries the Sidekick holds." },
        ];
        dependencies = [];
        renderableComponents = ["memoryList"];
        availability = #available;
      },
      {
        capabilityKey = "connections";
        displayName = "Connections";
        description = "Securely connect, review and revoke outside services.";
        category = "settings";
        requiredPermission = "member";
        requiresConfirmation = true;
        inputs = [
          { inputKey = "providerKey"; inputType = "text"; description = "The provider to connect or revoke."; required = true },
        ];
        outputs = [
          { outputKey = "connection"; outputType = "text"; description = "The connection's status and granted scopes." },
        ];
        dependencies = [];
        renderableComponents = ["connectionList"];
        availability = #available;
      },
      {
        capabilityKey = "execution-log";
        displayName = "Execution Log";
        description = "Every action the Sidekick ran on your behalf.";
        category = "audit";
        requiredPermission = "member";
        requiresConfirmation = false;
        inputs = [];
        outputs = [
          { outputKey = "entries"; outputType = "list"; description = "Every action the Sidekick executed." },
        ];
        dependencies = [];
        renderableComponents = ["executionLogList"];
        availability = #available;
      },
      {
        capabilityKey = "principles";
        displayName = "Principles";
        description = "Your six foundational principles and any you have adopted.";
        category = "identity";
        requiredPermission = "member";
        requiresConfirmation = false;
        inputs = [];
        outputs = [
          { outputKey = "principles"; outputType = "list"; description = "The caller's foundational and additional principles." },
        ];
        dependencies = [];
        renderableComponents = ["principlesList"];
        availability = #available;
      },
      {
        capabilityKey = "add-principle";
        displayName = "Adopt a Principle";
        description = "Add a principle of your own on top of the foundational six.";
        category = "identity";
        requiredPermission = "member";
        requiresConfirmation = true;
        inputs = [
          { inputKey = "principle"; inputType = "text"; description = "The principle to adopt."; required = true },
        ];
        outputs = [
          { outputKey = "principles"; outputType = "list"; description = "The caller's updated principles." },
        ];
        dependencies = ["principles"];
        renderableComponents = ["principlesList"];
        availability = #available;
      },
      {
        capabilityKey = "organization-framework";
        displayName = "Organization Framework";
        description = "The principles, rules and knowledge topics a Nation, organization or DAO defines.";
        category = "identity";
        requiredPermission = "member";
        requiresConfirmation = false;
        inputs = [];
        outputs = [
          { outputKey = "frameworks"; outputType = "list"; description = "The frameworks the caller may read." },
        ];
        dependencies = [];
        renderableComponents = ["frameworkList"];
        availability = #available;
      },
      {
        capabilityKey = "create-organization-framework";
        displayName = "Establish an Organization Framework";
        description = "Establish your own principles, rules and specialized knowledge topics.";
        category = "identity";
        requiredPermission = "member";
        requiresConfirmation = true;
        inputs = [
          { inputKey = "name"; inputType = "text"; description = "The framework's name."; required = true },
          { inputKey = "scopeId"; inputType = "nationId"; description = "The Nation it belongs to, or 0 when not scoped."; required = false },
        ];
        outputs = [
          { outputKey = "frameworks"; outputType = "list"; description = "The frameworks the caller may read." },
        ];
        dependencies = ["organization-framework"];
        renderableComponents = ["frameworkList"];
        availability = #available;
      },
      {
        capabilityKey = "living-profile";
        displayName = "Living Profile";
        description = "What the intelligence has learned about you, and the reflections it offers back.";
        category = "identity";
        requiredPermission = "member";
        requiresConfirmation = false;
        inputs = [];
        outputs = [
          { outputKey = "observations"; outputType = "list"; description = "The caller's discovery observations." },
          { outputKey = "reflections"; outputType = "list"; description = "The caller's reflections awaiting a response." },
        ];
        dependencies = ["memory"];
        renderableComponents = ["livingProfile"];
        availability = #available;
      },
      {
        capabilityKey = "record-observation";
        displayName = "Record a Discovery Observation";
        description = "Note something learned about the person and what they want to achieve.";
        category = "identity";
        requiredPermission = "member";
        requiresConfirmation = true;
        inputs = [
          { inputKey = "observation"; inputType = "text"; description = "The plain-language finding."; required = true },
        ];
        outputs = [
          { outputKey = "observations"; outputType = "list"; description = "The caller's discovery observations." },
        ];
        dependencies = ["living-profile"];
        renderableComponents = ["livingProfile"];
        availability = #available;
      },
      {
        capabilityKey = "reflect";
        displayName = "Reflect Understanding";
        description = "Offer understanding back for confirmation, clarification or correction.";
        category = "identity";
        requiredPermission = "member";
        requiresConfirmation = true;
        inputs = [
          { inputKey = "text"; inputType = "text"; description = "The reflection to offer back."; required = true },
        ];
        outputs = [
          { outputKey = "reflections"; outputType = "list"; description = "The caller's reflections." },
        ];
        dependencies = ["living-profile"];
        renderableComponents = ["livingProfile"];
        availability = #available;
      },
      {
        capabilityKey = "exhibition";
        displayName = "Exhibition Mode";
        description = "A contextual state of the Living Intelligence for conversing with visitors.";
        category = "identity";
        requiredPermission = "exhibition access";
        requiresConfirmation = false;
        inputs = [];
        outputs = [
          { outputKey = "sessions"; outputType = "list"; description = "The caller's exhibition sessions." },
        ];
        dependencies = [];
        renderableComponents = ["exhibitionPanel"];
        availability = #available;
      },
    ];
  };

  // The descriptor for one capability key, or null when it is not a real
  // capability. Never fabricates a capability that does not exist.
  public func descriptorFor(capabilityKey : Text) : ?Engine.CapabilityDescriptor {
    catalogue().find(func(d) = d.capabilityKey == capabilityKey);
  };

  // Whether a capability key names a real capability.
  public func isKnownCapability(capabilityKey : Text) : Bool {
    descriptorFor(capabilityKey) != null;
  };

  // Whether a capability is consequential and must be confirmed by a human
  // before it runs. A consequential capability changes state: creating a
  // proposal, casting a vote, sending a message, sharing a resource, changing
  // membership or authority, executing a governance decision, or moving funds.
  public func isConsequential(capabilityKey : Text) : Bool {
    switch (descriptorFor(capabilityKey)) {
      case (?d) { d.requiresConfirmation };
      case null { false };
    };
  };

  // Whether a capability is read-only: it changes nothing and answers without a
  // confirmation step. An unknown capability is treated as not read-only.
  public func isReadOnly(capabilityKey : Text) : Bool {
    switch (descriptorFor(capabilityKey)) {
      case (?d) { not d.requiresConfirmation };
      case null { false };
    };
  };

  // The trusted component kinds a capability may render, or an empty list when
  // it is not a real capability.
  public func trustedComponents(capabilityKey : Text) : [Text] {
    switch (descriptorFor(capabilityKey)) {
      case (?d) { d.renderableComponents };
      case null { [] };
    };
  };

  // ---------------------------------------------------------------------
  // Natural-language search
  //
  // A deterministic keyword match over each capability's key, display name,
  // description and category. The request is lower-cased and split on
  // whitespace and punctuation; a capability matches when any token appears in
  // its searchable text. Results are ordered by the number of matching tokens,
  // then by catalogue order, so the most relevant capabilities come first.
  // ---------------------------------------------------------------------

  // Split a text into lower-cased whitespace-separated tokens.
  func tokens(text : Text) : [Text] {
    let lowered = text.toLower();
    let parts = lowered.split(#predicate(func(c) = c == ' ' or c == '\n' or c == '\t' or c == ',' or c == '.' or c == '?' or c == '!'));
    let acc = List.empty<Text>();
    for (part in parts) {
      let trimmed = part.trim(#predicate(func(c) = c == ' '));
      if (trimmed.size() > 0) { acc.add(trimmed) };
    };
    acc.toArray();
  };

  // The searchable text of a descriptor.
  func searchableText(d : Engine.CapabilityDescriptor) : Text {
    d.capabilityKey # " " # d.displayName # " " # d.description # " " # d.category;
  };

  // The number of request tokens that appear in a descriptor's searchable
  // text.
  func matchScore(requestTokens : [Text], d : Engine.CapabilityDescriptor) : Nat {
    let haystack = searchableText(d).toLower();
    var score = 0;
    for (token in requestTokens.values()) {
      if (haystack.contains(#text token)) { score += 1 };
    };
    score;
  };

  // Search the catalogue by natural-language text. Returns the matching
  // descriptors, most relevant first. An empty request returns the whole
  // catalogue in order.
  public func search(request : Text) : [Engine.CapabilityDescriptor] {
    let requestTokens = tokens(request);
    if (requestTokens.size() == 0) { return catalogue() };
    let scored = catalogue().map(func(d) = (matchScore(requestTokens, d), d));
    let matches = scored.filter(func((score, _)) = score > 0);
    let sorted = matches.sort(func((sa, a), (sb, b)) {
      if (sa > sb) { #less } else if (sa < sb) { #greater } else {
        // Stable tie-break by catalogue order.
        if (a.capabilityKey < b.capabilityKey) { #less } else if (a.capabilityKey > b.capabilityKey) { #greater } else { #equal };
      };
    });
    sorted.map(func((_, d)) = d);
  };

  // ---------------------------------------------------------------------
  // Workflow plan resolution
  //
  // Resolve a natural-language request into an ordered list of real
  // capability steps. Resolution never executes anything: it only names the
  // capabilities that could satisfy the request, in a sensible order, with
  // the arguments it could infer. A request that matches no real capability
  // resolves to an empty plan, and the caller explains what is missing.
  // ---------------------------------------------------------------------

  // The ordered capability keys a request resolves to. A request that names a
  // consequential action (create a proposal, cast a vote, send a message,
  // share a resource) resolves to that action's capability; a read request
  // resolves to the read capabilities it names. Dependencies are prepended so
  // a step's prerequisites come first.
  public func resolveSteps(request : Text) : [Text] {
    let matched = search(request).map(func(d) = d.capabilityKey);
    if (matched.size() == 0) { return [] };
    // Keep the most relevant capability and its declared dependencies, in
    // dependency order, without duplicates.
    let primary = matched[0];
    let deps = switch (descriptorFor(primary)) {
      case (?d) { d.dependencies };
      case null { [] };
    };
    let ordered = List.empty<Text>();
    let add = func(key : Text) {
      if (not ordered.any(func(k) = k == key)) { ordered.add(key) };
    };
    for (dep in deps.values()) { add(dep) };
    add(primary);
    ordered.toArray();
  };

  // Build the ordered workflow steps for a resolved plan. Each step carries
  // the capability key and the arguments the engine could infer from the
  // request (the Nation id, and the request text as a search term where the
  // capability accepts one).
  public func buildSteps(
    request : Text,
    nationId : Nat,
    startIndex : Nat,
  ) : [Engine.WorkflowStep] {
    let keys = resolveSteps(request);
    var index = startIndex;
    let steps = List.empty<Engine.WorkflowStep>();
    for (key in keys.values()) {
      let args = switch (descriptorFor(key)) {
        case (?d) {
          let acc = List.empty<(Text, Text)>();
          for (input in d.inputs.values()) {
            if (input.inputKey == "nationId") {
              acc.add(("nationId", nationId.toText()));
            } else if (input.inputKey == "term" or input.inputKey == "question") {
              acc.add((input.inputKey, request));
            };
          };
          acc.toArray();
        };
        case null { [] };
      };
      steps.add({
        stepIndex = index;
        capabilityKey = key;
        arguments = args;
        status = #pending;
      });
      index += 1;
    };
    steps.toArray();
  };

  // Whether a plan contains any consequential step that must be confirmed
  // before it runs.
  public func planRequiresConfirmation(steps : [Engine.WorkflowStep]) : Bool {
    steps.any(func(s) = isConsequential(s.capabilityKey));
  };

  // A plain-language explanation of what a plan will do, step by step.
  public func explainPlan(title : Text, steps : [Engine.WorkflowStep]) : Text {
    if (steps.size() == 0) {
      return "I could not find a capability that satisfies this request. Nothing was done.";
    };
    let lines = List.empty<Text>();
    lines.add("Here is what \"" # title # "\" will do:");
    for (s in steps.values()) {
      let name = displayNameOf(s.capabilityKey);
      let confirm = if (isConsequential(s.capabilityKey)) { " (needs your confirmation)" } else { "" };
      lines.add("- Step " # (s.stepIndex + 1).toText() # ": " # name # confirm);
    };
    lines.add("Nothing has been done yet. You will confirm each consequential step before it runs.");
    lines.toArray().values().join("\n");
  };

  // ---------------------------------------------------------------------
  // Deduplication
  //
  // A deduplication key is derived from the caller, the capability and its
  // resolved arguments, so the same consequential request repeated or retried
  // is recognised and suppressed instead of performed twice.
  // ---------------------------------------------------------------------

  // Build a stable deduplication key from the caller, the capability and its
  // arguments. Arguments are sorted by key so the same arguments in a
  // different order produce the same key.
  public func deduplicationKey(
    caller : Principal,
    capabilityKey : Text,
    arguments : [(Text, Text)],
  ) : Text {
    let sorted = arguments.sort(func((ka, _), (kb, _)) {
      if (ka < kb) { #less } else if (ka > kb) { #greater } else { #equal };
    });
    let argText = sorted.map(func((k, v)) = k # "=" # v).values().join("&");
    caller.toText() # "|" # capabilityKey # "|" # argText;
  };

  // ---------------------------------------------------------------------
  // Plain-language outcome messages
  // ---------------------------------------------------------------------

  // The display name of a capability, or its key when unknown.
  public func displayNameOf(capabilityKey : Text) : Text {
    switch (descriptorFor(capabilityKey)) {
      case (?d) { d.displayName };
      case null { capabilityKey };
    };
  };

  // A plain-language explanation of a successful step.
  public func successMessage(capabilityKey : Text) : Text {
    displayNameOf(capabilityKey) # " completed.";
  };

  // A plain-language explanation of a permission refusal, naming what is
  // missing.
  public func permissionDeniedMessage(capabilityKey : Text) : Text {
    "You do not have the permission required to use " # displayNameOf(capabilityKey) # ". Nothing was done.";
  };

  // A plain-language explanation of a confirmation requirement.
  public func confirmationMessage(capabilityKey : Text) : Text {
    displayNameOf(capabilityKey) # " changes state and needs your explicit confirmation before it runs. Nothing has been done yet.";
  };

  // A plain-language explanation of a suppressed duplicate.
  public func duplicateMessage(capabilityKey : Text) : Text {
    "This " # displayNameOf(capabilityKey) # " request was already performed. The repeat was suppressed so it is not done twice.";
  };

  // A plain-language explanation of a failed step, with a recovery path.
  public func failureMessage(capabilityKey : Text, reason : Text) : Text {
    displayNameOf(capabilityKey) # " could not be completed: " # reason # " You can adjust the request and try again.";
  };

  // A plain-language explanation of a missing-information result.
  public func clarificationMessage(missing : Text) : Text {
    "I need more information before I can continue: " # missing # ".";
  };

  // ---------------------------------------------------------------------
  // Tool definitions for provider function calling
  //
  // The shared capability registry, expressed as the tool definitions a
  // provider receives. Every capability in the catalogue becomes one tool, so
  // a newly registered capability is discoverable to the model without any
  // change to the conversation engine. `readOnly` marks whether the tool may
  // be executed by the model; a consequential capability is never executed by
  // the model and is returned as a proposed action awaiting confirmation.
  // ---------------------------------------------------------------------

  // One tool definition derived from a capability descriptor.
  public type ToolSpec = {
    name : Text;
    description : Text;
    parametersJson : Text;
    readOnly : Bool;
  };

  // The JSON schema for one capability's arguments: an object whose properties
  // are the capability's declared inputs, with the required ones listed.
  func parametersJsonFor(d : Engine.CapabilityDescriptor) : Text {
    let props = d.inputs.map(func(i) : Text {
      "\"" # i.inputKey # "\":{\"type\":\"string\",\"description\":\"" # i.description # "\"}";
    });
    let required = d.inputs.filter(func(i) = i.required).map(func(i) = "\"" # i.inputKey # "\"");
    "{\"type\":\"object\",\"properties\":{" # props.values().join(",") # "},\"required\":[" # required.values().join(",") # "]}";
  };

  // The tool definitions for the whole catalogue, in catalogue order.
  public func toolSpecs() : [ToolSpec] {
    catalogue().map(func(d) : ToolSpec {
      {
        name = d.capabilityKey;
        description = d.displayName # ": " # d.description;
        parametersJson = parametersJsonFor(d);
        readOnly = not d.requiresConfirmation;
      };
    });
  };

  // The tool spec for one capability key, or null when it is not a real
  // capability.
  public func toolSpecFor(capabilityKey : Text) : ?ToolSpec {
    switch (descriptorFor(capabilityKey)) {
      case (?d) {
        ?{
          name = d.capabilityKey;
          description = d.displayName # ": " # d.description;
          parametersJson = parametersJsonFor(d);
          readOnly = not d.requiresConfirmation;
        };
      };
      case null { null };
    };
  };

  // The authorized realtime tool definitions for the signed-in caller, drawn
  // from the capability registry. Every capability becomes one tool; a
  // consequential capability is marked not read-only so the browser returns it
  // as a proposed action awaiting confirmation.
  public func realtimeToolDefinitions() : [Intelligence.RealtimeToolDefinition] {
    toolSpecs().map(func(s) : Intelligence.RealtimeToolDefinition {
      {
        name = s.name;
        description = s.description;
        parametersJson = s.parametersJson;
        readOnly = s.readOnly;
      };
    });
  };

  // The capability-engine tools as shared-registry entries. A read-only
  // capability runs immediately; any other is consequential and only ever
  // returns a proposed action awaiting explicit confirmation.
  public func registrySpecs() : [Intelligence.CapabilityToolSpec] {
    toolSpecs().map(func(s) : Intelligence.CapabilityToolSpec {
      {
        name = s.name;
        description = s.description;
        parametersJson = s.parametersJson;
        kind = if (s.readOnly) { #readOnly } else { #consequential };
        requiresConfirmation = not s.readOnly;
      };
    });
  };

  // ---------------------------------------------------------------------
  // System awareness
  //
  // The capability catalogue expressed as the clickable capabilities a caller
  // may use. The route is the real app route from the capability registry seed
  // (lib/capabilities.mo), so every displayed capability is clickable and
  // functional. `available` is decided by the caller's real permission: a
  // member may use every member capability, and only an administrator may use
  // an admin-only capability.
  // ---------------------------------------------------------------------

  // The real route for a capability key, or an empty string when the key is
  // not a real capability. Mirrors the capability registry seed's routes
  // (lib/capabilities.mo) so every displayed capability is clickable.
  public func routeFor(capabilityKey : Text) : Text {
    switch (capabilityKey) {
      case ("dashboard") { "/os/nation" };
      case ("files") { "/os/files" };
      case ("governance") { "/os/governance" };
      case ("constitution") { "/os/constitution" };
      case ("governance-control-center") { "/os/governance/control-center" };
      case ("discussions") { "/os/discussions" };
      case ("members") { "/os/members" };
      case ("documents") { "/os/documents" };
      case ("calendar") { "/os/calendar" };
      case ("treasury") { "/os/treasury" };
      case ("copilot") { "/os/copilot" };
      case ("projects") { "/os/projects" };
      case ("conservation") { "/os/conservation" };
      case ("settings") { "/os/settings" };
      case ("network") { "/os/network" };
      case ("launcher") { "/os/launcher" };
      case ("sample") { "/os/sample" };
      case ("savings") { "/os/savings" };
      case ("discovery") { "/os/discovery" };
      case ("messages") { "/os/messages" };
      case ("shared-with-me") { "/os/shared-with-me" };
      case ("action-log") { "/os/action-log" };
      case ("capabilities") { "/os/capabilities" };
      case ("sidekick") { "/os/sidekick" };
      case ("onboarding") { "/os/onboarding" };
      case ("memory") { "/os/memory" };
      case ("connections") { "/os/connections" };
      case ("execution-log") { "/os/execution-log" };
      case ("principles") { "/os/profile" };
      case ("add-principle") { "/os/profile" };
      case ("organization-framework") { "/os/profile" };
      case ("create-organization-framework") { "/os/profile" };
      case ("living-profile") { "/os/profile" };
      case ("record-observation") { "/os/profile" };
      case ("reflect") { "/os/profile" };
      case ("exhibition") { "/os/exhibition" };
      case (_) { "" };
    };
  };

  // Whether a caller may use a capability that requires the given permission
  // label. Exhibition access belongs to administrators and holders of an
  // accepted, unrevoked exclusive Exhibition invitation; the caller computes
  // hasExhibitionAccess with the shared server check
  // InvitationsLib.exhibitionAllowed.
  public func permissionAllows(requiredPermission : Text, isAdmin : Bool, hasExhibitionAccess : Bool) : Bool {
    if (requiredPermission == "admin") { isAdmin }
    else if (requiredPermission == "exhibition access") { isAdmin or hasExhibitionAccess }
    else { true };
  };

  // The caller's system-awareness report: every capability in the catalogue,
  // each with its display name, description, category, required permission,
  // whether it needs confirmation, its clickable route and whether this caller
  // may use it.
  public func awarenessReport(isAdmin : Bool, hasExhibitionAccess : Bool) : [Intelligence.AwareCapability] {
    catalogue().map(func(d) : Intelligence.AwareCapability {
      {
        capabilityKey = d.capabilityKey;
        displayName = d.displayName;
        description = d.description;
        category = d.category;
        requiredPermission = d.requiredPermission;
        requiresConfirmation = d.requiresConfirmation;
        route = routeFor(d.capabilityKey);
        available = permissionAllows(d.requiredPermission, isAdmin, hasExhibitionAccess);
      };
    });
  };
};
