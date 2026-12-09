// SOVEREIGN OS — Backend build identifier.
//
// Exposes one build identity value (Intelligence.backendBuildId) the frontend
// compares with its own build identity. The diagnostics payload reports the
// same value.
import Intelligence "../types/intelligence";

mixin (
  deployedVersion : Text,
  buildTimestamp : Intelligence.Timestamp,
) {
  // The backend build identity: buildId is the single comparable value;
  // deployedVersion and buildTimestamp are descriptive.
  public query func getBackendBuildIdentity() : async Intelligence.BackendBuildIdentity {
    { buildId = Intelligence.backendBuildId; deployedVersion; buildTimestamp };
  };
};
