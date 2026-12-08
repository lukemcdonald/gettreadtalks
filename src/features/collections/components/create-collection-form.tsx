'use client';

import type { CollectionFormData } from '../schemas/collection-form';
import type { Route } from 'next';

import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';

import { EntityEditorForm } from '@/components/editor-shell/entity-editor-form';
import { createCollectionAction } from '@/features/collections/actions/create-collection';
import { buildEntityEditPath } from '@/lib/entities/paths';
import { useEditorSubmit } from '@/lib/forms/use-editor-submit';

import { collectionFormSchema } from '../schemas/collection-form';
import { CollectionFormFields } from './collection-form-fields';

export function CreateCollectionForm() {
  const router = useRouter();
  const form = useForm<CollectionFormData>({
    defaultValues: {
      description: '',
      title: '',
      url: '',
    },
    mode: 'onBlur',
    resolver: zodResolver(collectionFormSchema),
  });

  const { handleSubmit, isPending } = useEditorSubmit({
    form,
    onSuccess: (data) => {
      router.replace(
        buildEntityEditPath('collections', data.collectionId) as Route
      );
    },
    submit: createCollectionAction,
  });

  return (
    <EntityEditorForm
      backLabel="Collections"
      entity="collections"
      error={form.formState.errors.root}
      isDirty={form.formState.isDirty}
      isPending={isPending}
      onSubmit={handleSubmit}
      saveLabel="Create Collection"
      testId="create-collection-editor"
      title="New Collection"
    >
      <CollectionFormFields control={form.control} />
    </EntityEditorForm>
  );
}
