'use client';

import { useId } from 'react';
import { REPORT_INDEX, TREND_BEFORE, WINDOW_DAYS, type DayScore } from '@/lib/contract';

// 图形与标签共用七个等宽分区，图形缩放时文字仍保持原大小。
export default function TrendChart({ days }: { days: DayScore[] }) {
    const fill = useId();
    const week = days.slice(REPORT_INDEX - TREND_BEFORE, WINDOW_DAYS);
    const width = week.length * 20;
    const points = week.map(({ score }, i) => `${i * 20 + 10},${100 - score}`).join(' ');
    const peak = week.reduce((best, day) => day.score > best.score ? day : best);
    const average = Math.round(week.reduce((sum, day) => sum + day.score, 0) / week.length);
    const anchor = days[REPORT_INDEX];
    const delta = anchor.score - days[REPORT_INDEX - 1].score;

    return (
        <section className="report-panel week-panel" aria-label="七日运势">
            <div className="detail-heading">
                <h2>七日运势</h2>
                <span>{week[0].date.slice(5)} 至 {week[week.length - 1].date.slice(5)}</span>
            </div>
            <dl className="week-stats">
                <div><dt>七日均分</dt><dd>{average}</dd></div>
                <div><dt>签日较前日</dt><dd>{delta > 0 ? '+' : ''}{delta}</dd></div>
                <div><dt>七日最高</dt><dd>{peak.score}</dd></div>
            </dl>
            <div className="week-graph">
                <svg aria-hidden viewBox={`0 0 ${width} 100`} preserveAspectRatio="none">
                    <defs>
                        <linearGradient id={fill} x1="0" y1="0" x2="0" y2="1" gradientUnits="objectBoundingBox">
                            <stop stopColor="currentColor" stopOpacity=".24" />
                            <stop offset="1" stopColor="currentColor" stopOpacity=".01" />
                        </linearGradient>
                    </defs>
                    <polygon points={`10,100 ${points} ${width - 10},100`} fill={`url(#${fill})`} />
                    <polyline points={points} stroke="currentColor" vectorEffect="non-scaling-stroke"
                        strokeWidth="1.6" fill="none" strokeLinejoin="round" />
                </svg>
                {week.map(({ date, term, score }, i) => (
                    <div key={date} className={i === TREND_BEFORE ? 'week-anchor' : ''}>
                        <span style={{ bottom: `${score}%` }}>{score}</span>
                        <time dateTime={date}>
                            {Number(date.slice(5, 7))}/{Number(date.slice(-2))}
                            <small>{i === TREND_BEFORE ? '签日' : term}</small>
                        </time>
                    </div>
                ))}
            </div>
            <p className="detail-foot">
                <span>七日峰值 · {peak.date.slice(5)}</span>
                {anchor.term && <span>签日逢{anchor.term}</span>}
            </p>
        </section>
    );
}
