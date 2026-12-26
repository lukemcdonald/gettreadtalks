import type { Doc } from '../../_generated/dataModel';

export type User = Doc<'users'>;

export type AdminUser = User & {
  role: 'admin';
};
