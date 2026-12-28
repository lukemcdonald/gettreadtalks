import type { EditorSaveState } from '@/components/editor-shell';
import type { StatusType } from '@/convex/lib/types';

export interface ActionsGroupMenuItem {
  description?: string;
  disabled?: boolean;
  hidden?: boolean;
  href?: string;
  label: string;
  onClick?: () => void;
  separator?: boolean;
  variant?: 'default' | 'destructive';
}

interface PrimaryAction {
  label: string;
  loading?: boolean;
  onClick?: () => void;
  /** Exposed as `data-save-state` so tests can wait for a save to finish. */
  saveState?: EditorSaveState;
  testId?: string;
}

export interface ActionsGroupProps {
  className?: string;
  disabled?: boolean;
  menuItems: ActionsGroupMenuItem[];
  primaryAction?: PrimaryAction;
}

type ContentType = 'clip' | 'talk';

export interface ContentActionsGroupProps {
  additionalActions?: ActionsGroupMenuItem[];
  className?: string;
  content: {
    status?: StatusType;
    title?: string;
  };
  contentType: ContentType;
  editUrl?: string;
  listUrl?: string;
  onDeleteAction: () => Promise<unknown>;
  onPublishAction?: () => Promise<unknown>;
  onUnpublishAction?: () => Promise<unknown>;
  primaryAction?: PrimaryAction;
  viewUrl?: string;
}
