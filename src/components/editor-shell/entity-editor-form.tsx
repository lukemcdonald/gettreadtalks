'use client';

import type { EditorSaveState } from './editor-shell';
import type { ManageStatus } from '@/components/manage-table';
import type { AdminEntity } from '@/lib/entities/paths';
import type { StatusType } from '@/lib/entities/types';
import type { FormEventHandler, ReactNode } from 'react';
import type { FieldErrors, FieldValues } from 'react-hook-form';

import { useSyncExternalStore } from 'react';

import { ManageStatusBadge } from '@/components/manage-table/manage-status-badge';
import { Button, FormError } from '@/components/ui';
import { buildAdminListPath } from '@/lib/entities/paths';

import { EditorShell } from './editor-shell';
import { resolveListReturnPath } from './list-return-path';
import { UnsavedChangesDialog } from './unsaved-changes-dialog';
import { useUnsavedChangesGuard } from './use-unsaved-changes-guard';

function subscribeToNothing() {
  return () => {};
}

interface EntityEditorFormProps {
  backLabel: string;
  children: ReactNode;
  entity: AdminEntity;
  error?: FieldErrors<FieldValues>['root'];
  isDirty: boolean;
  isPending: boolean;
  onSubmit: FormEventHandler<HTMLFormElement>;
  /** Sidebar actions after Save, such as Publish. */
  secondaryActions?: ReactNode;
  saveLabel?: string;
  saveState?: EditorSaveState;
  /** Read-only status badge at the top of the sidebar; omit for types without a status. */
  status?: ManageStatus | StatusType;
  testId: string;
  title: string;
}

/** Editor page for a single-form item: fields in the main column, status and Save in the sidebar. */
export function EntityEditorForm({
  backLabel,
  children,
  entity,
  error,
  isDirty,
  isPending,
  onSubmit,
  saveLabel = 'Save',
  saveState,
  secondaryActions,
  status,
  testId,
  title,
}: EntityEditorFormProps) {
  const formId = `${testId}-form`;
  const backHref = useSyncExternalStore(
    subscribeToNothing,
    () => resolveListReturnPath(entity),
    () => buildAdminListPath(entity)
  );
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
          <Button
            data-testid="editor-save"
            form={formId}
            loading={isPending}
            type="submit"
          >
            {saveLabel}
          </Button>
          {secondaryActions}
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
      </form>
      <UnsavedChangesDialog {...guard} />
    </EditorShell>
  );
}
