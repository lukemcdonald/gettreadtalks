import { z } from 'zod';

export const mediaDetailsOutputSchema = z.object({
  speaker: z
    .string()
    .describe(
      'The full name of the person giving the talk, without titles. Empty string when unclear.'
    ),
  title: z
    .string()
    .describe(
      'A short title for the talk in title case, as the speaker or series would name it.'
    ),
});

/** The speaker is usually introduced near the start, so the rest of the transcript adds cost, not signal. */
const MAX_TRANSCRIPT_EXCERPT_LENGTH = 8000;

export interface MediaDetailsPromptInput {
  sourceDescription: string;
  sourceTitle: string;
  transcript: string;
}

export function buildMediaDetailsPrompt({
  sourceDescription,
  sourceTitle,
  transcript,
}: MediaDetailsPromptInput) {
  return [
    `video title: ${sourceTitle.trim() || '(none)'}`,
    ...(sourceDescription.trim()
      ? ['video description:', sourceDescription.trim()]
      : []),
    'start of the transcript:',
    transcript.slice(0, MAX_TRANSCRIPT_EXCERPT_LENGTH),
  ].join('\n');
}

export const MEDIA_DETAILS_SYSTEM_PROMPT = `You read a Christian sermon or talk for the TREAD Talks website and name who gave it and what it is called. An admin reviews the result before it is saved.

Return a JSON object with:
- speaker: the full name (first and last) of the person preaching or teaching. Look for the name in the video title, the description, or an introduction at the start of the transcript. Leave out titles such as Pastor, Rev., or Dr. The channel or church is not the speaker. Use an empty string when you cannot tell who is speaking, or when only a first name is given.
- title: the talk's title. Use a title the video, speaker, or host announces when there is one; otherwise name the talk by its main subject or text in a few words. No speaker name, quotes, or series numbering.`;
