'use client';

import { useRef, useState, type KeyboardEvent } from 'react';
import { ArrowRight } from 'lucide-react';
import { HISTORY_DAYS, REPORT_INDEX, type DayScore } from '@/lib/contract';
import { scoreBands, scoreTone } from '@/lib/scoreTone';

const weekdays = ['一', '二', '三', '四', '五', '六', '日'];

interface Props {
    days: DayScore[];
    selectedDate?: string;
    onRead: (date: string) => void;
}

export default function HistoryHeatmap({ days, selectedDate, onRead }: Props) {
    const history = days.slice(0, HISTORY_DAYS);
    const [selected, setSelected] = useState(() => {
        const index = history.findIndex(day => day.date === selectedDate);
        return index < 0 ? REPORT_INDEX : index;
    });
    const cells = useRef<(HTMLButtonElement | null)[]>([]);
    const current = history[selected];
    const average = Math.round(history.reduce((sum, day) => sum + day.score, 0) / history.length);
    const peak = Math.max(...history.map(day => day.score));
    // ISO 公历日期直接取 UTC 星期，避免设备时区让日期提前一天。周一为第 0 列。
    const offset = (new Date(history[0].date).getUTCDay() + 6) % 7;
    const weekday = weekdays[(offset + selected) % 7];

    function navigate(event: KeyboardEvent<HTMLButtonElement>, index: number) {
        const targets: Record<string, number> = {
            ArrowLeft: index - 1, ArrowRight: index + 1,
            ArrowUp: index - 7, ArrowDown: index + 7,
            Home: 0, End: REPORT_INDEX,
        };
        const next = targets[event.key];
        if (next == null || event.altKey || event.metaKey || event.ctrlKey) return;
        event.preventDefault();
        if (next < 0 || next > REPORT_INDEX) return;
        setSelected(next);
        cells.current[next]?.focus();
    }

    return (
        <section className="report-panel month-panel" aria-label="近三十日">
            <div className="detail-heading">
                <h2>近三十日</h2>
                <span>均分 {average} · 最高 {peak}</span>
            </div>
            <div className="month-heat" role="group" aria-label="用方向键选择日期，Home 和 End 跳至首尾">
                {weekdays.map(label => <span key={label} aria-hidden>{label}</span>)}
                {history.map(({ date, term, score }, i) => {
                    const day = Number(date.slice(-2));
                    const monthStart = day === 1 || i === 0;
                    return (
                        <button
                            key={date}
                            type="button"
                            ref={cell => { cells.current[i] = cell; }}
                            className={scoreTone(score)}
                            style={i === 0 ? { gridColumnStart: offset + 1 } : undefined}
                            tabIndex={i === selected ? 0 : -1}
                            onClick={() => setSelected(i)}
                            onKeyDown={event => navigate(event, i)}
                            aria-label={`${date} ${term ?? ''} ${score}分`}
                            aria-pressed={i === selected}
                            title={`${date} ${term ?? ''} ${score}分`}
                        >
                            <time dateTime={date} className={monthStart ? 'month-start' : ''}>
                                {monthStart && `${Number(date.slice(5, 7))}/`}{day}
                            </time>
                            <small>{score}分</small>
                            {term && <i aria-hidden />}
                        </button>
                    );
                })}
            </div>
            <div className="month-selection">
                <div aria-live="polite">
                    <time dateTime={current.date}>{current.date} · 周{weekday}</time>
                    <strong className={scoreTone(current.score)}>{current.score} 分</strong>
                    {selected === REPORT_INDEX && <span>签日</span>}
                    {current.term && <span>{current.term}</span>}
                    {current.date < '1900-01-01' && <span>1900 年以前仅显示日分</span>}
                </div>
                <button type="button" onClick={() => onRead(current.date)}
                    disabled={selected === REPORT_INDEX || current.date < '1900-01-01'}>
                    查看此日签 <ArrowRight size={15} aria-hidden />
                </button>
            </div>
            <div className="detail-foot month-legend">
                {scoreBands.map(({ min, max, tone }) => <span key={min} className={tone}>{min}–{max}</span>)}
                <span>◆ 节气</span>
            </div>
        </section>
    );
}
