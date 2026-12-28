'use client';

import { ConfirmDialog } from '@/components/ui';
import { capitalize } from '@/utils';

import { ActionsGroup } from './actions-group';
import { DeleteConfirmDialog } from './delete-confirm-dialog';
import { getContentMenuItems } from './get-content-menu-items';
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
  const { deleteDialogOpen, handleDelete, isDeleting, setDeleteDialogOpen } =
    useEntityDeleteConfirm({
      deleteAction: () => onDeleteAction(id),
      failureTitle: `Failed to delete ${entity}`,
      successTitle: `${capitalize(entity)} deleted`,
    });

  return (
    <>
      <ActionsGroup
        disabled={isDeleting}
        menuItems={getContentMenuItems({
          onDelete: () => setDeleteDialogOpen(true),
          viewUrl,
        })}
      />

      {blockReason ? (
        <ConfirmDialog
          cancelLabel="Close"
          description={blockReason}
          onOpenChange={setDeleteDialogOpen}
          open={deleteDialogOpen}
          title={`Cannot delete "${name}"`}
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
