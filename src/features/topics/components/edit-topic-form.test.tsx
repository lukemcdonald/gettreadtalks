/// <reference types="vitest/globals" />

import type { TopicId } from '@/features/topics/types';

import { describe, expect, it, render, screen } from '@/test';

import { EditTopicForm } from './edit-topic-form';

const topic = { _id: 'topics:grace' as TopicId, title: 'Grace' };

function renderForm() {
  const calls: unknown[][] = [];

  function updateTopicAction(...args: unknown[]) {
    calls.push(args);
    return Promise.resolve({
      data: { topicId: topic._id },
      success: true as const,
    });
  }

  return {
    ...render(
      <EditTopicForm topic={topic} updateTopicAction={updateTopicAction} />
    ),
    calls,
  };
}

describe('EditTopicForm', () => {
  it('shows Save with no status or Publish, since topics have no status', () => {
    renderForm();

    const sidebar = screen.getByTestId('editor-sidebar');

    expect(screen.getByTestId('editor-save')).toBeInTheDocument();
    expect(sidebar).toContainElement(screen.getByTestId('editor-save'));
    expect(screen.queryByTestId('editor-status')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /publish/iu })).toBeNull();
  });

  it('saves the edited fields for this topic', async () => {
    const { calls, click, type } = renderForm();

    await type(screen.getByLabelText(/^Title/u), ' Abounding');
    await type(screen.getByLabelText(/^Description/u), 'Unearned favor');
    await click(screen.getByTestId('editor-save'));

    expect(await screen.findByText('Topic updated')).toBeVisible();
    expect(calls).toEqual([
      [{ description: 'Unearned favor', title: 'Grace Abounding' }, topic._id],
    ]);
  });
});
