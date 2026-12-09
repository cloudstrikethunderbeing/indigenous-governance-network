/**
 * SOV — the Explore the Future narration script.
 *
 * The one place the Exhibition's spoken and on-screen words live, applied
 * word for word. The order is fixed: the Opening, the ten concepts in
 * script order, then the three Closing beats. Each concept's title and line
 * are spoken and shown exactly as written here, as `${title}. ${line}`.
 */

/** The Opening, spoken and shown before the first concept. */
export const EXHIBITION_OPENING =
  "Welcome. I'm Kin. Sovereign OS brings personal intelligence, collective intelligence and sovereign governance together. Some capabilities exist today; others represent where we're heading. Ten ideas. One vision. It begins with you.";

/** One concept's scripted title and line, keyed by the backend concept id. */
export interface ExhibitionConceptLine {
  id: string;
  title: string;
  line: string;
}

export const CONCEPT_1: ExhibitionConceptLine = {
  id: "personal-sovereign-intelligence",
  title: "Personal Intelligence",
  line: "Imagine intelligence that understands your interests, relationships and ambitions. Not simply answering questions, but helping you discover opportunities and accomplish your purpose.",
};

export const CONCEPT_2: ExhibitionConceptLine = {
  id: "collective-intelligence-dao",
  title: "Collective Intelligence",
  line: "Imagine communities combining generations of knowledge, skills and experience to solve problems, discover funding and create opportunities without surrendering their independence.",
};

export const CONCEPT_3: ExhibitionConceptLine = {
  id: "autonomous-ai-principals",
  title: "AI Principals",
  line: "Agents complete tasks. Imagine intelligence that proactively discovers customers, investors and strategic partners while operating within your authorized objectives, permissions and budgets.",
};

export const CONCEPT_4: ExhibitionConceptLine = {
  id: "self-writing-applications",
  title: "Self-Writing Internet",
  line: "Instead of adapting yourself to software, imagine software adapting to you. Describe what you need and create applications through conversation.",
};

export const CONCEPT_5: ExhibitionConceptLine = {
  id: "self-distributing-products",
  title: "Self-Distributing Internet",
  line: "Building something valuable is only half the challenge. Imagine intelligence that helps your business discover customers, establish partnerships and become its own distribution engine.",
};

export const CONCEPT_6: ExhibitionConceptLine = {
  id: "sovereign-cloud-opensaas",
  title: "Sovereign Cloud, OpenSaaS & Cloud Engines",
  line: "Imagine deploying your own digital infrastructure on the World Computer. Your applications. Your intelligence. Your governance. Greater independence from conventional cloud providers.",
};

export const CONCEPT_7: ExhibitionConceptLine = {
  id: "entrepreneurship-capital-discovery",
  title: "Entrepreneurship",
  line: "Imagine turning an idea into a business through conversation. Business plans, financial models, customers, investors and partnerships. Let's build something meaningful without spending three weeks debating your logo.",
};

export const CONCEPT_8: ExhibitionConceptLine = {
  id: "institutional-intelligence",
  title: "Institutional Intelligence",
  line: "Imagine an organization that retains its collective knowledge as employees retire and leadership changes. An institution that becomes wiser with every generation.",
};

export const CONCEPT_9: ExhibitionConceptLine = {
  id: "conservation-food-security",
  title: "Conservation & Global Food Security",
  line: "Imagine intelligence helping communities protect forests, restore watersheds, discover conservation funding and strengthen food security. Technology should protect the natural systems that sustain us.",
};

export const CONCEPT_10: ExhibitionConceptLine = {
  id: "sovereign-nations-seven-generations",
  title: "Seven Generations",
  line: "Imagine children learning their ancestral languages through conversation with Kin and authentic recordings of their great-grandparents. Living Languages could preserve voices, oral traditions and cultural knowledge under each Nation's governance.",
};

/** The ten concepts in narration order. */
export const EXHIBITION_CONCEPT_LINES: readonly ExhibitionConceptLine[] = [
  CONCEPT_1,
  CONCEPT_2,
  CONCEPT_3,
  CONCEPT_4,
  CONCEPT_5,
  CONCEPT_6,
  CONCEPT_7,
  CONCEPT_8,
  CONCEPT_9,
  CONCEPT_10,
];

/** The Closing: three beats, spoken and captioned in order after concept ten. */
export const EXHIBITION_CLOSING: readonly string[] = [
  "Human-directed purpose. Autonomous discovery. Collective prosperity.",
  "I'm Kin. What would you build, protect or change if you had intelligence working alongside you?",
  "Don't open an app. Start a conversation.",
];

/**
 * Concepts in script order: scripted ids first, in the order above, then any
 * concept the script does not name, in the backend's order.
 */
export function orderByScript<T extends { id: string }>(concepts: T[]): T[] {
  const rank = (id: string) => {
    const at = EXHIBITION_CONCEPT_LINES.findIndex((entry) => entry.id === id);
    return at < 0 ? EXHIBITION_CONCEPT_LINES.length : at;
  };
  return concepts
    .map((concept, position) => ({ concept, position }))
    .sort(
      (a, b) =>
        rank(a.concept.id) - rank(b.concept.id) || a.position - b.position,
    )
    .map(({ concept }) => concept);
}

/** The scripted entry for a concept id, or null when the script has none. */
export function scriptedConcept(id: string): ExhibitionConceptLine | null {
  return EXHIBITION_CONCEPT_LINES.find((entry) => entry.id === id) ?? null;
}

/** The scripted line for a concept id, or null when the script has none. */
export function scriptedConceptLine(id: string): string | null {
  return scriptedConcept(id)?.line ?? null;
}

/**
 * Split narration into sentences, keeping every word and its punctuation, so
 * Kin speaks and the caption follows one sentence at a time.
 */
export function splitSentences(text: string): string[] {
  const parts = text.match(/[^.!?]+(?:[.!?]+["')\]]*|$)/g) ?? [];
  const sentences = parts.map((part) => part.trim()).filter(Boolean);
  return sentences.length > 0 ? sentences : [text];
}
