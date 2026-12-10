'use client';

import type { SpeakerId, SpeakerListItem } from '@/features/speakers/types';
import type { GeneratedTalkResult } from '@/features/talks/components/use-generate-talk-from-media-url';
import type { ReactNode } from 'react';

import { useState } from 'react';

import { Checkbox, ConfirmDialog } from '@/components/ui';
import { getSpeakerMatch, getSpeakerName } from '@/features/speakers/utils';

export const TRANSCRIPT_STILL_PROCESSING_NOTE =
  'The transcript is still being made from the audio. It will be attached when you create the talk.';

interface FillValues {
  speakerId?: SpeakerId;
  title?: string;
}

function FillRow({
  checked,
  current,
  disabled,
  label,
  onCheckedChange,
  offered,
  testId,
}: {
  checked: boolean;
  current: string;
  disabled?: boolean;
  label: string;
  offered: ReactNode;
  onCheckedChange: (checked: boolean) => void;
  testId: string;
}) {
  return (
    <label className="flex items-start gap-3 py-2" data-testid={testId}>
      <Checkbox
        checked={checked}
        className="mt-0.5"
        disabled={disabled}
        onCheckedChange={onCheckedChange}
      />
      <span className="flex flex-col gap-0.5 text-sm">
        <span className="font-medium">{label}</span>
        <span className="text-muted-foreground">
          Current: {current || 'empty'}
        </span>
        <span>{offered}</span>
      </span>
    </label>
  );
}

/** The title and the single matching speaker the video offers; an unmatched name is only a hint. */
function getFillOffer(
  result: GeneratedTalkResult,
  speakers: SpeakerListItem[]
) {
  if (result.status !== 'success') {
    return { match: null, title: undefined };
  }

  return {
    match: getSpeakerMatch(speakers, result.speakerName),
    title: result.title,
  };
}

function formatSpeakerOffer(match: {
  name: string;
  speaker?: SpeakerListItem;
}) {
  return match.speaker
    ? `From the video: ${getSpeakerName(match.speaker)}`
    : `Found: ${match.name}. Pick or create the speaker yourself.`;
}

/** Lists what the video offers; fields the admin already filled start unticked. */
export function GenerateTalkFillDialog({
  current,
  onFill,
  onOpenChange,
  open,
  result,
  speakers,
}: {
  current: { speakerId?: string; title: string };
  onFill: (values: FillValues) => void;
  onOpenChange: (open: boolean) => void;
  open: boolean;
  result: GeneratedTalkResult;
  speakers: SpeakerListItem[];
}) {
  const offer = getFillOffer(result, speakers);
  const matchedSpeaker = offer.match?.speaker;
  const currentSpeaker = speakers.find(
    (speaker) => speaker._id === current.speakerId
  );
  const [ticked, setTicked] = useState({
    speaker: Boolean(matchedSpeaker) && !current.speakerId,
    title: Boolean(offer.title) && !current.title.trim(),
  });
  const canFill = Boolean(offer.title || matchedSpeaker);

  function handleFill() {
    onFill({
      speakerId: ticked.speaker ? matchedSpeaker?._id : undefined,
      title: ticked.title ? offer.title : undefined,
    });
  }

  return (
    <ConfirmDialog
      cancelLabel={canFill ? 'Cancel' : 'Close'}
      confirmDisabled={!(ticked.speaker || ticked.title)}
      confirmLabel="Fill selected"
      description={
        canFill
          ? 'Choose which fields to fill from the video. You can still edit them after.'
          : 'Nothing found in the video can fill these fields.'
      }
      onConfirm={canFill ? handleFill : undefined}
      onOpenChange={onOpenChange}
      open={open}
      title="Fill from the video"
    >
      <div className="flex flex-col divide-y">
        {offer.title ? (
          <FillRow
            checked={ticked.title}
            current={current.title.trim()}
            label="Title"
            offered={`From the video: ${offer.title}`}
            onCheckedChange={(checked) => {
              setTicked({ ...ticked, title: checked });
            }}
            testId="fill-title"
          />
        ) : null}
        {offer.match ? (
          <FillRow
            checked={ticked.speaker}
            current={getSpeakerName(currentSpeaker)}
            disabled={!matchedSpeaker}
            label="Speaker"
            offered={formatSpeakerOffer(offer.match)}
            onCheckedChange={(checked) => {
              setTicked({ ...ticked, speaker: checked });
            }}
            testId="fill-speaker"
          />
        ) : null}
        {result.status === 'processing' ? (
          <p
            className="text-muted-foreground py-2 text-sm"
            data-testid="fill-processing-note"
          >
            {TRANSCRIPT_STILL_PROCESSING_NOTE}
          </p>
        ) : null}
      </div>
    </ConfirmDialog>
  );
}
