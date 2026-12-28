import type { SearchHit } from '@/features/search/types';

export type HeaderSearchAction =
  | { didNavigate?: boolean; type: 'close' }
  | { type: 'open' }
  | { type: 'toggle' }
  | {
      hasQuery: boolean;
      hits: SearchHit[];
      isPending: boolean;
      nextValue: string;
      type: 'changeValue';
    };

interface HeaderSearchState {
  open: boolean;
  previousHits: SearchHit[] | null;
  value: string;
}

export const INITIAL_HEADER_SEARCH_STATE: HeaderSearchState = {
  open: false,
  previousHits: null,
  value: '',
};

export function getPreviousHitsAfterValueChange({
  hasQuery,
  hits,
  isPending,
  nextValue,
  previousHits,
}: {
  hasQuery: boolean;
  hits: SearchHit[];
  isPending: boolean;
  nextValue: string;
  previousHits: SearchHit[] | null;
}): SearchHit[] | null {
  if (!nextValue.trim()) {
    return null;
  }

  if (hasQuery && !isPending) {
    return hits;
  }

  return previousHits;
}

export function headerSearchReducer(
  state: HeaderSearchState,
  action: HeaderSearchAction
): HeaderSearchState {
  switch (action.type) {
    case 'changeValue': {
      return {
        ...state,
        previousHits: getPreviousHitsAfterValueChange({
          ...action,
          previousHits: state.previousHits,
        }),
        value: action.nextValue,
      };
    }
    case 'close': {
      return action.didNavigate
        ? INITIAL_HEADER_SEARCH_STATE
        : { ...state, open: false };
    }
    case 'open': {
      return { ...state, open: true };
    }
    case 'toggle': {
      return { ...state, open: !state.open };
    }
    default: {
      return state;
    }
  }
}
