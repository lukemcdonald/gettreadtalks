import { mutations, queries } from './model/talks';

export {
  draftTalkFromTranscript,
  setTalkDraftStep,
} from './model/talks/autoDraft';
export {
  loadTopicsForSuggestions,
  suggestTalkDetails,
} from './model/talks/detailsSuggest';
export {
  generateTalkFromMediaUrl,
  requireAdminAccess,
} from './model/talks/mediaDetails';
export {
  fetchTalkTranscript,
  insertPendingTalkTranscriptFetch,
  isTalkTranscriptFetchPending,
  saveTalkTranscriptFetchJob,
} from './model/talks/transcriptFetch';
export {
  generateTalkSummary,
  loadTalkDraftSource,
  loadTalkSummarySource,
} from './model/talks/summaryGenerate';

// Queries
export const {
  getTalk,
  getTalkBySlug,
  getTalkFormatFilter,
  getTalkTranscript,
  getTalkTranscriptFetch,
  getTalkTranscriptText,
  listAllTalks,
  listFeaturedTalksWithSpeakers,
  listRandomTalksBySpeaker,
  listTalkSlugs,
  listTalkTopics,
  listTalks,
  listTalksByTopics,
  listTalksWithoutTranscript,
} = queries;

// Mutations
export const {
  cancelTalkGeneration,
  completeTalkTranscriptFetch,
  createTalk,
  createTalkTranscriptFetch,
  destroyTalk,
  dismissTalkDetailSuggestion,
  migrateLegacyContentStatus,
  publishTalk,
  startTalkGeneration,
  unpublishTalk,
  updateGeneratedTalkSummary,
  updateTalk,
  updateTalkDetailSuggestions,
  updateTalkSummary,
  updateTalkTranscript,
  upsertTalkTranscript,
} = mutations;
