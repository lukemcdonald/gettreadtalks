import { waitFor } from '@testing-library/react';
import { useForm } from 'react-hook-form';

import { act, renderHook } from '@/test';

import { useEditorSubmit } from './use-editor-submit';

interface Values {
  title: string;
}

function setup(submit: (values: Values) => Promise<unknown>) {
  return renderHook(() => {
    const form = useForm<Values>({ defaultValues: { title: 'Old' } });
    const editor = useEditorSubmit({
      form,
      submit: submit as never,
    });
    // Subscribe to the form state read by the assertions.
    const { errors, isDirty } = form.formState;

    return { editor, errors, form, isDirty };
  });
}

describe('useEditorSubmit', () => {
  it('maps a failed result onto the form and keeps it dirty', async () => {
    const { result } = setup(() =>
      Promise.resolve({
        errors: { _form: 'Could not save', title: 'Too short' },
        success: false,
      })
    );

    act(() => {
      result.current.form.setValue('title', 'N', { shouldDirty: true });
    });

    let saved: boolean | undefined;

    await act(async () => {
      saved = await result.current.editor.submitValues({ title: 'N' });
    });

    expect(saved).toBe(false);
    expect(result.current.errors.title?.message).toBe('Too short');
    expect(result.current.errors.root?.message).toBe('Could not save');
    expect(result.current.isDirty).toBe(true);
  });

  it('shows a plain error and keeps the edit when the request fails', async () => {
    const { result } = setup(() => Promise.reject(new Error('Network down')));

    act(() => {
      result.current.form.setValue('title', 'New', { shouldDirty: true });
    });

    let saved: boolean | undefined;

    await act(async () => {
      saved = await result.current.editor.submitValues({ title: 'New' });
    });

    expect(saved).toBe(false);
    expect(result.current.errors.root?.message).toBe(
      'Something went wrong. Please try again.'
    );
    expect(result.current.editor.isPending).toBe(false);
    expect(result.current.isDirty).toBe(true);
  });

  it('resets dirty state to the saved values on success', async () => {
    const onSuccess = vi.fn();
    const { result } = renderHook(() => {
      const form = useForm<Values>({ defaultValues: { title: 'Old' } });
      const editor = useEditorSubmit({
        form,
        onSuccess,
        submit: () => Promise.resolve({ data: { id: '1' }, success: true }),
      });
      const { isDirty } = form.formState;

      return { editor, form, isDirty };
    });

    act(() => {
      result.current.form.setValue('title', 'New', { shouldDirty: true });
    });

    await act(async () => {
      await result.current.editor.submitValues({ title: 'New' });
    });

    await waitFor(() => {
      expect(result.current.isDirty).toBe(false);
    });
    expect(result.current.form.getValues('title')).toBe('New');
    expect(onSuccess).toHaveBeenCalledWith({ id: '1' }, { title: 'New' });
  });

  it('keeps an edit made while the save was pending as unsaved', async () => {
    let finishSave: (value: unknown) => void = () => {};
    const { result } = setup(
      () =>
        // oxlint-disable-next-line promise/avoid-new -- resolved by the test after an in-flight edit
        new Promise((resolve) => {
          finishSave = resolve;
        })
    );

    act(() => {
      result.current.form.setValue('title', 'New', { shouldDirty: true });
    });

    let saving: Promise<boolean> | undefined;

    act(() => {
      saving = result.current.editor.submitValues({ title: 'New' });
    });
    act(() => {
      result.current.form.setValue('title', 'Newer', { shouldDirty: true });
    });
    await act(async () => {
      finishSave({ data: { id: '1' }, success: true });
      await saving;
    });

    expect(result.current.form.getValues('title')).toBe('Newer');
    expect(result.current.form.formState.defaultValues?.title).toBe('New');
    expect(result.current.isDirty).toBe(true);
  });
});
