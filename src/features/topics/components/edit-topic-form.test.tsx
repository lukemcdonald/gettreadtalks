/// <reference types="vitest/globals" />

import type { TopicId } from '@/features/topics/types';

import { describe, expect, it, render, screen } from '@/test';

import { EditTopicForm } from './edit-topic-form';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn() }),
}));

vi.mock('@/features/topics/actions/update-topic', () => ({
  updateTopicAction: vi.fn(),
}));

describe('EditTopicForm', () => {
  it('shows Save with no status or Publish, since topics have no status', () => {
    render(
      <EditTopicForm
        topic={{ _id: 'topics:grace' as TopicId, title: 'Grace' }}
      />
    );

    const sidebar = screen.getByTestId('editor-sidebar');

    expect(screen.getByTestId('editor-save')).toBeInTheDocument();
    expect(sidebar).toContainElement(screen.getByTestId('editor-save'));
    expect(screen.queryByTestId('editor-publish')).not.toBeInTheDocument();
    expect(screen.queryByTestId('editor-status')).not.toBeInTheDocument();
  });
});
