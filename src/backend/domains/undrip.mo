import Principal "mo:core/Principal";
import Text "mo:core/Text";
import SovereignIntelligence "../types/sovereign-intelligence";

// ---------------------------------------------------------------------
// SOVEREIGN OS — administrator-bound UNDRIP knowledge framework.
//
// Pure, deterministic helpers for the UNDRIP framework. The mixin owns the
// stable map, the counters and the authorization checks; this module owns the
// indexed article corpus, the thematic tagging, the search and retrieval
// rules, and the three-stage collective authorization rules.
//
// The guarantees encoded here:
//   * The framework belongs to one specific administrator principal, never a
//     generic administrator role. Every read and write is scoped to that
//     exact principal.
//   * The corpus is the complete official text of all 46 UNDRIP articles,
//     each indexed by article number with its title, full text and themes.
//   * A formal legislative initiative is never activated until all three
//     distinct collective authorization stages are complete.
//   * Nothing here grants a permission, infers authority, casts a vote, moves
//     funds or writes governance state.
// ---------------------------------------------------------------------

module {
  // The number of articles in the Declaration.
  public let articleCount : Nat = 46;

  // ---------------------------------------------------------------------
  // The indexed corpus
  // ---------------------------------------------------------------------

  // Build one article record.
  func article(
    articleNumber : Nat,
    title : Text,
    fullText : Text,
    themes : [SovereignIntelligence.UndripTheme],
  ) : SovereignIntelligence.UndripArticle {
    { articleNumber; title; fullText; themes };
  };

  // The complete, official text of all 46 articles of the United Nations
  // Declaration on the Rights of Indigenous Peoples, indexed by article
  // number and tagged with the themes each article covers.
  public func allArticles() : [SovereignIntelligence.UndripArticle] {
    [
      article(1, "Right to full enjoyment of all human rights", "Indigenous peoples have the right to the full enjoyment, as a collective or as individuals, of all human rights and fundamental freedoms as recognized in the Charter of the United Nations, the Universal Declaration of Human Rights and international human rights law.", [#selfDetermination, #other]),
      article(2, "Right to freedom from discrimination", "Indigenous peoples and individuals are free and equal to all other peoples and individuals and have the right to be free from any kind of discrimination, in the exercise of their rights, in particular that based on their indigenous origin or identity.", [#selfDetermination, #other]),
      article(3, "Right to self-determination", "Indigenous peoples have the right to self-determination. By virtue of that right they freely determine their political status and freely pursue their economic, social and cultural development.", [#selfDetermination, #economicSovereignty, #traditionalGovernance]),
      article(4, "Right to autonomy or self-government", "Indigenous peoples, in exercising their right to self-determination, have the right to autonomy or self-government in matters relating to their internal and local affairs, as well as ways and means for financing their autonomous functions.", [#selfDetermination, #traditionalGovernance, #economicSovereignty]),
      article(5, "Right to maintain distinct political, legal, economic, social and cultural institutions", "Indigenous peoples have the right to maintain and strengthen their distinct political, legal, economic, social and cultural institutions, while retaining their right to participate fully, if they so choose, in the political, economic, social and cultural life of the State.", [#traditionalGovernance, #selfDetermination]),
      article(6, "Right to a nationality", "Every indigenous individual has the right to a nationality.", [#selfDetermination, #other]),
      article(7, "Right to life, physical and mental integrity, liberty and security", "1. Indigenous individuals have the rights to life, physical and mental integrity, liberty and security of person.\n2. Indigenous peoples have the collective right to live in freedom, peace and security as distinct peoples and shall not be subjected to any act of genocide or any other act of violence, including forcibly removing children of the group to another group.", [#selfDetermination, #other]),
      article(8, "Right not to be subjected to forced assimilation or destruction of culture", "1. Indigenous peoples and individuals have the right not to be subjected to forced assimilation or destruction of their culture.\n2. States shall provide effective mechanisms for prevention of, and redress for:\n(a) Any action which has the aim or effect of depriving them of their integrity as distinct peoples, or of their cultural values or ethnic identities;\n(b) Any action which has the aim or effect of dispossessing them of their lands, territories or resources;\n(c) Any form of forced population transfer which has the aim or effect of violating or undermining any of their rights;\n(d) Any form of forced assimilation or integration;\n(e) Any form of propaganda designed to promote or incite racial or ethnic discrimination directed against them.", [#selfDetermination, #traditionalGovernance, #other]),
      article(9, "Right to belong to an indigenous community or nation", "Indigenous peoples and individuals have the right to belong to an indigenous community or nation, in accordance with the traditions and customs of the community or nation concerned. No discrimination of any kind may arise from the exercise of such a right.", [#selfDetermination, #traditionalGovernance]),
      article(10, "Right not to be forcibly removed from lands or territories", "Indigenous peoples shall not be forcibly removed from their lands or territories. No relocation shall take place without the free, prior and informed consent of the indigenous peoples concerned and after agreement on just and fair compensation and, where possible, with the option of return.", [#selfDetermination, #economicSovereignty, #sevenGenerationStewardship]),
      article(11, "Right to practise and revitalize cultural traditions and customs", "1. Indigenous peoples have the right to practise and revitalize their cultural traditions and customs. This includes the right to maintain, protect and develop the past, present and future manifestations of their cultures, such as archaeological and historical sites, artefacts, designs, ceremonies, technologies and visual and performing arts and literature.\n2. States shall provide redress through effective mechanisms, which may include restitution, developed in conjunction with indigenous peoples, with respect to their cultural, intellectual, religious and spiritual property taken without their free, prior and informed consent or in violation of their laws, traditions and customs.", [#traditionalGovernance, #selfDetermination, #sevenGenerationStewardship]),
      article(12, "Right to manifest spirituality and to repatriation of remains", "1. Indigenous peoples have the right to manifest, practise, develop and teach their spiritual and religious traditions, customs and ceremonies; the right to maintain, protect, and have access in privacy to their religious and cultural sites; the right to the use and control of their ceremonial objects; and the right to the repatriation of their human remains.\n2. States shall seek to enable the access and/or repatriation of ceremonial objects and human remains in their possession through fair, transparent and effective mechanisms developed in conjunction with indigenous peoples concerned.", [#traditionalGovernance, #selfDetermination]),
      article(13, "Right to revitalize languages and transmit knowledge", "1. Indigenous peoples have the right to revitalize, use, develop and transmit to future generations their histories, languages, oral traditions, philosophies, writing systems and literatures, and to designate and retain their own names for communities, places and persons.\n2. States shall take effective measures to ensure that this right is protected and also to ensure that indigenous peoples can understand and be understood in political, legal and administrative proceedings, where necessary through the provision of interpretation or by other appropriate means.", [#traditionalGovernance, #sevenGenerationStewardship, #selfDetermination]),
      article(14, "Right to education and to establish educational institutions", "1. Indigenous peoples have the right to establish and control their educational systems and institutions providing education in their own languages, in a manner appropriate to their cultural methods of teaching and learning.\n2. Indigenous individuals, particularly children, have the right to all levels and forms of education of the State without discrimination.\n3. States shall, in conjunction with indigenous peoples, take effective measures, in order for indigenous individuals, particularly children, including those living outside their communities, to have access, when possible, to an education in their own culture and provided in their own language.", [#traditionalGovernance, #selfDetermination, #sevenGenerationStewardship]),
      article(15, "Right to dignity and diversity of cultures", "1. Indigenous peoples have the right to the dignity and diversity of their cultures, traditions, histories and aspirations which shall be appropriately reflected in education and public information.\n2. States shall take effective measures, in consultation and cooperation with the indigenous peoples concerned, to combat prejudice and eliminate discrimination and to promote tolerance, understanding and good relations among indigenous peoples and all other segments of society.", [#selfDetermination, #traditionalGovernance]),
      article(16, "Right to establish media and access non-indigenous media", "1. Indigenous peoples have the right to establish their own media in their own languages and to have access to all forms of non-indigenous media without discrimination.\n2. States shall take effective measures to ensure that State-owned media duly reflect indigenous cultural diversity. States, without prejudice to ensuring full freedom of expression, should encourage privately owned media to adequately reflect indigenous cultural diversity.", [#selfDetermination, #traditionalGovernance]),
      article(17, "Right to participate in decision-making and to labour rights", "1. Indigenous individuals and peoples have the right to enjoy fully all rights established under applicable international and domestic labour law.\n2. States shall in consultation and cooperation with indigenous peoples take specific measures to protect indigenous children from economic exploitation and from performing any work that is likely to be hazardous or to interfere with the child's education, or to be harmful to the child's health or physical, mental, spiritual, moral or social development, taking into account their special vulnerability and the importance of education for their empowerment.\n3. Indigenous individuals have the right not to be subjected to any discriminatory conditions of labour and, inter alia, employment or salary.", [#selfDetermination, #economicSovereignty]),
      article(18, "Right to participate in decision-making through representatives", "Indigenous peoples have the right to participate in decision-making in matters which would affect their rights, through representatives chosen by themselves in accordance with their own procedures, as well as to maintain and develop their own indigenous decision-making institutions.", [#traditionalGovernance, #selfDetermination]),
      article(19, "Right to free, prior and informed consent before legislative measures", "States shall consult and cooperate in good faith with the indigenous peoples concerned through their own representative institutions in order to obtain their free, prior and informed consent before adopting and implementing legislative or administrative measures that may affect them.", [#selfDetermination, #traditionalGovernance]),
      article(20, "Right to maintain political, economic and social systems", "1. Indigenous peoples have the right to maintain and develop their political, economic and social systems or institutions, to be secure in the enjoyment of their own means of subsistence and development, and to engage freely in all their traditional and other economic activities.\n2. Indigenous peoples deprived of their means of subsistence and development are entitled to just and fair redress.", [#economicSovereignty, #traditionalGovernance, #selfDetermination]),
      article(21, "Right to improvement of economic and social conditions", "1. Indigenous peoples have the right, without discrimination, to the improvement of their economic and social conditions, including, inter alia, in the areas of education, employment, vocational training and retraining, housing, sanitation, health and social security.\n2. States shall take effective measures and, where appropriate, special measures to ensure continuing improvement of their economic and social conditions. Particular attention shall be paid to the rights and special needs of indigenous elders, women, youth, children and persons with disabilities.", [#economicSovereignty, #selfDetermination]),
      article(22, "Rights of elders, women, youth and children", "1. Particular attention shall be paid to the rights and special needs of indigenous elders, women, youth, children and persons with disabilities in the implementation of this Declaration.\n2. States shall take measures, in conjunction with indigenous peoples, to ensure that indigenous women and children enjoy the full protection and guarantees against all forms of violence and discrimination.", [#selfDetermination, #sevenGenerationStewardship]),
      article(23, "Right to determine development priorities and administer programmes", "Indigenous peoples have the right to determine and develop priorities and strategies for exercising their right to development. In particular, indigenous peoples have the right to be actively involved in developing and determining health, housing and other economic and social programmes affecting them and, as far as possible, to administer such programmes through their own institutions.", [#economicSovereignty, #selfDetermination, #traditionalGovernance]),
      article(24, "Right to traditional medicines and health services", "1. Indigenous peoples have the right to their traditional medicines and to maintain their health practices, including the conservation of their vital medicinal plants, animals and minerals. Indigenous individuals also have the right to access, without any discrimination, to all social and health services.\n2. Indigenous individuals have an equal right to the enjoyment of the highest attainable standard of physical and mental health. States shall take the necessary steps with a view to achieving progressively the full realization of this right.", [#traditionalGovernance, #selfDetermination]),
      article(25, "Right to maintain spiritual relationship with lands and resources", "Indigenous peoples have the right to maintain and strengthen their distinctive spiritual relationship with their traditionally owned or otherwise occupied and used lands, territories, waters and coastal seas and other resources and to uphold their responsibilities to future generations in this regard.", [#sevenGenerationStewardship, #traditionalGovernance, #selfDetermination]),
      article(26, "Right to lands, territories and resources", "1. Indigenous peoples have the right to the lands, territories and resources which they have traditionally owned, occupied or otherwise used or acquired.\n2. Indigenous peoples have the right to own, use, develop and control the lands, territories and resources that they possess by reason of traditional ownership or other traditional occupation or use, as well as those which they have otherwise acquired.\n3. States shall give legal recognition and protection to these lands, territories and resources. Such recognition shall be conducted with due respect to the customs, traditions and land tenure systems of the indigenous peoples concerned.", [#economicSovereignty, #sevenGenerationStewardship, #traditionalGovernance]),
      article(27, "Right to adjudication of land and resource rights", "States shall establish and implement, in conjunction with indigenous peoples concerned, a fair, independent, impartial, open and transparent process, giving due recognition to indigenous peoples' laws, traditions, customs and land tenure systems, to recognize and adjudicate the rights of indigenous peoples pertaining to their lands, territories and resources, including those which were traditionally owned or otherwise occupied or used. Indigenous peoples shall have the right to participate in this process.", [#traditionalGovernance, #economicSovereignty, #selfDetermination]),
      article(28, "Right to redress and compensation", "1. Indigenous peoples have the right to redress, by means that can include restitution or, when this is not possible, just, fair and equitable compensation, for the lands, territories and resources which they have traditionally owned or otherwise occupied or used, and which have been confiscated, taken, occupied, used or damaged without their free, prior and informed consent.\n2. Unless otherwise freely agreed upon by the peoples concerned, compensation shall take the form of lands, territories and resources equal in quality, size and legal status or of monetary compensation or other appropriate redress.", [#economicSovereignty, #selfDetermination, #sevenGenerationStewardship]),
      article(29, "Right to conservation and protection of the environment", "1. Indigenous peoples have the right to the conservation and protection of the environment and the productive capacity of their lands or territories and resources. States shall establish and implement assistance programmes for indigenous peoples for such conservation and protection, without discrimination.\n2. States shall take effective measures to ensure that no storage or disposal of hazardous materials shall take place in the lands or territories of indigenous peoples without their free, prior and informed consent.\n3. States shall also take effective measures to ensure, as needed, that programmes for monitoring, maintaining and restoring the health of indigenous peoples, as developed and implemented by the peoples affected by such materials, are duly implemented.", [#sevenGenerationStewardship, #economicSovereignty, #selfDetermination]),
      article(30, "Right to determine military activities on lands", "1. Military activities shall not take place in the lands or territories of indigenous peoples, unless justified by a relevant public interest or otherwise freely agreed with or requested by the indigenous peoples concerned.\n2. States shall undertake effective consultations with the indigenous peoples concerned, through appropriate procedures and in particular through their representative institutions, prior to using their lands or territories for military activities.", [#selfDetermination, #traditionalGovernance]),
      article(31, "Right to cultural heritage, traditional knowledge and intellectual property", "1. Indigenous peoples have the right to maintain, control, protect and develop their cultural heritage, traditional knowledge and traditional cultural expressions, as well as the manifestations of their sciences, technologies and cultures, including human and genetic resources, seeds, medicines, knowledge of the properties of fauna and flora, oral traditions, literatures, designs, sports and traditional games and visual and performing arts. They also have the right to maintain, control, protect and develop their intellectual property over such cultural heritage, traditional knowledge, and traditional cultural expressions.\n2. In conjunction with indigenous peoples, States shall take effective measures to recognize and protect the exercise of these rights.", [#traditionalGovernance, #economicSovereignty, #sevenGenerationStewardship]),
      article(32, "Right to determine development on lands and free, prior and informed consent", "1. Indigenous peoples have the right to determine and develop priorities and strategies for the development or use of their lands or territories and other resources.\n2. States shall consult and cooperate in good faith with the indigenous peoples concerned through their own representative institutions in order to obtain their free and informed consent prior to the approval of any project affecting their lands or territories and other resources, particularly in connection with the development, utilization or exploitation of mineral, water or other resources.\n3. States shall provide effective mechanisms for just and fair redress for any such activities, and appropriate measures shall be taken to mitigate adverse environmental, economic, social, cultural or spiritual impact.", [#economicSovereignty, #sevenGenerationStewardship, #selfDetermination]),
      article(33, "Right to determine identity and citizenship", "1. Indigenous peoples have the right to determine their own identity or membership in accordance with their customs and traditions. This does not impair the right of indigenous individuals to obtain citizenship of the States in which they live.\n2. Indigenous peoples have the right to determine the structures and to select the membership of their institutions in accordance with their own procedures.", [#selfDetermination, #traditionalGovernance]),
      article(34, "Right to promote and develop institutional structures", "Indigenous peoples have the right to promote, develop and maintain their institutional structures and their distinctive customs, spirituality, traditions, procedures, practices and, in the cases where they exist, juridical systems or customs, in accordance with international human rights standards.", [#traditionalGovernance, #selfDetermination]),
      article(35, "Right to determine responsibilities of individuals to communities", "Indigenous peoples have the right to determine the responsibilities of individuals to their communities.", [#traditionalGovernance, #selfDetermination]),
      article(36, "Right to maintain relations across borders", "1. Indigenous peoples, in particular those divided by international borders, have the right to maintain and develop contacts, relations and cooperation, including activities for spiritual, cultural, political, economic and social purposes, with their own members as well as other peoples across borders.\n2. States, in consultation and cooperation with indigenous peoples, shall take effective measures to facilitate the exercise and ensure the implementation of this right.", [#selfDetermination, #traditionalGovernance, #economicSovereignty]),
      article(37, "Right to recognition of treaties, agreements and constructive arrangements", "1. Indigenous peoples have the right to the recognition, observance and enforcement of treaties, agreements and other constructive arrangements concluded with States or their successors and to have States honour and respect such treaties, agreements and other constructive arrangements.\n2. Nothing in this Declaration may be interpreted as diminishing or eliminating the rights of indigenous peoples contained in treaties, agreements and other constructive arrangements.", [#traditionalGovernance, #selfDetermination]),
      article(38, "Right to financial and technical cooperation", "States, in consultation and cooperation with indigenous peoples, shall take the appropriate measures, including legislative measures, to achieve the ends of this Declaration.", [#selfDetermination, #economicSovereignty]),
      article(39, "Right to access financial and technical assistance", "Indigenous peoples have the right to have access to financial and technical assistance from States and through international cooperation, for the enjoyment of the rights contained in this Declaration.", [#economicSovereignty, #selfDetermination]),
      article(40, "Right to fair procedures for conflict resolution", "Indigenous peoples have the right to access to and prompt decision through just and fair procedures for the resolution of conflicts and disputes with States or other parties, as well as to effective remedies for all infringements of their individual and collective rights. Such a decision shall give due consideration to the customs, traditions, rules and legal systems of the indigenous peoples concerned and international human rights.", [#traditionalGovernance, #selfDetermination]),
      article(41, "Duty of UN bodies and States to fulfil the Declaration", "The organs and specialized agencies of the United Nations system and other intergovernmental organizations shall contribute to the full realization of the provisions of this Declaration through the mobilization, inter alia, of financial cooperation and technical assistance. Ways and means of ensuring participation of indigenous peoples on issues affecting them shall be established.", [#selfDetermination, #other]),
      article(42, "Duty of States to promote respect and compliance", "The United Nations, its bodies, including the Permanent Forum on Indigenous Issues, and specialized agencies, including at the country level, and States shall promote respect for and full application of the provisions of this Declaration and follow up the effectiveness of this Declaration.", [#selfDetermination, #other]),
      article(43, "Rights recognized are minimum standards", "The rights recognized herein constitute the minimum standards for the survival, dignity and well-being of the indigenous peoples of the world.", [#selfDetermination, #other]),
      article(44, "Rights of indigenous women, men and children", "All the rights and freedoms recognized herein are equally guaranteed to male and female indigenous individuals.", [#selfDetermination, #other]),
      article(45, "Nothing diminishes existing rights", "Nothing in this Declaration may be construed as diminishing or extinguishing the rights indigenous peoples have now or may acquire in the future.", [#selfDetermination, #other]),
      article(46, "Interpretation consistent with UN Charter and human rights", "1. Nothing in this Declaration may be interpreted as implying for any State, people, group or person any right to engage in any activity or to perform any act contrary to the Charter of the United Nations or construed as authorizing or encouraging any action which would dismember or impair, totally or in part, the territorial integrity or political unity of sovereign and independent States.\n2. In the exercise of the rights enunciated in the present Declaration, human rights and fundamental freedoms of all shall be respected. The exercise of the rights set forth in this Declaration shall be subject only to such limitations as are determined by law and in accordance with international human rights obligations. Any such limitations shall be non-discriminatory and strictly necessary solely for the purpose of securing due recognition and respect for the rights and freedoms of others and for meeting the just and most compelling requirements of a democratic society.\n3. The provisions set forth in this Declaration shall be interpreted in accordance with the principles of justice, democracy, respect for human rights, equality, non-discrimination, good governance and good faith.", [#selfDetermination, #traditionalGovernance, #other]),
    ];
  };

  // ---------------------------------------------------------------------
  // Framework construction
  // ---------------------------------------------------------------------

  // Build a freshly loaded framework for one administrator principal.
  public func newLoadedFramework(
    owner : Principal,
    now : SovereignIntelligence.Timestamp,
  ) : SovereignIntelligence.UndripFramework {
    {
      owner;
      status = #loaded;
      articles = allArticles();
      authorizations = [];
      loadedAt = ?now;
      updatedAt = now;
    };
  };

  // ---------------------------------------------------------------------
  // Retrieval
  // ---------------------------------------------------------------------

  // Retrieve one article by its number (1..46).
  public func articleByNumber(
    framework : SovereignIntelligence.UndripFramework,
    articleNumber : Nat,
  ) : ?SovereignIntelligence.UndripArticle {
    framework.articles.find(func(a) = a.articleNumber == articleNumber);
  };

  // Whether an article carries a given theme.
  func hasTheme(
    article : SovereignIntelligence.UndripArticle,
    theme : SovereignIntelligence.UndripTheme,
  ) : Bool {
    article.themes.any(func(t) = t == theme);
  };

  // Search the corpus across article text and themes. A blank query returns
  // every article. A query that names a theme (for example "self
  // determination" or "economic sovereignty") matches every article carrying
  // that theme; otherwise the query is matched case-insensitively against the
  // article title and full text.
  public func search(
    framework : SovereignIntelligence.UndripFramework,
    queryText : Text,
  ) : [SovereignIntelligence.UndripArticle] {
    let trimmed = queryText.trim(#predicate(func(c) = c == ' '));
    if (trimmed.size() == 0) {
      return framework.articles;
    };
    let needle = trimmed.toLower();
    let themeMatch : ?SovereignIntelligence.UndripTheme = themeForQuery(needle);
    switch (themeMatch) {
      case (?theme) {
        framework.articles.filter(func(a) = hasTheme(a, theme));
      };
      case null {
        framework.articles.filter(func(a) =
          a.title.toLower().contains(#text needle) or
          a.fullText.toLower().contains(#text needle)
        );
      };
    };
  };

  // Map a lower-cased query to a theme when it names one.
  func themeForQuery(needle : Text) : ?SovereignIntelligence.UndripTheme {
    if (needle.contains(#text "self determination") or needle.contains(#text "self-determination") or needle.contains(#text "selfdetermination")) {
      return ?#selfDetermination;
    };
    if (needle.contains(#text "economic sovereignty") or needle.contains(#text "economic")) {
      return ?#economicSovereignty;
    };
    if (needle.contains(#text "traditional governance") or needle.contains(#text "governance")) {
      return ?#traditionalGovernance;
    };
    if (needle.contains(#text "seven generation") or needle.contains(#text "seven-generation") or needle.contains(#text "stewardship") or needle.contains(#text "future generations")) {
      return ?#sevenGenerationStewardship;
    };
    null;
  };

  // The articles relevant to a conversational question. The question is
  // tokenised into words; each article is scored by how many of its title and
  // full-text words match, with a bonus for a named theme. The highest
  // scoring articles are returned, most relevant first, bounded to `limit`.
  public func relevantArticles(
    framework : SovereignIntelligence.UndripFramework,
    question : Text,
    limit : Nat,
  ) : [SovereignIntelligence.UndripArticle] {
    let needle = question.toLower();
    let themeMatch = themeForQuery(needle);
    let words = needle.split(#predicate(func(c) = c == ' ' or c == ',' or c == '.' or c == '?' or c == '!'));
    let terms = words.filter(func(w) = w.size() >= 4).toArray();

    // Score each article.
    let scored = framework.articles.map(func(a) {
      let haystack = (a.title # " " # a.fullText).toLower();
      var score = 0;
      for (term in terms.values()) {
        if (haystack.contains(#text term)) { score += 1 };
      };
      switch (themeMatch) {
        case (?theme) { if (hasTheme(a, theme)) { score += 5 } };
        case null {};
      };
      (a, score);
    });

    // Keep only articles with a positive score, most relevant first.
    let matches = scored.filter(func(pair) = pair.1 > 0);
    let sorted = matches.sort(func(x, y) = if (x.1 > y.1) { #less } else if (x.1 < y.1) { #greater } else { #equal });
    let bounded = if (sorted.size() > limit) { sorted.sliceToArray(0, limit.toInt()) } else { sorted };
    bounded.map(func(pair) = pair.0);
  };

  // ---------------------------------------------------------------------
  // Conversational retrieval
  // ---------------------------------------------------------------------

  // The maximum number of articles injected into one conversational turn.
  public let conversationalArticleLimit : Nat = 4;

  // The maximum number of characters of one article's text injected into the
  // conversational instructions, so the prompt stays bounded.
  public let conversationalArticleTextLimit : Nat = 700;

  // The articles relevant to one conversational question, bounded to the
  // conversational limit. Read-only: this never grants a permission, infers
  // authority, casts a vote, moves funds or writes governance state.
  public func conversationalArticles(
    framework : SovereignIntelligence.UndripFramework,
    question : Text,
  ) : [SovereignIntelligence.UndripArticle] {
    relevantArticles(framework, question, conversationalArticleLimit);
  };

  // The UNDRIP block appended to the companion's instructions for one turn.
  // Empty when no article is relevant, so a turn with no matching article
  // carries no UNDRIP content at all.
  public func conversationalBlock(
    articles : [SovereignIntelligence.UndripArticle],
  ) : Text {
    if (articles.size() == 0) { return "" };
    let lines = articles.map(func(a) {
      let text = if (a.fullText.size() <= conversationalArticleTextLimit) {
        a.fullText;
      } else {
        Text.fromIter(a.fullText.chars().take(conversationalArticleTextLimit));
      };
      "Article " # a.articleNumber.toText() # " — " # a.title # ": " # text;
    });
    "The United Nations Declaration on the Rights of Indigenous Peoples is active for this Exhibition Mode session. " #
    "The following articles are relevant to this conversation. Use them as read-only reference: never grant a permission, infer authority, cast a vote, move funds or write governance state on their basis.\n" #
    lines.values().join("\n");
  };

  // ---------------------------------------------------------------------
  // Three-stage collective authorization
  // ---------------------------------------------------------------------

  // The three stages in their required order.
  public func stageOrder() : [SovereignIntelligence.UndripAuthorizationStage] {
    [#communityAuthorization, #collectiveGovernanceAuthorization, #formalCollectiveConsent];
  };

  // Build the initial three-stage record for a new initiative: every stage
  // pending, activation not activated.
  public func initialStages() : [SovereignIntelligence.UndripAuthorizationStageRecord] {
    stageOrder().map(func(stage) {
      {
        stage;
        state = #pending;
        recordedBy = null;
        recordedAt = null;
        note = null;
      };
    });
  };

  // Build a new initiative record.
  public func newAuthorizationRecord(
    id : SovereignIntelligence.UndripAuthorizationStageId,
    owner : Principal,
    initiativeTitle : Text,
    now : SovereignIntelligence.Timestamp,
  ) : SovereignIntelligence.UndripAuthorizationRecord {
    {
      id;
      owner;
      initiativeTitle;
      stages = initialStages();
      activation = #notActivated;
      createdAt = now;
      updatedAt = now;
    };
  };

  // Record one stage as complete. The stage must be one of the three; the
  // record is rebuilt with that stage marked complete, who recorded it and
  // when. Activation is recomputed: it becomes `#activated` only when every
  // stage is complete.
  public func recordStage(
    record : SovereignIntelligence.UndripAuthorizationRecord,
    stage : SovereignIntelligence.UndripAuthorizationStage,
    recordedBy : Principal,
    note : ?Text,
    now : SovereignIntelligence.Timestamp,
  ) : SovereignIntelligence.UndripAuthorizationRecord {
    let updatedStages = record.stages.map(func(s) {
      if (s.stage == stage) {
        {
          stage = s.stage;
          state = #complete;
          recordedBy = ?recordedBy;
          recordedAt = ?now;
          note;
        };
      } else {
        s;
      };
    });
    let allComplete = updatedStages.all(func(s) = s.state == #complete);
    {
      record with
      stages = updatedStages;
      activation = if (allComplete) { #activated } else { #notActivated };
      updatedAt = now;
    };
  };

  // Whether every stage of an initiative is complete.
  public func allStagesComplete(record : SovereignIntelligence.UndripAuthorizationRecord) : Bool {
    record.stages.all(func(s) = s.state == #complete);
  };
};
