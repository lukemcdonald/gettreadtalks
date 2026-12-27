import type { Collection, CollectionId } from '@/features/collections/types';
import type { ActionResult } from '@/lib/forms/types';

import { render, screen } from '@/test';

import { CreateCollectionForm } from './create-collection-form';
import { EditCollectionForm } from './edit-collection-form';

const collection = {
  _creationTime: 0,
  _id: 'collections:psalms' as CollectionId,
  slug: 'psalms',
  title: 'Psalms',
} as Collection;

function resolveWith<T>(result: ActionResult<T>) {
  return () => Promise.resolve(result);
}

describe('collection forms', () => {
  it('confirms a new collection and opens its editor', async () => {
    const { click, router, type } = render(
      <CreateCollectionForm
        createCollectionAction={resolveWith({
          data: { collectionId: collection._id },
          success: true,
        })}
      />,
      { pathname: '/manage/collections/new' }
    );

    await type(screen.getByLabelText(/^Title/u), 'Psalms');
    await click(screen.getByTestId('editor-save'));

    expect(await screen.findByText('Collection created')).toBeVisible();
    expect(router.replace).toHaveBeenCalledWith(
      '/manage/collections/collections:psalms'
    );
  });

  it('confirms a saved collection', async () => {
    const { click, type } = render(
      <EditCollectionForm
        collection={collection}
        status="draft"
        updateCollectionAction={resolveWith({
          data: { collectionId: collection._id },
          success: true,
        })}
      />,
      { pathname: '/manage/collections/collections:psalms' }
    );

    await type(screen.getByLabelText(/^Title/u), ' Part 2');
    await click(screen.getByTestId('editor-save'));

    expect(await screen.findByText('Collection updated')).toBeVisible();
  });
});
