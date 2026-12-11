'use client';

import type { TalkId } from '@/features/talks/types';

import { useAction, useQuery } from 'convex/react';
import { useState } from 'react';

import { api } from '@/convex/_generated/api';
import { TALK_DRAFT_PENDING } from '@/convex/model/talks/validators';
import {
  getTalkGenerateIdleStatus,
  getTalkGeneratePendingLabel,
} from '@/features/talks/components/talk-generate-status';

export function useTalkStudyGenerate({
  canGenerate,
  hasTranscript,
  onGenerated,
  talkId,
}: {
  canGenerate: boolean;
  hasTranscript: boolean;
  onGenerated?: () => void;
  talkId: TalkId;
}) {
  const generate = useAction(api.talkFeatures.generateStudy);
  const talk = useQuery(api.talks.getTalk, { id: talkId });
  const [error, setError] = useState<string | null>(null);
  const [isRunning, setIsRunning] = useState(false);
  const draft = talk?.draftStudy;
  const isPending = isRunning || draft === TALK_DRAFT_PENDING;

  async function handleGenerate() {
    setError(null);
    setIsRunning(true);

    try {
      const result = await generate({ talkId });

      if (result.status === 'failed') {
        setError(result.message);
      } else {
        onGenerated?.();
      }
    } catch {
      setError('Something went wrong. Please try again.');
    }

    setIsRunning(false);
  }

  return {
    handleGenerate,
    isDisabled: !canGenerate || isPending || talk === undefined,
    isPending,
    statusText: isPending
      ? getTalkGeneratePendingLabel(canGenerate, hasTranscript, 'study')
      : getTalkGenerateIdleStatus(canGenerate, error ?? draft ?? null),
  };
}
