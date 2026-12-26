import type { Id } from '../../../_generated/dataModel';
import type { ActionCtx } from '../../../_generated/server';
import type { TalkSummaryWithTranscript } from '../../talks/summaryGenerate';

import { internal } from '../../../_generated/api';
import { toGenerateFailure } from '../../talks/generation/failure';
import { STUDY_GENERATE_MESSAGES } from '../../talks/generation/messages';
import { TALK_SUMMARY_MODEL } from '../../talks/summary/prompt';
import { buildTalkStudyPrompt, TALK_STUDY_SYSTEM_PROMPT } from './prompt';

async function generateTalkStudyMarkdown(input: {
  scripture: string;
  speaker: string;
  title: string;
  transcript: string;
}) {
  const { generateText } = await import('ai');
  const { text } = await generateText({
    model: TALK_SUMMARY_MODEL,
    prompt: buildTalkStudyPrompt(input),
    system: TALK_STUDY_SYSTEM_PROMPT,
  });

  return text.trim();
}

export async function saveGeneratedTalkStudy(
  ctx: ActionCtx,
  args: {
    generationRunId?: string;
    source: TalkSummaryWithTranscript;
    talkId: Id<'talks'>;
  }
) {
  try {
    const body = await generateTalkStudyMarkdown({
      scripture: args.source.scripture,
      speaker: args.source.speaker,
      title: args.source.title,
      transcript: args.source.transcript,
    });

    await ctx.runMutation(internal.talkFeatures.saveTalkFeatureDraft, {
      body,
      generationRunId: args.generationRunId,
      kind: 'study',
      talkId: args.talkId,
    });

    return { status: 'success' as const };
  } catch (error) {
    return toGenerateFailure(error, STUDY_GENERATE_MESSAGES);
  }
}
