'use client';

import { useId, useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { directions, type SceneId } from '@/lib/contract';
import { scenes } from '@/lib/scenes';

const bearings = ['北', '东北', '东', '东南', '南', '西南', '西', '西北'];
const trigrams = ['010', '100', '001', '110', '101', '000', '011', '111'];
const names = ['坎', '艮', '震', '巽', '离', '坤', '兑', '乾'];
const indices = Array.from({ length: 8 }, (_, i) => i);

// 144 道外圈刻度合并为两条路径（细刻度、每 7.5° 一道的粗刻度），代替 144 个独立元素。
const ticks = [false, true].map(major => Array.from({ length: 144 }, (_, i) => i)
    .filter(i => (i % 3 === 0) === major)
    .map(i => {
        const a = i * 2.5 * Math.PI / 180;
        const at = (r: number) => `${(r * Math.sin(a)).toFixed(2)} ${(-r * Math.cos(a)).toFixed(2)}`;
        return `M${at(252)}L${at(major ? 240 : 247)}`;
    }).join(''));

function Engraving({ id }: { id: string }) {
    return (
        <g fill="none" stroke="currentColor">
            <circle r="245" fill={`url(#${id}-glass)`} strokeWidth="1.6" />
            {[80, 86, 130, 135, 186, 190, 231, 239, 254, 269].map((r, i) =>
                <circle key={r} r={r} opacity={i === 9 ? .35 : .75} strokeWidth={i === 4 ? 1.6 : .9} />)}
            <circle r="263" strokeDasharray="1 6" opacity=".7" />
            <circle r="126" strokeDasharray="1 5" />
            <path d={ticks[0]} opacity={.66} />
            <path d={ticks[1]} />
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

type Gesture = { pointerId: number; startX: number; startY: number; moved: boolean };

function pointerAngle(e: PointerEvent<HTMLButtonElement>, gesture: Gesture) {
    // 轻触时只看相对按下点的位移。拖动一旦开始，回到盘心松手就取消定向。
    if (!gesture.moved && Math.hypot(e.clientX - gesture.startX, e.clientY - gesture.startY) < 8) return;
    gesture.moved = true;
    const box = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - (box.left + box.width / 2);
    const y = e.clientY - (box.top + box.height / 2);
    if (Math.hypot(x, y) > box.width / 8) return Math.atan2(x, -y) * 180 / Math.PI;
}

export default function Compass({ scene, value, onSelect, onActivate, spinning }: CompassProps) {
    const id = useId().replace(/:/g, '');
    const [dragAngle, setDragAngle] = useState<number>();
    const gesture = useRef<Gesture | null>(null);
    const buttons = useRef<Array<HTMLButtonElement | null>>([]);
    // 取与上一帧最近的等价角，松手或键盘从西北跳到正北时不再整圈回转。
    const shown = useRef(28);
    const target = dragAngle ?? (value == null ? 28 : value * 45);
    const angle = target + 360 * Math.round((shown.current - target) / 360);
    useLayoutEffect(() => { shown.current = angle; });

    function cancelDrag() {
        gesture.current = null;
        setDragAngle(undefined);
    }

    function step(e: KeyboardEvent<HTMLButtonElement>, bearing?: number) {
        if (spinning || e.altKey || e.ctrlKey || e.metaKey) return;
        const delta = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1
            : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
        if (!delta) return;
        e.preventDefault();
        cancelDrag();
        const start = bearing ?? value ?? (delta > 0 ? -1 : 0);
        const next = (start + delta + 8) % 8;
        onSelect(next);
        if (bearing != null) buttons.current[next]?.focus({ preventScroll: true });
    }

    return (
        <div className={`luopan ${spinning ? 'is-casting' : ''}`} role="group" aria-label="定向罗盘"
            aria-describedby={id + '-help'}
            onPointerDownCapture={e => {
                if (gesture.current && e.pointerId !== gesture.current.pointerId) {
                    cancelDrag();
                    e.stopPropagation();
                }
            }}>
            <span className="sr-only" id={id + '-help'}>左右或上下方向键切换方位。聚焦盘心后按回车或空格求签。</span>
            <span className="sr-only" role="status">{value == null ? '随缘定向' : '当前方位' + directions[value]}</span>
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
                    ref={button => { buttons.current[i] = button; }}
                    tabIndex={i === (value ?? 0) ? 0 : -1} onKeyDown={e => step(e, i)}
                    aria-label={`${directions[i]} · ${names[i]}卦`} onClick={() => onSelect(i)} disabled={spinning}
                    style={{left: 50 + 35 * Math.sin(theta) + '%', top: 50 - 35 * Math.cos(theta) + '%'}}>
                    {bearings[i]}
                </button>;
            })}
            <button className="dial-center" type="button" aria-label="拖动指针定向，点击中心求签" disabled={spinning}
                onKeyDown={e => step(e)}
                onPointerDown={e => {
                    if (spinning || !e.isPrimary || e.button !== 0) return;
                    e.currentTarget.setPointerCapture(e.pointerId);
                    gesture.current = { pointerId: e.pointerId, startX: e.clientX, startY: e.clientY, moved: false };
                }}
                onPointerMove={e => {
                    const active = gesture.current;
                    if (active?.pointerId === e.pointerId) setDragAngle(pointerAngle(e, active));
                }}
                onPointerCancel={e => { if (gesture.current?.pointerId === e.pointerId) cancelDrag(); }}
                onLostPointerCapture={e => { if (gesture.current?.pointerId === e.pointerId) cancelDrag(); }}
                onPointerUp={e => {
                    const active = gesture.current;
                    if (active?.pointerId !== e.pointerId) return;
                    cancelDrag();
                    if (spinning || !e.isPrimary || e.button !== 0) return;
                    // 松手坐标可能比最后一帧的移动事件更新。
                    const finalAngle = pointerAngle(e, active);
                    if (finalAngle != null) onSelect((Math.round(finalAngle / 45) + 8) % 8);
                    else if (!active.moved) onActivate();
                }}
                onClick={e => { if (e.detail === 0) onActivate(); }}
            />
            {spinning && <Ritual scene={scene}/>}
        </div>
    );
}
