import type { StatusFilterType } from '@/lib/entities/types';

export const PUBLISH_STATUS_OPTIONS = [
  { label: 'Published', value: 'published' },
  { label: 'Draft', value: 'draft' },
] as const;

export function parsePublishStatus(status?: string): StatusFilterType {
  return status === 'all' || status === 'draft' ? status : 'published';
}

export function hasManageListFilters({
  search,
  status,
}: {
  search?: string;
  status: string;
}) {
  return Boolean(search?.trim()) || status !== 'all';
}
