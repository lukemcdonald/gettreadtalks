import { mutations, queries } from './model/talks';

export {
  draftTalkSummaryAndStudy,
  setTalkDraftStep,
} from './model/talks/autoDraft';
export {
  fetchTalkTranscript,
  insertPendingTalkTranscriptFetch,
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
  archiveTalk,
  completeTalkTranscriptFetch,
  createTalk,
  createTalkTranscriptFetch,
  destroyTalk,
  publishTalk,
  updateGeneratedTalkSummary,
  updateTalk,
  updateTalkSummary,
  updateTalkTranscript,
  upsertTalkTranscript,
} = mutations;
