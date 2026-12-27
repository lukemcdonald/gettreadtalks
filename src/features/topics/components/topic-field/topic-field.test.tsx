import type { TopicId, TopicListItem } from '@/features/topics/types';
import type { RenderOptions } from '@/test';

import { useForm } from 'react-hook-form';

import { render, screen } from '@/test';

import { TopicField } from './topic-field';

describe('TopicField', () => {
  const MOCK_TOPICS: TopicListItem[] = [
    {
      _id: 'topics:zion' as TopicId,
      slug: 'zion',
      title: 'Zion',
    },
    {
      _id: 'topics:grace' as TopicId,
      slug: 'grace',
      title: 'Grace',
    },
  ];

  function setup(
    props: {
      description?: string;
      label?: string;
      required?: boolean;
      topics?: TopicListItem[];
    } = {},
    options?: RenderOptions
  ) {
    function TopicFieldForm() {
      const form = useForm<{ topicIds: TopicId[] }>({
        defaultValues: { topicIds: [] },
      });

      return (
        <form>
          <TopicField
            control={form.control}
            name="topicIds"
            topics={MOCK_TOPICS}
            {...props}
          />
        </form>
      );
    }

    return render(<TopicFieldForm />, options);
  }

  it('sorts topics alphabetically in the combobox', async () => {
    const { click } = setup();
    const input = screen.getByPlaceholderText('Search topics...');

    await click(input);

    const items = await screen.findAllByRole('option');

    expect(items.map((item) => item.textContent)).toEqual(['Grace', 'Zion']);
  });

  it('selects a topic and updates the chips', async () => {
    const { click } = setup();

    await click(screen.getByPlaceholderText('Search topics...'));
    await click(await screen.findByRole('option', { name: 'Grace' }));

    expect(screen.getByLabelText('Grace')).toBeInTheDocument();
    expect(
      screen.queryByPlaceholderText('Search topics...')
    ).not.toBeInTheDocument();
  });
});
