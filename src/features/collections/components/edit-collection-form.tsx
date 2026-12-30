'use client';

import type { CollectionFormData } from '../schemas/collection-form';
import type { StatusType } from '@/convex/lib/types';
import type { updateCollectionAction as UpdateCollectionAction } from '@/features/collections/actions/update-collection';
import type { Collection } from '@/features/collections/types';

import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';

import { EntityEditorForm } from '@/components/editor-shell';
import { toastManager } from '@/components/ui';
import { buildCollectionPath } from '@/features/collections/utils';
import { useEditorSubmit } from '@/lib/forms/use-editor-submit';

import { updateCollectionSchema } from '../schemas/collection-form';
import { CollectionFormFields } from './collection-form-fields';

interface EditCollectionFormProps {
  collection: Collection;
  /** Published when the collection has a published talk; not editable here. */
  status: StatusType;
  updateCollectionAction: typeof UpdateCollectionAction;
}

export function EditCollectionForm({
  collection,
  status,
  updateCollectionAction,
}: EditCollectionFormProps) {
  const form = useForm<CollectionFormData>({
    mode: 'onBlur',
    resolver: zodResolver(updateCollectionSchema),
    values: {
      description: collection.description ?? '',
      slug: collection.slug,
      title: collection.title,
      url: collection.url ?? '',
    },
  });

  const isDraft = status === 'draft';
  const { handleSubmit, isPending } = useEditorSubmit({
    form,
    onSuccess: () => {
      toastManager.add({ title: 'Collection updated', type: 'success' });
    },
    submit: (data) => updateCollectionAction(data, collection._id),
  });

  return (
    <EntityEditorForm
      entity="collections"
      error={form.formState.errors.root}
      isDirty={form.formState.isDirty}
      isPending={isPending}
      onSubmit={handleSubmit}
      showSaveState
      status={status}
      statusHint={
        isDraft ? 'Goes live with its first published talk.' : undefined
      }
      testId="collection-editor"
      title={collection.title}
    >
      <CollectionFormFields
        control={form.control}
        mode="edit"
        publicPath={isDraft ? undefined : buildCollectionPath(collection)}
      />
    </EntityEditorForm>
  );
}
