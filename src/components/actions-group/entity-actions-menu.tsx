'use client';

import { capitalize } from '@/utils';

import { ActionsGroup } from './actions-group';
import { DeleteBlockedDialog } from './delete-blocked-dialog';
import { DeleteConfirmDialog } from './delete-confirm-dialog';
import { useEntityDeleteConfirm } from './use-entity-delete-confirm';

interface EntityActionsMenuProps<TId> {
  /** Why the entity can't be deleted yet. Leave it out to allow deleting. */
  blockReason?: string;
  entity: 'collection' | 'speaker' | 'topic';
  id: TId;
  name: string;
  onDeleteAction: (id: TId) => Promise<unknown>;
  viewUrl?: string;
}

export function EntityActionsMenu<TId>({
  blockReason,
  entity,
  id,
  name,
  onDeleteAction,
  viewUrl,
}: EntityActionsMenuProps<TId>) {
  const {
    deleteDialogOpen,
    handleDelete,
    isDeleting,
    menuItems,
    setDeleteDialogOpen,
  } = useEntityDeleteConfirm({
    deleteAction: onDeleteAction,
    failureTitle: `Failed to delete ${entity}`,
    id,
    successTitle: `${capitalize(entity)} deleted`,
    viewUrl,
  });

  return (
    <>
      <ActionsGroup disabled={isDeleting} menuItems={menuItems} />

      {blockReason ? (
        <DeleteBlockedDialog
          blockReason={blockReason}
          name={name}
          onOpenChange={setDeleteDialogOpen}
          open={deleteDialogOpen}
        />
      ) : (
        <DeleteConfirmDialog
          isDeleting={isDeleting}
          name={name}
          onDelete={handleDelete}
          onOpenChange={setDeleteDialogOpen}
          open={deleteDialogOpen}
        />
      )}
    </>
  );
}
