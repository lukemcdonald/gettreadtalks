'use client';

import type { EditorSaveState } from '@/components/editor-shell';
import type { TalkGenerationStatus } from '@/features/talks/components/talk-generate-status';
import type { ReactNode } from 'react';

import { EditorSaveIndicator } from '@/components/editor-shell';
import {
  BottomDrawer,
  BottomDrawerPanel,
  BottomDrawerPopup,
  DrawerHeader,
  DrawerTitle,
} from '@/components/ui';
import { TalkPipelineDots } from '@/features/talks/components/talk-pipeline-checklist';

interface TalkEditorMobileBarProps {
  actions: ReactNode;
  children: ReactNode;
  needsAttention: boolean;
  onOpenChange: (open: boolean) => void;
  open: boolean;
  saveState: EditorSaveState;
  stages: TalkGenerationStatus | undefined;
}

/**
 * One line below `lg`: the split button acts directly, and the rest of the
 * bar opens the full sidebar in a bottom drawer.
 */
export function TalkEditorMobileBar({
  actions,
  children,
  needsAttention,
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
      <div className="shrink-0">{actions}</div>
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
