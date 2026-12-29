import { USER_ERROR_MESSAGE } from '@/services/errors';

import { getActionErrorMessage } from './action-result';

describe('getActionErrorMessage', () => {
  it.each<{
    errors: Record<string, string>;
    expected: string;
    name: string;
  }>([
    {
      errors: { _form: 'Form failed', title: 'Title is required' },
      expected: 'Form failed',
      name: 'the form error first',
    },
    {
      errors: { mediaUrl: 'Media URL is required to publish' },
      expected: 'Media URL is required to publish',
      name: 'a field error when that is all there is',
    },
    { errors: {}, expected: USER_ERROR_MESSAGE, name: 'a general message' },
  ])('shows $name', ({ errors, expected }) => {
    expect(getActionErrorMessage({ errors, success: false })).toBe(expected);
  });
});
