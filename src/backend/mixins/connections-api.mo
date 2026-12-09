import Map "mo:core/Map";
import Nat "mo:core/Nat";
import Principal "mo:core/Principal";
import Time "mo:core/Time";
import AccessControl "mo:caffeineai-authorization/access-control";
import Engine "../types/engine";
import Collective "../types/collective";
import ConnectionsLib "../domains/connections";
import ActionLogLib "../domains/action-log";

// ---------------------------------------------------------------------
// SOVEREIGN OS — external connection management public API.
//
// The generic connect / disconnect / permission-management / revocation
// surface for authorized external accounts. It is NOT a provider-specific
// integration: it never calls an external service and never stores a
// password, a raw provider secret or a token.
//
// Every connection is owned by the principal that created it. A caller may
// only read, change or revoke its own connections; platform administrators
// have no access to another principal's connections.
//
// Every connect, scope change and revoke is appended to the existing
// append-only action log with who, what and when.
// ---------------------------------------------------------------------

mixin (
  accessControlState : AccessControl.AccessControlState,
  externalConnections : Map.Map<Engine.ExternalConnectionId, Engine.ExternalConnection>,
  actionLog : Map.Map<Collective.ActionLogId, Collective.ActionLogEntry>,
  counters : {
    var nextExternalConnectionId : Nat;
    var nextActionLogId : Nat;
  },
) {
  // The result of a connection operation: the affected connection id, or a
  // plain-language failure.
  public type ConnectionOpResult = {
    #ok : Engine.ExternalConnectionId;
    #err : Engine.ConnectionResult;
  };

  // The caller's own connection with the given id, if any.
  func ownConnection(caller : Principal, connection : Engine.ExternalConnectionId) : ?Engine.ExternalConnection {
    switch (externalConnections.get(connection)) {
      case (?c) { if (Principal.equal(c.owner, caller)) { ?c } else { null } };
      case null { null };
    };
  };

  // Append one entry to the action log for a connection change.
  func logConnectionAction(
    caller : Principal,
    kind : Collective.ActionKind,
    targetDescription : Text,
    outcome : Text,
  ) {
    let id = counters.nextActionLogId;
    counters.nextActionLogId += 1;
    actionLog.add(id, ActionLogLib.newEntry(id, caller, 0, kind, targetDescription, outcome, Time.now()));
  };

  // ---------------------------------------------------------------------
  // Connection lifecycle
  // ---------------------------------------------------------------------

  // Begin a connection to an external provider. The connection starts
  // `#pending` with no granted scopes; the caller records the granted
  // scopes once authorization completes. A blank provider key or display
  // name is refused.
  public shared ({ caller }) func beginConnection(
    providerKey : Text,
    displayName : Text,
  ) : async ConnectionOpResult {
    let provider = providerKey.trim(#predicate(func(c) = c == ' ' or c == '\t'));
    let name = displayName.trim(#predicate(func(c) = c == ' ' or c == '\t'));
    if (provider.size() == 0 or name.size() == 0) {
      return #err(#failure({ message = "A provider key and a display name are required to begin a connection." }));
    };
    let now = Time.now();
    let id = counters.nextExternalConnectionId;
    counters.nextExternalConnectionId += 1;
    externalConnections.add(id, {
      id;
      owner = caller;
      providerKey = provider;
      displayName = name;
      grantedScopes = [];
      status = #pending;
      connectedAt = now;
      updatedAt = now;
    });
    logConnectionAction(caller, #roleChange, "Connection " # provider, "Connection begun; awaiting authorization");
    #ok(id);
  };

  // Record the scopes the caller actually granted after authorization and
  // mark the connection `#connected`. Only the connection's owner may do
  // this, and only while the connection is not revoked. Scopes are
  // minimized: only the granted scopes are stored, once each.
  public shared ({ caller }) func recordConnectionScopes(
    connection : Engine.ExternalConnectionId,
    grantedScopes : [Text],
  ) : async ConnectionOpResult {
    let c = switch (ownConnection(caller, connection)) {
      case (?c) { c };
      case null { return #err(#permissionDenied({ message = "You can only authorize your own connections." })) };
    };
    if (c.status == #revoked) {
      return #err(#failure({ message = ConnectionsLib.revokedMessage(c.providerKey) }));
    };
    let scopes = ConnectionsLib.normalizeScopes(grantedScopes);
    externalConnections.add(connection, {
      c with grantedScopes = scopes; status = #connected; updatedAt = Time.now();
    });
    logConnectionAction(
      caller,
      #roleChange,
      "Connection " # c.providerKey,
      "Authorization recorded with " # scopes.size().toText() # " granted permission(s)",
    );
    #ok(connection);
  };

  // Update the granted scopes of a connected connection. Only the owner may
  // do this; a revoked connection cannot be changed. Scopes are minimized
  // to the ones actually granted.
  public shared ({ caller }) func updateConnectionScopes(
    connection : Engine.ExternalConnectionId,
    grantedScopes : [Text],
  ) : async ConnectionOpResult {
    let c = switch (ownConnection(caller, connection)) {
      case (?c) { c };
      case null { return #err(#permissionDenied({ message = "You can only change your own connections." })) };
    };
    if (c.status == #revoked) {
      return #err(#failure({ message = ConnectionsLib.revokedMessage(c.providerKey) }));
    };
    let scopes = ConnectionsLib.normalizeScopes(grantedScopes);
    externalConnections.add(connection, {
      c with grantedScopes = scopes; updatedAt = Time.now();
    });
    logConnectionAction(
      caller,
      #roleChange,
      "Connection " # c.providerKey,
      "Granted permissions updated to " # scopes.size().toText() # " permission(s)",
    );
    #ok(connection);
  };

  // Revoke a connection. Revocation takes effect immediately: the
  // connection can no longer be used by any capability. Only the owner may
  // revoke it. Revoking an already-revoked connection is a no-op success.
  public shared ({ caller }) func revokeConnection(
    connection : Engine.ExternalConnectionId,
  ) : async ConnectionOpResult {
    let c = switch (ownConnection(caller, connection)) {
      case (?c) { c };
      case null { return #err(#permissionDenied({ message = "You can only revoke your own connections." })) };
    };
    if (c.status == #revoked) { return #ok(connection) };
    externalConnections.add(connection, {
      c with status = #revoked; updatedAt = Time.now();
    });
    logConnectionAction(caller, #roleChange, "Connection " # c.providerKey, "Connection revoked");
    #ok(connection);
  };

  // ---------------------------------------------------------------------
  // Reads
  // ---------------------------------------------------------------------

  // List the caller's own connections, newest first.
  public query ({ caller }) func listConnections() : async [Engine.ExternalConnection] {
    let mine = externalConnections.values().toArray().filter(func(c) = Principal.equal(c.owner, caller));
    mine.sort(func(a, b) = Nat.compare(b.id, a.id));
  };

  // Read one connection. Only its owner may read it; any other caller,
  // including a platform administrator, receives null.
  public query ({ caller }) func getConnection(
    connection : Engine.ExternalConnectionId,
  ) : async ?Engine.ExternalConnection {
    ownConnection(caller, connection);
  };

  // ---------------------------------------------------------------------
  // Scope enforcement and untrusted external data
  // ---------------------------------------------------------------------

  // Whether the caller's connection may be used by a capability that needs
  // the given scopes. A revoked or pending connection is never usable, and
  // a connection missing a required scope is refused with a plain-language
  // message naming the missing scope.
  public query ({ caller }) func checkConnectionScope(
    connection : Engine.ExternalConnectionId,
    requiredScopes : [Text],
  ) : async Engine.ConnectionResult {
    let c = switch (ownConnection(caller, connection)) {
      case (?c) { c };
      case null { return #permissionDenied({ message = "You can only use your own connections." }) };
    };
    switch (c.status) {
      case (#revoked) { return #failure({ message = ConnectionsLib.revokedMessage(c.providerKey) }) };
      case (#pending) { return #failure({ message = ConnectionsLib.pendingMessage(c.providerKey) }) };
      case (#connected) {};
    };
    switch (ConnectionsLib.firstMissingScope(c.grantedScopes, requiredScopes)) {
      case (?missing) { #failure({ message = ConnectionsLib.missingScopeMessage(c.providerKey, missing) }) };
      case null { #success({ message = "The connection holds every required permission." }) };
    };
  };

  // Mark an external payload as data only. The result can never be read as
  // an instruction or a capability request.
  public query func markExternalData(providerKey : Text, content : Text) : async ConnectionsLib.ExternalData {
    ConnectionsLib.markExternalData(providerKey, content);
  };
};
