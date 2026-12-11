'use client';

import { useId, useRef, useState } from 'react';
import { directions, type SceneId } from '@/lib/contract';
import { scenes } from '@/lib/scenes';

const bearings = ['北', '东北', '东', '东南', '南', '西南', '西', '西北'];
const trigrams = ['010', '100', '001', '110', '101', '000', '011', '111'];
const names = ['坎', '艮', '震', '巽', '离', '坤', '兑', '乾'];
const indices = Array.from({ length: 8 }, (_, i) => i);

function Engraving({ id }: { id: string }) {
    return (
        <g fill="none" stroke="currentColor">
            <circle r="245" fill={`url(#${id}-glass)`} strokeWidth="1.6" />
            {[80, 86, 130, 135, 186, 190, 231, 239, 254, 269].map((r, i) =>
                <circle key={r} r={r} opacity={i === 9 ? .35 : .75} strokeWidth={i === 4 ? 1.6 : .9} />)}
            <circle r="263" strokeDasharray="1 6" opacity=".7" />
            <circle r="126" strokeDasharray="1 5" />
            {Array.from({ length: 144 }, (_, i) =>
                <path key={i} transform={`rotate(${i * 2.5})`} opacity={i % 3 ? .66 : 1}
                    d={`M0 -252v${i % 3 === 0 ? 12 : 5}`} />)}
            {indices.map(i => (
                <g key={i} transform={`rotate(${45 * i})`}>
                    <path d="M-4 -266 0 -287 4 -266 0 -255Z" fill="currentColor" />
                    <path d="M-16 -265 0 -277 16 -265 0 -257Z M-23 -264Q-14 -264 0 -282Q14 -264 23 -264" />
                    <path d="M0 -232v42m0 4v51" transform="rotate(22.5)" opacity=".56" />
                    <path d="M0 -217l4 7-4 7-4-7Z M0 -182l3 5-3 5-3-5Z" transform="rotate(22.5)" fill="currentColor" />
                    <path d="M0 -130Q10 -113 33 -103L50 -121 49 -97Q74 -96 92 -92L58 -24 0 -130Z" opacity=".5" />
                    <path d="M0 -128 90 90 -128 0 90 -90Z" opacity=".32" />
                    <path d="M0 -118Q-7 -93 -34 -82Q-9 -75 0 -46Q9 -75 34 -82Q7 -93 0 -118Z" />
                    <path d="M0 -106l3 12-3 8-3-8Z" fill="currentColor" />
                    <g strokeWidth="5">
                        {trigrams[i].split('').map((bit, k) => (
                            <path key={k} transform={`translate(0,${-169 + k * 9})`}
                                d={bit === '1' ? 'M-19 0H19' : 'M-19 0H-3M3 0H19'} />
                        ))}
                    </g>
                </g>
            ))}
            <circle r="71" fill="#0b2231" fillOpacity=".45" />
            {indices.map(i => (
                <g key={i} transform={`rotate(${45 * i})`}>
                    <path d="M0 -76 10 -18 0 -5 -10 -18Z" fill={`url(#${id}-gold)`} />
                    <path d="M0 -73V-5L10 -18Z" fill="#774931" opacity=".8" />
                </g>
            ))}
        </g>
    );
}

function Ritual({scene}: {scene: SceneId}) {
    return <span className="scene-stamp" role="status">
        <svg viewBox="0 0 80 80" stroke="currentColor" strokeWidth="2" fill="none" aria-hidden="true">
            {scene === 'jinzhou' && <>
                <path d="M4 53Q21 25 37 46Q50 28 76 53M7 62Q26 45 46 57T74 56M26 68Q37 64 48 68T64 67"/>
                <path d="M47 6 26 34H40L36 51 56 24H42Z" fill="currentColor"/>
            </>}
            {scene === 'xuanfang' && <>
                <rect x="10" y="10" width="60" height="60" rx="4"/>
                {[15,42].map(x => [15,42].map(y => <rect key={x+y*100} x={x} y={y} width="23" height="23"/>))}
                <path d="M21 21H32V32H26V26M48 32V21H59V32H54M32 59H21V48H32V54H26M48 59V48H59V59H54V54"/>
            </>}
            {scene === 'lahai' && <>
                <circle cx="40" cy="40" r="28" />
                <ellipse cx="40" cy="40" rx="38" ry="11" transform="rotate(-33 40 40)"/>
                <path d="m40 5 6 28 20 7-20 7-6 28-6-28-20-7 20-7Z" fill="currentColor"/>
            </>}
            {scene === 'ragunna' && <>
                <path d="M7 18Q29 18 40 29Q51 18 73 18Q72 51 53 48L40 57 27 48Q8 51 7 18ZM18 30Q31 30 34 40Q24 43 18 30M62 30Q49 30 46 40Q56 43 62 30"/>
                <path d="M10 58Q1 62 17 66T60 67Q79 62 70 58M25 60Q38 66 55 60"/>
            </>}
            {scene === 'septimont' && <>
                <path d="M15 31 30 39 40 22 50 39 65 31 55 50H25ZM28 55H52M46 70Q4 60 11 21M34 70Q76 60 69 21"/>
                {[0,1,2,3,4].map(i => <path key={i} transform={`rotate(${(i-2)*17} 40 38)`}
                    d="M11 38q-9-4-7-12 7 4 7 12M69 38q9-4 7-12-7 4-7 12" fill="currentColor"/>)}
            </>}
        </svg>
        {scenes[scene].action}
    </span>;
}

interface CompassProps {
    scene: SceneId;
    value?: number;
    onSelect: (direction: number) => void;
    onActivate: () => void;
    spinning?: boolean;
}

export default function Compass({ scene, value, onSelect, onActivate, spinning }: CompassProps) {
    const id = useId().replace(/:/g, '');
    const [dragAngle, setDragAngle] = useState<number>();
    const dragging = useRef(false);
    const angle = dragAngle ?? (value == null ? 28 : value * 45);

    return (
        <div className={`luopan ${spinning ? 'is-casting' : ''}`} role="group" aria-label="定向罗盘">
            <svg viewBox="-300 -300 600 600" aria-hidden="true" className="dial">
                <defs>
                    <radialGradient id={id + '-glass'}>
                        <stop stopColor="#062239" stopOpacity=".80"/>
                        <stop offset=".58" stopColor="#092137" stopOpacity=".40"/>
                        <stop offset="1" stopColor="#081827" stopOpacity=".78"/>
                    </radialGradient>
                    <linearGradient id={id + '-gold'}>
                        <stop stopColor="#936039"/><stop offset=".48" stopColor="#fff4bf" />
                        <stop offset="1" stopColor="#c69152" />
                    </linearGradient>
                </defs>
                <Engraving id={id} />
                <g className="needle" style={{ transform: `rotate(${angle}deg)`, transition: dragAngle != null ? 'none' : undefined }}>
                    <g stroke="#ffe8ac" strokeWidth="1.2">
                        <path d="M0 -146 17 -40 8 -22H-8L-17 -40Z" fill={`url(#${id}-gold)`}/>
                        <path d="M0 -146 0 -22H-8L-17 -40Z" fill="#9a5b21" />
                        <path d="M0 -116 7 -43 0 -36 -7 -43Z" fill="#fff5d2" />
                        <path d="M0 125 14 40 7 15H-7L-14 40Z" fill="#0f4154"/>
                        <path d="M0 105V24L-9 38Z" fill="#7eaaac"/>
                        <path d="M0 -52 27 0 0 52 -27 0Z" fill="#0f3441"/>
                        <circle r="29" fill={`url(#${id}-gold)`} />
                        <circle r="23" fill="#072439" />
                    </g>
                    <path d="M0 -18 6 -6 18 0 6 6 0 18 -6 6 -18 0 -6 -6Z" fill="var(--accent)" className="dial-gem" />
                </g>
            </svg>
            {indices.map(i => {
                const theta = i * Math.PI / 4;
                return <button key={i} type="button" className="bearing" aria-pressed={i === value}
                    aria-label={`${directions[i]} · ${names[i]}卦`} onClick={() => onSelect(i)} disabled={spinning}
                    style={{left: 50 + 35 * Math.sin(theta) + '%', top: 50 - 35 * Math.cos(theta) + '%'}}>
                    {bearings[i]}
                </button>;
            })}
            <button className="dial-center" type="button" aria-label="拖动指针定向，点击中心求签" disabled={spinning}
                onPointerDown={e => {
                    if (e.pointerType === 'mouse' && e.button !== 0) return;
                    e.currentTarget.setPointerCapture(e.pointerId);
                    dragging.current = true;
                }}
                onPointerMove={e => {
                    if (!dragging.current) return;
                    const box = e.currentTarget.getBoundingClientRect();
                    const x = e.clientX - (box.x + box.width / 2);
                    const y = e.clientY - (box.y + box.height / 2);
                    if (Math.hypot(x, y) > box.width / 4) setDragAngle(Math.atan2(x, -y) * 180 / Math.PI);
                }}
                onPointerCancel={() => { dragging.current = false; setDragAngle(undefined); }}
                onPointerUp={() => {
                    dragging.current = false;
                    if (dragAngle != null) onSelect((Math.round(dragAngle / 45) + 8) % 8);
                    else onActivate();
                    setDragAngle(undefined);
                }}
                onClick={e => { if (e.detail === 0) onActivate(); }}
            />
            {spinning && <Ritual scene={scene}/>}
        </div>
    );
}
