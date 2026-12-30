'use client';

import type { TalkId } from '@/features/talks/types';

import { CircleCheckBigIcon } from 'lucide-react';

import { api } from '@/convex/_generated/api';
import { revalidateUserLists } from '@/features/users/actions/revalidate-user-lists';
import { useMutation } from '@/hooks/use-mutation';

import { ListRemoveButton } from './list-remove-button';

interface UnfinishTalkButtonProps {
  onError?: () => void;
  onMutate?: () => void;
  talkId: TalkId;
}

export function UnfinishTalkButton({
  onError,
  onMutate,
  talkId,
}: UnfinishTalkButtonProps) {
  const { isLoading, mutate } = useMutation(api.users.unfinishTalk, {
    onError,
    onSuccess: () => {
      void revalidateUserLists({ refreshPage: true });
    },
  });

  const handleRemove = () => {
    onMutate?.();
    mutate({ talkId });
  };

  return (
    <ListRemoveButton
      icon={<CircleCheckBigIcon />}
      label="Mark as not finished"
      loading={isLoading}
      onRemove={handleRemove}
    />
  );
}
