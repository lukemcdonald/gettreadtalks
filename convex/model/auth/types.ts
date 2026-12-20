import type { Doc } from '../../_generated/dataModel';

/**
 * The app-owned user record of the signed-in user.
 */
export type User = Doc<'users'>;

/**
 * Admin user type with guaranteed admin role.
 */
export type AdminUser = User & {
  role: 'admin';
};
