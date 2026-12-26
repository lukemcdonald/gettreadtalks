import { describe, expect, it, render } from '@/test';

import { JsonLd } from './json-ld';

describe('JsonLd', () => {
  it('escapes data that would close the script tag', () => {
    const data = { name: '</script><img src=x>' };
    render(<JsonLd data={data} />);
    const script = document.querySelector('script');

    expect(script?.innerHTML).not.toContain('<');
    expect(JSON.parse(script?.innerHTML ?? '')).toEqual(data);
  });
});
