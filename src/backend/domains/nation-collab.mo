import Map "mo:core/Map";
import Principal "mo:core/Principal";
import Collective "../types/collective";
import Sovereign "../types/sovereign";

// SOVEREIGN OS — opt-in Nation-to-Nation collaboration.
//
// Pure, deterministic helpers for cross-Nation discovery and collaboration.
// Nothing here mutates state; the mixin owns the writes.
//
// Privacy model:
// - A Nation appears in cross-Nation discovery only after an authorized
//   administrator has opted it in. Until then it is private and not
//   participating.
// - Discovery returns only the expertise and profile a Nation chose to
//   publish. It never returns private membership, governance, financial or
//   document information.
// - A collaboration request shares nothing until an authorized member of
//   each Nation has approved it.
module {
  // The honest discovery label for a Nation's opt-in state. Mirrors the
  // workspace collaboration label so the two surfaces never disagree.
  public func discoveryLabel(optedIn : Bool) : Text {
    if (optedIn) { "Open to Collaboration" } else { "Private — Not Participating" };
  };

  // Whether a Nation participates in cross-Nation discovery. Unknown or
  // missing consent is treated as not opted in.
  public func isParticipating(profile : ?Sovereign.NetworkNationProfile) : Bool {
    switch (profile) {
      case (?p) { p.networkOptIn };
      case null { false };
    };
  };

  // The published expertise a Nation exposes to other Nations. Only entries
  // the Nation marked `published` are returned; an unpublished entry is
  // never disclosed.
  public func publishedEntriesFor(
    nation : Sovereign.NationId,
    entries : [Collective.PublishedExpertise],
  ) : [Collective.PublishedExpertise] {
    entries.filter(func(e) = e.nation == nation and e.published);
  };

  // The cross-Nation discovery view of one Nation: its public profile plus
  // the expertise it chose to publish.
  public type DiscoveryView = {
    profile : Sovereign.NetworkNationProfile;
    expertise : [Collective.PublishedExpertise];
  };

  // Build a Nation's discovery view. Returns null when the Nation is not
  // participating, so a private Nation is never discoverable.
  public func discoveryView(
    nation : Sovereign.NationId,
    profile : ?Sovereign.NetworkNationProfile,
    entries : [Collective.PublishedExpertise],
  ) : ?DiscoveryView {
    switch (profile) {
      case (?p) {
        if (not p.networkOptIn) { return null };
        ?{ profile = p; expertise = publishedEntriesFor(nation, entries) };
      };
      case null { null };
    };
  };

  // The collaboration requests that involve a Nation, either as the
  // requesting or the target Nation.
  public func requestsForNation(
    nation : Sovereign.NationId,
    requests : [Collective.CollaborationRequest],
  ) : [Collective.CollaborationRequest] {
    requests.filter(func(r) = r.requestingNation == nation or r.targetNation == nation);
  };

  // Validate a collaboration request's shared scope. Returns the first
  // validation error, or null when the scope is acceptable.
  public func validateScope(sharedScope : Text) : ?Collective.CollectiveError {
    if (sharedScope.size() == 0) { return ?#missingBody };
    null;
  };

  // Validate a published expertise entry. Returns the first validation
  // error, or null when the entry is acceptable.
  public func validatePublishedExpertise(labelText : Text) : ?Collective.CollectiveError {
    if (labelText.size() == 0) { return ?#missingLabel };
    null;
  };

  // Whether a Nation is one of the two Nations named on a request.
  public func involvesNation(request : Collective.CollaborationRequest, nation : Sovereign.NationId) : Bool {
    request.requestingNation == nation or request.targetNation == nation;
  };

  // Whether a principal owns a Nation (is its recorded creator).
  public func ownsNation(
    caller : Principal,
    nation : Sovereign.NationId,
    owners : Map.Map<Sovereign.NationId, Sovereign.NationOwnership>,
  ) : Bool {
    switch (owners.get(nation)) {
      case (?o) { Principal.equal(o.creator, caller) };
      case null { false };
    };
  };
};
