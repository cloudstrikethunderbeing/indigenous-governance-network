import Map "mo:core/Map";
import List "mo:core/List";
import Nat "mo:core/Nat";
import Principal "mo:core/Principal";
import Time "mo:core/Time";
import AccessControl "mo:caffeineai-authorization/access-control";
import Sovereign "../types/sovereign";
import Intelligence "../types/intelligence";
import DraftsLib "../domains/drafts";

// ---------------------------------------------------------------------
// SOVEREIGN OS — synchronized draft records public API.
//
// A draft is the single record Living Mode and Work Mode both read and write.
// Conversation creates and updates it; the person edits it manually; a manual
// edit made outside conversation bumps the revision so the next conversational
// turn continues from the edited state.
//
// Guarantees enforced here, in the backend:
//   * A caller reads and changes only their own drafts. A draft owned by
//     someone else is never disclosed; the caller receives permissionDenied
//     with a plain-language explanation rather than partial data.
//   * A Nation-scoped draft requires the caller to be a member of that Nation.
//   * The lifecycle distinguishes draft from confirmed from executed. A
//     confirmed draft that is edited returns to draft and must be confirmed
//     again; an executed draft is immutable.
//   * Confirming a draft never executes anything. Execution is performed by
//     the existing validated capability path, never by this mixin.
// ---------------------------------------------------------------------

mixin (
  accessControlState : AccessControl.AccessControlState,
  drafts : Map.Map<Intelligence.DraftId, Intelligence.Draft>,
  nationMembers : Map.Map<Sovereign.NationMemberId, Sovereign.NationMember>,
  nationOwners : Map.Map<Sovereign.NationId, Sovereign.NationOwnership>,
  counters : {
    var nextDraftId : Nat;
  },
) {
  // Whether the caller is a registered member (or admin).
  func isDraftsMember(caller : Principal) : Bool {
    if (caller.isAnonymous()) { return false };
    AccessControl.hasPermission(accessControlState, caller, #user);
  };

  // Whether the caller is the recorded owner of a Nation.
  func isDraftsNationOwner(caller : Principal, nation : Sovereign.NationId) : Bool {
    switch (nationOwners.get(nation)) {
      case (?o) { Principal.equal(o.creator, caller) };
      case null { false };
    };
  };

  // Whether the caller is a member of one specific Nation. Platform
  // administration grants no Nation membership.
  func isDraftsNationMember(caller : Principal, nation : Sovereign.NationId) : Bool {
    if (isDraftsNationOwner(caller, nation)) { return true };
    nationMembers.values().any(func(m) =
      m.nation == nation and Principal.equal(m.member, caller)
    );
  };

  // The plain-language permission-denied result for a cross-owner access.
  func deniedDraft() : DraftsLib.DraftResult {
    #permissionDenied({
      message = "That draft belongs to someone else. Drafts are never disclosed without authorization.";
    });
  };

  // ---------------------------------------------------------------------
  // Read
  // ---------------------------------------------------------------------

  // The caller's own drafts, newest first.
  public query ({ caller }) func listMyDrafts() : async [Intelligence.Draft] {
    DraftsLib.draftsForOwner(drafts.values().toArray(), caller);
  };

  // The caller's own drafts scoped to one Nation, newest first.
  public query ({ caller }) func listMyDraftsInNation(nation : Nat) : async [Intelligence.Draft] {
    DraftsLib.draftsForOwnerInNation(drafts.values().toArray(), caller, nation);
  };

  // Read one draft. Only the owner may read it.
  public query ({ caller }) func getDraft(draftId : Intelligence.DraftId) : async DraftsLib.DraftResult {
    switch (drafts.get(draftId)) {
      case (null) { #notFound({ message = "That draft does not exist." }) };
      case (?draft) {
        if (not DraftsLib.isOwnedBy(draft, caller)) { return deniedDraft() };
        #success({ draft; message = "Draft #" # draft.id.toText() # " is " # DraftsLib.lifecycleLabel(draft.lifecycle) # "." });
      };
    };
  };

  // ---------------------------------------------------------------------
  // Create and update
  // ---------------------------------------------------------------------

  // Create a new draft owned by the caller, optionally scoped to one Nation.
  // A Nation-scoped draft requires the caller to be a member of that Nation.
  public shared ({ caller }) func createDraft(
    nation : Nat,
    capabilityKey : Text,
    fields : [(Text, Text)],
  ) : async DraftsLib.DraftResult {
    if (not isDraftsMember(caller)) {
      return #permissionDenied({ message = "Sign in to create a draft." });
    };
    if (capabilityKey.size() == 0) {
      return #invalid({ message = "A draft needs a capability key." });
    };
    if (nation != 0 and not isDraftsNationMember(caller, nation)) {
      return #permissionDenied({
        message = "You are not a member of that Nation, so you cannot create a draft there.";
      });
    };
    let id = counters.nextDraftId;
    counters.nextDraftId += 1;
    let draft = DraftsLib.newDraft(id, caller, nation, capabilityKey, fields, Time.now());
    drafts.add(id, draft);
    #success({ draft; message = "Draft #" # id.toText() # " created." });
  };

  // Update the caller's own draft with a field map. The revision is bumped so
  // both modes see the change. A confirmed draft returns to draft; an executed
  // draft is immutable.
  public shared ({ caller }) func updateDraft(
    draftId : Intelligence.DraftId,
    fields : [(Text, Text)],
  ) : async DraftsLib.DraftResult {
    switch (drafts.get(draftId)) {
      case (null) { #notFound({ message = "That draft does not exist." }) };
      case (?draft) {
        if (not DraftsLib.isOwnedBy(draft, caller)) { return deniedDraft() };
        switch (DraftsLib.applyUpdate(draft, fields, Time.now())) {
          case (#success({ draft = updated; message })) {
            drafts.add(draftId, updated);
            #success({ draft = updated; message });
          };
          case (other) { other };
        };
      };
    };
  };

  // Record a manual edit made outside conversation. This is the same as an
  // update but is named for the caller's intent: the next conversational turn
  // continues from the edited state because the revision was bumped.
  public shared ({ caller }) func recordManualDraftEdit(
    draftId : Intelligence.DraftId,
    fields : [(Text, Text)],
  ) : async DraftsLib.DraftResult {
    switch (drafts.get(draftId)) {
      case (null) { #notFound({ message = "That draft does not exist." }) };
      case (?draft) {
        if (not DraftsLib.isOwnedBy(draft, caller)) { return deniedDraft() };
        switch (DraftsLib.applyUpdate(draft, fields, Time.now())) {
          case (#success({ draft = updated; message })) {
            drafts.add(draftId, updated);
            #success({ draft = updated; message = "Manual edit recorded. " # message });
          };
          case (other) { other };
        };
      };
    };
  };

  // ---------------------------------------------------------------------
  // Confirm
  // ---------------------------------------------------------------------

  // Confirm the caller's own draft. Confirming never executes anything; it
  // only moves the draft to the confirmed lifecycle so the person can then
  // execute it through the existing validated capability path.
  public shared ({ caller }) func confirmDraft(draftId : Intelligence.DraftId) : async DraftsLib.DraftResult {
    switch (drafts.get(draftId)) {
      case (null) { #notFound({ message = "That draft does not exist." }) };
      case (?draft) {
        if (not DraftsLib.isOwnedBy(draft, caller)) { return deniedDraft() };
        switch (DraftsLib.confirm(draft, Time.now())) {
          case (#success({ draft = updated; message })) {
            drafts.add(draftId, updated);
            #success({ draft = updated; message });
          };
          case (other) { other };
        };
      };
    };
  };
};
