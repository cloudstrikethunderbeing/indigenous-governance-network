# SOVEREIGN OS — Architecture

This document is the single architectural reference for SOVEREIGN OS. Future work — features, refactors, reviews and agent tasks — points here rather than restating the architecture. It records the governing principle, the four architectural layers, the long-term vision, the build history, the preserved foundation, the shipped collaboration layer, the conversational layer and Kin — the one companion intelligence of SOV.

For visual language see `DESIGN.md`. For working conventions and verified commands see `AGENTS.md`.

**Naming.** The platform is called **SOV** (SOVEREIGN OS). Each person's companion is called **Kin**. Earlier builds called the companion "Sidekick", "Living Sidekick", "Nation Sidekick" or "AI Copilot"; those names survive only in internal identifiers (file names, hook names, backend methods and stored types such as `sidekick.mo`, `sendSidekickMessage` and `#sidekick` turns), which stay unchanged so existing data and bindings keep working. Every user-visible label says Kin.

---

## Governing principle

SOV has **one continuous Kin intelligence** across Living Mode, Work Mode, every application and every contextual visual. There is no second assistant, no per-app chatbot and no separate presentation intelligence: the same Kin, with the same conversation, memory and permissions, follows the person wherever they are.

- **Conversation is the interface.** A person can ask for anything in voice or text and never needs to know which application performs the work.
- **Visuals are the utility.** Charts, maps, tables, documents, ballots and forms appear when they help, replace one another in place, and recede when they are no longer useful.
- **Applications are the capabilities.** Every existing application is a capability Kin can open, read and operate — and every one remains fully usable by hand in Work Mode, independently of AI.
- **AI facilitates, humans govern.** Kin suggests, explains, prepares drafts and opens applications. It never grants permissions, infers authority, casts votes, moves funds or writes governance state on its own. Every consequential action requires explicit human confirmation, and backend permissions are enforced by the canister independently of the model — a request the caller is not authorized to make is refused on the server whatever the model says.

These principles guide every Kin behaviour:

- **One Kin, one continuous intelligence.** Voice, text, visuals, applications and language teaching are the same Kin in the same conversation; nothing restarts or hands off to another assistant.
- **Conversation over narration.** Kin talks with the person, answering at the length the moment needs, rather than narrating scripted lines or reading out what is already on screen.
- **Intelligence over automation.** Kin understands what the person means and adapts; it does not replace judgement with fixed flows, canned prompts or automatic suggestion lists.
- **Architectural enforcement over conversational restriction.** Safety and authority live in the canister and the shared execution layer — permissions, confirmations, isolation and verification status — not in instructions telling the model what it must not say.
- **Contextual transparency over repetitive disclaimers.** Provenance is shown where it applies, once: an unverified or AI-generated word card carries its label on the card and the difference is explained once per learning session, instead of Kin repeating "this is my approximation" on every Listen or Repeat.
- **Shared information across conversation, visuals and actions.** What is on screen is part of the conversation: each request carries the active visual, open application, screen and the active dictionary word (`CanvasContext.activeWord`, a per-request call argument that is never stored), and a correction updates the one active card in place instead of stacking a new one.
- **AI facilitates, humans govern** remains the governing rule above all of these.

---

## Four architectural layers

SOV is organized as four layers. Each layer has one authoritative implementation; new work extends that implementation rather than adding a parallel one.

### Layer 1 — Kin intelligence and conversation

- **One shared conversation.** A single `ConversationProvider` (`src/frontend/src/hooks/useSharedConversation.tsx`) owns one conversation controller (`useConversationController.ts`) for Living Mode, Work Mode, Guided Discovery, Exhibition, DAO Preview and Quiet Work. Pages attach to it through `useSharedConversation` / `useConversationSurface`; they never start their own controller.
- **One audio element.** The only `<audio>` for Kin's voice is mounted inside `ConversationProvider`. One microphone lifecycle and one playback stream respect consent, Quiet Work, navigation, session end and visitor isolation.
- **Voice and text share one conversation.** Native realtime voice (`useVoice.ts`) and typed messages write to the same conversation id, the same rolling context and the same memory. Typing never needs the microphone.
- **Memory.** Consent-based persistent memory, the Living Profile, People records and knowledge retention are inspectable, correctable, exportable, clearable and disableable, with verified, user-provided and suggested facts kept distinct (Sections 6.5 and 7.8).
- **Quiet Work.** Quiet Work silences Kin at the microphone and audio-transmission level while keeping the conversation, context and the open application.

### Layer 2 — Shared instruction execution and mode navigation

- **Sequential actions confirmed from real results.** When one request needs several steps, Kin runs them in order and reports each as done only from the real saved result returned by the backend — never from the model's expectation.
- **Duplicate prevention by turn ID.** Every turn carries an id; a repeated or retried turn is recognized and not executed twice, and the backend deduplication key (Section 6.1) suppresses a repeated consequential request.
- **One mode navigation.** `useModeNavigation(workspaceId?).goToMode` in `src/frontend/src/hooks/useLivingMode.ts` is the single function that switches between Living Mode and Work Mode, from the toggle, the dock, a window or a conversational request. The conversation, memory, voice and any response in progress continue across the switch.
- **Previous-screen restoration.** Closing an application returns the person to the screen they came from instead of a fixed home view.

### Layer 3 — The authoritative application and capability registry

- **Frontend.** `src/frontend/src/components/os/appRegistry.ts` (`osApps`) is the single list of applications: key, route, label, status, desktop placement and admin-only flag. The desktop, dock, More menu, drawer, Living Mode windows and Guided Discovery all read it.
- **Backend mirror.** `src/backend/lib/sov-knowledge.mo` mirrors the same applications, routes and experiences as Kin's authoritative platform knowledge, alongside the capability registry seeds in `src/backend/lib/capabilities.mo` (Section 5.8). Voice and typed conversation use the same knowledge.
- **Permission-filtered.** What Kin describes, offers or opens is filtered by the caller's existing permissions; an application the caller cannot use is never presented as available.

### Layer 4 — Governed backend permissions and data

- **Canister enforcement.** All authorization lives in the Motoko canister. Direct canister calls, Kin actions and app interactions pass the same checks; platform administrator status alone never grants access to a Nation's private records or authority.
- **Nation isolation.** Every Nation's members, constitution, permissions, governance records and data are isolated. Nothing crosses a Nation boundary without explicit, authorized consent.
- **Lifecycle states.** Draft, Pending Activation, Active, Restricted Governance, Temporarily Suspended, Pending Dissolution and Archived are enforced in the backend for every governance action.
- **Founding authority and departure rules.** Activation requires three distinct accepting founding authorities. A departed founder is not readmitted automatically and cannot exercise former governance authority.
- **Exhibition isolation.** Exhibition visitor sessions never read or update personal memory, People, private conversations, founder context or private organizational information, and Exhibition access is checked on the server.
- **Query and documentation surface.** Stored records are exposed through OQL (`schema()` / `execute()`) with per-table authorization, and `getApiDoc` describes the full backend surface (Section 11.2).

---

## 1. What SOVEREIGN OS is

SOVEREIGN OS is a browser operating system for Indigenous Nations and organizations. It began as a DAO economy and governance platform and grew into a Nation workspace: a desktop shell of apps (Governance, Members, Documents, Treasury, Calendar, Files and more) where a Nation runs its own governance, membership, records and finances under its own rules.

Two ideas hold the whole system together:

- **Sovereignty is structural, not cosmetic.** Each Nation is an isolated workspace with its own governance, membership, permissions and data. Nothing crosses a Nation boundary without explicit, authorized consent.
- **AI is advisory only.** AI suggests, explains and classifies. It never grants permissions, infers authority, casts votes, moves funds or writes governance state.

---

## 2. The long-term vision — the Living Operating System

The permanent product direction, which every future architectural decision must serve:

1. **One persistent elemental avatar across devices.** A single, continuous presence that represents the person across every device and session — not a per-app profile.
2. **Conversation as navigation.** Talking to the system is a first-class way to move through it. The avatar and conversation become an entry point alongside, not instead of, the desktop.
3. **Contextual visuals only when useful.** The interface surfaces what is relevant at the moment and stays quiet otherwise. Visuals serve the task; they are never decoration for its own sake.
4. **Authorized cross-device memory.** The system remembers context across devices, but only with explicit authorization. Memory is a permissioned capability, never an assumption.
5. **Existing apps as conversational capabilities.** Every app in the OS is a capability the conversational layer can discover and operate — described in a structured registry, reachable by a stable key and route, gated by the permission it requires.

The vision is a direction, not a current deliverable. It exists so that today's work is shaped to be reachable by it.

---

## 3. Build history and current boundary

The system was built in three stages on top of the preserved foundation. The stages are history: they explain where each part came from. The current architecture is the one continuous Kin intelligence and the four layers described above. This section states plainly what each stage built and what remains deferred.

### 3.1 Phase 1 — the collaboration layer

The collaboration layer (Section 5) is shipped: expertise and relationships, discovery and matching, projects and tasks, messaging, secure sharing, opt-in Nation-to-Nation collaboration, the action log and the capability registry. It is additive to the foundation and does not build the avatar-driven experience.

### 3.2 Phase 2 — the conversational layer

Phase 2 built the **conversational layer** on top of the collaboration layer: a capability engine, conversational onboarding, the first conversational companion (then called the Sidekick, now Kin), persistent memory with user controls, a trusted fluid component set, and a dual-mode interface (Living Mode and Desktop Mode). It is documented in Section 6.

Phase 2 was an **architectural evolution, not a rebuild**. It preserved every existing application, canister, record, governance rule and permission. It did not redesign the desktop and did not build the avatar.

### 3.3 Phase 3 — Kin on the Living surface

Phase 3 made the companion the interface: the elemental Kin presence on the Living surface as the default view of `/os`, the Work Mode desktop at `/os/work`, voice and vision capture with explicit consent, the shared workflow state, the standardized capability / permission / data / visual-component contracts, the conversational onboarding and governance surfaces, the memory controls, and the public demo and exhibition mode. It is documented in Section 7. Later consolidation unified every surface onto one Kin conversation (the four layers above).

Phase 3 was an **architectural evolution, not a rebuild**. It preserved every existing application, canister, record, governance rule and permission. It did not redesign the desktop and did not build the persistent cross-device avatar.

### 3.4 Deferred — not yet built

Stated plainly, none of the following exists yet:

- **The persistent cross-device avatar** — one continuous presence across devices and sessions. The current Kin presence is a single-surface presence, not a synced identity.
- **The desktop redesign.**
- **Native device apps** — the Android assistant and launcher, iOS App Intents, widgets, shortcuts and lock-screen integrations. The app is PWA-ready only.
- **Cross-device continuity** of the companion and authorized memory.
- **External connector integrations** beyond the secure connect / disconnect / revoke flow described in Section 6.6. No third-party data is read or written through a connection.
- **MCP and Service Discoverability** evaluation as a shipped integration.
- **AI-assisted drafting** of collaboration requests and project briefs.
- **Expertise verification through partner institutions.**
- **The Phase 4 planning report** with measured latency and cost figures.

**The shaping rule for everything built now:** every new capability is shaped so a future avatar can discover and operate it. In practice that means each capability is registered in the capability registry with a stable key, a plain-language description, the permission it requires, its availability state and the route it is reached by — so the conversational layer of the future has a structured map to work from without re-architecting the apps.

---

## 4. The preserved foundation

The vision builds on what already exists. These are preserved, not replaced:

- **The SOVEREIGN OS engine** — the desktop shell, app registry, window model, desktop preferences, wallpapers, themes and the guided tour. The app registry (`src/frontend/src/components/os/appRegistry.ts`) is the single source of truth for what apps exist, their routes, descriptions and whether each is a working feature or a labelled Preview.
- **Governance** — constitution, amendments, authorities and succession, membership and join requests, eligibility, execution, appeals, the Participation Census, lifecycle states and the Governance Control Center. Governance rules are enforced in the backend, not only the interface.
- **Permissions** — platform access control (admin / user / guest) plus per-Nation role-based access. Every Nation's members, constitution, permissions and governance records are isolated.
- **Data** — every Nation's workspace, records and history, preserved through safe migrations.

The collaboration layer, the conversational layer and Kin are **additive**: they introduce new domains, types and mixins without changing or replacing the existing ones.

---

## 5. The shipped collaboration layer (Phase 1)

The collaboration layer is built as backend domains and mixins, exposed through generated bindings, and surfaced in the OS as apps. Its privacy model is consistent throughout: every record is scoped to a Nation or to the principals it names, and AI is advisory only.

### 5.1 Expertise and relationships

A permission-aware network of who knows what and who works with whom.

- **Expertise** is kept distinct by provenance: `#verified` (confirmed by an authorized source), `#selfReported` (entered by the member) and `#aiSuggested` (advisory only, never a grant of authority). A correction record marks a corrected or removed AI suggestion so it is never suggested again.
- **Relationships** exist only after both sides confirm; either side can edit or remove them. Each carries an editable context note.
- Members also record availability and affiliations.

Backend: `src/backend/domains/expertise.mo`, `src/backend/mixins/expertise-api.mo`; types in `src/backend/types/collective.mo`.

### 5.2 Discovery and matching

Finding the people, teams and Nations relevant to a piece of work, with an explanation of why each result is relevant.

- **Discovery** covers community profiles, natural-language submissions classified as idea / feedback / need / opportunity / potential proposal, an idea-to-proposal pipeline, collaboration profiles, mutual-approval introductions and a network activity feed. Contact details are shared only after both parties approve an introduction.
- **Matching** ranks people and Nations against a stated need and always carries a short human-readable explanation ("why this match"). AI-suggested matches can be corrected, and a correction keeps the suggestion from recurring.

Backend: `src/backend/domains/matching.mo`, `src/backend/lib/discovery.mo`, `src/backend/mixins/discovery-api.mo`, `src/backend/mixins/matching-api.mo`; types in `src/backend/types/discovery.mo`.

### 5.3 Projects and tasks

Project teams with tasks, assignments and editable project context that learns from confirmed relationships and completed collaborations — without ever inferring authority.

Backend: `src/backend/domains/projects.mo`, `src/backend/mixins/projects-api.mo`.

### 5.4 Messaging

Direct conversations (exactly two principals) and group conversations (title, participants, optional project reference), with per-participant read markers driving unread indicators.

Backend: `src/backend/domains/messaging.mo`, `src/backend/mixins/messaging-api.mo`.

### 5.5 Secure sharing

Sharing documents, files, projects, tasks and conversations with a member, a project team or another Nation. Every share records the permission-check outcome and its plain-language reason; revoked shares are kept for the audit trail. Recipient identity, membership, authority and resource-specific permissions are verified before sharing and revalidated before sensitive actions.

Backend: `src/backend/domains/sharing.mo`, `src/backend/mixins/sharing-api.mo`.

### 5.6 Opt-in Nation-to-Nation collaboration

A Nation publishes only the expertise it chooses to expose. A collaboration request between two Nations carries the requesting principal, the approving principal of each Nation, a status and the scope of information to be shared. Participation is voluntary and administrator-authorized; each Nation keeps its independent governance, membership, information and sovereignty.

Backend: `src/backend/domains/nation-collab.mo`, `src/backend/mixins/nation-collab-api.mo`.

### 5.7 The action log

An append-only record of every share, permission check, cross-Nation approval, role change and AI-suggested action. Entries are never updated or deleted — the transparency guarantee for the whole layer.

Backend: `src/backend/domains/action-log.mo`, `src/backend/mixins/action-log-api.mo`.

### 5.8 The capability registry

A structured catalogue of what the workspace can do. Each entry has a stable capability key, a display name, a plain-language description, the permission it requires, its availability state (`#available` / `#preview` / `#unavailable`) and the route it is reached by. The seed list (`src/backend/lib/capabilities.mo`) mirrors the frontend app registry one-to-one, so the registry and the desktop never disagree about what exists.

This registry is the bridge to the vision: it is the structured map a future avatar uses to discover and operate existing apps as conversational capabilities.

Backend: `src/backend/lib/capabilities.mo`, `src/backend/mixins/capability-api.mo`.

**The preserved application registry.** There are two registries, and both are preserved as they are:

- **Frontend — `src/frontend/src/components/os/appRegistry.ts`.** `osApps` lists every desktop application with `key`, `route`, `label`, `status` (working or Preview), `inDock`, `parentKey` (for sub-apps) and `adminOnly`. The desktop, dock, mobile Apps menu, Living Mode windows and Guided Discovery all read this one list.
- **Backend — `src/backend/lib/capabilities.mo`.** `seeds()` holds one registry entry per app (same key and route as `appRegistry.ts`) and is seeded idempotently by capability key, so new entries appear on upgrade without duplicating existing ones. `descriptors()` returns the capability engine catalogue (`src/backend/domains/capability-engine.mo`) plus the Kin guidance descriptors.
- **Kin guidance capabilities.** `guidanceSeeds()` / `guidance()` register six step-by-step guides: `guide-personal-introduction`, `guide-workspace-collaborator`, `guide-founding-authority`, `guide-participation`, `guide-collaboration` and `guide-permission-management`. All are marked `requiresConfirmation = true`. Kin only prepares drafts and highlights controls; every send, grant or revoke runs through the existing endpoints after the person explicitly confirms.

**How to add an application.** (1) Add the app page and its route. (2) Add an entry to `osApps` in `appRegistry.ts` (label it Preview until it works). (3) Add a matching seed in `capabilities.mo` with the same key and route. (4) If Kin should operate it, add a descriptor to the capability engine catalogue with honest inputs, outputs and `requiresConfirmation` for any consequential action. (5) If it stores data, add stable state through a migration and an OQL entity with per-table authorization, and document its endpoints in `getApiDoc`.

### 5.9 How the layer is wired

- **Types:** `src/backend/types/collective.mo` (expertise, relationships, projects, tasks, messaging, sharing, Nation collaboration, action log, capability registry) and `src/backend/types/discovery.mo` (discovery and matching).
- **Shared logic:** `src/backend/lib/collective.mo`.
- **Mixins:** each domain has a matching `*-api.mo` mixin, all included in `src/backend/main.mo`.
- **Query layer:** every collective and discovery record is registered as an OQL entity in `main.mo`'s `Expose` block, so the Data Intelligence agent can answer natural-language questions over the data under the same scoping rules.
- **API documentation:** `getApiDoc` in `src/backend/mixins/api-doc.mo` describes the full backend surface.
- **Frontend:** hooks live in `src/frontend/src/hooks/useCollective.ts` and `src/frontend/src/hooks/useDiscovery.ts`; shared UI pieces live in `src/frontend/src/components/os/collective/`; the apps are `Discovery`, `Messages`, `Shared with me`, `Action Log` and `Capabilities`, plus the expertise, relationship, project and sharing panels embedded in Members and Projects.

---

## 6. The conversational layer (Phase 2)

Phase 2 adds a conversational layer that sits on top of the collaboration layer and the foundation. It is built as new backend domains, types and mixins, exposed through generated bindings, and surfaced in the OS as new apps and a dual-mode interface. It is additive: it introduces new domains without changing or replacing the existing ones.

### 6.1 AI facilitates, humans govern

This is the governing principle (top of this document) as the conversational layer applies it, and it is enforced in the backend, not only the interface:

> **The AI facilitates governance while humans govern. The AI never grants permissions, infers authority, casts votes, moves funds or writes governance state, and every consequential action requires explicit human confirmation.**

How the code encodes it:

- **The capability engine never executes on resolve.** Resolving a natural-language request into a workflow plan only names the capabilities that could satisfy it; it performs nothing. Execution and every authorization re-check happen in the mixin, against the real backend functions (`src/backend/domains/capability-engine.mo`, `src/backend/mixins/capability-engine-api.mo`).
- **Consequential capabilities require confirmation.** A capability that changes state (creating a proposal, casting a vote, sending a message, sharing a resource, changing membership or authority, executing a decision, moving funds) is marked `requiresConfirmation = true`. A plan containing any such step is flagged as needing confirmation before it runs.
- **Kin proposes, never acts on its own.** A consequential request is returned only as a `ProposedAction` awaiting the human's explicit confirmation. The real backend call happens only after that confirmation (`src/backend/domains/sidekick.mo`, `src/backend/mixins/sidekick-api.mo` — internal names kept from the earlier Sidekick naming).
- **Duplicates are suppressed.** A deduplication key derived from the caller, the capability and its arguments suppresses a repeated or retried consequential request so it is never performed twice.
- **Refusals are plain-language and final.** A request the caller is not authorized to make returns a refusal that states nothing was done and that AI never grants permissions, casts votes, moves funds or writes governance state on the user's behalf.
- **The interface mirrors the rule.** A gold confirmation gate (`ConfirmationPrompt`, `.living-confirm`) pauses every consequential action for a human decision.

### 6.2 The capability engine

The capability engine turns the existing app registry into callable capability descriptors and resolves natural-language requests into ordered workflow plans of real capability steps.

- **Descriptors.** Each capability has a `CapabilityDescriptor` (`src/backend/types/engine.mo`): a stable `capabilityKey` matching the registry entry, a display name, a description, a category, the permission it requires, whether it needs confirmation, its declared inputs and outputs, its dependencies, the trusted component kinds it can render, and its availability. The catalogue (`catalogue()` in `src/backend/domains/capability-engine.mo`) has one descriptor per existing application, in the same order as the capability registry seed and the frontend app registry.
- **Search.** A deterministic keyword match over each capability's key, name, description and category, ordered by relevance then catalogue order. An empty request returns the whole catalogue.
- **Workflow plans.** A request resolves to the most relevant capability plus its declared dependencies, in dependency order. A plan carries ordered `WorkflowStep`s with their resolved arguments and a status; a plan that matches no real capability resolves to an empty plan and the caller explains what is missing.
- **Invocation outcomes.** A `CapabilityInvocation` records the caller, the capability, the arguments, the outcome (`#succeeded`, `#permissionDenied`, `#needsConfirmation`, `#needsClarification`, `#duplicateSuppressed`, `#failed`), a plain-language explanation, a timestamp and the deduplication key.

Backend: `src/backend/types/engine.mo`, `src/backend/domains/capability-engine.mo`, `src/backend/mixins/capability-engine-api.mo`. Public surface: `listCapabilityCatalogue`, `searchCapabilities`, `resolveWorkflowPlan`, `getWorkflowPlan`, `executeWorkflowPlan`, `listMyCapabilityInvocations`.

### 6.3 Conversational onboarding

Onboarding is a conversation that asks one meaningful question at a time. It never replaces the launcher or the Constitution Builder — it drives them, handing off to the existing capability for any step that needs real execution.

- **Kinds and paths.** A session records the organization kind (`#individual`, `#nation`, `#business`, `#nonprofit`, `#cooperative`, `#team`, `#community`) and the chosen path (`#personalWorkspace`, `#joinOrganization`, `#establishOwn`). Each path begins with the same two intro questions, then diverges into its own ordered steps.
- **Skip, defer and resume.** Every optional step can be skipped or declined ("not now"), and a declined optional question is remembered so it is never asked again. A mandatory step (security, verification, consent, governance) may be **deferred but never bypassed**: a deferred mandatory step stays outstanding and blocks only the action it protects. A session carries a `resumeToken` and a `currentStep` so progress is never lost; the control words `#skip`, `#notNow`, `#next`, `#goBack`, `#decideLater`, `#saveForLater`, `#stop`, `#whereWereWe` and `#letsDoSomethingElse` are first-class operations.
- **Suggested defaults are suggestions.** A suggested governance template, membership/voting config, theme and rule set are stored as suggestions until the caller explicitly accepts them; accepting still goes through the existing constitution validation and approval path.
- **Plain-language explanations.** Identity, membership, roles, permissions, organizational/Nation authority and what the assistant can and cannot do are explained without jargon, with personal identity kept clearly distinct from verified organizational or Nation authority.

Backend: `src/backend/domains/onboarding.mo`, `src/backend/mixins/onboarding-api.mo`. Public surface: `startOnboarding`, `getOnboardingSession`, `getOnboardingSessionById`, `getOnboardingProgress`, `answerOnboardingStep`, `applyOnboardingControl`, `saveOnboardingAnswer`, `listOnboardingAnswers`, `listMyOnboardingNations`, `listMyJoinRequests`, `getOnboardingSuggestions`, `getOnboardingExplanations`, `listOnboardingKinds`, `listOnboardingPaths`.

### 6.4 Kin's conversation engine (originally the Sidekick)

This is the conversational engine Phase 2 introduced under the name Sidekick. It is now part of the one Kin intelligence (Layer 1); the backend keeps its original identifiers. Neither it nor the Living surface (Section 7) is the persistent cross-device avatar, which remains deferred.

- **Intent classification.** A natural-language message is classified into one conversational intent (pending work, treasury, create proposal, voting, vote, project, message team, share, find help, conservation, connect, disconnect, show desktop, living mode, general). The most specific, most consequential intents are checked first, so a request to vote is never mistaken for a request to read the vote list.
- **Answers from real data.** Kin composes its answer from real backend data the mixin has already permission-filtered for the caller. It never invents an item that does not exist.
- **Proposals, not actions.** A consequential request (vote, create proposal, message team, share, conservation, connect, disconnect) is returned as a `ProposedAction` awaiting the human's confirmation; the mixin performs the real backend call only after that confirmation.
- **Conversation turns.** A `ConversationTurn` records the speaker (`#user` / `#sidekick`, the latter being Kin), the text, any attached trusted component descriptors, any proposed actions and a timestamp. Turns are owned per principal: a caller reads and clears only their own turns.

Backend: `src/backend/domains/sidekick.mo`, `src/backend/mixins/sidekick-api.mo`. Public surface: `sendSidekickMessage`, `confirmSidekickAction`, `listMySidekickTurns`, `clearMySidekickTurns`.

### 6.5 Persistent memory

Persistent memory lets the system remember context across sessions, but only with explicit authorization and always under the user's control.

- **Provenance is kept distinct.** Every entry carries a source: `#verified` (confirmed by an authorized source), `#userProvided` (entered by the user) and `#suggested` (AI-suggested, advisory only). The three are never merged. A suggested entry never becomes verified without an explicit human confirmation; confirming a suggestion makes it user-provided, never verified — verification needs an authorized source.
- **Scope isolation.** Every entry is scoped to `#personal`, `#organization` or `#nation`. A personal entry belongs to exactly one owner and is never shared. An organization or Nation entry is readable by its owner and by a member of that organization or Nation, but only its owner may change it. Memory never grants authority: an entry can never change a role, a permission or governance state, and memory is never an authorization source.
- **Kinds.** Entries are typed (`#preference`, `#relationship`, `#expertise`, `#project`, `#workflow`, `#correction`, `#unfinishedWork`). Unfinished-work and workflow entries are what Kin restores conversational context from.
- **Corrections are preserved.** A correction updates an entry in place and is recorded as its own `#correction` entry, so the correction history is kept and the corrected entry keeps its original source.
- **User controls.** The user can inspect their memory, correct an entry, confirm a suggestion, export every active entry as a portable payload, clear their memory, and enable or disable retention entirely. Retention is off unless the user turns it on.

Backend: `src/backend/domains/memory.mo`, `src/backend/mixins/memory-api.mo`. Public surface: `listMyMemory`, `listMyMemoryByKind`, `listMyUnfinishedWork`, `listMyWorkflowMemory`, `getMemoryEntry`, `isMemoryRetentionEnabled`, `retainMemory`, `correctMemory`, `confirmSuggestedMemory`, `exportMyMemory`, `clearMyMemory`, `disableMemoryRetention`, `enableMemoryRetention`.

### 6.6 External connections

The connection model is a secure connect / disconnect / revoke flow. It is the only external-integration surface in Phase 2; no third-party data is read or written through a connection.

- **No passwords or secrets are stored.** A connection record keeps only the provider key, display name, granted scopes and status (`#connected`, `#pending`, `#revoked`). It never stores an external password, a raw provider secret or a token.
- **Scopes are minimized and revocable.** A connection records only the scopes the caller actually granted, normalized and de-duplicated. A capability that needs a scope the connection does not hold is refused with a message naming the missing scope. A revoked or pending connection is never usable. The user can update scopes or revoke a connection at any time; revocation takes effect immediately.
- **External content is untrusted data.** Content that arrives from a connection is wrapped as data-only (`markExternalData`, `ExternalData.dataOnly = true`) and can only ever be read as data — never interpreted as an instruction or a capability request. Kin quotes external content as plain text and never classifies it.

Backend: `src/backend/domains/connections.mo`, `src/backend/mixins/connections-api.mo`. Public surface: `beginConnection`, `recordConnectionScopes`, `updateConnectionScopes`, `revokeConnection`, `listConnections`, `getConnection`, `checkConnectionScope`, `markExternalData`.

### 6.7 The trusted fluid component contract

The conversational layer renders visuals only through a fixed, trusted set of component kinds. The backend emits a `ComponentDescriptor` naming a `componentKind` and carrying a `dataPayload` of key/value text pairs; the frontend renders only the kinds it knows.

- **A fixed set of kinds.** The renderer (`src/frontend/src/components/os/living/FluidComponent.tsx`) maps a known `componentKind` to a known React component: `proposalCard` / `proposalList` / `proposalDraft` → `ProposalCard`; `ballot` / `voteOptions` → `Ballot`; `treasurySummary` → `TreasurySummary`; `documentList` → `DocumentList`; `taskList` / `pendingList` → `TaskList`; `timeline` / `eventList` → `Timeline`; `chart` / `savingsEstimate` → `Chart`; `confirmationPrompt` → `ConfirmationPrompt`; `conversationalAnswer` / `copilotAnswer` → `ConversationalAnswer`.
- **Plain-text fallback for anything unknown.** A `componentKind` the renderer does not know renders an inert plain-text card that shows the kind and its payload as text. Nothing is lost and nothing executes.
- **No arbitrary code.** There is no dynamic code, no `eval` and no `dangerouslySetInnerHTML` anywhere in the component set. Interface composition is separated from execution: components are validated against trusted definitions and backend permissions, and no AI-generated code ever runs.

Frontend: `src/frontend/src/components/os/living/` (`FluidComponent.tsx`, `FluidFrame.tsx`, `ConversationSurface.tsx`, `ProposalCard.tsx`, `Ballot.tsx`, `TreasurySummary.tsx`, `DocumentList.tsx`, `TaskList.tsx`, `Timeline.tsx`, `Chart.tsx`, `ConfirmationPrompt.tsx`, `ConversationalAnswer.tsx`, `SidekickThread.tsx`, `SidekickComposer.tsx`, `OnboardingConversation.tsx`, `MemoryPanel.tsx`, `ConnectionsPanel.tsx`, `ExecutionLogPanel.tsx`, `LivingModeToggle.tsx`, `payload.ts`).

### 6.8 The dual-mode interface — Living Mode and Desktop Mode

The OS now has two modes that share one soul: identity, data, memory and permissions are the same in both.

- **Desktop Mode** is the immersive virtual desktop — floating windows, icon rail, frosted dock, wallpapers and widgets. It is the existing OS, preserved.
- **Living Mode** is the conversational counterpart: one calm column of dialogue with Kin, where fluid components assemble on demand. It consumes only the `--living-*` design tokens and never redefines the desktop tokens.
- **The toggle.** A discreet `LivingModeToggle` in the OS shell (`src/frontend/src/components/os/OsShell.tsx`) flips between the two modes without losing thread, data or permissions. The chosen mode persists per workspace (`src/frontend/src/hooks/useLivingMode.ts`, `OsMode = "living" | "desktop"`, default `living`). Phase 3 makes Living Mode the default view of `/os` and moves the windowed desktop to `/os/work` (Section 7.1); the single mode-setting function is `useModeNavigation().goToMode` (Layer 2).

### 6.9 How the layer is wired

- **Types:** `src/backend/types/engine.mo` (capability engine, onboarding, persistent memory, external connections, Kin conversation turns).
- **Domains:** `src/backend/domains/capability-engine.mo`, `onboarding.mo`, `memory.mo`, `connections.mo`, `sidekick.mo`.
- **Mixins:** `src/backend/mixins/capability-engine-api.mo`, `onboarding-api.mo`, `memory-api.mo`, `connections-api.mo`, `sidekick-api.mo`, all included in `src/backend/main.mo`.
- **State:** stable maps for onboarding sessions and answers, memory entries, external connections and Kin conversation turns (stored as Sidekick turns), plus their id counters, added to `main.mo`'s stable state.
- **Migration:** `src/backend/migrations/20261128_180000.mo` adds the Phase 2 stable state without disturbing existing data.
- **Query layer:** onboarding sessions and answers, memory entries, external connections and Kin conversation turns are registered as OQL entities in `main.mo`'s `Expose` block, each strictly private per owner under the same scoping rules.
- **Frontend hooks:** `src/frontend/src/hooks/useEngine.ts` (Kin conversation, capability engine, onboarding, memory, connections) and `src/frontend/src/hooks/useLivingMode.ts` (mode).
- **Frontend apps and routes:** five new OS routes, all children of `osLayoutRoute` in `src/frontend/src/App.tsx` — `/os/sidekick`, `/os/onboarding`, `/os/memory`, `/os/connections` and `/os/execution-log` — backed by `SidekickAppPage`, `OnboardingAppPage`, `MemoryAppPage`, `ConnectionsAppPage` and `ExecutionLogAppPage`. The legacy `/os/sidekick` route now leads to the Living surface, so every entry point reaches the same Kin conversation.

---

## 7. Kin on the Living surface (Phase 3)

Phase 3 turned the conversational layer into a presence. Kin is not a chat window inside the OS — it *is* the interface, and the OS recedes to a peaceful nature ground around it. It is built as new backend types, a domain and a mixin, exposed through generated bindings, and surfaced as the default Living surface plus a public demo. It is additive: it introduces new domains without changing or replacing the existing ones.

### 7.1 The Living surface is the default view of `/os`

- **`/os` renders `LivingSurfacePage`** (`src/frontend/src/pages/os/LivingSurfacePage.tsx`). It is the conversation-first surface: the companion occupies the centre, and only the minimal controls are always visible. There is no permanent navigation, dashboard or widget.
- **`/os/work` renders the Work Mode desktop** (`src/frontend/src/pages/os/OsDesktopPage.tsx`) — the existing windowed OS, preserved and reachable by the discreet mode toggle or by asking the companion to show the desktop.
- **The mode switch is conversational and visual.** `LivingModeToggle` and the Work control flip between the two modes; a typed or spoken request to "show the desktop" or "return to living" changes presentation while still reaching Kin, so the conversation stays the single place to ask for anything. The chosen mode persists per workspace (`useLivingMode`).
- **Conversation as navigation.** A request that names a capability opens it directly — `/os/onboarding`, `/os/constitution`, `/os/governance`, `/os/treasury`, `/os/projects` and `/os/discovery` are reachable from the conversation, so the member never has to know which app performs the work.

### 7.2 The elemental companion and its states

The companion (`src/frontend/src/components/os/living/Companion.tsx`) is one original presence inspired by Earth, Water, Fire and Air. Earth is the grounded centrepiece; the other elements express its conversational state. It is original and element-inspired only — no sacred imagery, Nation-specific artwork, crests or cultural symbols — and it expresses state, never authority.

- **States.** `CompanionState` (`src/backend/types/living.mo`) is `#idle`, `#listening`, `#thinking`, `#speaking`, `#resting`, `#exploring` and `#reacting`. The Living surface derives the state from real activity: `thinking` while a reply is pending, `exploring` while the camera is open, `reacting` briefly after an exchange, `idle` before any conversation and `resting` once a thread exists.
- **Element mapping.** Listening is Water, thinking is Air, speaking is Fire, exploring is Earth; idle and resting breathe calmly and reacting is a brief spark. The mapping lives in the `.living-companion[data-state]` classes (Section 8 of `DESIGN.md`).
- **Expression.** `getCompanionExpression` returns a `CompanionExpression` (state, optional caption, `reducedMotion`, `silent`); `useCompanionExpression` (`src/frontend/src/hooks/useLiving.ts`) reads it and falls back to a local expression when the caller is anonymous. The companion carries an `aria-live` caption so its state is announced, and motion is fully disabled under reduced motion and low bandwidth.

### 7.3 The shared workflow state

One record per workflow is the single source of truth for voice, typing, touch and manual edits, so a change made any way is reflected everywhere.

- **The record.** `WorkflowState` (`src/backend/types/living.mo`) carries a stable per-owner `workflowKey`, the `capabilityKey` it belongs to, a `kind` (`#onboarding`, `#proposal`, `#vote`, `#message`, `#share`, `#capture`, `#custom`), a `currentStep`, key/value `fields`, a `status` (`#active`, `#paused`, `#saved`, `#completed`, `#dismissed`) and an `updatedAt` timestamp.
- **Lifecycle.** `beginWorkflow`, `getWorkflowState`, `listMyWorkflows`, `updateWorkflowState` (one field key at a time, so an in-progress draft survives a mode switch or reload) and `setWorkflowStatus` (pause, save, resume, complete, dismiss).
- **Frontend.** `src/frontend/src/hooks/useWorkflowState.ts` (`useMyWorkflows`, `useWorkflowState`, `useBeginWorkflow`, `useUpdateWorkflowState`, `useSetWorkflowStatus`). The backend is caller-scoped, so a visitor with no identity keeps their draft in local state and is never told it is saved.

### 7.4 Voice and vision capture with consent

- **Voice.** `src/frontend/src/hooks/useVoice.ts` provides push-to-talk speech recognition with a visible listening state, live captions for both sides, mute, stop and interrupt, plus browser speech synthesis for replies that is off by default with a visible mute control. Recognition starts only after explicit `grantConsent()`; typing is always the fallback.
- **Vision.** `src/frontend/src/hooks/useVision.ts` opens the camera only after explicit consent, shows a visible recording indicator, and stops the stream the moment the member leaves the camera. A captured frame is handed back to the caller to file through the capture workflow, which itself requires consent.
- **Captures and findings.** `recordCapture` stores a `Capture` (kind `#photo` / `#document` / `#fieldObservation`, an object-storage `fileHash`, metadata, an optional authorized `location` and an explicit `consent` flag); originals and metadata are preserved. `recordFinding` stores a `Finding` with `verifiedLabels` and `suggestions` kept distinct: an AI suggestion is advisory only and is accepted, corrected or rejected explicitly (`acceptFindingSuggestion`, `correctFindingSuggestion`, `rejectFindingSuggestion`), never silently promoted to verified.

### 7.5 The inline trusted components

The conversational layer renders visuals only through a fixed, trusted set of component kinds (Section 6.7). Phase 3 keeps that boundary and adds the interaction contract: a component can expand, minimize, dismiss, save and resume without losing context, and a consequential action pauses at the gold confirmation gate. `FluidComponent` mounts `WorkflowBridgeProvider` per descriptor so an inline edit reaches the shared workflow state. There is no dynamic code, no `eval` and no `dangerouslySetInnerHTML`; an unknown kind renders an inert plain-text card.

### 7.6 The standardized contracts

Phase 3 standardizes the four contracts that make a capability discoverable and operable by any conversational surface, including a future avatar:

- **Capability contract** (`CapabilityContract`): the capability key, its declared inputs and outputs, the permission it requires and the trusted component kinds it may render.
- **Permission contract** (`PermissionContract`): the permission key, the scope it covers and whether a human confirmation is required before the action runs.
- **Data contract:** the typed records themselves — captures, findings, workflow state and the existing domains — each owner-scoped and registered as an OQL entity.
- **Visual-component contract** (`VisualComponentContract`): the trusted component kind, its declared payload field keys and the actions it may offer (`#expand`, `#minimize`, `#dismiss`, `#save`, `#resume`).

Public surface: `listCapabilityContracts`, `listPermissionContracts`, `listVisualComponentContracts`; frontend `useCapabilityContracts`, `usePermissionContracts`, `useVisualComponentContracts` (`src/frontend/src/hooks/useLiving.ts`). `listNextActions` offers relevant next actions, each marked `readOnly` or requiring confirmation.

### 7.7 Conversational onboarding and governance surfaces

The onboarding conversation (Section 6.3) and the governance surfaces are reachable from the Living surface as conversational destinations. Onboarding asks one meaningful question at a time, never forces a path and preserves progress; the Constitution Builder, proposals, voting and treasury open from the conversation. The governing principle is unchanged: AI facilitates, humans govern — every consequential action requires explicit human confirmation, and the gold gate pauses it.

### 7.8 Memory controls

The memory controls (Section 6.5) are available inline from the Living surface (`MemoryControls`, `src/frontend/src/components/os/living/MemoryControls.tsx`): the member can inspect their memory, correct an entry, confirm a suggestion, export every active entry, clear their memory and enable or disable retention. Verified, user-provided and suggested facts stay visibly distinct, and retention is off unless the member turns it on.

### 7.9 The public demo and exhibition mode

- **The public demo** is `/os/demo` (`src/frontend/src/pages/os/PublicDemoPage.tsx`), a root-route child reachable without an account. A visitor meets the companion, starts a conversation answered locally, and can watch the Guardian Program tour or open projection mode. Every figure and answer is a clearly-labelled demonstration: the conversation is held only in memory and nothing is recorded or kept.
- **Exhibition mode** (`src/frontend/src/components/os/tour/useExhibitionMode.ts`) replays the guided tour after a period of inactivity so a kiosk or exhibition screen keeps telling the story; any pointer, key or touch activity resets the idle timer, and a clear on-screen control stops it. It is off by default.
- **Projection mode** (`src/frontend/src/components/os/welcome/ProjectionMode.tsx`) fills the display with the companion and a visitor-initiated conversation, with captions, pause, skip, replay and exit, and an inactivity reset. No visitor recording is retained without consent.

### 7.10 How the layer is wired

- **Types:** `src/backend/types/living.mo` (companion state and expression, captures, findings, workflow state, next actions, capability / permission / visual-component contracts).
- **Domain and mixin:** `src/backend/domains/living.mo`, `src/backend/mixins/living-api.mo`, included in `src/backend/main.mo`.
- **State:** stable maps for captures, findings and workflow states plus their id counters, added to `main.mo`'s stable state.
- **Migration:** `src/backend/migrations/20261128_210000.mo` carries every existing map and counter over unchanged and initializes the new capture, finding and workflow-state maps; no existing record is changed.
- **Query layer:** captures, findings and workflow states are registered as OQL entities in `main.mo`'s `Expose` block, each strictly private per owner under the same scoping rules.
- **Frontend hooks:** `src/frontend/src/hooks/useLiving.ts` (companion expression, captures, findings, contracts, next actions), `useVoice.ts`, `useVision.ts` and `useWorkflowState.ts`.
- **Frontend surfaces:** `LivingSurfacePage` (`/os`), `OsDesktopPage` (`/os/work`), `PublicDemoPage` (`/os/demo`), and the companion and fluid components in `src/frontend/src/components/os/living/`.

### 7.11 Operational versus demonstration

Stated plainly, so nothing simulated is presented as real:

- **Operational (real backend, real data, real permissions):** the Living surface conversation for a signed-in member, the shared workflow state, captures and findings with consent, the capability / permission / visual-component contracts, the memory controls, conversational onboarding and the governance surfaces, and the mode switch. These read and write the caller's own records through the generated bindings, and the backend enforces the caller boundary.
- **Clearly-labelled demonstration:** the public demo at `/os/demo` and projection mode. Their conversation is answered locally in the browser, their figures are illustrative, and nothing is recorded, kept or written to a Nation. A visitor with no identity on the Living surface gets the same local conversation and is told plainly that nothing is saved.

### 7.12 Known limits of browser speech

- **Speech recognition** relies on the browser's Web Speech API, which is not available in every browser (notably not in Firefox) and is not guaranteed offline. When it is unavailable the microphone control is disabled and typing remains the fallback. Recognition accuracy varies with accent, background noise and microphone quality, and interim transcripts can be revised before they are final.
- **Speech synthesis** relies on the browser's `speechSynthesis`, whose available voices, quality and latency differ by device and operating system. It is off by default, can be muted at any time, and never leaves the device. Neither feature is a substitute for the typed conversation, which always works.

---

## 8. Frontend architecture

- **Shell:** `src/frontend/src/App.tsx` defines the routes; `OsShell` renders the desktop shell and receives `pathname` from the router. App pages render inside floating windows (`OsWindow`), with window state shared through `useWindowState`. `/os` renders the Living surface, `/os/work` renders the windowed desktop, and `/os/demo` renders the public demo. The Living Mode / Desktop Mode toggle lives in `OsShell`.
- **App registry:** `src/frontend/src/components/os/appRegistry.ts` drives the desktop grid, dock, sidebar, drawer and search. A new app is registered in exactly one place.
- **Data access:** React Query hooks call the generated actor bindings. The generated `backend.d.ts` is the backend contract; frontend code never hand-copies its types.
- **Design system:** tokens and OS-layer classes live in `src/frontend/src/index.css` and are documented in `DESIGN.md`. Semantic tokens only — no raw hex or arbitrary color classes. Living Mode consumes only the `--living-*` token layer; the companion consumes only the `--living-element-*` token layer.

---

## 9. Principles that govern future work

1. **Preserve the foundation.** New work is additive. Existing apps, canisters, data, governance and permissions are not replaced.
2. **Sovereignty by default.** Nations are private by default; collaboration is voluntary and administrator-authorized; community knowledge is community-controlled.
3. **AI facilitates, humans govern.** No AI path grants permissions, infers authority, casts votes, moves funds or writes governance state; every consequential action requires explicit human confirmation.
4. **Shape for the vision.** Every new capability is registered in the capability registry so a future avatar can discover and operate it.
5. **Truth in the interface.** Working features are visually obvious; future functionality is labelled Preview; demonstration data is clearly labelled.
6. **Enforce in the backend.** Governance and permission rules are enforced by the canister, not only the interface.
7. **Trusted components only.** The backend emits a fixed set of component kinds and the frontend renders only those, with a plain-text fallback for anything unknown.
8. **Point here.** When architecture changes, update this document. Future work references it rather than restating it.

---

## 10. Phase 4 readiness

Phase 4 builds on what Phase 3 established. This section names what Phase 4 will build on and what remains deferred, without claiming any deferred capability already exists.

### 10.1 What Phase 4 builds on

- **The capability engine and registry.** Every app is already a callable capability with a stable key, declared inputs and outputs, dependencies, a confirmation flag and renderable component kinds. A future avatar can discover and operate these without re-architecting the apps.
- **The elemental companion and its states.** The companion already expresses idle, listening, thinking, speaking, resting, exploring and reacting from real activity, with reduced-motion and low-bandwidth behaviour. A persistent cross-device avatar extends this presence rather than replacing it.
- **The shared workflow state.** One record per workflow already synchronizes voice, typing, touch and manual edits, so a future surface can resume any workflow without losing context.
- **The standardized contracts.** Capability, permission, data and visual-component contracts are in place, so a new conversational surface — or an external Open SaaS integration — can operate the same capabilities under the same rules.
- **The trusted fluid component contract.** The fixed component-kind set and the plain-text fallback are the rendering boundary; new visuals are added as new trusted kinds, never as arbitrary code.
- **Persistent memory with user controls.** Provenance, scope isolation, corrections, export, clear and retention toggle are in place. Authorized cross-device memory extends this model rather than replacing it.
- **The secure connection model.** Connect / disconnect / revoke with minimized, revocable scopes and data-only external content is the foundation any future connector integration must build on.
- **The public demo and exhibition mode.** A no-account entry point and a kiosk replay already exist, so the story can be shown without touching live data.

### 10.2 What remains deferred

None of the following exists yet, and Phase 4 must not assume it does:

- The persistent cross-device avatar and its expressive animation across devices.
- The desktop redesign.
- Native device apps (Android assistant and launcher, iOS App Intents, widgets, shortcuts, lock-screen integrations); the app is PWA-ready only.
- Cross-device continuity of the companion and authorized memory.
- External connector integrations beyond the secure connect / disconnect / revoke flow.
- MCP and Service Discoverability evaluation as a shipped integration.
- AI-assisted drafting of collaboration requests and project briefs.
- Expertise verification through partner institutions.
- The Phase 4 planning report with measured latency and cost figures.

## 11. Open Architecture Readiness

This section shows how open SOVEREIGN OS is today. Every item is marked **Current** (implemented and deployed in the backend) or **Future** (an ambition that does not exist yet). Future items are direction only and must not be described to users as working functionality. Kin follows the same rule.

### 11.1 Interchangeable intelligence providers

- **Current.** One intelligence gateway serves every intelligence surface. Its single provider identity is `ProviderId = #caffeineInference | #openAI | #anthropic`. Caffeine Inference is native and always available. OpenAI and Anthropic are external accounts that an administrator configures, and their keys are held only in the canister and never returned. Each surface has its own active provider and model. Switching provider is a settings change, not a code change.
- **Current.** Every external call shares the same safeguards: the external-AI disclosure, emergency shutdown, spending and usage windows, and metering.
- **Current.** Visual Intelligence image generation uses OpenAI's Images API with the stored OpenAI key. The image model can be configured in Intelligence Settings and must pass a real availability check before it is enabled. Provider errors are reported as they really are.
- **Future.** Further providers, locally hosted or on-chain models, and automatic routing between providers based on cost, latency or privacy.

### 11.2 MCP interoperability

- **Current.** The backend publishes behavioural API documentation through `getApiDoc`. It also exposes its stored records through OQL (`schema()` and `execute()`), with authorization applied per table. An AI assistant can reach both through DFINITY's ICP MCP connector, but only with the authority of the user's own Internet Identity principal for this app.
- **Future.** SOV acting as an MCP client of external MCP servers, and service discoverability published as a shipped integration.

### 11.3 Future AI principals

- **Current.** Every action is attributed to an Internet Identity principal and checked against the existing roles (administrator, user, guest). Kin performs actions only as the signed-in caller, through confirmed and server-checked capability tools. For example, `exhibition_control` is refused on the server for anyone who is not the administrator.
- **Future.** Autonomous AI principals with their own identities, delegated and revocable scopes, budgets and audit trails, taking part in collective and DAO governance. This is shown only as a labelled Future Concept.

### 11.4 Source portability

- **Current.** The app is standard Motoko and React source with a typed Candid interface. Stable state evolves through an explicit, versioned migration chain. Users can export and clear their memory.
- **Future.** Self-writing applications and interfaces, and one-step forking or redeployment of the whole source by its owner.

### 11.5 Deployment authority

- **Current.** Draft and live deployments are controlled through the Caffeine platform. Nothing reaches production without explicit approval. Administrator authority inside the app comes from the existing access-control state.
- **Future.** Deployment authority held by an owner-controlled or DAO-governed principal instead of the platform account.

### 11.6 Sovereign infrastructure

- **Current.** Backend logic and data run in an Internet Computer canister. Files are kept in object storage. Outbound calls go through bounded HTTPS outcalls. Saved Future Concept images are reused, so viewing them incurs no generation charges.
- **Future.** Sovereign cloud and OpenSaaS hosting for institutions and Sovereign Nations, and self-distributing products and services. These are shown only as labelled Future Concepts.

### 11.7 How readiness is kept honest

- **Current.** The Future Concept Library at `/os/concepts` presents ten concepts in a fixed order. Each card carries a **Future Concept** label, its verbatim narration line and a separate "Works today" note, so ambitions and capabilities never blur. Images are created only when an administrator presses Generate or Regenerate; the server checks administrator authority, saved images are reused, and a concept without a saved image shows a calm placeholder rather than a made-up picture. Provider errors are shown exactly as the provider returned them.
- **Current.** Open Architecture Readiness adds no new canister, no new external service and no new package. Every item above builds on the existing gateway, access control, object storage and HTTPS outcalls.
- **Future.** Each Future item in this section requires its own approved design, migration plan where state changes, and owner approval before any infrastructure is provisioned or purchased.

### 11.8 Future open-source applications, independent canisters, OpenAgentOS and Cloud Engine (documentation only)

Nothing in this subsection is built. It records how the current source is prepared.

- **Future open-source applications.** A new app joins through the two registries (section 5.8). Its frontend is a route plus an `osApps` entry; its backend is a `types/`, `lib/` or `domains/`, and `mixins/` triple included from `main.mo`. That boundary is the unit a future open-source app would be published and reviewed as.
- **Independent canisters.** Each domain mixin receives its state explicitly from `main.mo`, so a domain could later move to its own canister behind the same Candid methods. Today everything runs in one backend canister; splitting requires a data migration plan and owner approval.
- **MCP interoperability.** `getApiDoc` plus OQL `schema()` / `execute()` is the current machine-readable surface (section 11.2). Publishing SOV as an MCP server or consuming external MCP servers is future work.
- **OpenAgentOS integration.** The capability registry and engine descriptors (key, inputs, outputs, required permission, `requiresConfirmation`) are the contract an external agent runtime would consume. No OpenAgentOS integration exists.
- **Cloud Engine deployment.** The app builds with standard `mops` and `pnpm` commands and needs no platform-specific runtime beyond the Internet Computer and the Caffeine extensions below. No Cloud Engine deployment has been done or purchased.

### 11.9 Source portability, dependencies and deployment requirements

- **Source layout.** `src/backend` (Motoko: `main.mo` composition root, `types/`, `lib/`, `domains/`, `mixins/`, `migrations/`) and `src/frontend` (React, TypeScript, Tailwind, TanStack Router and Query). The Candid interface is generated into the frontend with `pnpm bindgen`.
- **Backend dependencies (mops).** `core`, `ic`, `caffeineai-authorization`, `caffeineai-object-storage`, `caffeineai-email`, `caffeineai-oql`, `caffeineai-inference-client`, `caffeineai-http-outcalls` and `caffeineai-lints`, pinned in `mops.toml` with the `moc` toolchain version.
- **Frontend dependencies (npm).** `@caffeineai/core-infrastructure`, `@caffeineai/object-storage`, `@icp-sdk/auth`, `@icp-sdk/core`, Radix UI / shadcn components, TanStack Router and Query, and the packages listed in `src/frontend/package.json`.
- **Platform extensions.** Internet Identity sign-in and role-based authorization, object storage for files and concept images, the service email gateway (optional — invitations fall back to shareable links when it is not configured), OQL, and Caffeine Inference. OpenAI and Anthropic are optional administrator-configured providers.
- **Build.** `mops check --fix && mops build && pnpm bindgen`, then the frontend build. The migration chain in `src/backend/migrations` is checked against the deployed stable signature (`deployed/backend.most`); applied migrations are immutable.
- **Deployment.** One backend canister and one frontend asset canister, deployed as a recoverable draft through Caffeine. Production is published only with the owner's explicit approval. Required runtime configuration: an administrator signed in through the app (first initializer), provider keys entered in Intelligence Settings when external AI is wanted, and the email gateway environment when email delivery is wanted.

## 12. Final refinement — continuity, concept images and invitations

- **Conversation continuity.** One conversation id is shared across Living, Work, Guided Discovery, Exhibition and Quiet Work. Stored ids are checked with `checkConversationOwnership` before they are reused. Quiet Work mutes speech only. Before Exhibition starts, the administrator's conversation is recorded with `recordExhibitionReturnConversation` and restored on exit from `getExhibitionReturnConversation`. Visitor, projection and Exhibition turns are refused by `appendRealtimeExchange`, so visitors never see or add to private history.
- **Future Concept image uploads.** Administrators upload JPEG, PNG or WebP images (compressed in the browser toward 1920x1080 and about 300 KB; the server accepts at most 1920x1080 and below 600 KB) to object storage and save them with `uploadFutureConceptImage`, `replaceFutureConceptImage` or `removeFutureConceptImage`. Uploads make no HTTP outcall; external image generation stays disabled by default. Saved images are reused by Guided Discovery, Exhibition attract mode and Kin, and the Conservation concept image serves Guardian Program scenes 2 and 8. Older generated images were migrated with source `#generated`.
- **Frictionless invitations.** Three independent pathways with no required DAO: (1) personal introductions and a stable personal referral link, giving the recipient their own account and Kin; (2) workspace collaborator invitations with individually confirmed per-resource grants, private by default, applied as share records only on acceptance and withdrawn on revoke; (3) founding authorities #2 and #3 through the existing constitution invitations, with acceptance, ratification and activation unchanged. Every invitation is previewed and confirmed before sending, delivered by email where configured or as a shareable link, tracked as pending, accepted, expired or revoked, and bound to the accepting Internet Identity principal. Management lives in the existing People and Members surfaces. Backend: `src/backend/types/invitations.mo`, `src/backend/domains/invitations.mo`, `src/backend/mixins/invitations-api.mo`.
