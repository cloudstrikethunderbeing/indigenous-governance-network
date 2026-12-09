import Collective "../types/collective";

// ---------------------------------------------------------------------
// Collective intelligence — append-only action log helpers.
//
// Everything here is deterministic and side-effect free: the vocabulary of
// recorded action kinds and the construction of a log entry. The stateful
// endpoints append entries through these helpers; entries are never updated
// or deleted, so the log is a complete audit trail of every share,
// permission check, cross-Nation approval, role change and AI-suggested
// action.
// ---------------------------------------------------------------------

module {
  // The action kinds, in display order.
  public func actionKinds() : [Collective.ActionKind] {
    [#share, #permissionCheck, #crossNationApproval, #roleChange, #aiSuggestedAction];
  };

  // A plain-language label for one action kind.
  public func kindLabel(kind : Collective.ActionKind) : Text {
    switch (kind) {
      case (#share) "Share";
      case (#permissionCheck) "Permission check";
      case (#crossNationApproval) "Cross-Nation approval";
      case (#roleChange) "Role change";
      case (#aiSuggestedAction) "AI-suggested action";
    };
  };

  // Build one append-only action log entry. The caller supplies the id from
  // the shared counter and the recorded time.
  public func newEntry(
    id : Collective.ActionLogId,
    actorPrincipal : Principal,
    nation : Collective.NationId,
    kind : Collective.ActionKind,
    targetDescription : Text,
    outcome : Text,
    timestamp : Collective.Timestamp,
  ) : Collective.ActionLogEntry {
    {
      id;
      actorPrincipal;
      nation;
      kind;
      targetDescription;
      outcome;
      timestamp;
    };
  };
};
