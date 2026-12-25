import { describe, expect, it, render, screen } from '@/test';

import { CopyLine } from './copy-line';

describe('CopyLine', () => {
  it('copies its text rather than its label and announces it', async () => {
    const text = 'Find a clip about joy.';
    const { click } = render(<CopyLine text={text}>“{text}”</CopyLine>);

    expect(screen.getByRole('status')).toBeEmptyDOMElement();

    await click(screen.getByRole('button'));

    expect(await navigator.clipboard.readText()).toBe(text);
    expect(screen.getByRole('status')).not.toBeEmptyDOMElement();
  });
});
