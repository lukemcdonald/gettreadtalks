import type { AdminEntity } from '@/lib/entities/paths';

import { Suspense } from 'react';

import { AdminEditButton } from '@/components/admin-edit-button';
import { MetadataGroup } from '@/components/metadata-group';
import { MetadataSidebarActions } from '@/components/metadata-sidebar';
import { getCurrentUser } from '@/services/auth/server';
import { isAdmin } from '@/services/auth/utils';

interface AdminActionsGroupProps {
  entity: AdminEntity;
  id: string;
}

async function AdminActions({ entity, id }: AdminActionsGroupProps) {
  const user = await getCurrentUser();

  if (!isAdmin(user)) {
    return null;
  }

  return (
    <MetadataGroup label="Actions">
      <MetadataSidebarActions layout="column">
        <div>
          <AdminEditButton entity={entity} id={id} />
        </div>
      </MetadataSidebarActions>
    </MetadataGroup>
  );
}

/** Sidebar Actions group for pages whose only action is the admin Edit button. */
export function AdminActionsGroup({ entity, id }: AdminActionsGroupProps) {
  return (
    <Suspense fallback={null}>
      <AdminActions entity={entity} id={id} />
    </Suspense>
  );
}
