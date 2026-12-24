import type { Doc, Id } from '../../_generated/dataModel';
import type { ActionCtx, MutationCtx } from '../../_generated/server';

import { v } from 'convex/values';

import { internal } from '../../_generated/api';
import { internalAction, internalMutation } from '../../_generated/server';
import { getOrThrow } from '../../lib/utils';
import { saveGeneratedTalkStudy } from '../talkFeatures/study/generate';
import { saveSuggestedTalkDetails } from './detailsSuggest';
import {
  STUDY_GENERATE_MESSAGES,
  SUMMARY_GENERATE_MESSAGES,
} from './generation/messages';
import { saveGeneratedTalkSummary } from './summaryGenerate';
import { TALK_DRAFT_PENDING } from './validators';

type DraftStep = 'study' | 'summary';

interface DraftSource {
  mediaUrl: string;
  scripture: string;
  speaker: string;
  summary: string;
  summaryManuallyEdited: boolean;
  title: string;
  transcript: string | null;
}

type DraftResult =
  | { errorCode: string; message: string; status: 'failed' }
  | { status: 'success' };

/** A save from a canceled or replaced run is dropped. Saves made outside a run pass no id. */
export function isStaleGenerationRun(
  talk: Doc<'talks'>,
  generationRunId: string | undefined
) {
  return (
    generationRunId !== undefined && generationRunId !== talk.generationRunId
  );
}

function hasExistingDraft(text: string | null | undefined, locked: boolean) {
  return locked || Boolean(text?.trim());
}

export async function clearTalkDraftStep(
  ctx: MutationCtx,
  args: {
    step: DraftStep;
    talkId: Id<'talks'>;
  }
) {
  await ctx.db.patch(
    args.talkId,
    args.step === 'study'
      ? { draftStudy: undefined }
      : { draftSummary: undefined }
  );
}

/** Returns false, writing nothing, when the run that sent it was canceled or replaced. */
export const setTalkDraftStep = internalMutation({
  args: {
    generationRunId: v.optional(v.string()),
    step: v.union(v.literal('study'), v.literal('summary')),
    talkId: v.id('talks'),
    value: v.optional(v.string()),
  },
  handler: async (ctx, { generationRunId, step, talkId, value }) => {
    const talk = await getOrThrow(ctx, {
      id: talkId,
      table: 'talks',
    });

    if (isStaleGenerationRun(talk, generationRunId)) {
      return false;
    }

    if (value === undefined) {
      await clearTalkDraftStep(ctx, {
        step,
        talkId,
      });

      return true;
    }

    await ctx.db.patch(
      talkId,
      step === 'study' ? { draftStudy: value } : { draftSummary: value }
    );

    return true;
  },
  returns: v.boolean(),
});

/** Runs one step; resolves false when the run was canceled or replaced, so the next step never starts. */
async function draftStep(
  ctx: ActionCtx,
  args: {
    generationRunId?: string;
    save: (transcript: string) => Promise<DraftResult>;
    source: DraftSource;
    step: DraftStep;
    talkId: Id<'talks'>;
  }
): Promise<boolean> {
  const { generationRunId, save, source, step, talkId } = args;

  async function setStep(value?: string): Promise<boolean> {
    return await ctx.runMutation(internal.talks.setTalkDraftStep, {
      generationRunId,
      step,
      talkId,
      value,
    });
  }

  if (!(await setStep(TALK_DRAFT_PENDING))) {
    return false;
  }

  const transcript = source.transcript?.trim();
  const messages =
    step === 'summary' ? SUMMARY_GENERATE_MESSAGES : STUDY_GENERATE_MESSAGES;

  if (!transcript || !process.env.AI_GATEWAY_API_KEY) {
    return await setStep(
      transcript ? messages.TOKEN_MISSING : messages.NO_TRANSCRIPT_SOURCE
    );
  }

  const result = await save(transcript);
  const failed =
    result.status === 'failed' && result.errorCode !== 'ALREADY_REVIEWED';

  if (failed) {
    return await setStep(result.message);
  }

  // A saved summary clears its own marker; a study is cleared here.
  return step === 'study' ? await setStep() : true;
}

export const draftTalkFromTranscript = internalAction({
  args: {
    /** Omitted by saves made outside a run, which are never stale. */
    generationRunId: v.optional(v.string()),
    talkId: v.id('talks'),
  },
  handler: async (ctx, { generationRunId, talkId }) => {
    const source = await ctx.runQuery(internal.talks.loadTalkDraftSource, {
      asAdmin: false,
      talkId,
    });
    const skipStep = async (step: DraftStep): Promise<boolean> =>
      await ctx.runMutation(internal.talks.setTalkDraftStep, {
        generationRunId,
        step,
        talkId,
      });

    const summaryDone = await (hasExistingDraft(
      source.summary,
      source.summaryManuallyEdited
    )
      ? skipStep('summary')
      : draftStep(ctx, {
          generationRunId,
          save: async (transcript) =>
            await saveGeneratedTalkSummary(ctx, {
              generationRunId,
              source: { ...source, transcript },
              talkId,
            }),
          source,
          step: 'summary',
          talkId,
        }));

    if (!summaryDone) {
      return null;
    }

    const fresh = await ctx.runQuery(internal.talks.loadTalkDraftSource, {
      asAdmin: false,
      talkId,
    });
    const studyDone = await (hasExistingDraft(
      fresh.studyBody,
      fresh.studyReviewed
    )
      ? skipStep('study')
      : draftStep(ctx, {
          generationRunId,
          save: async (transcript) =>
            await saveGeneratedTalkStudy(ctx, {
              generationRunId,
              source: { ...fresh, transcript },
              talkId,
            }),
          source: fresh,
          step: 'study',
          talkId,
        }));

    const transcript = fresh.transcript?.trim();

    // Details only ever store suggestions, so a failure here leaves the summary and study alone.
    if (studyDone && transcript && process.env.AI_GATEWAY_API_KEY) {
      await saveSuggestedTalkDetails(ctx, {
        generationRunId,
        source: { ...fresh, transcript },
        talkId,
      });
    }

    return null;
  },
  returns: v.null(),
});
