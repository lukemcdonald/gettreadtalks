import { z } from 'zod';

import { talkFormats } from '../validators';

/** Format and topics stay plain strings so one bad value cannot fail the run; the server checks them. */
export const talkDetailsOutputSchema = z.object({
  format: z
    .string()
    .describe(
      `One of: ${talkFormats.join(', ')}. Empty string when none clearly fits.`
    ),
  scripture: z
    .string()
    .describe(
      'The main passages the talk works from, comma separated. Empty string when none.'
    ),
  speakerName: z
    .string()
    .describe(
      "The speaker's full name as the talk or video names them. Empty string when not named."
    ),
  title: z
    .string()
    .describe(
      'A short title for the talk in title case, as the speaker or series would name it.'
    ),
  topics: z
    .array(z.string())
    .describe(
      'Up to three topic slugs copied exactly from the topic list. Empty when none fit well.'
    ),
});

export interface TalkDetailsPromptInput {
  scripture: string;
  sourceDescription: string;
  sourceTitle: string;
  speaker: string;
  title: string;
  topics: { slug: string; title: string }[];
  transcript: string;
}

export function buildTalkDetailsPrompt({
  scripture,
  sourceDescription,
  sourceTitle,
  speaker,
  title,
  topics,
  transcript,
}: TalkDetailsPromptInput) {
  return [
    `current title: ${title.trim() || '(empty)'}`,
    `speaker: ${speaker.trim() || '(unknown)'}`,
    ...(sourceTitle.trim() ? [`video title: ${sourceTitle.trim()}`] : []),
    `current scripture: ${scripture.trim() || '(empty)'}`,
    'topics (slug: title):',
    ...topics.map((topic) => `${topic.slug}: ${topic.title}`),
    ...(sourceDescription.trim()
      ? [
          'video description (may be inaccurate; scripture hint only):',
          sourceDescription.trim(),
        ]
      : []),
    'transcript:',
    transcript,
  ].join('\n');
}

export const TALK_DETAILS_SYSTEM_PROMPT = `You suggest catalog details for a Christian sermon or talk on the TREAD Talks website. An admin reviews every suggestion before it is saved. Work from the transcript; a video description, when given, is only a hint for scripture.

Return a JSON object with:
- title: the talk's title. Use a title the speaker or host announces when there is one; otherwise name the talk by its main subject or text in a few words. No speaker name, quotes, or series numbering.
- scripture: the main passages the speaker preaches from or keeps returning to, not every verse mentioned in passing. Comma separated, most important first, at most three.
- format: the kind of talk, using only one of the allowed values. Use an empty string when unsure.
- speakerName: the speaker's full name when the talk, host or video title names them, for example "John Piper". Empty string when no one is named.
- topics: up to three topic slugs from the provided list, most central first. Only include a topic when the talk is clearly about it. Never invent a slug, and return an empty array when none fit well.

Scripture style
- Cite references in the form the site uses: "Philippians 4:4–7", "1 Corinthians 15", "Romans 3:25", with an en dash for ranges.
- Check every reference against the transcript. Captions often mangle numbers ("Psalm 41" for Psalm 4:1, "Revelation 59" for Revelation 5:9). Use the reference the quoted words actually come from, and leave out any you can't confirm.
- A video description may name the passage. Use it only to help identify scripture, and follow the transcript when they disagree. Ignore the description for title, format, and topics.
- A video title may name the speaker; use it for speakerName.`;
