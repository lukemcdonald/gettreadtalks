'use client';

import type { StatusType } from '@/convex/lib/types';
import type { AdminEntity } from '@/lib/entities/paths';
import type { FormEventHandler, ReactNode } from 'react';
import type { FieldErrors, FieldValues } from 'react-hook-form';

import { ManageStatusBadge } from '@/components/manage-table/manage-status-badge';
import { Button, FormError } from '@/components/ui';
import { capitalize } from '@/utils';

import { EditorShell, getEditorSaveState } from './editor-shell';
import { UnsavedChangesDialog } from './unsaved-changes-dialog';
import { useListReturnPath } from './use-list-return-path';
import { useUnsavedChangesGuard } from './use-unsaved-changes-guard';

interface EntityEditorFormProps {
  actions?: ReactNode;
  children: ReactNode;
  entity: AdminEntity;
  error?: FieldErrors<FieldValues>['root'];
  isDirty: boolean;
  isPending: boolean;
  onSubmit: FormEventHandler<HTMLFormElement>;
  saveLabel?: string;
  showSaveState?: boolean;
  /** Read-only status badge at the top of the sidebar; omit for types without a status. */
  status?: StatusType;
  /** Muted line under the badge, e.g. what makes a derived status change. */
  statusHint?: string;
  testId: string;
  title: string;
}

export function EntityEditorForm({
  actions,
  children,
  entity,
  error,
  isDirty,
  isPending,
  onSubmit,
  saveLabel = 'Save',
  showSaveState = false,
  status,
  statusHint,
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
            <div className="flex flex-col gap-1.5" data-testid="editor-status">
              <ManageStatusBadge status={status} />
              {statusHint ? (
                <p className="text-muted-foreground text-xs">{statusHint}</p>
              ) : null}
            </div>
          ) : null}
          {actions ?? (
            <Button
              data-testid="editor-save"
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
      backLabel={capitalize(entity)}
      saveState={
        showSaveState ? getEditorSaveState({ isDirty, isPending }) : undefined
      }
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
