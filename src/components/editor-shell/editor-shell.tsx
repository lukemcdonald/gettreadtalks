import type { Route } from 'next';
import type { ReactNode } from 'react';

import { ArrowLeftIcon } from 'lucide-react';

import { Link } from '@/components/ui';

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

interface EditorShellProps {
  /** Status, Save and Publish; a compact bar under the header below `lg`, the top of the sticky sidebar at `lg`. */
  actions: ReactNode;
  backHref: string;
  backLabel: string;
  children: ReactNode;
  saveState?: EditorSaveState;
  /** Extra sidebar content (the talk checklist); stacks under the main column below `lg`. */
  sidebar?: ReactNode;
  status?: ReactNode;
  testId?: string;
  title: string;
}

export function EditorShell({
  actions,
  backHref,
  backLabel,
  children,
  saveState,
  sidebar,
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
          {status}
          {saveState ? (
            <span
              aria-live="polite"
              className="text-muted-foreground text-sm"
              data-state={saveState}
              data-testid="editor-save-state"
            >
              {SAVE_STATE_LABEL[saveState]}
            </span>
          ) : null}
        </div>
      </header>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start lg:gap-8">
        <div className="min-w-0 lg:col-start-1 lg:row-start-1">{children}</div>
        <aside
          aria-label="Status and actions"
          className="contents lg:sticky lg:top-20 lg:col-start-2 lg:row-start-1 lg:flex lg:flex-col lg:gap-4"
        >
          <div
            className="bg-background/95 supports-backdrop-filter:bg-background/80 sticky top-16 z-10 -order-1 flex flex-wrap items-center gap-2 border-y py-2 backdrop-blur lg:static lg:order-none lg:flex-col lg:items-stretch lg:rounded-xl lg:border lg:p-4"
            data-testid="editor-sidebar"
          >
            {actions}
          </div>
          {sidebar ? (
            <div className="order-1 lg:order-none">{sidebar}</div>
          ) : null}
        </aside>
      </div>
    </div>
  );
}
