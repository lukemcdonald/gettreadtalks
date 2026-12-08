import { describe, expect, it } from '@/test';

import {
  buildEntityEditPath,
  buildEntityNewPath,
  buildPathQuery,
  getLoginRedirect,
} from './paths';

describe('buildPathQuery', () => {
  it('returns an empty string when there is nothing to serialize', () => {
    expect(buildPathQuery()).toBe('');
    expect(buildPathQuery({})).toBe('');
    expect(buildPathQuery({ featured: undefined })).toBe('');
  });

  it('serializes defined values with sorted keys', () => {
    expect(buildPathQuery({ featured: true })).toBe('?featured=true');
    expect(buildPathQuery({ featured: true, sort: 'featured' })).toBe(
      '?featured=true&sort=featured'
    );
  });
});

describe('buildEntityEditPath', () => {
  it('builds the editor url under manage', () => {
    expect(buildEntityEditPath('talks', 'talk123')).toBe(
      '/manage/talks/talk123'
    );
  });

  it('prefills archived status', () => {
    expect(
      buildEntityEditPath('talks', 'talk123', { status: 'archived' })
    ).toBe('/manage/talks/talk123?status=archived');
  });
});

describe('buildEntityNewPath', () => {
  it('builds the create url under manage', () => {
    expect(buildEntityNewPath('clips')).toBe('/manage/clips/new');
  });
});

describe('getLoginRedirect', () => {
  it('keeps nested query params on the original url', () => {
    expect(getLoginRedirect('/talks/edit/talk123?status=archived')).toBe(
      '/login?redirect=%2Ftalks%2Fedit%2Ftalk123%3Fstatus%3Darchived'
    );
  });
});
