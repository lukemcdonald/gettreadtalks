import { createCollectionAction } from '@/features/collections/actions/create-collection';
import { CreateCollectionForm } from '@/features/collections/components/create-collection-form';

export default function NewCollectionPage() {
  return (
    <CreateCollectionForm createCollectionAction={createCollectionAction} />
  );
}
