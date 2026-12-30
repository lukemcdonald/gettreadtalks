import type { CollectionFormData } from '../schemas/collection-form';
import type { Control } from 'react-hook-form';

import { PublicPathLink, TextField, TextareaField } from '@/components/ui';

interface CollectionFormFieldsProps {
  control: Control<CollectionFormData>;
  mode?: 'create' | 'edit';
  publicPath?: string;
}

export function CollectionFormFields({
  control,
  mode = 'create',
  publicPath,
}: CollectionFormFieldsProps) {
  return (
    <div className="space-y-4">
      <TextField
        control={control}
        label="Title"
        name="title"
        placeholder="Romans Series"
        required
      />

      {mode === 'edit' && (
        <TextField
          control={control}
          description={
            publicPath ? <PublicPathLink path={publicPath} /> : undefined
          }
          label="Slug"
          name="slug"
        />
      )}

      <TextareaField
        control={control}
        label="Description"
        name="description"
        placeholder="A verse-by-verse study through the book of Romans..."
        rows={3}
      />

      <TextField
        control={control}
        description="Link to the collection's page on the speaker's site"
        label="URL"
        name="url"
        placeholder="https://example.com/series/romans"
        type="url"
      />
    </div>
  );
}
