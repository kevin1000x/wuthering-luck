'use client';

import { useState } from 'react';
import type { DayScore } from '@/lib/contract';

function tone(score: number) {
    if (score >= 75) return 'text-ww-gold';
    if (score >= 50) return 'text-ww-mint';
    if (score >= 25) return 'text-ww-amber';
    return 'text-ww-danger';
}

export default function HistoryHeatmap({ days }: { days: DayScore[] }) {
    const history = days.slice(0, 30);
    const [selected, setSelected] = useState(29);
    const current = history[selected];
    const average = Math.round(history.reduce((sum, day) => sum + day.score, 0) / history.length);
    const peak = history.reduce((best, day) => day.score > best.score ? day : best);
    const delta = history[29].score - history[28].score;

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
                        className={tone(score)}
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
                <span>{selected === 29
                    ? `签日较前日 ${delta > 0 ? '+' : ''}${delta}`
                    : `最高分在 ${peak.date.slice(5)}`}</span>
            </div>
            <div className="detail-foot month-legend">
                <span className="text-ww-danger">0–24</span>
                <span className="text-ww-amber">25–49</span>
                <span className="text-ww-mint">50–74</span>
                <span className="text-ww-gold">75–100</span>
                <span>◆ 节气</span>
            </div>
        </section>
    );
}
