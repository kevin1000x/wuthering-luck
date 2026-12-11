'use client';

import { useId, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { ChevronDown } from 'lucide-react';
import { affinityTable } from '@/lib/affinity';
import { directions, directionPhases, hours, hourPhases, type FortuneReport } from '@/lib/contract';
import { hourRange, hourText } from '@/lib/scenes';

const signed = (value: number) => value > 0 ? '+' + value : String(value);

type Props = {
    report: FortuneReport;
    direction?: number;
    hour?: number;
    onHour: (hour: number) => void;
};

// 本地预览当前场景的十二种择时。随缘时不提前揭示服务器的自动选择。
export default function HourTable({ report, direction, hour, onHour }: Props) {
    const { phase, scene, explanation: { stem, bestAffinity } } = report;
    const table = useMemo(() => affinityTable(phase, stem, scene), [phase, stem, scene]);
    const [expanded, setExpanded] = useState(false);
    const [focusedHour, setFocusedHour] = useState<number>();
    const toggle = useRef<HTMLButtonElement>(null);
    const id = useId();
    const open = direction != null && expanded;
    const entries = table.filter(entry => entry.direction === direction);
    const selected = hour == null ? undefined : entries[hour];
    const peak = Math.max(...entries.map(entry => entry.affinity));
    const changed = direction !== report.direction || hour !== report.hour;

    function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
        if (event.altKey || event.metaKey || event.ctrlKey) return;
        if (event.key === 'Escape') {
            event.preventDefault();
            setExpanded(false);
            toggle.current?.focus();
            return;
        }
        const grid = event.currentTarget;
        const buttons = Array.from(grid.querySelectorAll('button'));
        const index = buttons.indexOf(event.target as HTMLButtonElement);
        if (index < 0) return;
        const columns = getComputedStyle(grid).gridTemplateColumns.split(' ').length;
        const targets: Record<string, number> = {
            ArrowLeft: index - 1, ArrowRight: index + 1,
            ArrowUp: index - columns, ArrowDown: index + columns,
            Home: 0, End: buttons.length - 1,
        };
        const target = targets[event.key];
        if (target == null) return;
        event.preventDefault();
        buttons[target]?.focus();
    }

    return <div className="hour-table">
        <div className="hour-summary">
            <div className="affinity-now" aria-live="polite" aria-atomic="true">
                {direction == null ? '请先选择方位' : selected ? <>
                    <span>{changed ? '预览' : '本次'}</span>
                    <b>契合 {signed(selected.affinity)}</b>
                    <span>{selected.affinityLabel}</span>
                    {selected.affinity === bestAffinity && <small>此地最佳</small>}
                </> : <span>随缘择时，换签后揭晓契合度</span>}
            </div>
            <button type="button" ref={toggle} disabled={direction == null} aria-expanded={open}
                aria-controls={id} onClick={() => setExpanded(!open)}>
                十二时辰表 <ChevronDown size={15} aria-hidden/>
            </button>
        </div>
        <div id={id} hidden={!open}>
            {direction != null && open && <>
                <p>{directions[direction]}属{directionPhases[direction]}，此方位最高契合 {signed(peak)}。点选时辰预览，再点「换签」揭签。
                    <span id={id + '-keys'} className="hour-keys">方向键移动，回车选定，Esc 收起。</span>
                </p>
                <div className="hour-grid" role="group" aria-label="十二时辰契合度" aria-describedby={id + '-keys'}
                    onKeyDown={onKeyDown} onBlur={event => {
                        if (!event.currentTarget.contains(event.relatedTarget)) setFocusedHour(undefined);
                    }}>
                    {entries.map(({hour: index, affinity, affinityLabel}) => {
                        const best = affinity === peak;
                        return <button key={index} type="button" aria-pressed={hour === index} data-peak={best}
                            tabIndex={index === (focusedHour ?? hour ?? 0) ? 0 : -1}
                            onFocus={() => setFocusedHour(index)}
                            aria-label={hourText(index) + '，属' + hourPhases[index] + '，契合 ' + signed(affinity) +
                                '，' + affinityLabel + (best ? '，此方位最高' : '')}
                            onClick={() => onHour(index)}>
                            <span>{hours[index]}时<small>{hourPhases[index]}</small></span>
                            <b>{signed(affinity)}</b>
                            <span className="range">{hourRange(index)}</span>
                        </button>;
                    })}
                </div>
            </>}
        </div>
    </div>;
}
