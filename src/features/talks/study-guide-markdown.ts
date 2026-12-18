export interface HastNode {
  children?: HastNode[];
  properties?: Record<string, unknown>;
  tagName?: string;
  type: string;
  value?: string;
}

const BLOCK_TAGS = new Set(['h3', 'h4', 'h5', 'h6', 'hr', 'ol', 'p', 'ul']);

const PHRASING_PARENT_TAGS = new Set([
  'a',
  'em',
  'h1',
  'h2',
  'h3',
  'h4',
  'h5',
  'h6',
  'p',
  'strong',
]);

const isBlankText = (node: HastNode) =>
  node.type === 'text' && !node.value?.trim();

const isList = (node: HastNode) =>
  node.tagName === 'ol' || node.tagName === 'ul';

function trimTrailingBlankText(nodes: HastNode[]) {
  while (nodes.length > 0 && isBlankText(nodes.at(-1) as HastNode)) {
    nodes.pop();
  }
}

function wrapLooseText(children: HastNode[]) {
  const wrapped: HastNode[] = [];

  for (const child of children) {
    const last = wrapped.at(-1);

    if (BLOCK_TAGS.has(child.tagName ?? '')) {
      wrapped.push(child);
    } else if (last?.properties?.wrapped) {
      last.children?.push(child);
    } else if (!isBlankText(child)) {
      wrapped.push({
        children: [child],
        properties: { wrapped: true },
        tagName: 'p',
        type: 'element',
      });
    }
  }

  for (const paragraph of wrapped) {
    if (paragraph.properties?.wrapped) {
      trimTrailingBlankText(paragraph.children ?? []);
    }
  }

  return wrapped;
}

function markListItems(list: HastNode, depth: number) {
  const start = Number(list.properties?.start ?? 1);

  for (const [index, item] of (list.children ?? []).entries()) {
    item.properties = {
      ...item.properties,
      dataDepth: depth,
      dataMarker: list.tagName === 'ol' ? `${start + index}.` : '•',
    };
  }
}

/** react-pdf drops strings outside `Text`, so wrap loose list text and drop blank text between blocks. */
function preparePdfTree(node: HastNode, depth = 0) {
  if (!node.children) {
    return;
  }

  if (node.tagName === 'li') {
    node.children = wrapLooseText(node.children);
  } else if (!PHRASING_PARENT_TAGS.has(node.tagName ?? '')) {
    node.children = node.children.filter((child) => !isBlankText(child));
  }

  if (isList(node)) {
    markListItems(node, depth);
  }

  for (const child of node.children) {
    preparePdfTree(child, isList(node) ? depth + 1 : depth);
  }
}

export const rehypePreparePdf = () => (tree: HastNode) => preparePdfTree(tree);
