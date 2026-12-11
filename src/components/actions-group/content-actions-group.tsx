'use client';

import type { ContentActionsGroupProps } from './actions-group.types';

import { ActionsGroup } from './actions-group';
import { ContentDeleteDialog } from './content-delete-dialog';
import { useContentActions } from './use-content-actions';

const EMPTY_ADDITIONAL_ACTIONS: ContentActionsGroupProps['additionalActions'] =
  [];

export function ContentActionsGroup({
  additionalActions = EMPTY_ADDITIONAL_ACTIONS,
  className,
  content,
  contentType,
  disabled,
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
    disabled,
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
      {!!onDeleteAction && (
        <ContentDeleteDialog
          contentTitle={content.title}
          contentType={contentType}
          isDeleting={isDeleting}
          onDelete={handleDelete}
          onOpenChange={setDeleteDialogOpen}
          open={deleteDialogOpen}
        />
      )}
    </>
  );
}
