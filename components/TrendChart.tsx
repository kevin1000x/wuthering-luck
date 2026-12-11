'use client';

import { useId } from 'react';
import type { DayScore } from '@/lib/contract';

// 图形与标签共用七个等宽分区，图形缩放时文字仍保持原大小。
export default function TrendChart({ days }: { days: DayScore[] }) {
    const fill = useId();
    const week = days.slice(27, 34);
    const points = week.map(({ score }, i) => `${i * 20 + 10},${100 - score}`).join(' ');
    const peak = week.reduce((best, day) => day.score > best.score ? day : best);

    return (
        <section className="report-panel" aria-label="七日运势">
            <div className="detail-heading">
                <h2>七日运势</h2>
                <span>{week[0].date.slice(5)} 至 {week[6].date.slice(5)}</span>
            </div>
            <div className="week-graph">
                <svg aria-hidden viewBox="0 0 140 100" preserveAspectRatio="none">
                    <defs>
                        <linearGradient id={fill} x1="0" y1="0" x2="0" y2="1" gradientUnits="objectBoundingBox">
                            <stop stopColor="currentColor" stopOpacity=".24" />
                            <stop offset="1" stopColor="currentColor" stopOpacity=".01" />
                        </linearGradient>
                    </defs>
                    <polygon points={`10,100 ${points} 130,100`} fill={`url(#${fill})`} />
                    <polyline points={points} stroke="currentColor" vectorEffect="non-scaling-stroke"
                        strokeWidth="1.6" fill="none" strokeLinejoin="round" />
                </svg>
                {week.map(({ date, term, score }, i) => (
                    <div key={date} className={i === 2 ? 'week-anchor' : ''}>
                        <span style={{ bottom: `${score}%` }}>{score}</span>
                        <time dateTime={date}>
                            {Number(date.slice(5, 7))}/{Number(date.slice(-2))}
                            <small>{i === 2 ? '签日' : term}</small>
                        </time>
                    </div>
                ))}
            </div>
            <p className="detail-foot">
                最高 {peak.score} 分 · {peak.date.slice(5)}
                {week[2].term && <span>签日逢{week[2].term}</span>}
            </p>
        </section>
    );
}
