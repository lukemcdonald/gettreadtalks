import type {
  CreateSpeakerFormData,
  UpdateSpeakerFormData,
} from '../schemas/speaker-form';
import type { Control } from 'react-hook-form';

import {
  CheckboxField,
  PublicPathLink,
  SelectField,
  TextField,
  TextareaField,
} from '@/components/ui';
import { speakerRoles } from '@/convex/model/speakers/validators';

const roleOptions = [
  { label: 'Select a role', value: '' },
  ...speakerRoles.map((role) => ({ label: role, value: role })),
];

interface SpeakerFormFieldsProps {
  control: Control<CreateSpeakerFormData> | Control<UpdateSpeakerFormData>;
  mode?: 'create' | 'edit';
  publicPath?: string;
}

export function SpeakerFormFields({
  control,
  mode = 'create',
  publicPath,
}: SpeakerFormFieldsProps) {
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-4">
        <TextField
          control={control}
          label="First Name"
          name="firstName"
          placeholder="John"
          required
        />

        <TextField
          control={control}
          label="Last Name"
          name="lastName"
          placeholder="Doe"
          required
        />
      </div>

      {mode === 'edit' && (
        <TextField
          control={control as Control<UpdateSpeakerFormData>}
          description={
            publicPath ? <PublicPathLink path={publicPath} /> : undefined
          }
          label="Slug"
          name="slug"
        />
      )}

      <SelectField
        control={control}
        label="Role"
        name="role"
        options={roleOptions}
      />

      <TextField
        control={control}
        label="Ministry"
        name="ministry"
        placeholder="Grace Community Church"
      />

      <TextareaField
        control={control}
        label="Description"
        name="description"
        placeholder="Brief biography..."
        rows={3}
      />

      <TextField
        control={control}
        label="Website URL"
        name="websiteUrl"
        placeholder="https://example.com"
        type="url"
      />

      {mode === 'edit' && (
        <CheckboxField
          control={control as Control<UpdateSpeakerFormData>}
          label="Featured"
          name="featured"
        />
      )}
    </div>
  );
}
