/**
 * The offered next actions are no longer shown automatically.
 *
 * The model is the only conversational responder, and the product rule is that
 * no available-actions, next-action, Switch Topic or Restore prompts appear on
 * their own. This component renders nothing so a `nextActions` descriptor from
 * the backend never produces an automatic prompt. It is kept as a trusted kind
 * so the renderer keeps a stable mapping.
 */
export default function NextActions(_props: {
  payload: Array<[string, string]>;
  onSave?: () => void;
}) {
  return null;
}
