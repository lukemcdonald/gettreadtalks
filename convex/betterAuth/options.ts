import type { DataModel } from '../_generated/dataModel';
import type { GenericCtx } from '@convex-dev/better-auth';
import type { BetterAuthOptions } from 'better-auth';

import { createClient } from '@convex-dev/better-auth';

import { components } from '../_generated/api';
import authSchema from './schema';

/**
 * Read-only access to the legacy Better Auth tables, kept until every
 * deployment has moved its users to Convex Auth. No routes, plugins, or
 * email hooks: nobody signs in through Better Auth anymore.
 */
export const legacyAuthComponent = createClient<DataModel, typeof authSchema>(
  components.betterAuth,
  { local: { schema: authSchema } }
);

export const createLegacyAuthOptions = (ctx: GenericCtx<DataModel>) =>
  ({
    database: legacyAuthComponent.adapter(ctx),
    secret: process.env.BETTER_AUTH_SECRET ?? 'analysis-placeholder-secret',
  }) satisfies BetterAuthOptions;
