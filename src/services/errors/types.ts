import type { ErrorCodes } from './constants';
import type { Context as SentryContext, SeverityLevel } from '@sentry/nextjs';

type ErrorCode = (typeof ErrorCodes)[keyof typeof ErrorCodes];

export type ErrorContext = {
  errorCode?: ErrorCode;
  field?: string;
  level?: SeverityLevel;
  resource?: string;
  resourceId?: string;
  statusCode?: number;
} & SentryContext;

export type ErrorWithEventId = Error & {
  __sentryEventId?: string;
};

type FingerprintKind =
  | 'auth'
  | 'config'
  | 'convex'
  | 'error'
  | 'http'
  | 'media'
  | 'mutation'
  | 'network'
  | 'validation';
export type Fingerprint = [FingerprintKind, ...string[]];

export interface ErrorReportOptions {
  context?: ErrorContext;
  fingerprint?: Fingerprint;
  level?: SeverityLevel;
  tags?: Record<string, string>;
}

export interface SentryConfig {
  context: Record<string, unknown>;
  /** Fingerprint pattern for error grouping (undefined = use Sentry defaults) */
  fingerprint?: Fingerprint;
  level: SeverityLevel;
  shouldLog: boolean;
  tags: Record<string, string>;
}
