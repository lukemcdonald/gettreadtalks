'use client';

import type { api } from '@/convex/_generated/api';
import type { SpeakerListItem } from '@/features/speakers/types';
import type { TalkFormData } from '@/features/talks/schemas/talk-form';
import type { TalkId } from '@/features/talks/types';
import type { FunctionArgs, FunctionReturnType } from 'convex/server';
import type { Control } from 'react-hook-form';

import { TriangleAlertIcon } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useWatch } from 'react-hook-form';

import { Alert, AlertTitle, Link } from '@/components/ui';
import { resolveTalkPublicPath } from '@/features/talks/components/talk-editor-utils';
import { hasTalkTranscriptSource } from '@/features/talks/utils';
import { buildEntityEditPath } from '@/lib/entities/paths';
import { reportUnexpectedError } from '@/services/errors';

type FetchRepeatTalkReference = typeof api.talks.fetchRepeatTalk;
type RepeatTalk = FunctionReturnType<FetchRepeatTalkReference>;

export type FetchRepeatTalk = (
  args: FunctionArgs<FetchRepeatTalkReference>
) => Promise<RepeatTalk>;

const CHECK_DELAY_MS = 500;

export interface RepeatTalkWarningProps {
  control: Control<TalkFormData>;
  /** Leave out to pause the check and hide the warning. */
  fetchRepeatTalk?: FetchRepeatTalk;
  speakers: SpeakerListItem[];
  /** The talk being edited, which is never its own repeat. */
  talkId?: TalkId;
}

export function RepeatTalkWarning({
  control,
  fetchRepeatTalk,
  speakers,
  talkId,
}: RepeatTalkWarningProps) {
  const mediaUrl = useWatch({ control, name: 'mediaUrl' }).trim();
  const [answer, setAnswer] = useState<{
    mediaUrl: string;
    talk: RepeatTalk;
  } | null>(null);

  useEffect(() => {
    if (!(fetchRepeatTalk && hasTalkTranscriptSource(mediaUrl))) {
      return;
    }

    let isCurrent = true;
    const timeout = setTimeout(async () => {
      try {
        const talk = await fetchRepeatTalk({ mediaUrl, talkId });

        if (isCurrent) {
          setAnswer({ mediaUrl, talk });
        }
      } catch (error) {
        reportUnexpectedError(error);
      }
    }, CHECK_DELAY_MS);

    return () => {
      isCurrent = false;
      clearTimeout(timeout);
    };
  }, [fetchRepeatTalk, mediaUrl, talkId]);

  const repeatTalk =
    fetchRepeatTalk && answer?.mediaUrl === mediaUrl ? answer.talk : null;

  return (
    // Always mounted, so screen readers announce a warning that arrives later.
    <output className="block empty:hidden">
      {repeatTalk ? (
        <Alert data-testid="repeat-talk-warning" role="none" variant="warning">
          <TriangleAlertIcon aria-hidden />
          <AlertTitle>
            Already used by{' '}
            <Link
              className="underline underline-offset-4"
              href={
                resolveTalkPublicPath(repeatTalk, speakers) ??
                buildEntityEditPath('talks', repeatTalk._id)
              }
              prefetch={false}
              target="_blank"
            >
              {repeatTalk.title || 'Untitled talk'}
            </Link>
          </AlertTitle>
        </Alert>
      ) : null}
    </output>
  );
}
