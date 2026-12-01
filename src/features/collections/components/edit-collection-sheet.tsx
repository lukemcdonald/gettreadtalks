'use client';

import type { CollectionFormData } from '../schemas/collection-form';
import type { Collection, CollectionId } from '@/features/collections/types';

import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';

import { FormSheet } from '@/components/ui';
import { updateCollectionAction } from '@/features/collections/actions/update-collection';
import { useFormSheetSubmit } from '@/lib/forms/use-form-sheet-submit';

import { collectionFormSchema } from '../schemas/collection-form';
import { CollectionFormFields } from './collection-form-fields';

interface EditCollectionSheetProps {
  collection: Collection | null;
  onCollectionUpdated: (collectionId: CollectionId) => void;
  onOpenChange: (open: boolean) => void;
  open: boolean;
}

export function EditCollectionSheet({
  collection,
  ...delegated
}: EditCollectionSheetProps) {
  return collection ? (
    <EditCollectionForm {...delegated} collection={collection} />
  ) : null;
}

function EditCollectionForm({
  collection,
  onCollectionUpdated,
  onOpenChange,
  open,
}: Omit<EditCollectionSheetProps, 'collection'> & {
  collection: Collection;
}) {
  const form = useForm<CollectionFormData>({
    mode: 'onBlur',
    resolver: zodResolver(collectionFormSchema),
    values: {
      description: collection.description ?? '',
      slug: collection.slug,
      title: collection.title,
      url: collection.url ?? '',
    },
  });

  const { handleSubmit, isPending } = useFormSheetSubmit({
    form,
    onOpenChange,
    onSuccess: () => onCollectionUpdated(collection._id),
    submit: (data) => updateCollectionAction(data, collection._id),
  });

  return (
    <FormSheet
      error={form.formState.errors.root}
      isPending={isPending}
      onOpenChange={onOpenChange}
      onSubmit={handleSubmit}
      open={open}
      submitLabel="Save Changes"
      title="Edit Collection"
    >
      <CollectionFormFields control={form.control} mode="edit" />
    </FormSheet>
  );
}
