import type { AuthUser } from '@/services/auth/types';

export function buildUser(role: AuthUser['role']): AuthUser {
  return {
    _id: 'user-id' as AuthUser['_id'],
    email: 'user@example.com',
    image: undefined,
    name: 'Test User',
    role,
  };
}
