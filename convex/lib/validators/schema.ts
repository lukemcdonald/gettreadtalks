import type { TableNames } from '../../_generated/dataModel';

import { doc as convexDoc } from 'convex-helpers/validators';
import { v } from 'convex/values';

import schema from '../../schema';

export function doc<T extends TableNames>(tableName: T) {
  const docValidator = convexDoc(schema, tableName);

  return Object.assign(docValidator, {
    nullable: () => v.nullable(docValidator),
  });
}

export function docs<T extends TableNames>(tableName: T) {
  return v.array(convexDoc(schema, tableName));
}
