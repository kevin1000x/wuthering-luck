'use client';

import { useState } from 'react';
import { RotateCcw, Sparkle } from 'lucide-react';
import type { GachaResult } from '@/lib/dailyLuck';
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

export default function PullResults({ results }: { results: GachaResult[] }) {
    const [highOnly, setHighOnly] = useState(true);
    const [replay, setReplay] = useState(0);
    // 原始数组的下标才是本轮的抽次，筛选后仍保留原序号。
    const draws = results.map((result, index) => ({ ...result, number: index + 1 }));
    const high = draws.filter(draw => draw.rarity >= 4);
    const fiveCount = high.filter(draw => draw.rarity === 5).length;

    return (
        <section className="report-panel" aria-label="模拟七十连">
            <div className="detail-heading">
                <h2>模拟七十连</h2>
                <div className="pull-counts">
                    <span data-stars="5">5★ × {fiveCount}</span>
                    <span data-stars="4">4★ × {high.length - fiveCount}</span>
                    <span data-stars="3">3★ × {results.length - high.length}</span>
                </div>
            </div>
            <div className="pull-controls">
                <button type="button" aria-pressed={highOnly} onClick={() => setHighOnly(true)}>4★及以上</button>
                <button type="button" aria-pressed={!highOnly} onClick={() => setHighOnly(false)}>全部 {draws.length} 抽</button>
                <button type="button" onClick={() => setReplay(replay + 1)} title="重播揭晓动画">
                    <RotateCcw size={13} aria-hidden /> 重播
                </button>
            </div>
            <ol className="pull-draws" key={`${highOnly}-${replay}`} aria-label="逐抽结果"
                data-filter={highOnly ? 'high' : 'all'} tabIndex={highOnly ? undefined : 0}>
                {(highOnly ? high : draws).map((draw, i) => (
                    <li
                        data-stars={draw.rarity}
                        key={draw.number}
                        style={{ animationDelay: `${i * (highOnly ? 50 : 12)}ms` }}
                        aria-label={`第${draw.number}抽 ${draw.rarity}星 ${draw.name ?? '武器'} ${draw.isUp ? 'UP' : ''}`}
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
