import { NO_TRANSCRIPT_SOURCE_MESSAGE } from '../summary/prompt';

/** A talk stores these in place of a draft, so progress is read by matching them. */
export const STUDY_GENERATE_MESSAGES = {
  ALREADY_REVIEWED: 'This study has already been reviewed.',
  NO_TRANSCRIPT_SOURCE: NO_TRANSCRIPT_SOURCE_MESSAGE,
  TOKEN_MISSING: 'Study service is not configured.',
  UPSTREAM_ERROR: 'Study service returned an error.',
} as const;

export const SUMMARY_GENERATE_MESSAGES = {
  ALREADY_REVIEWED: 'This summary has already been edited.',
  NO_TRANSCRIPT_SOURCE: NO_TRANSCRIPT_SOURCE_MESSAGE,
  TOKEN_MISSING: 'Summary service is not configured.',
  UPSTREAM_ERROR: 'Summary service returned an error.',
} as const;
