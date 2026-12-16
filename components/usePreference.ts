'use client';

import { useCallback, useEffect, useState } from 'react';
import {
    PREFERENCE_EVENT,
    loadPreference,
    type PreferenceState,
} from '@/lib/preference';

const EMPTY: PreferenceState = { profile: null, skipped: false };

/** 本机画像。首屏在 effect 里读取，避免服务端和浏览器不一致。 */
export function usePreference() {
    const [state, setState] = useState<PreferenceState>(EMPTY);
    const [ready, setReady] = useState(false);

    const refresh = useCallback(() => {
        setState(loadPreference());
        setReady(true);
    }, []);

    useEffect(() => {
        refresh();
        const onChange = () => refresh();
        window.addEventListener(PREFERENCE_EVENT, onChange);
        window.addEventListener('storage', onChange);
        return () => {
            window.removeEventListener(PREFERENCE_EVENT, onChange);
            window.removeEventListener('storage', onChange);
        };
    }, [refresh]);

    return { ready, profile: state.profile, skipped: state.skipped, refresh };
}
