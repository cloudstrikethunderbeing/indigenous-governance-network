import {
  type FluidPayload,
  payloadValue,
} from "@/components/os/living/payload";

/**
 * A plain conversational answer: the Sidekick's prose reply rendered as a
 * readable bubble. Reads the `copilotAnswer` payload (`answer` or `text`). It
 * is deliberately plain text — never HTML — so nothing in the answer can
 * execute.
 *
 * The model is the only conversational responder, so there is no fallback
 * notice here: a genuine failure is reported as a failure by the surface, never
 * dressed up as a built-in answer.
 */
export default function ConversationalAnswer({
  payload,
}: {
  payload: FluidPayload;
}) {
  const answer =
    payloadValue(payload, "answer") ||
    payloadValue(payload, "text") ||
    payloadValue(payload, "message");

  if (!answer) return null;

  return (
    <div
      data-ocid="living.answer"
      className="living-bubble living-bubble-sidekick living-bubble-prose max-w-full whitespace-pre-line"
    >
      {answer}
    </div>
  );
}
