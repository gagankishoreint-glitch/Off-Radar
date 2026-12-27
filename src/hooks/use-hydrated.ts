'use client';

import { useSyncExternalStore } from 'react';

const subscribe = () => () => {};

/** False during server rendering and hydration, true afterwards. Avoids server/client markup mismatches. */
export function useHydrated(): boolean {
    return useSyncExternalStore(subscribe, () => true, () => false);
}
