'use client';

import type { useGenerateTalkFromMediaUrl } from '@/features/talks/components/use-generate-talk-from-media-url';

import { Button, ConfirmDialog } from '@/components/ui';
import { TRANSCRIPT_STILL_PROCESSING_NOTE } from '@/features/talks/components/generate-talk-fill-dialog';
import {
  formatTranscriptFetchCost,
  formatTranscriptGenerateLabel,
} from '@/features/talks/utils';

type GenerateTalk = ReturnType<typeof useGenerateTalkFromMediaUrl>;

const COST_PROMPT_TEXT =
  'This media has no captions, so its transcript must be generated from the audio, which costs credits.';

function formatGenerateStatus(generate: GenerateTalk) {
  if (generate.isGenerating) {
    return 'Reading the video...';
  }

  if (generate.message) {
    return generate.message;
  }

  return generate.isProcessing ? TRANSCRIPT_STILL_PROCESSING_NOTE : null;
}

/** The Generate button, its status line, and the cost prompt for media without captions. */
export function GenerateTalkControls({ generate }: { generate: GenerateTalk }) {
  const cost = generate.costPrompt?.cost;

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button
        data-testid="generate-talk"
        disabled={!generate.canGenerate}
        loading={generate.isGenerating}
        onClick={generate.handleGenerate}
        size="sm"
        type="button"
        variant="outline"
      >
        Generate
      </Button>
      <output
        aria-live="polite"
        className="text-muted-foreground text-sm"
        data-testid="generate-talk-status"
      >
        {formatGenerateStatus(generate)}
      </output>
      <ConfirmDialog
        cancelLabel="Not now"
        confirmLabel={formatTranscriptGenerateLabel(cost)}
        description={
          cost
            ? `${COST_PROMPT_TEXT} ${formatTranscriptFetchCost(cost)}`
            : COST_PROMPT_TEXT
        }
        onConfirm={generate.handleConfirmCost}
        onOpenChange={generate.handleCostOpenChange}
        open={generate.costPrompt !== null}
        title="Generate the transcript from the audio?"
      />
    </div>
  );
}
