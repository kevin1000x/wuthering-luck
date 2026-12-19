'use client';

import { useState, type CSSProperties } from 'react';
import { RotateCcw, Sparkle } from 'lucide-react';
import type { GachaResult } from '@/lib/dailyLuck';
import type { Meeting } from '@/lib/destiny';
import { portraitPath } from '@/lib/portraits';

function Portrait({ name }: { name: string }) {
    const [failed, setFailed] = useState(false);
    const src = portraitPath(name);
    if (!src || failed) return <span className="pull-seal" aria-hidden>{name[0]}</span>;

    return (
        // 清单中的图片已在入库前压缩。文件失效时退回同名文字印。
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} loading="lazy" alt="" onError={() => setFailed(true)} />
    );
}

type Filter = 'high' | 'all' | number;
const batchSize = 10;

// 本命相逢只做标记，序列与筛选结果不变。
function meetingText(meetings: readonly Meeting[]) {
    return meetings.length > 2 ? `${meetings.length} 次`
        : meetings.map(m => `第 ${m.pull} 抽 ${m.resonator.name}`).join('、');
}

export default function PullResults({ results, meetings = [] }: { results: GachaResult[]; meetings?: readonly Meeting[] }) {
    const [filter, setFilter] = useState<Filter>('high');
    const [replay, setReplay] = useState(0);
    const met = new Set(meetings.map(meeting => meeting.pull));
    // 原始数组的下标才是本轮的抽次，筛选后仍保留原序号。
    const draws = results.map((result, index) => ({ ...result, number: index + 1, bond: met.has(index + 1) }));
    const high = draws.filter(draw => draw.rarity >= 4);
    const gold = high.filter(draw => draw.rarity === 5);
    const groups = Array.from({length: Math.ceil(draws.length / batchSize)}, (_, index) =>
        draws.slice(index * batchSize, (index + 1) * batchSize));
    const visible = typeof filter === 'number' ? groups[filter] : filter === 'high' ? high : draws;
    const first = gold[0];
    const summary = typeof filter === 'number'
        ? `第 ${visible[0].number}–${visible[visible.length - 1].number} 抽 · ${visible.filter(d => d.rarity === 5).length} 金 ${visible.filter(d => d.rarity === 4).length} 紫`
        : first ? `首金 · 第 ${first.number} 抽 ${first.name}${first.isUp ? ' UP' : ''}` : '本次模拟未出五星';
    // 桌面端按行均分高星卡，避免第二行只剩一张。
    const columns = Math.ceil(visible.length / Math.ceil(visible.length / 10));

    return (
        <section className="report-panel" aria-label="模拟七十连">
            <div className="detail-heading">
                <h2>模拟七十连</h2>
                <div className="pull-counts">
                    <span data-stars="5">5★ × {gold.length}</span>
                    <span data-stars="4">4★ × {high.length - gold.length}</span>
                    <span data-stars="3">3★ × {results.length - high.length}</span>
                </div>
            </div>
            <div className="pull-overview">
                <strong role="status">{summary}</strong>
                {meetings.length > 0 && <span className="pull-bond">本命相逢 · {meetingText(meetings)}</span>}
                <span>点选声谱，按十连回看</span>
            </div>
            <div className="pull-wave" role="group" aria-label="按十连回看">
                {groups.map((group, i) => {
                    const start = group[0].number;
                    const end = group[group.length - 1].number;
                    const highest = Math.max(...group.map(d => d.rarity));
                    const bonded = group.some(d => d.bond);
                    return <button type="button" key={start} data-stars={highest} data-bond={bonded ? '' : undefined}
                        aria-pressed={filter === i} aria-controls="draw-list"
                        aria-label={`第 ${i + 1} 组，第 ${start} 至 ${end} 抽，最高 ${highest} 星${bonded ? '，有本命相逢' : ''}`}
                        onClick={() => setFilter(i)}>
                        <span aria-hidden="true" className="frequencies">
                            {group.map(d => <i key={d.number} data-stars={d.rarity} data-bond={d.bond ? '' : undefined}/>)}
                        </span>
                        {start}–{end}
                    </button>;
                })}
            </div>
            <div className="pull-controls">
                <button type="button" aria-pressed={filter === 'high'} onClick={() => setFilter('high')}>4★及以上</button>
                <button type="button" aria-pressed={filter === 'all'} onClick={() => setFilter('all')}>全部 {draws.length} 抽</button>
                <button type="button" onClick={() => setReplay(replay + 1)} title="重播揭晓动画">
                    <RotateCcw size={13} aria-hidden /> 重播
                </button>
            </div>
            <ol id="draw-list" className="pull-draws" key={`${filter}-${replay}`} aria-label="逐抽结果"
                style={{'--columns': columns} as CSSProperties} data-filter={typeof filter === 'number' ? 'group' : filter}
                tabIndex={filter === 'all' ? 0 : undefined}>
                {visible.map((draw, i) => (
                    <li
                        data-stars={draw.rarity}
                        data-bond={draw.bond ? '' : undefined}
                        key={draw.number}
                        style={{ animationDelay: `${i * (filter === 'all' ? 12 : 50)}ms` }}
                        aria-label={`第${draw.number}抽 ${draw.rarity}星 ${draw.name ?? '武器'} ${draw.isUp ? 'UP' : ''}${draw.bond ? ' 本命' : ''}`}
                    >
                        <span className="pull-serial">#{String(draw.number).padStart(2, '0')}</span>
                        {draw.isUp && <span className="pull-up">UP</span>}
                        {draw.name ? <Portrait name={draw.name} /> : <Sparkle size={22} aria-hidden />}
                        <span className="pull-name">{draw.name ?? '武器'}</span>
                        <span className="pull-stars">{'★'.repeat(draw.rarity)}</span>
                    </li>
                ))}
            </ol>
            <p className="detail-foot">仅供娱乐。换场景、择时和重播均不改变当日模拟结果。</p>
        </section>
    );
}
