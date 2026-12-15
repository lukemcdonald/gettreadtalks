import { describe, expect, it } from '@/test';

import { parsePublishStatus } from './manage-status';

describe('parsePublishStatus', () => {
  it('defaults missing and unknown values to published', () => {
    expect(parsePublishStatus()).toBe('published');
    expect(parsePublishStatus('archived')).toBe('published');
  });

  it('keeps draft and all', () => {
    expect(parsePublishStatus('draft')).toBe('draft');
    expect(parsePublishStatus('all')).toBe('all');
  });
});
