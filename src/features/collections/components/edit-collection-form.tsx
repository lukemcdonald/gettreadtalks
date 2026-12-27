'use client';

import type { CollectionFormData } from '../schemas/collection-form';
import type { ManageStatus } from '@/components/manage-table';
import type { updateCollectionAction as UpdateCollectionAction } from '@/features/collections/actions/update-collection';
import type { Collection } from '@/features/collections/types';

import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';

import {
  EntityEditorForm,
  getEditorSaveState,
} from '@/components/editor-shell';
import { toastManager } from '@/components/ui';
import { useEditorSubmit } from '@/lib/forms/use-editor-submit';

import { collectionFormSchema } from '../schemas/collection-form';
import { CollectionFormFields } from './collection-form-fields';

interface EditCollectionFormProps {
  collection: Collection;
  /** Published when the collection has a published talk; not editable here. */
  status: ManageStatus;
  updateCollectionAction: typeof UpdateCollectionAction;
}

export function EditCollectionForm({
  collection,
  status,
  updateCollectionAction,
}: EditCollectionFormProps) {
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

  const { handleSubmit, isPending } = useEditorSubmit({
    form,
    onSuccess: () => {
      toastManager.add({ title: 'Collection updated', type: 'success' });
    },
    submit: (data) => updateCollectionAction(data, collection._id),
  });

  return (
    <EntityEditorForm
      backLabel="Collections"
      entity="collections"
      error={form.formState.errors.root}
      isDirty={form.formState.isDirty}
      isPending={isPending}
      onSubmit={handleSubmit}
      saveState={getEditorSaveState({
        isDirty: form.formState.isDirty,
        isPending,
      })}
      status={status}
      testId="collection-editor"
      title={collection.title}
    >
      <CollectionFormFields control={form.control} mode="edit" />
    </EntityEditorForm>
  );
}
