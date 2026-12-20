import { createApi } from '@convex-dev/better-auth';

import { createLegacyAuthOptions } from './options';
import schema from './schema';

export const {
  consumeOne,
  create,
  deleteMany,
  deleteOne,
  findMany,
  findOne,
  incrementOne,
  updateMany,
  updateOne,
} = createApi(schema, createLegacyAuthOptions);
