// SOVEREIGN OS — Secure sharing domain logic.
//
// Pure, side-effect-free helpers for sharing an existing Nation file or
// document with a member, a project team or another Nation. The mixin in
// `mixins/sharing-api.mo` owns the endpoints and the stable state; everything
// here is deterministic so the permission check can be reasoned about and
// tested in isolation.
//
// Privacy model: a share is always scoped to the owning Nation. Before any
// share is recorded the recipient's identity, membership, authority and the
// resource-specific permission are re-checked, and the plain-language result
// is stored on the share record. A share that fails the check is blocked with
// a clear reason and grants no partial access. A cross-Nation share requires
// explicit authorization from an authorized member of the owning Nation.
import Principal "mo:core/Principal";
import Collective "../types/collective";
import Sovereign "../types/sovereign";

module {
  // The facts the permission check needs about the owning Nation and the
  // resource. The mixin resolves these from stable state and passes them in,
  // so this module never reads actor state.
  public type ShareContext = {
    // The owning Nation exists.
    nationExists : Bool;
    // The caller is an authorized member of the owning Nation (owner,
    // recorded member or platform administrator).
    callerAuthorized : Bool;
    // The resource exists and belongs to the owning Nation.
    resourceExists : Bool;
    // The caller may read the specific resource (file/document permission).
    callerCanReadResource : Bool;
  };

  // The facts the permission check needs about the recipient.
  public type RecipientContext = {
    // The recipient Nation exists (only meaningful for a #nation recipient).
    recipientNationExists : Bool;
    // The recipient Nation is open to collaboration (only meaningful for a
    // #nation recipient).
    recipientNationOpen : Bool;
    // The recipient member is a member of the owning Nation (only meaningful
    // for a #member recipient).
    recipientIsMember : Bool;
    // The recipient team/project exists in the owning Nation (only meaningful
    // for a #team recipient).
    recipientTeamExists : Bool;
  };

  // The result of a permission check: the outcome plus the plain-language
  // reason shown to the user.
  public type CheckResult = {
    outcome : Collective.PermissionCheckOutcome;
    reason : Text;
  };

  // Whether the recipient kind is a cross-Nation share. A cross-Nation share
  // requires explicit authorization from an authorized member of the owning
  // Nation.
  public func isCrossNation(recipient : Collective.ShareRecipientKind) : Bool {
    switch (recipient) {
      case (#nation(_)) { true };
      case (_) { false };
    };
  };

  // Re-check the recipient identity, membership, authority and the
  // resource-specific permission before any share. Returns `#allowed` with a
  // plain-language confirmation, or `#denied` with a plain-language reason.
  // The first failing condition decides the reason, so the user always sees
  // the most specific explanation.
  public func checkShare(
    context : ShareContext,
    recipient : Collective.ShareRecipientKind,
    recipientContext : RecipientContext,
  ) : CheckResult {
    if (not context.nationExists) {
      return denied("This Nation could not be found.");
    };
    if (not context.callerAuthorized) {
      return denied("You are not an authorized member of this Nation.");
    };
    if (not context.resourceExists) {
      return denied("The item you are trying to share could not be found.");
    };
    if (not context.callerCanReadResource) {
      return denied("You do not have permission to share this item.");
    };
    switch (recipient) {
      case (#member(_)) {
        if (not recipientContext.recipientIsMember) {
          return denied("That person is not a member of this Nation.");
        };
      };
      case (#team(_)) {
        if (not recipientContext.recipientTeamExists) {
          return denied("That project team could not be found in this Nation.");
        };
      };
      case (#nation(_)) {
        if (not recipientContext.recipientNationExists) {
          return denied("The other Nation could not be found.");
        };
        if (not recipientContext.recipientNationOpen) {
          return denied("The other Nation is not open to collaboration.");
        };
      };
    };
    allowed("The recipient is verified and permitted to receive this item.");
  };

  // Whether a share record is visible to the given caller in their
  // shared-with-me view. A share appears when it is not revoked, its outcome
  // is `#allowed`, and the caller is the named recipient: the member
  // principal, a member of the recipient team's Nation, or a member of the
  // recipient Nation. `callerIsMemberOf` answers whether the caller belongs to
  // a given Nation; the mixin supplies it from stable state.
  public func isSharedWith(
    share : Collective.ShareRecord,
    caller : Principal,
    callerIsMemberOf : (Principal, Sovereign.NationId) -> Bool,
  ) : Bool {
    if (share.revoked) { return false };
    switch (share.outcome) {
      case (#denied) { return false };
      case (#allowed) {};
    };
    switch (share.recipient) {
      case (#member(p)) { Principal.equal(p, caller) };
      case (#team(_)) { callerIsMemberOf(caller, share.nation) };
      case (#nation(n)) { callerIsMemberOf(caller, n) };
    };
  };

  // Project a share record into the shared-with-me view item.
  public func toSharedWithMeItem(share : Collective.ShareRecord) : Collective.SharedWithMeItem {
    {
      shareId = share.id;
      nation = share.nation;
      resourceKind = share.resourceKind;
      resourceId = share.resourceId;
      grantedBy = share.grantedBy;
      reason = share.reason;
      timestamp = share.timestamp;
    };
  };

  // Validate that a share names a resource id. A resource id of zero is never
  // a valid stored record, so it is rejected before the permission check.
  public func validateResourceId(resourceId : Nat) : ?Collective.CollectiveError {
    if (resourceId == 0) { return ?#invalidRecipient };
    null;
  };

  func allowed(reason : Text) : CheckResult {
    { outcome = #allowed; reason };
  };

  func denied(reason : Text) : CheckResult {
    { outcome = #denied; reason };
  };
};
