import { mutations, queries } from './model/talks';

export {
  draftTalkFromTranscript,
  setTalkDraftStep,
} from './model/talks/autoDraft';
export { loadTopicsForSuggestions } from './model/talks/detailsSuggest';
export {
  backfillTalkMediaIds,
  fetchRepeatTalk,
  fetchTalkMediaId,
  getRepeatTalk,
  listRepeatTalks,
  listTalksWithoutMediaId,
  saveTalkMediaId,
} from './model/talks/mediaId';
export {
  fetchTalkTranscript,
  isTalkTranscriptFetchPending,
  saveTalkTranscriptFetchJob,
} from './model/talks/transcriptFetch';
export { loadTalkDraftSource } from './model/talks/summaryGenerate';
export { saveWaitingSummaries } from './model/talks/waitingSummaries';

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

export const {
  cancelTalkGeneration,
  completeTalkTranscriptFetch,
  createTalk,
  createTalkTranscriptFetch,
  destroyTalk,
  publishTalk,
  startTalkGeneration,
  unpublishTalk,
  updateGeneratedTalkSummary,
  updateTalk,
  updateTalkDetailSuggestions,
  updateTalkTranscript,
  upsertTalkTranscript,
} = mutations;
