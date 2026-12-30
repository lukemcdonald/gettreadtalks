'use client';

import type { ClipId } from '@/features/clips/types';
import type { SpeakerId } from '@/features/speakers/types';
import type { TalkId } from '@/features/talks/types';

import { HeartMinusIcon } from 'lucide-react';

import { api } from '@/convex/_generated/api';
import { revalidateUserLists } from '@/features/users/actions/revalidate-user-lists';
import { useMutation } from '@/hooks/use-mutation';

import { ListRemoveButton } from './list-remove-button';

interface OptimisticCallbacks {
  onError?: () => void;
  onMutate?: () => void;
}

interface UnfavoriteClipButtonProps extends OptimisticCallbacks {
  clipId: ClipId;
}

interface UnfavoriteSpeakerButtonProps extends OptimisticCallbacks {
  speakerId: SpeakerId;
}

interface UnfavoriteTalkButtonProps extends OptimisticCallbacks {
  talkId: TalkId;
}

const revalidateOnSuccess = {
  onSuccess: () => {
    void revalidateUserLists({ refreshPage: true });
  },
};

function UnfavoriteButton({
  loading,
  onRemove,
}: {
  loading: boolean;
  onRemove: () => void;
}) {
  return (
    <ListRemoveButton
      icon={<HeartMinusIcon />}
      label="Remove from favorites"
      loading={loading}
      onRemove={onRemove}
    />
  );
}

export function UnfavoriteClipButton({
  clipId,
  onError,
  onMutate,
}: UnfavoriteClipButtonProps) {
  const { isLoading, mutate } = useMutation(api.users.unfavoriteClip, {
    ...revalidateOnSuccess,
    onError,
  });

  const handleRemove = () => {
    onMutate?.();
    mutate({ clipId });
  };

  return <UnfavoriteButton loading={isLoading} onRemove={handleRemove} />;
}

export function UnfavoriteSpeakerButton({
  onError,
  onMutate,
  speakerId,
}: UnfavoriteSpeakerButtonProps) {
  const { isLoading, mutate } = useMutation(api.users.unfavoriteSpeaker, {
    ...revalidateOnSuccess,
    onError,
  });

  const handleRemove = () => {
    onMutate?.();
    mutate({ speakerId });
  };

  return <UnfavoriteButton loading={isLoading} onRemove={handleRemove} />;
}

export function UnfavoriteTalkButton({
  onError,
  onMutate,
  talkId,
}: UnfavoriteTalkButtonProps) {
  const { isLoading, mutate } = useMutation(api.users.unfavoriteTalk, {
    ...revalidateOnSuccess,
    onError,
  });

  const handleRemove = () => {
    onMutate?.();
    mutate({ talkId });
  };

  return <UnfavoriteButton loading={isLoading} onRemove={handleRemove} />;
}
