'use client';

import type { EditorSaveState } from '@/components/editor-shell';
import type { TalkMainAction } from '@/features/talks/components/talk-editor-utils';
import type { TalkGenerationStatus } from '@/features/talks/components/talk-generate-status';
import type { ReactNode } from 'react';

import { EditorSaveIndicator } from '@/components/editor-shell';
import {
  BottomDrawer,
  BottomDrawerPanel,
  BottomDrawerPopup,
  Button,
  DrawerHeader,
  DrawerTitle,
} from '@/components/ui';
import { TALK_MAIN_ACTION_LABEL } from '@/features/talks/components/talk-editor-sidebar';
import { TalkPipelineDots } from '@/features/talks/components/talk-pipeline-checklist';

interface TalkEditorMobileBarProps {
  /** The full sidebar box, shown in the drawer. */
  children: ReactNode;
  isMainActionDisabled: boolean;
  isMainActionPending: boolean;
  mainAction: TalkMainAction;
  needsAttention: boolean;
  onMainAction: () => void;
  onOpenChange: (open: boolean) => void;
  open: boolean;
  saveState: EditorSaveState;
  stages: TalkGenerationStatus | undefined;
}

/**
 * One line below `lg`: the main button acts directly, and the rest of the
 * bar opens the full status box in a bottom drawer.
 */
export function TalkEditorMobileBar({
  children,
  isMainActionDisabled,
  isMainActionPending,
  mainAction,
  needsAttention,
  onMainAction,
  onOpenChange,
  open,
  saveState,
  stages,
}: TalkEditorMobileBarProps) {
  return (
    <div className="flex items-center gap-2">
      <button
        aria-label={
          needsAttention
            ? 'Show status and progress. Needs attention'
            : 'Show status and progress'
        }
        className="hover:bg-accent focus-visible:ring-ring -mx-2 flex min-w-0 flex-1 items-center gap-3 rounded-md px-2 py-1.5 text-left outline-none focus-visible:ring-2"
        data-testid="editor-bar-trigger"
        onClick={() => {
          onOpenChange(true);
        }}
        type="button"
      >
        <EditorSaveIndicator
          className="min-w-0 truncate"
          data-testid="editor-bar-save-state"
          saveState={saveState}
        />
        {stages ? <TalkPipelineDots stages={stages} /> : null}
        {needsAttention ? (
          <span
            className="size-2 shrink-0 rounded-full bg-amber-500"
            data-testid="editor-bar-attention"
          />
        ) : null}
      </button>
      <Button
        data-testid="editor-bar-action"
        disabled={isMainActionDisabled}
        loading={isMainActionPending}
        onClick={onMainAction}
        size="sm"
        type="button"
      >
        {TALK_MAIN_ACTION_LABEL[mainAction]}
      </Button>
      <BottomDrawer onOpenChange={onOpenChange} open={open}>
        <BottomDrawerPopup>
          <DrawerHeader>
            <DrawerTitle>Status and progress</DrawerTitle>
          </DrawerHeader>
          <BottomDrawerPanel>
            <div className="pb-2">{children}</div>
          </BottomDrawerPanel>
        </BottomDrawerPopup>
      </BottomDrawer>
    </div>
  );
}
