// SOVEREIGN OS — Realtime provider assignment contracts.
//
// Additive to the existing intelligence gateway. This mixin declares the
// endpoints that explicitly assign OpenAI as the native Realtime provider and
// report the resolved provider with the real reason it is or is not usable.
// The consent-gated session endpoint `createRealtimeSessionWithConsent` lives
// in the intelligence gateway mixin, so it mints the session for the real
// calling principal in the same message instead of awaiting the actor's own
// public endpoint (an inter-canister self-call whose caller would be the
// canister itself).
import Map "mo:core/Map";
import Principal "mo:core/Principal";
import Runtime "mo:core/Runtime";
import AccessControl "mo:caffeineai-authorization/access-control";
import OutCall "mo:caffeineai-http-outcalls/outcall";
import Intelligence "../types/intelligence";
import Providers "../domains/intelligence-providers";
import InferenceUsage "../domains/inference-usage";

mixin (
  accessControlState : AccessControl.AccessControlState,
  intelligenceProviderConfigs : Map.Map<Text, Intelligence.ProviderConfig>,
  intelligenceAssignments : Map.Map<Text, Intelligence.SurfaceAssignmentState>,
  externalAiDisclosures : Map.Map<Principal, Intelligence.ExternalAiDisclosureState>,
  transform : OutCall.Transform,
) {
  // Whether the caller holds the user or admin role. Reads the role directly
  // so an uninitialized principal is simply not a member instead of trapping.
  func isRealtimeMember(caller : Principal) : Bool {
    switch (accessControlState.userRoles.get(caller)) {
      case (?#admin or ?#user) { true };
      case (_) { false };
    };
  };

  // Whether the caller is a platform administrator; never traps.
  func isRealtimeAdmin(caller : Principal) : Bool {
    accessControlState.userRoles.get(caller) == ?#admin;
  };

  // Explicitly assign OpenAI as the native Realtime provider for the Sidekick
  // surface. Administrator-only. Records OpenAI as the assigned provider and
  // returns the resulting assignment.
  public shared ({ caller }) func assignOpenAiRealtimeProvider() : async Intelligence.RealtimeProviderAssignmentResult {
    if (not isRealtimeAdmin(caller)) {
      return #permissionDenied({ message = "Only an administrator can assign the realtime provider" });
    };
    let assignment = Providers.ensureAssignment(intelligenceAssignments, #sidekick);
    let model = Providers.modelFor(intelligenceProviderConfigs, #openAI);
    Providers.setAssignment(assignment, #openAI, model);
    #success({
      assignment = Providers.assignmentView(assignment);
      message = "OpenAI is assigned as the native Realtime provider.";
    });
  };

  // The resolved realtime provider and the real reason it is or is not
  // usable: the assigned provider, the resolved provider, whether a
  // credential is stored, whether it is activated, and the plain-language
  // reason when it is not. Member-only.
  public query ({ caller }) func getRealtimeProviderResolution() : async Intelligence.RealtimeProviderResolution {
    if (not isRealtimeMember(caller)) {
      if (caller.isAnonymous()) {
        Runtime.trap("Sign in to view the realtime provider resolution");
      };
      Runtime.trap("Account setup incomplete: call ensurePersonalContext after sign-in, then retry.");
    };
    Providers.realtimeResolution(intelligenceProviderConfigs, intelligenceAssignments);
  };

  // Classify a realtime failure returned by a session mint, so the browser
  // can tell a geographic provider restriction from a rejected credential.
  // Pure; reveals nothing beyond the failure passed in.
  public query func classifyRealtimeFailure(failure : Intelligence.RealtimeFailure) : async InferenceUsage.RealtimeFailureKind {
    InferenceUsage.classifyRealtimeFailure(failure);
  };
};
