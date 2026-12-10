'use client';

import type { MediaDetailsResult } from '@/convex/model/talks/mediaDetails';

import { useAction } from 'convex/react';
import { useState } from 'react';

import { api } from '@/convex/_generated/api';
import { hasTalkTranscriptSource } from '@/features/talks/utils';
import { reportUnexpectedError } from '@/services/errors';

export type GeneratedTalkResult = Extract<
  MediaDetailsResult,
  { status: 'processing' | 'success' }
>;

type CostPrompt = Extract<MediaDetailsResult, { status: 'needsConfirmation' }>;

const NOTHING_FOUND_MESSAGE = 'Nothing to fill from this video.';

function hasFillableContent(result: GeneratedTalkResult) {
  return (
    result.status === 'processing' ||
    Boolean(result.title || result.speakerName)
  );
}

function toPrefetchedTranscript(result: GeneratedTalkResult) {
  if (result.status === 'processing') {
    return {
      jobId: result.jobId,
      mediaUrl: result.mediaUrl,
      serviceUrl: result.serviceUrl,
    };
  }

  return {
    mediaUrl: result.mediaUrl,
    sourceDescription: result.sourceDescription,
    sourceTitle: result.sourceTitle,
    text: result.text,
  };
}

export function useGenerateTalkFromMediaUrl(mediaUrl: string) {
  const generate = useAction(api.talks.generateTalkFromMediaUrl);
  const [held, setHeld] = useState<GeneratedTalkResult | null>(null);
  const [costPrompt, setCostPrompt] = useState<CostPrompt | null>(null);
  const [isFillOpen, setIsFillOpen] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [status, setStatus] = useState<{ message: string; url: string } | null>(
    null
  );
  const url = mediaUrl.trim();
  const result = held?.mediaUrl === url ? held : null;
  const message = status?.url === url ? status.message : null;

  function setMessage(next: string | null) {
    setStatus(next ? { message: next, url } : null);
  }
  const isProcessing = result?.status === 'processing';

  function show(next: GeneratedTalkResult) {
    if (hasFillableContent(next)) {
      setIsFillOpen(true);
    } else {
      setMessage(NOTHING_FOUND_MESSAGE);
    }
  }

  async function run(confirmCost: boolean) {
    setMessage(null);
    setIsGenerating(true);

    try {
      const next = await generate({
        mediaUrl: url,
        ...(confirmCost ? { confirmCost } : {}),
      });

      if (next.status === 'needsConfirmation') {
        setCostPrompt(next);
      } else if (next.status === 'failed') {
        setMessage(next.message);
      } else {
        setHeld(next);
        show(next);
      }
    } catch (error) {
      setMessage(reportUnexpectedError(error));
    }

    setIsGenerating(false);
  }

  return {
    canGenerate: hasTalkTranscriptSource(url) && !isGenerating && !isProcessing,
    costPrompt,
    handleConfirmCost: () => {
      setCostPrompt(null);
      run(true);
    },
    handleCostOpenChange: (open: boolean) => {
      if (!open) {
        setCostPrompt(null);
      }
    },
    handleFillOpenChange: setIsFillOpen,
    handleGenerate: () => {
      if (result) {
        setMessage(null);
        show(result);
        return;
      }

      run(false);
    },
    isFillOpen,
    isGenerating,
    isProcessing,
    message,
    prefetchedTranscript: result ? toPrefetchedTranscript(result) : undefined,
    result,
  };
}
