import type { DataModel } from '../_generated/dataModel';
import type { GenericCtx } from '@convex-dev/better-auth';

import { betterAuth } from 'better-auth';

import { createLegacyAuthOptions } from './options';

/**
 * Static instance kept only so the legacy component typechecks. Do not run
 * `npx auth generate`: these options no longer include the plugins behind
 * `schema.ts`, so it would drop fields the remap still reads.
 */
export const auth = betterAuth(
  createLegacyAuthOptions({} as GenericCtx<DataModel>)
);
