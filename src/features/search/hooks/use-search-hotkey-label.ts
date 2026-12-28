import { useSyncExternalStore } from 'react';

import { formatSearchHotkeyLabel } from '@/features/search/utils';

function subscribeSearchHotkey() {
  return () => {};
}

export function useSearchHotkeyLabel() {
  return useSyncExternalStore(
    subscribeSearchHotkey,
    () => formatSearchHotkeyLabel(navigator.userAgent),
    () => '⌘K'
  );
}
