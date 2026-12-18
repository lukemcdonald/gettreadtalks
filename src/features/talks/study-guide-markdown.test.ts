import type { HastNode } from './study-guide-markdown';

import { describe, expect, it } from '@/test';

import { rehypePreparePdf } from './study-guide-markdown';

const text = (value: string): HastNode => ({ type: 'text', value });
const element = (
  tagName: string,
  children: HastNode[],
  properties: Record<string, unknown> = {}
): HastNode => ({ children, properties, tagName, type: 'element' });

describe('rehypePreparePdf', () => {
  it('drops blank text between blocks and keeps it inside paragraphs', () => {
    const tree = element('root', [
      element('p', [text('a'), text(' '), text('b')]),
      text('\n'),
      element('ul', []),
    ]);

    rehypePreparePdf()(tree);

    expect(tree.children?.map((child) => child.tagName)).toEqual(['p', 'ul']);
    expect(tree.children?.[0]?.children).toHaveLength(3);
  });

  it('wraps tight list item text in a paragraph before nested lists', () => {
    const nested = element('ul', [element('li', [text('Inner')])]);
    const item = element('li', [
      text('Outer '),
      element('strong', [text('bold')]),
      text('\n'),
      nested,
    ]);
    const tree = element('root', [element('ol', [item], { start: 3 })]);

    rehypePreparePdf()(tree);

    expect(item.children?.map((child) => child.tagName)).toEqual(['p', 'ul']);
    expect(item.children?.[0]?.children).toHaveLength(2);
    expect(item.properties).toMatchObject({ dataDepth: 0, dataMarker: '3.' });
    expect(nested.children?.[0]?.properties).toMatchObject({
      dataDepth: 1,
      dataMarker: '•',
    });
  });

  it('numbers ordered lists from one by default', () => {
    const items = [element('li', [text('A')]), element('li', [text('B')])];

    rehypePreparePdf()(element('root', [element('ol', items)]));

    expect(items.map((item) => item.properties?.dataMarker)).toEqual([
      '1.',
      '2.',
    ]);
  });

  it('keeps spaces between inline elements', () => {
    const emphasis = element('strong', [
      element('em', [text('a')]),
      text(' '),
      element('em', [text('b')]),
    ]);
    const item = element('li', [
      element('strong', [text('Read')]),
      text(' '),
      element('em', [text('Luke 15')]),
      emphasis,
    ]);

    rehypePreparePdf()(element('root', [element('ul', [item])]));

    expect(item.children?.[0]?.children).toHaveLength(4);
    expect(emphasis.children).toHaveLength(3);
  });
});
