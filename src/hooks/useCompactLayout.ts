import { useSyncExternalStore } from 'react';

function subscribe(onChange: () => void) {
    window.addEventListener('resize', onChange);
    return () => window.removeEventListener('resize', onChange);
}

function getSnapshot() {
    return window.innerWidth < 768;
}

/** Определяет компактную компоновку и обновляется при смене ширины окна. */
export function useCompactLayout(): boolean {
    return useSyncExternalStore(subscribe, getSnapshot);
}
