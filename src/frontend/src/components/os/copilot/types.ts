import type { CopilotSource } from "@/backend";

/** One member who can help with a question, with the expertise that matched. */
export interface CopilotHelper {
  /** Stable identity for the helper, used as the React list key. */
  id: string;
  /** The member's display name. */
  name: string;
  /** The member's role label in the Nation. */
  roleLabel: string;
  /** The expertise entries that made this member relevant. */
  expertise: Array<{ label: string; provenance: string }>;
  /** The projects this member is part of, when relevant. */
  projects: string[];
}

/** One turn in the Copilot conversation: a visitor question and its answer. */
export interface CopilotTurn {
  /** Stable identity for the turn, used as the React list key. */
  id: string;
  question: string;
  /** The answer text once it has arrived. */
  answer?: string;
  /** The workspace sources the answer drew on. */
  sources?: CopilotSource[];
  /** Members, projects and expertise that can help with the question. */
  helpers?: CopilotHelper[];
  /** Whether the answer is still being prepared. */
  pending: boolean;
  /** A human-readable failure message when the request failed. */
  error?: string;
}
