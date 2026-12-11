'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, Compass, MapPin, Clock3, RefreshCw, Users } from 'lucide-react';
import Navbar from './Navbar';
import { SceneTabs, Scenery } from './Scenery';
import ShareActions from './ShareCard';
import PullResults from './PullResults';
import HistoryHeatmap from './HistoryHeatmap';
import TrendChart from './TrendChart';
import Choices from './Choices';
import { getDailyPulls, getLocalDateStr, isValidUid } from '@/lib/dailyLuck';
import { directions, sceneElements, type FortuneReport, type FortuneRequest } from '@/lib/contract';
import { hourText, isScene, readNickname, scenes } from '@/lib/scenes';
import { reportUrl, saveRecentUid } from '@/lib/record';

function parseLink(params: URLSearchParams): FortuneRequest | null {
    const uid = params.get('uid') ?? '';
    const compare = params.get('compare') || undefined;
    const scene = params.get('scene') ?? 'jinzhou';
    const date = params.get('date') ?? getLocalDateStr();
    if (!isValidUid(uid) || (compare && !isValidUid(compare)) || !isScene(scene)
        || (params.get('v') ?? '2') !== '2') return null;
    const numeric = (key: string) => {
        const value = params.get(key);
        return value === null ? undefined : /^\d+$/.test(value) ? Number(value) : NaN;
    };
    return { uid, compare, date, scene, v: 2, direction: numeric('direction'), hour: numeric('hour') };
}

type ReportState =
    | { status: 'loading' | 'error' | 'invalid' }
    | { status: 'ready'; report: FortuneReport };

function useReading(query: string) {
    const [state, setState] = useState<ReportState>({status: 'loading'});
    const [attempt, retry] = useState(0);
    useEffect(() => {
        const params = new URLSearchParams(query);
        const input = parseLink(params);
        if (!input) {
            setState({status: 'invalid'});
            return;
        }
        const controller = new AbortController();
        let active = true;
        const timeout = setTimeout(() => controller.abort(), 12000);
        setState({status: 'loading'});
        async function load() {
            try {
                const res = await fetch('/api/fortune', {
                    method: 'POST', headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(input), signal: controller.signal, cache: 'no-store',
                });
                if (!res.ok) {
                    if (active) setState({status: res.status === 400 ? 'invalid' : 'error'});
                    return;
                }
                const report: FortuneReport = await res.json();
                if (active) setState({status: 'ready', report});
            } catch {
                if (active) setState({status: 'error'});
            } finally {
                clearTimeout(timeout);
            }
        }
        void load();
        // 旧链接按访问当天更新。分享链接的日期锁定，不会随系统时间移动。
        const checkDate = () => {
            if (input.date !== getLocalDateStr()) retry(n => n + 1);
        };
        const interval = params.has('date') ? undefined : setInterval(checkDate, 30000);
        return () => {
            active = false;
            controller.abort();
            clearTimeout(timeout);
            clearInterval(interval);
        };
    }, [query, attempt]);
    return {state, retry: () => retry(n => n + 1)};
}

function Sheet({report, navigate}: {report: FortuneReport; navigate: (input: FortuneRequest) => void}) {
    const {uid, scene, date, verse, score, comparison} = report;
    const nickname = readNickname(uid);
    const [direction, setDirection] = useState<number | undefined>(report.direction);
    const [hour, setHour] = useState<number | undefined>(report.hour);
    const [friend, setFriend] = useState(comparison?.uid ?? '');
    const [error, setError] = useState('');
    const current: FortuneRequest = {uid, scene, date, v: 2, direction: report.direction, hour: report.hour, compare: comparison?.uid};
    const pulls = getDailyPulls(uid, date);
    const color = score >= 75 ? 'text-ww-gold' : score >= 50 ? 'text-ww-mint' : score >= 25 ? 'text-ww-amber' : 'text-ww-danger';
    const area = scenes[scene];
    const best = report.direction === report.bestDirection && report.hour === report.bestHour;

    return <>
        <div className="report-heading">
            <Link href={`/?scene=${scene}`}><ArrowLeft size={17}/> 重新问签</Link>
            <span>{date}　{report.ganzhi}日 · {report.term}</span>
        </div>
        <article className="reading">
            <section className="score-sheet">
                <span className="player">{nickname || '漂泊者'} · UID {uid}</span>
                <div className={`score-sun ${color}`}>
                    <strong aria-label={`每日运势 ${score} 分`}>{score}</strong>
                    <span>{report.level}</span>
                </div>
                <p>本命五行 <b>{report.phase}</b> <i/> 幸运属性 <b>{report.luckyElement}</b></p>
                <p>模拟七十连 <b>{pulls.totalFiveStars} 金 · {pulls.totalFourStars} 紫</b></p>
            </section>
            <section className="verse-sheet">
                <div className="verse-id">{area.region} · {area.name}　/　第 {report.verseNumber} 签</div>
                <h1>{verse.title}<span title={`契合值 ${report.affinity}`}>{report.affinityLabel}</span></h1>
                <p className="poem">{verse.poem}</p>
                <p className="meaning">{verse.meaning}</p>
                <div className="ritual">
                    <div><MapPin size={17}/>{verse.place} · {area.action}</div>
                    <p>{verse.ritual}</p>
                </div>
                <div className="optimal"><strong>宜</strong><Compass size={16}/>{directions[report.bestDirection]}<Clock3 size={16}/>{hourText(report.bestHour)}</div>
                <ShareActions report={report} nickname={nickname} results={pulls.results}/>
            </section>
        </article>

        <section className="report-panel change-scene">
            <div className="detail-heading">
                <h2>择境换签</h2>
                <span>{area.name}属{sceneElements[scene]} · {area.motif}</span>
            </div>
            <SceneTabs scene={scene} onChange={next => {
                if (scene !== next) navigate({...current,scene:next});
            }}/>
            <div className="change-controls">
                <Choices direction={direction} hour={hour} onDirection={setDirection} onHour={setHour}/>
                <button className="small-action" onClick={() => navigate({...current, direction, hour})}
                    disabled={direction === current.direction && hour === current.hour}>换签 <RefreshCw size={14}/></button>
                {!best && <button className="small-action optimal-button" onClick={() => navigate({
                    ...current, direction:report.bestDirection, hour:report.bestHour,
                })}>取推荐方位与吉时</button>}
            </div>
            <p className="hint">当前签为{directions[report.direction]} · {hourText(report.hour)}。换选只影响契合与签文，日分和七十连保持不变。</p>
        </section>

        <PullResults results={pulls.results}/>
        <div className="calendar-grid">
            <TrendChart days={report.days}/>
            <HistoryHeatmap days={report.days}/>
        </div>

        <section className={comparison ? "report-panel compare compared" : "report-panel compare"}>
            <div className="detail-heading"><h2>好友对比</h2><Users size={19}/></div>
            {comparison && <div className="duel">
                <span>UID {uid}<b>{score} · {report.level}</b></span>
                <i>{comparison.score === score ? '平分' : 'VS'}</i>
                <span>UID {comparison.uid}<b>{comparison.score} · {comparison.level}</b></span>
            </div>}
            <form onSubmit={e => {
                e.preventDefault();
                if (!isValidUid(friend)) { setError('请输入 6–12 位数字 UID'); return; }
                if (friend === uid) { setError('请填写不同的 UID'); return; }
                navigate({...current,compare:friend});
            }}>
                <label className="uid-field">
                    <input aria-label="好友 UID" value={friend} onChange={e => {
                        setFriend(e.target.value); setError('');
                    }} maxLength={12} inputMode="numeric" placeholder="输入好友 UID" autoComplete="off"/>
                </label>
                <button className="small-action" type="submit">比一比<ArrowRight size={15}/></button>
                {comparison && <button type="button" className="small-action" onClick={() => navigate({...current,compare:undefined})}>移除</button>}
            </form>
            {error && <p className="input-error" role="alert">{error}</p>}
            <p className="hint">对比采用同一签日，复制的对比链接含双方 UID。</p>
        </section>
        <footer>非官方同人作品 <i/> 仅供娱乐，运势不影响实际唤取概率</footer>
    </>;
}

function Report({ query }: {query: string}) {
    const router = useRouter();
    const {state, retry} = useReading(query);
    const selected = new URLSearchParams(query).get('scene');
    const scene = isScene(selected) ? selected : 'jinzhou';
    function navigate(input: FortuneRequest) {
        const url = reportUrl(input);
        if (url === window.location.pathname + window.location.search) retry();
        else router.push(url, {scroll:false});
    }
    useEffect(() => {
        if (state.status !== 'ready') return;
        window.scrollTo(0, 0);
    }, [state]);

    return <Scenery report scene={scene}>
        <Navbar scene={scene} onRecent={uid => {
            saveRecentUid(uid);
            navigate({uid, scene, date: getLocalDateStr(), v: 2});
        }}/>
        <main className="report-body">
            {state.status === 'ready' ? <Sheet key={state.report.date} report={state.report} navigate={navigate}/> :
                <section className="loading" role="status">
                    <p>{state.status === 'loading' ? '正在解签…' : state.status === 'invalid'
                        ? '签笺链接无效，请检查 UID、日期或方位。' : '解签服务暂时不可用，请稍后重试。'}</p>
                    {state.status === 'error' && <button className="small-action" onClick={retry}>再试一次</button>}
                    <Link href="/">返回首页</Link>
                </section>}
        </main>
    </Scenery>;
}

export default function ReportView() {
    const query = useSearchParams().toString();
    return <Report key={query} query={query}/>;
}
