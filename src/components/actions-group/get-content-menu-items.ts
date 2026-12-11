import type { ActionsGroupMenuItem } from './actions-group.types';

export function getContentMenuItems({
  additionalActions = [],
  editUrl,
  onDelete,
  publishToggle,
  viewUrl,
}: {
  additionalActions?: ActionsGroupMenuItem[];
  editUrl?: string;
  onDelete?: () => void;
  publishToggle?: {
    disabled?: boolean;
    label: string;
    onClick: () => void;
  };
  viewUrl?: string;
}): ActionsGroupMenuItem[] {
  const items: ActionsGroupMenuItem[] = [];

  if (viewUrl) {
    items.push({ href: viewUrl, label: 'View' });
  }

  if (editUrl) {
    items.push({ href: editUrl, label: 'Edit' });
  }

  if (publishToggle) {
    items.push(publishToggle);
  }

  items.push(...additionalActions);

  if (onDelete) {
    items.push({
      label: 'Delete',
      onClick: onDelete,
      separator: items.length > 0,
      variant: 'destructive',
    });
  }

  return items;
}
