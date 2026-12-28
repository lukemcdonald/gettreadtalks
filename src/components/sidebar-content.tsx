import type { ReactNode } from 'react';

interface SidebarContentProps {
  children: ReactNode;
  title?: string;
}

export function SidebarContent({ children, title }: SidebarContentProps) {
  return (
    <div className="space-y-2">
      {!!title && (
        <p className="text-muted-foreground text-xs font-semibold tracking-wide uppercase">
          {title}
        </p>
      )}
      <div className="flex flex-col gap-4">{children}</div>
    </div>
  );
}
