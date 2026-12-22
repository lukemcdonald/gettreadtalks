import type { Doc } from '../../_generated/dataModel';

export type User = Doc<'users'>;

/**
 * Admin user type with guaranteed admin role.
 */
export type AdminUser = User & {
  role: 'admin';
};
