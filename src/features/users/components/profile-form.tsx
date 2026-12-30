'use client';

import { useRouter } from 'next/navigation';
import { useTransition } from 'react';
import { useForm, useWatch } from 'react-hook-form';

import {
  Button,
  Fieldset,
  FormError,
  TextField,
  toastManager,
} from '@/components/ui';
import { updateProfile } from '@/features/users/actions/update-profile';
import { reportUnexpectedError } from '@/services/errors';

interface NameFormValues {
  name: string;
}

interface ProfileFormProps {
  currentName: string;
}

export function ProfileForm({ currentName }: ProfileFormProps) {
  const [isPending, startTransition] = useTransition();
  const router = useRouter();
  const form = useForm<NameFormValues>({
    defaultValues: {
      name: currentName,
    },
  });

  const watchedName = useWatch({ control: form.control, name: 'name' });
  const hasChanged = watchedName.trim() !== currentName;

  function onSubmit(values: NameFormValues) {
    const name = values.name.trim();

    if (!name) {
      form.setError(
        'name',
        { message: 'Name is required', type: 'required' },
        { shouldFocus: true }
      );
      return;
    }

    startTransition(async () => {
      try {
        await updateProfile({ name });
        toastManager.add({
          title: 'Name updated',
          type: 'success',
        });
        router.refresh();
      } catch (error) {
        form.setError('root', {
          message: reportUnexpectedError(error, {
            fingerprint: ['auth', 'updateProfile'],
          }),
        });
      }
    });
  }

  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={form.handleSubmit(onSubmit)}
    >
      <Fieldset disabled={isPending}>
        <FormError error={form.formState.errors.root} />
        <TextField control={form.control} label="Name" name="name" required />
      </Fieldset>
      {hasChanged && (
        <div>
          <Button loading={isPending} size="sm" type="submit">
            Save name
          </Button>
        </div>
      )}
    </form>
  );
}
