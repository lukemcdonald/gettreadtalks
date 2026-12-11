export const PUBLISH_STATUS_OPTIONS = [
  { label: 'Published', value: 'published' },
  { label: 'Draft', value: 'draft' },
] as const;

const PUBLISH_STATUS_VALUES = [
  'all',
  ...PUBLISH_STATUS_OPTIONS.map((option) => option.value),
] as const;

type PublishStatusFilter = (typeof PUBLISH_STATUS_VALUES)[number];
type StudyStatusFilter = (typeof PUBLISH_STATUS_OPTIONS)[number]['value'];

export function parsePublishStatus(status?: string): PublishStatusFilter {
  if (isListed(status, PUBLISH_STATUS_VALUES)) {
    return status;
  }

  return 'published';
}

export function parseStudyStatus(study?: string): StudyStatusFilter {
  if (study === 'draft') {
    return 'draft';
  }

  return 'published';
}

export function hasManageListFilters({
  search,
  status,
}: {
  search?: string;
  status: string;
}) {
  if (search?.trim()) {
    return true;
  }

  return status !== 'all';
}

function isListed<T extends string>(
  status: string | undefined,
  values: readonly T[]
): status is T {
  if (!status) {
    return false;
  }

  return values.includes(status as T);
}
