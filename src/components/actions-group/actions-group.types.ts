import type { EditorSaveState } from '@/components/editor-shell';
import type { StatusType } from '@/convex/lib/types';
import type { ClipId } from '@/features/clips/types';
import type { CollectionId } from '@/features/collections/types';
import type { SpeakerId } from '@/features/speakers/types';
import type { TalkId } from '@/features/talks/types';
import type { TopicId } from '@/features/topics/types';
import type { ReactNode } from 'react';

export interface ActionsGroupMenuItem {
  description?: string;
  disabled?: boolean;
  hidden?: boolean;
  href?: string;
  icon?: ReactNode;
  label: string;
  onClick?: () => void;
  separator?: boolean;
  variant?: 'default' | 'destructive';
}

interface PrimaryAction {
  disabled?: boolean;
  href?: string;
  label: string;
  loading?: boolean;
  onClick?: () => void;
  /** Exposed as `data-save-state` so tests can wait for a save to finish. */
  saveState?: EditorSaveState;
  testId?: string;
  type?: 'button' | 'submit';
  variant?: 'default' | 'outline';
}

export interface ActionsGroupProps {
  className?: string;
  disabled?: boolean;
  menuItems: ActionsGroupMenuItem[];
  primaryAction?: PrimaryAction;
}

type ContentId = TalkId | ClipId | CollectionId | SpeakerId | TopicId;
type ContentType = 'talk' | 'clip' | 'collection' | 'speaker' | 'topic';

export interface ContentActionsGroupProps {
  additionalActions?: ActionsGroupMenuItem[];
  className?: string;
  content: {
    _id: ContentId;
    status?: StatusType;
    title?: string;
  };
  contentType: ContentType;
  disabled?: boolean;
  editUrl?: string;
  listUrl?: string;
  onDeleteAction?: (id: ContentId) => Promise<unknown>;
  onPublishAction?: (id: ContentId) => Promise<unknown>;
  onUnpublishAction?: (id: ContentId) => Promise<unknown>;
  primaryAction?: PrimaryAction;
  viewUrl?: string;
}
