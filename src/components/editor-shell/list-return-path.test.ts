// @vitest-environment happy-dom

import { afterEach, describe, expect, it, vi } from '@/test';

import { resolveListReturnPath, saveListQuery } from './list-return-path';

describe('list return path', () => {
  afterEach(() => {
    sessionStorage.clear();
    vi.restoreAllMocks();
  });

  it('returns the list path with the query the admin left', () => {
    saveListQuery('/manage/talks?cursor=x&status=backlog');

    expect(resolveListReturnPath('talks')).toBe(
      '/manage/talks?cursor=x&status=backlog'
    );
  });

  it('returns the talk sub-list that wrote last', () => {
    saveListQuery('/manage/talks?status=backlog');
    saveListQuery('/manage/talks/studies?study=draft');

    expect(resolveListReturnPath('talks')).toBe(
      '/manage/talks/studies?study=draft'
    );
  });

  it('keeps entities apart', () => {
    saveListQuery('/manage/clips?status=archived');

    expect(resolveListReturnPath('talks')).toBe('/manage/talks');
    expect(resolveListReturnPath('clips')).toBe(
      '/manage/clips?status=archived'
    );
  });

  it('falls back to the bare list path', () => {
    expect(resolveListReturnPath('talks')).toBe('/manage/talks');

    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked');
    });

    expect(resolveListReturnPath('talks')).toBe('/manage/talks');
  });

  it('ignores paths outside the manage lists', () => {
    saveListQuery('/account/favorites?page=2');
    saveListQuery('/manage/talks/new');

    expect(resolveListReturnPath('talks')).toBe('/manage/talks');
  });
});
