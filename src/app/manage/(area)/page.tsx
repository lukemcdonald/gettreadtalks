import { redirect } from 'next/navigation';

import { ADMIN_LIST_PATHS } from '@/lib/entities/paths';

export default function ManagePage() {
  redirect(ADMIN_LIST_PATHS.talks);
}
