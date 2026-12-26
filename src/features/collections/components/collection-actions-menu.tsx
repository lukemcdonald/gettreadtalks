'use client';

import type { Collection, CollectionId } from '@/features/collections/types';

import { EntityActionsMenu } from '@/components/actions-group';
import { deleteCollectionAction } from '@/features/collections/actions/delete-collection';
import { pluralize } from '@/utils';

interface CollectionActionsMenuProps {
  collection: Pick<Collection, '_id' | 'slug' | 'title'>;
  talkCount: number;
  viewUrl?: string;
}

export function CollectionActionsMenu({
  collection,
  talkCount,
  viewUrl,
}: CollectionActionsMenuProps) {
  return (
    <EntityActionsMenu
      blockReason={
        talkCount > 0
          ? `This collection has ${talkCount} ${pluralize(talkCount, 'talk', 'talks')}. Remove all talks before deleting.`
          : undefined
      }
      entity="collection"
      id={collection._id as CollectionId}
      name={collection.title}
      onDeleteAction={deleteCollectionAction}
      viewUrl={viewUrl}
    />
  );
}
