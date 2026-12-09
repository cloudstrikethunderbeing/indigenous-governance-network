/**
 * SOVEREIGN OS — conversational answering.
 *
 * The model is the only conversational responder. There are no local or
 * deterministic scripted answers anywhere in the app: a message is always sent
 * to the backend, and a failure shows the exact error with a retry action.
 *
 * This module keeps only the small, non-conversational helper the surfaces
 * still need — the one plain question asked when a member has no Nation yet.
 * It never produces a scripted conversational reply.
 */

/**
 * The one plain question asked when a signed-in member has no Nation yet. It
 * names the two ways to get one so the member can simply choose.
 */
export const NO_NATION_QUESTION =
  "You are not part of a Nation yet. Would you like to launch your own Nation, or join one you have been invited to?";
