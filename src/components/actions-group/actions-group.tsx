'use client';

import type { ActionsGroupProps } from './actions-group.types';

import { ChevronDownIcon, EllipsisIcon } from 'lucide-react';
import { Fragment } from 'react';

import { Button, Group, GroupSeparator } from '@/components/ui';
import { Link } from '@/components/ui/link';
import {
  Menu,
  MenuItem,
  MenuPopup,
  MenuSeparator,
  MenuTrigger,
} from '@/components/ui/primitives/menu';

export function ActionsGroup({
  className,
  disabled,
  menuItems,
  primaryAction,
}: ActionsGroupProps) {
  const visibleItems = menuItems.filter((item) => !item.hidden);
  const hasItems = visibleItems.length > 0;

  if (!(hasItems || primaryAction)) {
    return null;
  }

  return (
    <Group aria-label="Actions group" className={className}>
      {!!primaryAction && (
        <Button
          className="flex-1"
          data-save-state={primaryAction.saveState}
          data-testid={primaryAction.testId}
          disabled={disabled || primaryAction.disabled}
          loading={primaryAction.loading}
          // oxlint-disable-next-line react/jsx-handler-names -- public API exposes onClick
          onClick={primaryAction.onClick}
          render={
            primaryAction.href ? <Link href={primaryAction.href} /> : undefined
          }
          type={primaryAction.type}
          variant={primaryAction.variant}
        >
          {primaryAction.label}
        </Button>
      )}

      {!!hasItems && !!primaryAction && (
        <GroupSeparator
          className={
            primaryAction.variant === 'outline' ? undefined : 'bg-primary/72'
          }
        />
      )}

      {!!hasItems && (
        <Menu>
          <MenuTrigger
            render={
              <Button
                aria-label="More actions"
                disabled={disabled || primaryAction?.loading}
                size={primaryAction ? 'icon' : 'icon-sm'}
                variant={primaryAction ? primaryAction.variant : 'ghost'}
              />
            }
          >
            {primaryAction ? (
              <ChevronDownIcon className="size-4" />
            ) : (
              <EllipsisIcon className="size-4" />
            )}
          </MenuTrigger>
          <MenuPopup align="end">
            {visibleItems.map((item) => (
              <Fragment key={item.label}>
                {!!item.separator && <MenuSeparator />}
                <MenuItem
                  className="w-full"
                  disabled={item.disabled}
                  nativeButton={!item.href}
                  // oxlint-disable-next-line react/jsx-handler-names -- public API exposes onClick
                  onClick={item.onClick}
                  render={
                    item.href ? (
                      <Link href={item.href} />
                    ) : (
                      // oxlint-disable-next-line jsx-a11y/control-has-associated-label -- MenuItem renders the label and description inside this button
                      <button type="button" />
                    )
                  }
                  variant={item.variant}
                >
                  {item.icon}
                  {item.description ? (
                    <span className="flex flex-col">
                      {item.label}
                      <span className="text-muted-foreground text-xs">
                        {item.description}
                      </span>
                    </span>
                  ) : (
                    item.label
                  )}
                </MenuItem>
              </Fragment>
            ))}
          </MenuPopup>
        </Menu>
      )}
    </Group>
  );
}
