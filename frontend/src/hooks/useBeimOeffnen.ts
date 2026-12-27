import {useEffect} from 'react';

/** Loads the data of a page when it opens. The function needs a stable identity (useCallback). */
export function useBeimOeffnen(laden: () => unknown): void {
    useEffect(() => {
        laden();
    }, [laden]);
}
