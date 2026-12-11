import type { StatusType } from '@/lib/entities/types';

export type ManageStatus = 'draft' | 'published';

export function getManageStatus(status?: ManageStatus | StatusType) {
  if (status === 'published') {
    return {
      dotClass: 'bg-emerald-500',
      label: 'Published',
    };
  }

  return {
    dotClass: 'bg-amber-500',
    label: 'Draft',
  };
}
