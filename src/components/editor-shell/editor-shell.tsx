import type { StatusType } from '@/lib/entities/types';
import type { Route } from 'next';
import type { ComponentProps, ReactNode } from 'react';

import { ArrowLeftIcon } from 'lucide-react';

import { ManageStatusBadge } from '@/components/manage-table/manage-status-badge';
import { Link } from '@/components/ui';
import { cn } from '@/utils';

export type EditorSaveState = 'dirty' | 'saved' | 'saving';

const SAVE_STATE_LABEL = {
  dirty: 'Unsaved changes',
  saved: 'Saved',
  saving: 'Saving...',
} as const satisfies Record<EditorSaveState, string>;

export function getEditorSaveState({
  isDirty,
  isPending,
}: {
  isDirty: boolean;
  isPending: boolean;
}): EditorSaveState {
  if (isPending) {
    return 'saving';
  }

  return isDirty ? 'dirty' : 'saved';
}

export function EditorSaveIndicator({
  className,
  saveState,
  ...delegated
}: ComponentProps<'span'> & { saveState: EditorSaveState }) {
  return (
    <span
      aria-live="polite"
      className={cn('text-muted-foreground text-sm', className)}
      data-state={saveState}
      data-testid="editor-save-state"
      {...delegated}
    >
      {SAVE_STATE_LABEL[saveState]}
    </span>
  );
}

interface EditorShellProps {
  /** A compact bar under the header below `lg` (unless `mobileBar` is set), the top of the sticky sidebar at `lg`. */
  actions: ReactNode;
  backHref: string;
  backLabel: string;
  children: ReactNode;
  /** Replaces the actions bar below `lg` with a sticky one-line bar. */
  mobileBar?: ReactNode;
  saveState?: EditorSaveState;
  /** A Draft or Published badge beside the title. */
  status?: StatusType;
  testId?: string;
  title: string;
}

export function EditorShell({
  actions,
  backHref,
  backLabel,
  children,
  mobileBar,
  saveState,
  status,
  testId,
  title,
}: EditorShellProps) {
  return (
    <div className="flex flex-col gap-6" data-testid={testId}>
      <header className="flex flex-col gap-2">
        <Link
          className="text-muted-foreground hover:text-foreground inline-flex w-fit items-center gap-1 text-sm"
          data-testid="editor-back"
          href={backHref as Route}
        >
          <ArrowLeftIcon aria-hidden className="size-4" />
          {backLabel}
        </Link>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <h1 className="min-w-0 text-2xl tracking-tight">{title}</h1>
          {status ? <ManageStatusBadge status={status} /> : null}
          {saveState ? <EditorSaveIndicator saveState={saveState} /> : null}
        </div>
      </header>
      {mobileBar ? (
        <div className="bg-background/95 supports-backdrop-filter:bg-background/80 sticky top-16 z-10 -mt-4 border-y py-2 backdrop-blur lg:hidden">
          {mobileBar}
        </div>
      ) : null}
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start lg:gap-8">
        <div className="min-w-0 lg:col-start-1 lg:row-start-1">{children}</div>
        <aside
          aria-label="Status and actions"
          className={cn(
            'lg:sticky lg:top-20 lg:col-start-2 lg:row-start-1 lg:flex lg:flex-col lg:gap-4',
            mobileBar ? 'hidden' : 'contents'
          )}
        >
          <div
            className="bg-background/95 supports-backdrop-filter:bg-background/80 sticky top-16 z-10 -order-1 flex flex-wrap items-center gap-2 border-y py-2 backdrop-blur lg:static lg:order-none lg:flex-col lg:items-stretch lg:rounded-xl lg:border lg:p-4"
            data-testid="editor-sidebar"
          >
            {actions}
          </div>
        </aside>
      </div>
    </div>
  );
}
