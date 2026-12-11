'use client';

import { useState } from 'react';
import { HISTORY_DAYS, REPORT_INDEX, type DayScore } from '@/lib/contract';
import { scoreBands, scoreTone } from '@/lib/scoreTone';

export default function HistoryHeatmap({ days }: { days: DayScore[] }) {
    const history = days.slice(0, HISTORY_DAYS);
    const [selected, setSelected] = useState(REPORT_INDEX);
    const current = history[selected];
    const average = Math.round(history.reduce((sum, day) => sum + day.score, 0) / history.length);
    const peak = history.reduce((best, day) => day.score > best.score ? day : best);
    const delta = history[REPORT_INDEX].score - history[REPORT_INDEX - 1].score;

    return (
        <section className="report-panel" aria-label="近三十日">
            <div className="detail-heading">
                <h2>近三十日</h2>
                <span>均分 {average} · 最高 {peak.score}</span>
            </div>
            <div className="month-heat">
                {history.map(({ date, term, score }, i) => (
                    <button
                        key={date}
                        type="button"
                        className={scoreTone(score)}
                        onClick={() => setSelected(i)}
                        aria-label={`${date} ${term ?? ''} ${score}分`}
                        aria-pressed={i === selected}
                        title={`${date} ${term ?? ''} ${score}分`}
                    >
                        {Number(date.slice(-2))}
                        {term && <span aria-hidden />}
                    </button>
                ))}
            </div>
            <div className="month-selection" aria-live="polite">
                <span>{current.date.slice(5)} {current.term}　{current.score} 分</span>
                <span>{selected === REPORT_INDEX
                    ? `签日较前日 ${delta > 0 ? '+' : ''}${delta}`
                    : `最高分在 ${peak.date.slice(5)}`}</span>
            </div>
            <div className="detail-foot month-legend">
                {scoreBands.map(({ min, max, tone }) => <span key={min} className={tone}>{min}–{max}</span>)}
                <span>◆ 节气</span>
            </div>
        </section>
    );
}
