import type { DataModel } from '../_generated/dataModel';
import type { GenericCtx } from '@convex-dev/better-auth';

import { betterAuth } from 'better-auth';

import { createLegacyAuthOptions } from './options';

/**
 * Export a static instance for Better Auth schema generation.
 * See https://labs.convex.dev/better-auth/features/local-install
 */
export const auth = betterAuth(
  createLegacyAuthOptions({} as GenericCtx<DataModel>)
);
