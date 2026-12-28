import type { TopicId } from '@/features/topics/types';

import { render, screen } from '@/test';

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
