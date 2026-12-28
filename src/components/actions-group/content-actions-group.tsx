'use client';

import type { ContentActionsGroupProps } from './actions-group.types';

import { ActionsGroup } from './actions-group';
import { ContentDeleteDialog } from './content-delete-dialog';
import { useContentActions } from './use-content-actions';

export function ContentActionsGroup({
  additionalActions,
  className,
  content,
  contentType,
  editUrl,
  listUrl,
  onDeleteAction,
  onPublishAction,
  onUnpublishAction,
  primaryAction,
  viewUrl,
}: ContentActionsGroupProps) {
  const {
    deleteDialogOpen,
    handleDelete,
    isDeleting,
    isDisabled,
    menuItems,
    setDeleteDialogOpen,
  } = useContentActions({
    additionalActions,
    content,
    contentType,
    editUrl,
    listUrl,
    onDeleteAction,
    onPublishAction,
    onUnpublishAction,
    viewUrl,
  });

  return (
    <>
      <ActionsGroup
        className={className}
        disabled={isDisabled}
        menuItems={menuItems}
        primaryAction={primaryAction}
      />
      <ContentDeleteDialog
        contentTitle={content.title}
        contentType={contentType}
        isDeleting={isDeleting}
        onDelete={handleDelete}
        onOpenChange={setDeleteDialogOpen}
        open={deleteDialogOpen}
      />
    </>
  );
}
