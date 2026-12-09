import List "mo:core/List";
import Text "mo:core/Text";
import Principal "mo:core/Principal";
import Intelligence "../types/intelligence";

// ---------------------------------------------------------------------
// SOVEREIGN OS — synchronized draft records.
//
// A draft is the single record Living Mode and Work Mode both read and write.
// Conversation can create and update it; the person can edit it manually; a
// manual edit made outside conversation bumps the revision so the next
// conversational turn continues from the edited state. The lifecycle
// distinguishes a draft from a confirmed record from an executed one.
//
// This module is pure: it builds and transitions draft values. The mixin owns
// the stable map, the id counter and the authorization checks. Nothing here
// grants authority or executes a consequential action — confirmation is a
// human act and execution is performed by the existing validated capability
// path, never by this module.
// ---------------------------------------------------------------------

module {
  // The result of a draft operation.
  public type DraftResult = {
    #success : { draft : Intelligence.Draft; message : Text };
    #permissionDenied : { message : Text };
    #notFound : { message : Text };
    #invalid : { message : Text };
  };

  // A new draft owned by `owner`, optionally scoped to `nation` (0 when not
  // Nation-scoped). Starts in the `#draft` lifecycle at revision 1.
  public func newDraft(
    id : Intelligence.DraftId,
    owner : Principal,
    nation : Nat,
    capabilityKey : Text,
    fields : [(Text, Text)],
    now : Intelligence.Timestamp,
  ) : Intelligence.Draft {
    {
      id;
      owner;
      nation;
      capabilityKey;
      fields;
      lifecycle = #draft;
      revision = 1;
      updatedAt = now;
    };
  };

  // Whether the caller owns the draft.
  public func isOwnedBy(draft : Intelligence.Draft, caller : Principal) : Bool {
    Principal.equal(draft.owner, caller);
  };

  // Merge a field update into a draft's field map. An existing key is
  // replaced in place; a new key is appended. Returns the merged field list.
  public func mergeFields(
    existing : [(Text, Text)],
    updates : [(Text, Text)],
  ) : [(Text, Text)] {
    let result = List.empty<(Text, Text)>();
    for ((k, v) in existing.values()) {
      switch (updates.find(func((uk, _)) = uk == k)) {
        case (?((_, nv))) { result.add((k, nv)) };
        case null { result.add((k, v)) };
      };
    };
    for ((uk, uv) in updates.values()) {
      if (not existing.any(func((k, _)) = k == uk)) {
        result.add((uk, uv));
      };
    };
    result.toArray();
  };

  // Apply a field update to a draft, bumping the revision and stamping the
  // update time. A confirmed or executed draft is not silently rewritten: an
  // edit to a confirmed draft returns it to `#draft` so it must be confirmed
  // again, and an executed draft is immutable.
  public func applyUpdate(
    draft : Intelligence.Draft,
    updates : [(Text, Text)],
    now : Intelligence.Timestamp,
  ) : DraftResult {
    switch (draft.lifecycle) {
      case (#executed) {
        #invalid({ message = "This draft has already been executed and can no longer be edited." });
      };
      case (_) {
        let merged = mergeFields(draft.fields, updates);
        let nextLifecycle = switch (draft.lifecycle) {
          case (#confirmed) { #draft };
          case (l) { l };
        };
        #success({
          draft = {
            draft with
            fields = merged;
            lifecycle = nextLifecycle;
            revision = draft.revision + 1;
            updatedAt = now;
          };
          message = "Draft #" # draft.id.toText() # " updated to revision " # (draft.revision + 1).toText() # ".";
        });
      };
    };
  };

  // Confirm a draft. Only a `#draft` may be confirmed; confirming does not
  // execute anything. The revision is bumped so the confirmation is visible
  // to both modes.
  public func confirm(
    draft : Intelligence.Draft,
    now : Intelligence.Timestamp,
  ) : DraftResult {
    switch (draft.lifecycle) {
      case (#draft) {
        #success({
          draft = {
            draft with
            lifecycle = #confirmed;
            revision = draft.revision + 1;
            updatedAt = now;
          };
          message = "Draft #" # draft.id.toText() # " confirmed. Nothing has been executed yet.";
        });
      };
      case (#confirmed) {
        #invalid({ message = "This draft is already confirmed." });
      };
      case (#executed) {
        #invalid({ message = "This draft has already been executed." });
      };
    };
  };

  // Mark a confirmed draft as executed. Only a `#confirmed` draft may be
  // executed, and execution is performed by the existing validated capability
  // path — this only records the resulting lifecycle.
  public func markExecuted(
    draft : Intelligence.Draft,
    now : Intelligence.Timestamp,
  ) : DraftResult {
    switch (draft.lifecycle) {
      case (#confirmed) {
        #success({
          draft = {
            draft with
            lifecycle = #executed;
            revision = draft.revision + 1;
            updatedAt = now;
          };
          message = "Draft #" # draft.id.toText() # " marked executed.";
        });
      };
      case (#draft) {
        #invalid({ message = "Confirm this draft before it can be executed." });
      };
      case (#executed) {
        #invalid({ message = "This draft has already been executed." });
      };
    };
  };

  // The plain-language lifecycle label.
  public func lifecycleLabel(lifecycle : Intelligence.DraftLifecycle) : Text {
    switch (lifecycle) {
      case (#draft) "draft";
      case (#confirmed) "confirmed";
      case (#executed) "executed";
    };
  };

  // The caller's own drafts, newest first.
  public func draftsForOwner(
    all : [Intelligence.Draft],
    owner : Principal,
  ) : [Intelligence.Draft] {
    let owned = all.filter(func(d) = Principal.equal(d.owner, owner));
    owned.sort(func(a, b) = if (a.updatedAt > b.updatedAt) { #less } else if (a.updatedAt < b.updatedAt) { #greater } else { #equal });
  };

  // The caller's own drafts scoped to one Nation, newest first.
  public func draftsForOwnerInNation(
    all : [Intelligence.Draft],
    owner : Principal,
    nation : Nat,
  ) : [Intelligence.Draft] {
    let owned = all.filter(func(d) = Principal.equal(d.owner, owner) and d.nation == nation);
    owned.sort(func(a, b) = if (a.updatedAt > b.updatedAt) { #less } else if (a.updatedAt < b.updatedAt) { #greater } else { #equal });
  };
};
