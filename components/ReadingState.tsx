import Link from 'next/link';
import { ArrowLeft, RefreshCw } from 'lucide-react';
import type { InvalidLink } from '@/lib/readingLink';
import type { SceneId } from '@/lib/contract';
import { scenes } from '@/lib/scenes';

export type PendingReading = { status: 'loading' } | InvalidLink | {
    status: 'error';
    reason: string;
};

function CompassMark() {
    return <svg className="compass-mark" aria-hidden="true" viewBox="-60 -60 120 120" fill="none" stroke="currentColor">
        <circle r="52" opacity=".55"/>
        <circle r="47" strokeWidth="6" strokeDasharray="1 5.152"/>
        <circle r="39" opacity=".5"/>
        {[0, 90, 180, 270].map(angle =>
            <path key={angle} transform={`rotate(${angle})`} d="M0 -59L4 -52L0 -42L-4 -52Z" fill="var(--night)"/>)}
        <g>
            <path d="M0 -32L6 -6L26 0L6 6L0 32L-6 6L-26 0L-6 -6Z"/>
            <path d="M0 -24L4 0L0 24L-4 0Z" fill="currentColor"/>
            <circle r="4" fill="var(--night)"/>
        </g>
    </svg>;
}

export function ReadingLoader() {
    return <div className="reading-state is-loading" role="status">
        <CompassMark/>
        <p>正在解签…</p>
    </div>;
}

export function ReadingState({ state, scene, retry }: {
    state: PendingReading; scene: SceneId; retry: () => void;
}) {
    if (state.status === 'loading') return <ReadingLoader/>;
    const place = scenes[scene];
    const home = scene === 'jinzhou' ? '/' : '/scene/' + scene;
    return <section className="reading-state">
        <div className="recovery-sheet report-panel">
            <CompassMark/>
            <div role="alert">
                <h1>{state.status === 'invalid' ? '签笺链接无效' : '暂时无法解签'}</h1>
                <p>{state.reason}</p>
            </div>
            <div className="recovery-actions">
                {state.status === 'error' && <button className="small-action" onClick={retry}>
                    <RefreshCw size={16}/>再试一次
                </button>}
                {state.status === 'invalid' && state.repair &&
                    <Link className="small-action" href={state.repair.href} replace prefetch={false}>{state.repair.label}</Link>}
                <Link href={home} className="return-scene"><ArrowLeft size={15}/>回到{place.name}问签</Link>
            </div>
        </div>
    </section>;
}
