module {
  // One section of the shared, read-only SOV foundational knowledge given to
  // every Kin. Kept separate from private user knowledge.
  public type SovKnowledgeSection = {
    sectionId : Text;
    title : Text;
    body : Text;
  };
};
