'use client';

import { useState, type ReactNode } from 'react';
import { Clock3, Compass, MapPin, ScrollText } from 'lucide-react';
import { directions, directionPhases, EARTH_DAYS, hours, hourPhases, sceneElements, type FortuneReport, type Phase, type PullLuck } from '@/lib/contract';
import type { PullSimResult } from '@/lib/dailyLuck';
import type { Resonator } from '@/lib/resonators';
import { hourText, readNickname, scenes } from '@/lib/scenes';
import { scoreTone } from '@/lib/scoreTone';
import { Modal } from './Navbar';
import ShareActions from './ShareCard';

// 刻度和四枚菱花沿用首页罗盘的分度方式。分数与文字在图外，支持缩放和朗读。
const dial = <svg className="score-dial" aria-hidden="true" viewBox="-120 -120 240 240" fill="none" stroke="currentColor">
    <circle r="114" opacity=".45"/>
    <circle r="108" strokeWidth="3" strokeDasharray="1 6.069"/>
    <circle r="98" opacity=".55"/>
    <circle r="94" strokeDasharray="20 5 2 5" opacity=".23"/>
    {Array.from({length: 12}, (_, i) => <g key={i} transform={`rotate(${i * 30})`}>
        {i % 3 === 0 ? <>
            <path d="M0 -119L5 -109L0 -98L-5 -109Z" fill="var(--night)"/>
            <path d="M0 -114L2 -109L0 -104L-2 -109Z" fill="currentColor"/>
            <path d="M-30 -94Q-12 -100 0 -92Q12 -100 30 -94" opacity=".7"/>
        </> : <path d="M0 -114V-102"/>}
    </g>)}
</svg>;

const signed = (n: number) => n > 0 ? '+' + n : String(n);

// 土旺用事的日子只会落在四立之前的两个节气里。
const upcomingStart: Record<string, string> = {
    小寒: '立春', 大寒: '立春', 清明: '立夏', 谷雨: '立夏', 小暑: '立秋', 大暑: '立秋', 寒露: '立冬', 霜降: '立冬',
};

function relationText(a: Phase, b: Phase, value: number) {
    if (value === 1) return '同属' + a;
    if (value === 2) return a + '生' + b;
    if (value === 0) return b + '生' + a;
    return value === -1 ? b + '克' + a : a + '克' + b;
}

function pullsText({ five, fiveUp, firstFive, four, percentile }: PullLuck) {
    const gold = five ? `${five} 金（${fiveUp ? `${fiveUp} 个 UP` : '歪'}），首金在第 ${firstFive} 抽` : '没有出金';
    return `基础分看当天的模拟七十连：${gold}，${four} 个四星，手气胜过 ${percentile}% 的签日，折算为 15 + 0.7 × ${percentile}。`;
}

function Explanation({ report }: { report: FortuneReport }) {
    const { phase, direction, hour, scene, explanation, affinity } = report;
    const { stem, season, pulls, base, stemBonus, seasonBonus, factors, bestAffinity } = explanation;
    const d = directionPhases[direction];
    const h = hourPhases[hour];
    const place = sceneElements[scene];
    const rows: [string, Phase, Phase][] = [
        ['方位与本命', d, phase], ['时辰与本命', h, phase], ['方位与场景', d, place],
        ['时辰与场景', h, place], ['时辰与日干', h, stem],
    ];
    return <div className="guide explanation">
        <h3>签日运势 · {report.score} 分</h3>
        <p>你的本命属{phase}。{report.ganzhi}日，日干属{stem}，{season === '土'
            ? `时值${upcomingStart[report.term] ?? '四立'}前 ${EARTH_DAYS} 日，土旺用事，时节属土`
            : `${report.term}所在的时节属${season}`}。</p>
        <dl className="basis">
            <div><dt>基础分</dt><dd>{base}</dd></div>
            <div><dt>日干修正</dt><dd>{signed(stemBonus)}</dd></div>
            <div><dt>时节修正</dt><dd>{signed(seasonBonus)}</dd></div>
        </dl>
        {pulls && <p>{pullsText(pulls)}</p>}
        <p>三项相加后四舍五入，分数限定在 0 到 100。同一 UID 当天的分数固定。</p>
        <h3>本次契合 · {signed(affinity)}</h3>
        <p>{directions[direction]}属{d}，{hours[hour]}时属{h}，{scenes[scene].name}属{place}。每行以本命、场景或日干为「我」，生我 +2，同我 +1，我生 0，我克 −1，克我 −2。</p>
        <dl className="factors">
            {rows.map(([label, a, b], i) => <div key={label}>
                <dt>{label}</dt><dd>{relationText(a, b, factors[i])}</dd><dd>{signed(factors[i])}</dd>
            </div>)}
        </dl>
        <p>契合值达到 4 为天时地利，0 到 3 为顺势而行，低于 0 为静候潮生。此地 96 种组合中，最高为 {signed(bestAffinity)}。</p>
        <p>本站规则仅供娱乐，换签不改变模拟七十连或游戏实际概率。</p>
    </div>;
}

function Alignment({label, direction, hour, action}: {label: string; direction: number; hour: number; action?: ReactNode}) {
    return <div className="alignment">
        <span>{label}</span><b><Compass size={15}/>{directions[direction]}</b>
        <b><Clock3 size={15}/>{hourText(hour)}</b>
        {action}
    </div>;
}

type ReadingProps = {
    report: FortuneReport; pulls: PullSimResult; onRecommend?: () => void;
    destiny?: Resonator; bond?: readonly string[]; meetings?: number;
};

export default function Reading({report, pulls, onRecommend, destiny, bond, meetings}: ReadingProps) {
    const {uid, scene, verse, score, direction, hour, bestDirection, bestHour} = report;
    const nickname = readNickname(uid);
    const [open, setOpen] = useState(false);
    const area = scenes[scene];
    const recommended = direction === bestDirection && hour === bestHour;
    // 摇签常落在低契合档。推荐组合确实更契合时，在签文旁直接给出换签入口；旧响应没有明细、无从比较时不显示。
    const canImprove = !recommended && !!report.explanation && report.affinity < report.explanation.bestAffinity;
    return <article className="reading" aria-labelledby="verse-title">
        <section className="score-sheet" aria-label="每日运势">
            <span className="player">{nickname || '漂泊者'} · <span className="player-uid">UID {uid}</span></span>
            <div className={`score-sun ${scoreTone(score)}`}>
                {dial}
                <strong aria-label={`每日运势 ${score} 分`}>{score}</strong>
                <span>{report.level}</span>
            </div>
            <p>本命五行 <b>{report.phase}</b> <i/> 幸运属性 <b>{report.luckyElement}</b></p>
            <p>模拟七十连 <b>{pulls.totalFiveStars} 金 · {pulls.totalFourStars} 紫</b></p>
        </section>
        <section className="verse-sheet">
            <div className="verse-kicker">
                <span className="verse-id">{area.name} · 第 {report.verseNumber} 签</span>
                {report.explanation && <button type="button" aria-haspopup="dialog" onClick={() => setOpen(true)}>
                    <ScrollText size={16}/>五行解签
                </button>}
            </div>
            <h1 id="verse-title">{verse.title}<span>{report.affinityLabel}</span></h1>
            <p className="poem">{verse.poem}</p>
            <p className="meaning">{verse.meaning}</p>
            <div className="ritual">
                <div><MapPin size={17}/>{verse.place} · {area.action}</div>
                <p>{verse.ritual}</p>
            </div>
            <div className="alignments">
                <Alignment label={recommended ? '已取吉时吉方' : '本次'} direction={direction} hour={hour}/>
                {!recommended && <Alignment label="推荐" direction={bestDirection} hour={bestHour}
                    action={canImprove && onRecommend && <button type="button" className="recommend-cast" onClick={onRecommend}>
                        按推荐换签
                    </button>}/>}
            </div>
            <ShareActions report={report} nickname={nickname} results={pulls.results}
                destiny={destiny} bond={bond} meetings={meetings}/>
        </section>
        {open && <Modal title="五行解签" onClose={() => setOpen(false)}><Explanation report={report}/></Modal>}
    </article>;
}
