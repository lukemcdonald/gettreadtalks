import type { api } from '@/convex/_generated/api';
import type { FunctionReturnType } from 'convex/server';

export type User = FunctionReturnType<typeof api.users.getCurrentUser>;

export type AuthUser = NonNullable<User>;

export type AdminUser = AuthUser & {
  role: 'admin';
};
