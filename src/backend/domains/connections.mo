import List "mo:core/List";
import Engine "../types/engine";

// ---------------------------------------------------------------------
// SOVEREIGN OS — external connection bookkeeping (pure helpers).
//
// Everything here is deterministic and side-effect free: scope
// normalization, the scope-coverage check, the data-only marking of
// external payloads and the plain-language messages the connection
// surface returns. The stateful endpoints live in
// mixins/connections-api.mo.
//
// Security model:
//   - A connection record never stores a password, a raw provider secret
//     or a token. Only the provider key, display name, granted scopes and
//     status are kept.
//   - Scopes are minimized: a connection records only the scopes the
//     caller actually granted, and a capability that needs a scope the
//     connection does not hold is refused with a message naming it.
//   - External content is untrusted data. `markExternalData` wraps a
//     payload so it can only ever be read as data, never interpreted as a
//     capability request.
// ---------------------------------------------------------------------

module {
  // A payload that came from an external provider. It is data only: the
  // `dataOnly` flag is always true and there is no field through which the
  // payload could be read as an instruction or a capability request.
  public type ExternalData = {
    providerKey : Text;
    content : Text;
    dataOnly : Bool;
  };

  // Normalize a granted-scope list: trim surrounding whitespace, drop empty
  // entries and drop duplicates while preserving the caller's order. A
  // connection therefore records only the scopes actually granted, once
  // each.
  public func normalizeScopes(scopes : [Text]) : [Text] {
    let acc = List.empty<Text>();
    for (raw in scopes.values()) {
      let scope = raw.trim(#predicate(func(c) = c == ' ' or c == '\t' or c == '\n' or c == '\r'));
      if (scope.size() > 0 and not acc.any(func(existing) = existing == scope)) {
        acc.add(scope);
      };
    };
    acc.toArray();
  };

  // Whether a connection holding `grantedScopes` covers `requiredScope`.
  public func hasScope(grantedScopes : [Text], requiredScope : Text) : Bool {
    grantedScopes.any(func(scope) = scope == requiredScope);
  };

  // The first required scope the connection does not hold, if any.
  public func firstMissingScope(grantedScopes : [Text], requiredScopes : [Text]) : ?Text {
    requiredScopes.find(func(required) = not hasScope(grantedScopes, required));
  };

  // Whether a connection may be used by a capability: it must be
  // `#connected` and hold every required scope. A revoked or pending
  // connection is never usable.
  public func isUsable(status : Engine.ConnectionStatus, grantedScopes : [Text], requiredScopes : [Text]) : Bool {
    switch (status) {
      case (#connected) { firstMissingScope(grantedScopes, requiredScopes) == null };
      case (_) { false };
    };
  };

  // Mark an external payload as data only. The result can never be read as
  // an instruction or a capability request.
  public func markExternalData(providerKey : Text, content : Text) : ExternalData {
    { providerKey; content; dataOnly = true };
  };

  // A plain-language label for a connection status.
  public func statusLabel(status : Engine.ConnectionStatus) : Text {
    switch (status) {
      case (#connected) { "Connected" };
      case (#pending) { "Pending authorization" };
      case (#revoked) { "Revoked" };
    };
  };

  // The plain-language refusal for a capability that needs a scope the
  // connection does not hold. It names the missing scope.
  public func missingScopeMessage(providerKey : Text, missingScope : Text) : Text {
    "This connection to " # providerKey # " does not hold the \"" # missingScope #
    "\" permission, so the action was not performed. Grant that permission to use it.";
  };

  // The plain-language refusal for a revoked connection.
  public func revokedMessage(providerKey : Text) : Text {
    "This connection to " # providerKey # " was revoked and can no longer be used.";
  };

  // The plain-language refusal for a connection still awaiting authorization.
  public func pendingMessage(providerKey : Text) : Text {
    "This connection to " # providerKey # " is still awaiting authorization and cannot be used yet.";
  };
};
