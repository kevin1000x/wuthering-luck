'use client';

import type { CSSProperties, ReactNode } from 'react';
import { sceneIds, scenes } from '@/lib/scenes';
import type { SceneId } from '@/lib/contract';
import Image from 'next/image';

export function Scenery({ scene, children, report = false }: { scene: SceneId; children: ReactNode; report?: boolean }) {
    const path = '/scenes/' + scene;
    return <div className={report ? 'experience report' : 'experience home'} data-scene={scene}
        style={{
            '--accent': scenes[scene].accent,
            '--wide': `url('${path}.webp')`,
            '--portrait': `url('${path}-mobile.webp')`,
            // 与下方 <picture> 同样按格式择优，报告页背景复用同一份已下载的图
            '--wide-set': `image-set(url('${path}.avif') type('image/avif'), url('${path}.webp') type('image/webp'))`,
            '--portrait-set': `image-set(url('${path}-mobile.avif') type('image/avif'), url('${path}-mobile.webp') type('image/webp'))`,
            '--placeholder': `url('${path}-small.webp')`,
        } as CSSProperties}>
        <div className="scenic-bg" aria-hidden="true">
            <picture key={scene}>
                <source media="(max-width: 800px) and (max-aspect-ratio: 4/5)" type="image/avif" srcSet={path + '-mobile.avif'} />
                <source media="(max-width: 800px) and (max-aspect-ratio: 4/5)" srcSet={path + '-mobile.webp'} />
                <source type="image/avif" srcSet={path + '.avif'} />
                <Image src={path + '.webp'} alt="" fill unoptimized loading="eager" fetchPriority="high"
                    onLoad={e => e.currentTarget.classList.add('scenic-loaded')}/>
            </picture>
        </div>
        {children}
    </div>;
}

export function SceneTabs({ scene, onChange, disabled }: {scene: SceneId; onChange: (scene: SceneId) => void; disabled?: boolean}) {
    return <nav className="scenes" aria-label="切换问签地区">
        {sceneIds.map((id, index) => {
            const item = scenes[id];
            const path = '/scenes/' + id;
            return <button key={id} type="button" aria-pressed={id === scene} disabled={disabled}
                className="scene-tab" onClick={() => onChange(id)}>
                <span className="postcard" style={{
                    '--card': `url('${path}-small.webp')`,
                    '--card-set': `image-set(url('${path}-card.avif') type('image/avif'), url('${path}-small.webp') type('image/webp'))`,
                } as CSSProperties} />
                <span className="scene-label">
                    <span className="scene-index" aria-hidden="true">{String(index + 1).padStart(2, '0')}</span>
                    <small>{item.region}</small>
                    <span className="scene-name">{item.name}</span>
                    <span className="scene-motif" aria-hidden="true">{item.motif}</span>
                </span>
                {scene === id && <i className="chosen" />}
            </button>;
        })}
    </nav>;
}
