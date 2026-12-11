'use client';

import type { CSSProperties, ReactNode } from 'react';
import { sceneIds, scenes } from '@/lib/scenes';
import type { SceneId } from '@/lib/contract';
import Image from 'next/image';

export function Scenery({ scene, children, report = false }: { scene: SceneId; children: ReactNode; report?: boolean }) {
    return <div className={report ? 'experience report' : 'experience home'} data-scene={scene}
        style={{'--accent': scenes[scene].accent, '--landscape': `url('/scenes/${scene}.webp')`} as CSSProperties}>
        <div className="scenic-bg" aria-hidden="true">
            <Image key={scene} src={`/scenes/${scene}.webp`} alt="" fill unoptimized priority />
        </div>
        {children}
    </div>;
}

export function SceneTabs({ scene, onChange, disabled }: {scene: SceneId; onChange: (scene: SceneId) => void; disabled?: boolean}) {
    return <nav className="scenes" aria-label="切换问签地区">
        {sceneIds.map(id => {
            const item = scenes[id];
            return <button key={id} type="button" aria-pressed={id === scene} disabled={disabled}
                className="scene-tab" onClick={() => onChange(id)}>
                <span className="postcard" style={{ backgroundImage: `url('/scenes/${id}-small.webp')` }} />
                <span className="scene-label"><small>{item.region}</small>{item.name}</span>
                {scene === id && <i className="chosen" />}
            </button>;
        })}
    </nav>;
}
