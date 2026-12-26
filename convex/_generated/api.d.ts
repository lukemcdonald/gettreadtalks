/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as affiliateLinks from "../affiliateLinks.js";
import type * as auth from "../auth.js";
import type * as clips from "../clips.js";
import type * as collections from "../collections.js";
import type * as emails from "../emails.js";
import type * as emails_components_layout from "../emails/components/layout.js";
import type * as emails_components_styles from "../emails/components/styles.js";
import type * as emails_welcome from "../emails/welcome.js";
import type * as http from "../http.js";
import type * as lib_clientIp from "../lib/clientIp.js";
import type * as lib_errors_constants from "../lib/errors/constants.js";
import type * as lib_errors_index from "../lib/errors/index.js";
import type * as lib_errors_types from "../lib/errors/types.js";
import type * as lib_filters from "../lib/filters.js";
import type * as lib_mcpToken from "../lib/mcpToken.js";
import type * as lib_publishedAt from "../lib/publishedAt.js";
import type * as lib_rateLimiter from "../lib/rateLimiter.js";
import type * as lib_rotateContent from "../lib/rotateContent.js";
import type * as lib_sentry from "../lib/sentry.js";
import type * as lib_siteUrl from "../lib/siteUrl.js";
import type * as lib_sort from "../lib/sort.js";
import type * as lib_speakerMatch from "../lib/speakerMatch.js";
import type * as lib_types from "../lib/types.js";
import type * as lib_utils from "../lib/utils.js";
import type * as lib_validators_index from "../lib/validators/index.js";
import type * as lib_validators_query from "../lib/validators/query.js";
import type * as lib_validators_shared from "../lib/validators/shared.js";
import type * as lib_videoUrl from "../lib/videoUrl.js";
import type * as mcp from "../mcp.js";
import type * as model_affiliateLinks_index from "../model/affiliateLinks/index.js";
import type * as model_affiliateLinks_queries from "../model/affiliateLinks/queries.js";
import type * as model_affiliateLinks_validators from "../model/affiliateLinks/validators.js";
import type * as model_auth_helpers from "../model/auth/helpers.js";
import type * as model_auth_index from "../model/auth/index.js";
import type * as model_auth_rateLimiter from "../model/auth/rateLimiter.js";
import type * as model_auth_types from "../model/auth/types.js";
import type * as model_clips_helpers from "../model/clips/helpers.js";
import type * as model_clips_index from "../model/clips/index.js";
import type * as model_clips_mutations from "../model/clips/mutations.js";
import type * as model_clips_queries from "../model/clips/queries.js";
import type * as model_collections_helpers from "../model/collections/helpers.js";
import type * as model_collections_index from "../model/collections/index.js";
import type * as model_collections_mutations from "../model/collections/mutations.js";
import type * as model_collections_queries from "../model/collections/queries.js";
import type * as model_search_helpers from "../model/search/helpers.js";
import type * as model_search_index from "../model/search/index.js";
import type * as model_search_normalize from "../model/search/normalize.js";
import type * as model_search_queries from "../model/search/queries.js";
import type * as model_speakers_helpers from "../model/speakers/helpers.js";
import type * as model_speakers_index from "../model/speakers/index.js";
import type * as model_speakers_mutations from "../model/speakers/mutations.js";
import type * as model_speakers_queries from "../model/speakers/queries.js";
import type * as model_speakers_validators from "../model/speakers/validators.js";
import type * as model_talkFeatures_helpers from "../model/talkFeatures/helpers.js";
import type * as model_talkFeatures_index from "../model/talkFeatures/index.js";
import type * as model_talkFeatures_mutations from "../model/talkFeatures/mutations.js";
import type * as model_talkFeatures_queries from "../model/talkFeatures/queries.js";
import type * as model_talkFeatures_study_generate from "../model/talkFeatures/study/generate.js";
import type * as model_talkFeatures_study_prompt from "../model/talkFeatures/study/prompt.js";
import type * as model_talkFeatures_study_template from "../model/talkFeatures/study/template.js";
import type * as model_talkFeatures_validators from "../model/talkFeatures/validators.js";
import type * as model_talks_autoDraft from "../model/talks/autoDraft.js";
import type * as model_talks_details_prompt from "../model/talks/details/prompt.js";
import type * as model_talks_detailsSuggest from "../model/talks/detailsSuggest.js";
import type * as model_talks_generation_failure from "../model/talks/generation/failure.js";
import type * as model_talks_generation_messages from "../model/talks/generation/messages.js";
import type * as model_talks_generation_status from "../model/talks/generation/status.js";
import type * as model_talks_helpers from "../model/talks/helpers.js";
import type * as model_talks_index from "../model/talks/index.js";
import type * as model_talks_mediaId from "../model/talks/mediaId.js";
import type * as model_talks_mutations from "../model/talks/mutations.js";
import type * as model_talks_queries from "../model/talks/queries.js";
import type * as model_talks_summary_prompt from "../model/talks/summary/prompt.js";
import type * as model_talks_summaryGenerate from "../model/talks/summaryGenerate.js";
import type * as model_talks_transcript_ministryPage from "../model/talks/transcript/ministryPage.js";
import type * as model_talks_transcriptFetch from "../model/talks/transcriptFetch.js";
import type * as model_talks_validators from "../model/talks/validators.js";
import type * as model_talks_waitingSummaries from "../model/talks/waitingSummaries.js";
import type * as model_topics_helpers from "../model/topics/helpers.js";
import type * as model_topics_index from "../model/topics/index.js";
import type * as model_topics_mutations from "../model/topics/mutations.js";
import type * as model_topics_queries from "../model/topics/queries.js";
import type * as model_users_helpers from "../model/users/helpers.js";
import type * as model_users_index from "../model/users/index.js";
import type * as model_users_mcp_drafts from "../model/users/mcp/drafts.js";
import type * as model_users_mcp_gaps from "../model/users/mcp/gaps.js";
import type * as model_users_mcp_helpers from "../model/users/mcp/helpers.js";
import type * as model_users_mcp_mutations from "../model/users/mcp/mutations.js";
import type * as model_users_mcp_queries from "../model/users/mcp/queries.js";
import type * as model_users_mcp_validators from "../model/users/mcp/validators.js";
import type * as model_users_mutations from "../model/users/mutations.js";
import type * as model_users_queries from "../model/users/queries.js";
import type * as model_users_validators from "../model/users/validators.js";
import type * as preview from "../preview.js";
import type * as previewFixtures from "../previewFixtures.js";
import type * as search from "../search.js";
import type * as speakers from "../speakers.js";
import type * as talkFeatures from "../talkFeatures.js";
import type * as talks from "../talks.js";
import type * as topics from "../topics.js";
import type * as users from "../users.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  affiliateLinks: typeof affiliateLinks;
  auth: typeof auth;
  clips: typeof clips;
  collections: typeof collections;
  emails: typeof emails;
  "emails/components/layout": typeof emails_components_layout;
  "emails/components/styles": typeof emails_components_styles;
  "emails/welcome": typeof emails_welcome;
  http: typeof http;
  "lib/clientIp": typeof lib_clientIp;
  "lib/errors/constants": typeof lib_errors_constants;
  "lib/errors/index": typeof lib_errors_index;
  "lib/errors/types": typeof lib_errors_types;
  "lib/filters": typeof lib_filters;
  "lib/mcpToken": typeof lib_mcpToken;
  "lib/publishedAt": typeof lib_publishedAt;
  "lib/rateLimiter": typeof lib_rateLimiter;
  "lib/rotateContent": typeof lib_rotateContent;
  "lib/sentry": typeof lib_sentry;
  "lib/siteUrl": typeof lib_siteUrl;
  "lib/sort": typeof lib_sort;
  "lib/speakerMatch": typeof lib_speakerMatch;
  "lib/types": typeof lib_types;
  "lib/utils": typeof lib_utils;
  "lib/validators/index": typeof lib_validators_index;
  "lib/validators/query": typeof lib_validators_query;
  "lib/validators/shared": typeof lib_validators_shared;
  "lib/videoUrl": typeof lib_videoUrl;
  mcp: typeof mcp;
  "model/affiliateLinks/index": typeof model_affiliateLinks_index;
  "model/affiliateLinks/queries": typeof model_affiliateLinks_queries;
  "model/affiliateLinks/validators": typeof model_affiliateLinks_validators;
  "model/auth/helpers": typeof model_auth_helpers;
  "model/auth/index": typeof model_auth_index;
  "model/auth/rateLimiter": typeof model_auth_rateLimiter;
  "model/auth/types": typeof model_auth_types;
  "model/clips/helpers": typeof model_clips_helpers;
  "model/clips/index": typeof model_clips_index;
  "model/clips/mutations": typeof model_clips_mutations;
  "model/clips/queries": typeof model_clips_queries;
  "model/collections/helpers": typeof model_collections_helpers;
  "model/collections/index": typeof model_collections_index;
  "model/collections/mutations": typeof model_collections_mutations;
  "model/collections/queries": typeof model_collections_queries;
  "model/search/helpers": typeof model_search_helpers;
  "model/search/index": typeof model_search_index;
  "model/search/normalize": typeof model_search_normalize;
  "model/search/queries": typeof model_search_queries;
  "model/speakers/helpers": typeof model_speakers_helpers;
  "model/speakers/index": typeof model_speakers_index;
  "model/speakers/mutations": typeof model_speakers_mutations;
  "model/speakers/queries": typeof model_speakers_queries;
  "model/speakers/validators": typeof model_speakers_validators;
  "model/talkFeatures/helpers": typeof model_talkFeatures_helpers;
  "model/talkFeatures/index": typeof model_talkFeatures_index;
  "model/talkFeatures/mutations": typeof model_talkFeatures_mutations;
  "model/talkFeatures/queries": typeof model_talkFeatures_queries;
  "model/talkFeatures/study/generate": typeof model_talkFeatures_study_generate;
  "model/talkFeatures/study/prompt": typeof model_talkFeatures_study_prompt;
  "model/talkFeatures/study/template": typeof model_talkFeatures_study_template;
  "model/talkFeatures/validators": typeof model_talkFeatures_validators;
  "model/talks/autoDraft": typeof model_talks_autoDraft;
  "model/talks/details/prompt": typeof model_talks_details_prompt;
  "model/talks/detailsSuggest": typeof model_talks_detailsSuggest;
  "model/talks/generation/failure": typeof model_talks_generation_failure;
  "model/talks/generation/messages": typeof model_talks_generation_messages;
  "model/talks/generation/status": typeof model_talks_generation_status;
  "model/talks/helpers": typeof model_talks_helpers;
  "model/talks/index": typeof model_talks_index;
  "model/talks/mediaId": typeof model_talks_mediaId;
  "model/talks/mutations": typeof model_talks_mutations;
  "model/talks/queries": typeof model_talks_queries;
  "model/talks/summary/prompt": typeof model_talks_summary_prompt;
  "model/talks/summaryGenerate": typeof model_talks_summaryGenerate;
  "model/talks/transcript/ministryPage": typeof model_talks_transcript_ministryPage;
  "model/talks/transcriptFetch": typeof model_talks_transcriptFetch;
  "model/talks/validators": typeof model_talks_validators;
  "model/talks/waitingSummaries": typeof model_talks_waitingSummaries;
  "model/topics/helpers": typeof model_topics_helpers;
  "model/topics/index": typeof model_topics_index;
  "model/topics/mutations": typeof model_topics_mutations;
  "model/topics/queries": typeof model_topics_queries;
  "model/users/helpers": typeof model_users_helpers;
  "model/users/index": typeof model_users_index;
  "model/users/mcp/drafts": typeof model_users_mcp_drafts;
  "model/users/mcp/gaps": typeof model_users_mcp_gaps;
  "model/users/mcp/helpers": typeof model_users_mcp_helpers;
  "model/users/mcp/mutations": typeof model_users_mcp_mutations;
  "model/users/mcp/queries": typeof model_users_mcp_queries;
  "model/users/mcp/validators": typeof model_users_mcp_validators;
  "model/users/mutations": typeof model_users_mutations;
  "model/users/queries": typeof model_users_queries;
  "model/users/validators": typeof model_users_validators;
  preview: typeof preview;
  previewFixtures: typeof previewFixtures;
  search: typeof search;
  speakers: typeof speakers;
  talkFeatures: typeof talkFeatures;
  talks: typeof talks;
  topics: typeof topics;
  users: typeof users;
}>;

/**
 * A utility for referencing Convex functions in your app's public API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = api.myModule.myFunction;
 * ```
 */
export declare const api: FilterApi<
  typeof fullApi,
  FunctionReference<any, "public">
>;

/**
 * A utility for referencing Convex functions in your app's internal API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = internal.myModule.myFunction;
 * ```
 */
export declare const internal: FilterApi<
  typeof fullApi,
  FunctionReference<any, "internal">
>;

export declare const components: {
  auth: import("@convex-dev/auth/_generated/component.js").ComponentApi<"auth">;
  authEmail: import("@convex-dev/auth/components/email/_generated/component.js").ComponentApi<"authEmail">;
  authPassword: import("@convex-dev/auth/components/password/_generated/component.js").ComponentApi<"authPassword">;
  mcp: import("@convex-dev/mcp/_generated/component.js").ComponentApi<"mcp">;
  rateLimiter: import("@convex-dev/rate-limiter/_generated/component.js").ComponentApi<"rateLimiter">;
  resend: import("@convex-dev/resend/_generated/component.js").ComponentApi<"resend">;
};
