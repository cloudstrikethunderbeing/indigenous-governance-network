import {
  UndripAuthorizationStage,
  UndripAuthorizationStageState,
  UndripFrameworkStatus,
  UndripTheme,
} from "@/backend";

/** The three collective-authorization stages, in the order they must complete. */
export const STAGE_ORDER: UndripAuthorizationStage[] = [
  UndripAuthorizationStage.communityAuthorization,
  UndripAuthorizationStage.collectiveGovernanceAuthorization,
  UndripAuthorizationStage.formalCollectiveConsent,
];

/** Plain-language label for one authorization stage. */
export function stageLabel(stage: UndripAuthorizationStage): string {
  switch (stage) {
    case UndripAuthorizationStage.communityAuthorization:
      return "Community authorization";
    case UndripAuthorizationStage.collectiveGovernanceAuthorization:
      return "Collective governance authorization";
    case UndripAuthorizationStage.formalCollectiveConsent:
      return "Formal collective consent";
    default:
      return "Authorization stage";
  }
}

/** One short line explaining what each stage confirms. */
export function stageDescription(stage: UndripAuthorizationStage): string {
  switch (stage) {
    case UndripAuthorizationStage.communityAuthorization:
      return "The community has authorized this initiative in its own way.";
    case UndripAuthorizationStage.collectiveGovernanceAuthorization:
      return "The collective governance body has reviewed and authorized it.";
    case UndripAuthorizationStage.formalCollectiveConsent:
      return "Formal collective consent has been given to proceed.";
    default:
      return "";
  }
}

/** Plain-language label for a stage's recorded state. */
export function stageStateLabel(state: UndripAuthorizationStageState): string {
  switch (state) {
    case UndripAuthorizationStageState.complete:
      return "Complete";
    case UndripAuthorizationStageState.inProgress:
      return "In progress";
    case UndripAuthorizationStageState.pending:
      return "Pending";
    default:
      return "Pending";
  }
}

/** Plain-language label for the framework status. */
export function frameworkStatusLabel(status: UndripFrameworkStatus): string {
  switch (status) {
    case UndripFrameworkStatus.active:
      return "Active";
    case UndripFrameworkStatus.loaded:
      return "Loaded";
    case UndripFrameworkStatus.notLoaded:
      return "Not loaded";
    default:
      return "Not loaded";
  }
}

/** Plain-language label for an article theme. */
export function themeLabel(theme: UndripTheme): string {
  switch (theme) {
    case UndripTheme.selfDetermination:
      return "Self-determination";
    case UndripTheme.economicSovereignty:
      return "Economic sovereignty";
    case UndripTheme.traditionalGovernance:
      return "Traditional governance";
    case UndripTheme.sevenGenerationStewardship:
      return "Seven-generation stewardship";
    case UndripTheme.other:
      return "Other";
    default:
      return "Other";
  }
}

/** The four themes the page highlights, in reading order. */
export const FEATURED_THEMES: UndripTheme[] = [
  UndripTheme.selfDetermination,
  UndripTheme.economicSovereignty,
  UndripTheme.traditionalGovernance,
  UndripTheme.sevenGenerationStewardship,
];
