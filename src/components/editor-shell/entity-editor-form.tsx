'use client';

import type { EditorSaveState } from './editor-shell';
import type { ManageStatus } from '@/components/manage-table';
import type { AdminEntity } from '@/lib/entities/paths';
import type { StatusType } from '@/lib/entities/types';
import type { FormEventHandler, ReactNode } from 'react';
import type { FieldErrors, FieldValues } from 'react-hook-form';

import { ManageStatusBadge } from '@/components/manage-table/manage-status-badge';
import { Button, FormError } from '@/components/ui';

import { EditorShell } from './editor-shell';
import { UnsavedChangesDialog } from './unsaved-changes-dialog';
import { useListReturnPath } from './use-list-return-path';
import { useUnsavedChangesGuard } from './use-unsaved-changes-guard';

interface EntityEditorFormProps {
  actions?: ReactNode;
  backLabel: string;
  children: ReactNode;
  entity: AdminEntity;
  error?: FieldErrors<FieldValues>['root'];
  isDirty: boolean;
  isPending: boolean;
  /** Blocks Save without showing it as saving, such as while the form is locked. */
  isSaveDisabled?: boolean;
  onSubmit: FormEventHandler<HTMLFormElement>;
  saveLabel?: string;
  saveState?: EditorSaveState;
  /** Read-only status badge at the top of the sidebar; omit for types without a status. */
  status?: ManageStatus | StatusType;
  testId: string;
  title: string;
}

export function EntityEditorForm({
  actions,
  backLabel,
  children,
  entity,
  error,
  isDirty,
  isPending,
  isSaveDisabled,
  onSubmit,
  saveLabel = 'Save',
  saveState,
  status,
  testId,
  title,
}: EntityEditorFormProps) {
  const formId = `${testId}-form`;
  const backHref = useListReturnPath(entity);
  const guard = useUnsavedChangesGuard(isDirty);

  return (
    <EditorShell
      actions={
        <>
          {status ? (
            <div data-testid="editor-status">
              <ManageStatusBadge status={status} />
            </div>
          ) : null}
          {actions ?? (
            <Button
              data-testid="editor-save"
              disabled={isSaveDisabled}
              form={formId}
              loading={isPending}
              type="submit"
            >
              {saveLabel}
            </Button>
          )}
        </>
      }
      backHref={backHref}
      backLabel={backLabel}
      saveState={saveState}
      testId={testId}
      title={title}
    >
      <form className="flex flex-col gap-6" id={formId} onSubmit={onSubmit}>
        <FormError error={error} />
        {children}
        {actions ? (
          <button aria-hidden className="sr-only" tabIndex={-1} type="submit" />
        ) : null}
      </form>
      <UnsavedChangesDialog {...guard} />
    </EditorShell>
  );
}
