import { SearchInput } from '@/components/ui/search-input';
import { SelectFilter } from '@/components/ui/select-filter';

export interface ManageListSearchParams {
  cursor?: string;
  search?: string;
  status?: string;
}

export function ManageFilters({
  searchPlaceholder,
  statusOptions,
}: {
  searchPlaceholder: string;
  statusOptions?: readonly { label: string; value: string }[];
}) {
  return (
    <div className="flex flex-wrap gap-4">
      {statusOptions ? (
        <SelectFilter
          className="min-w-0 flex-1 basis-0 md:w-48 md:flex-none"
          defaultValue="published"
          label="Status"
          name="status"
          options={[{ label: 'All Statuses', value: 'all' }, ...statusOptions]}
        />
      ) : null}
      <SearchInput
        className="w-full min-w-0 flex-1 basis-full md:basis-0"
        label="Search"
        placeholder={searchPlaceholder}
      />
    </div>
  );
}
