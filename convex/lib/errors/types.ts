import type { ErrorCodes } from '../../../src/services/errors/constants';

export type ErrorCode = (typeof ErrorCodes)[keyof typeof ErrorCodes];

export type HttpStatusCode =
  | 400
  | 401
  | 402
  | 403
  | 404
  | 409
  | 422
  | 429
  | 500
  | 501
  | 502
  | 503;

export type SeverityLevel =
  | 'fatal'
  | 'error'
  | 'warning'
  | 'log'
  | 'info'
  | 'debug';

export interface ErrorData {
  errorCode?: ErrorCode;
  field?: string;
  level?: SeverityLevel;
  message?: string;
  resource?: string;
  resourceId?: string;
  statusCode?: HttpStatusCode;
  [key: string]: unknown;
}
