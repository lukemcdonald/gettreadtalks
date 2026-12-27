import type { CollectionId } from '@/features/collections/types';

import { redirect } from 'next/navigation';

import { updateCollectionAction } from '@/features/collections/actions/update-collection';
import { EditCollectionForm } from '@/features/collections/components/edit-collection-form';
import { loadCollection } from '@/features/collections/queries/load-collection';
import { loadCollectionBySlug } from '@/features/collections/queries/load-collection-by-slug';
import { ADMIN_LIST_PATHS } from '@/lib/entities/paths';

export async function CollectionEditorContent({
  params,
}: {
  params: Promise<{ collectionId: CollectionId }>;
}) {
  const { collectionId } = await params;
  const collection = await loadCollection(collectionId);

  if (!collection) {
    redirect(ADMIN_LIST_PATHS.collections);
  }

  // The public lookup returns null until the collection has a published talk.
  const publicCollection = await loadCollectionBySlug(collection.slug);

  return (
    <EditCollectionForm
      collection={collection}
      status={publicCollection ? 'published' : 'draft'}
      updateCollectionAction={updateCollectionAction}
    />
  );
}
