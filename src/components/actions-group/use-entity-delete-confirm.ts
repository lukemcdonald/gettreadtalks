'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';

import { toastManager } from '@/components/ui/primitives/toast';
import { formatErrorMessage } from '@/services/errors';

import { getActionErrorMessage, isFailedActionResult } from './action-result';

interface UseEntityDeleteConfirmOptions {
  deleteAction: () => Promise<unknown>;
  failureTitle: string;
  listUrl?: string;
  successTitle: string;
}

export function useEntityDeleteConfirm({
  deleteAction,
  failureTitle,
  listUrl,
  successTitle,
}: UseEntityDeleteConfirmOptions) {
  const router = useRouter();
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  const handleDelete = async () => {
    setIsDeleting(true);

    try {
      const result = await deleteAction();

      if (isFailedActionResult(result)) {
        toastManager.add({
          description: getActionErrorMessage(result),
          title: failureTitle,
          type: 'error',
        });
      } else {
        toastManager.add({ title: successTitle, type: 'success' });
        setDeleteDialogOpen(false);

        if (listUrl) {
          router.push(listUrl);
        } else {
          router.refresh();
        }
      }
    } catch (error: unknown) {
      toastManager.add({
        description: formatErrorMessage(error),
        title: failureTitle,
        type: 'error',
      });
    }

    setIsDeleting(false);
  };

  return {
    deleteDialogOpen,
    handleDelete,
    isDeleting,
    setDeleteDialogOpen,
  };
}
