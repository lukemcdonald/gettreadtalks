'use client';

import type { ContentActionsGroupProps } from './actions-group.types';

import { useRouter } from 'next/navigation';
import { useState } from 'react';

import { toastManager } from '@/components/ui/primitives/toast';
import { formatErrorMessage } from '@/services/errors';
import { capitalize } from '@/utils';

import { getActionErrorMessage, isFailedActionResult } from './action-result';
import { getContentMenuItems } from './get-content-menu-items';
import { useEntityDeleteConfirm } from './use-entity-delete-confirm';

type ContentActionsStateProps = Pick<
  ContentActionsGroupProps,
  | 'additionalActions'
  | 'content'
  | 'contentType'
  | 'disabled'
  | 'editUrl'
  | 'listUrl'
  | 'onDeleteAction'
  | 'onPublishAction'
  | 'onUnpublishAction'
  | 'viewUrl'
>;

function toastContentAction({
  description,
  error,
  title,
  type,
}: {
  description?: string;
  error?: unknown;
  title: string;
  type: 'error' | 'success';
}) {
  toastManager.add({
    description:
      description ??
      (error === undefined ? undefined : formatErrorMessage(error)),
    title,
    type,
  });
}

function usePublishToggle({
  contentId,
  contentType,
  isPublished,
  onPublishAction,
  onUnpublishAction,
}: {
  contentId: ContentActionsGroupProps['content']['_id'];
  contentType: string;
  isPublished: boolean;
  onPublishAction?: ContentActionsGroupProps['onPublishAction'];
  onUnpublishAction?: ContentActionsGroupProps['onUnpublishAction'];
}) {
  const router = useRouter();
  const [isPending, setIsPending] = useState(false);
  const action = isPublished ? onUnpublishAction : onPublishAction;
  const verb = isPublished ? 'unpublish' : 'publish';

  async function handleToggle() {
    if (!action) {
      return;
    }

    setIsPending(true);

    const failureTitle = `Failed to ${verb} ${contentType}`;

    try {
      const result = await action(contentId);

      if (isFailedActionResult(result)) {
        toastContentAction({
          description: getActionErrorMessage(result),
          title: failureTitle,
          type: 'error',
        });
      } else {
        toastContentAction({
          title: `${capitalize(contentType)} ${verb}ed`,
          type: 'success',
        });
        router.refresh();
      }
    } catch (error: unknown) {
      toastContentAction({
        error,
        title: failureTitle,
        type: 'error',
      });
    }

    setIsPending(false);
  }

  return {
    isPending,
    publishToggle: action
      ? {
          disabled: isPending,
          label: capitalize(verb),
          onClick: handleToggle,
        }
      : undefined,
  };
}

export function useContentActions({
  additionalActions,
  content,
  contentType,
  disabled,
  editUrl,
  listUrl,
  onDeleteAction,
  onPublishAction,
  onUnpublishAction,
  viewUrl,
}: ContentActionsStateProps) {
  const { isPending, publishToggle } = usePublishToggle({
    contentId: content._id,
    contentType,
    isPublished: content.status === 'published',
    onPublishAction,
    onUnpublishAction,
  });
  const { deleteDialogOpen, handleDelete, isDeleting, setDeleteDialogOpen } =
    useEntityDeleteConfirm({
      deleteAction: onDeleteAction,
      failureTitle: `Failed to delete ${contentType}`,
      id: content._id,
      listUrl,
      successTitle: `${capitalize(contentType)} deleted`,
    });

  return {
    deleteDialogOpen,
    handleDelete,
    isDeleting,
    isDisabled: disabled || isPending || isDeleting,
    menuItems: getContentMenuItems({
      additionalActions,
      editUrl,
      onDelete: onDeleteAction ? () => setDeleteDialogOpen(true) : undefined,
      publishToggle,
      viewUrl,
    }),
    setDeleteDialogOpen,
  };
}
