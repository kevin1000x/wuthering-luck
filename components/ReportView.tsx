'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Compass, CalendarDays, RefreshCw, ScrollText, Sparkles, Users } from 'lucide-react';
import Navbar from './Navbar';
import { SceneTabs, Scenery } from './Scenery';
import { CompareLink } from './ShareCard';
import PullResults from './PullResults';
import HistoryHeatmap from './HistoryHeatmap';
import TrendChart from './TrendChart';
import Choices from './Choices';
import { getDailyPulls } from '@/lib/dailyLuck';
import { getLocalDateStr, isValidUid } from '@/lib/identity';
import { sceneElements, type FortuneReport, type FortuneRequest } from '@/lib/contract';
import { isScene, scenes } from '@/lib/scenes';
import { reportUrl, saveRecentUid } from '@/lib/record';
import Reading from './Reading';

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

type Destination = 'reading' | 'recast' | 'pulls' | 'calendar' | 'compare';

function jumpTo(id: Destination) {
    const el = document.getElementById(id);
    el?.focus({preventScroll: true});
    if (id === 'reading') window.scrollTo(0, 0);
    else el?.scrollIntoView({block: 'start'});
}

function Sections() {
    const items = [
        ['reading', '签文', ScrollText], ['recast', '择境', Compass], ['pulls', '七十连', Sparkles],
        ['calendar', '运势历', CalendarDays], ['compare', '好友对比', Users],
    ] as const;
    return <nav className="sections" aria-label="报告章节">
        {items.map(([id, label, Icon]) => <button key={id} type="button" onClick={() => jumpTo(id)}>
            <Icon size={17}/>{label}
        </button>)}
    </nav>;
}

type Navigate = (input: FortuneRequest, origin: Destination) => void;
type PanelProps = {report: FortuneReport; current: FortuneRequest; navigate: Navigate};

function Recast({report, current, navigate}: PanelProps) {
    const {scene} = report;
    const [direction, setDirection] = useState<number | undefined>(report.direction);
    const [hour, setHour] = useState<number | undefined>(report.hour);
    const best = report.direction === report.bestDirection && report.hour === report.bestHour;
    const area = scenes[scene];

    return <section id="recast" className="report-panel change-scene" tabIndex={-1} aria-label="择境换签">
        <div className="detail-heading">
            <h2>择境换签</h2>
            <span>{area.name}属{sceneElements[scene]} · {area.motif}</span>
        </div>
        <SceneTabs scene={scene} onChange={next => {
            if (scene !== next) navigate({...current, scene: next, direction, hour}, 'recast');
        }}/>
        <div className="change-controls">
            <Choices direction={direction} hour={hour} onDirection={setDirection} onHour={setHour}/>
            <button className="small-action" onClick={() => navigate({...current, direction, hour}, 'recast')}
                disabled={direction === current.direction && hour === current.hour}>换签 <RefreshCw size={14}/></button>
            {!best && <button className="small-action optimal-button" onClick={() => navigate({
                ...current, direction: report.bestDirection, hour: report.bestHour,
            }, 'recast')}>取推荐方位与吉时</button>}
        </div>
        <p className="hint">点选其他场景直接换签。换选只影响契合与签文，日分和七十连保持不变。</p>
    </section>;
}

function Comparison({report, current, navigate}: PanelProps) {
    const {uid, score, comparison} = report;
    const [friend, setFriend] = useState(comparison?.uid ?? '');
    const [error, setError] = useState('');
    const input = useRef<HTMLInputElement>(null);
    return <section id="compare" tabIndex={-1} aria-label="好友对比" className="report-panel compare">
        <div className="detail-heading"><h2>好友对比</h2><span>同日运势 · {report.date}</span></div>
        {comparison && <div className="duel">
            <span>UID {uid}<b>{score} · {report.level}</b></span>
            <i>{comparison.score === score ? '平分' : 'VS'}</i>
            <span>UID {comparison.uid}<b>{comparison.score} · {comparison.level}</b></span>
        </div>}
        <form onSubmit={e => {
            e.preventDefault();
            const compare = friend.trim();
            if (!isValidUid(compare) || compare === uid) {
                setError(compare === uid ? '请填写不同的 UID' : '请输入 6–12 位数字 UID');
                input.current?.focus();
                return;
            }
            navigate({...current, compare}, 'compare');
        }}>
            <label className={`uid-field ${error ? 'invalid' : ''}`}>
                <input ref={input} aria-label="好友 UID" value={friend} onChange={e => {
                    setFriend(e.target.value); setError('');
                }} aria-invalid={!!error} aria-describedby={error ? 'friend-error' : undefined}
                    inputMode="numeric" placeholder="输入好友 UID" autoComplete="off"/>
            </label>
            <button className="small-action" type="submit">比一比<ArrowRight size={15}/></button>
            {comparison && <button type="button" className="small-action"
                onClick={() => navigate({...current, compare: undefined}, 'compare')}>移除</button>}
        </form>
        {error && <p className="input-error" id="friend-error" role="alert">{error}</p>}
        {comparison ? <CompareLink report={report}/> : <p className="hint">输入好友的 UID 即可比较日分。对比页面的网址会包含双方 UID。</p>}
    </section>;
}

function ReturnToday({ current, navigate }: Pick<PanelProps, 'current' | 'navigate'>) {
    const [today, setToday] = useState(() => getLocalDateStr());
    useEffect(() => {
        const refresh = () => setToday(getLocalDateStr());
        const timer = setInterval(refresh, 30000);
        document.addEventListener('visibilitychange', refresh);
        return () => {
            clearInterval(timer);
            document.removeEventListener('visibilitychange', refresh);
        };
    }, []);
    if (current.date === today) return null;
    return <button className="return-today" onClick={() => navigate({...current, date: getLocalDateStr()}, 'reading')}>
        <CalendarDays size={14}/>回到今日
    </button>;
}

function Sheet({report, navigate}: {report: FortuneReport; navigate: Navigate}) {
    const {uid, scene, date, direction, hour, comparison} = report;
    const current: FortuneRequest = {uid, scene, date, v: 2, direction, hour, compare: comparison?.uid};
    const props = {report, current, navigate};
    const pulls = getDailyPulls(uid, date);
    return <>
        <div id="reading" role="group" aria-label={`签日 ${date}，${report.verse.title}，${report.score} 分`} tabIndex={-1} className="report-heading">
            <Link href={scene === 'jinzhou' ? '/' : `/scene/${scene}`}><ArrowLeft size={17}/> 重新问签</Link>
            <ReturnToday current={current} navigate={navigate}/>
            <span>{date}　{report.ganzhi}日 · {report.term}</span>
        </div>
        <Reading report={report} pulls={pulls}/>
        <Sections/>
        {comparison && <Comparison {...props}/>}
        <Recast {...props}/>
        <div id="pulls" role="group" aria-label="逐抽记录" tabIndex={-1}>
            <PullResults results={pulls.results}/>
        </div>
        <div id="calendar" role="group" aria-label="运势历" className="calendar-grid" tabIndex={-1}>
            <TrendChart days={report.days}/>
            <HistoryHeatmap days={report.days} onRead={date => navigate({...current, date}, 'calendar')}/>
        </div>
        {!comparison && <Comparison {...props}/>}
        <footer>非官方同人作品 <i/> 仅供娱乐，运势不影响实际唤取概率</footer>
    </>;
}

function Report({query, positions}: {query: string; positions: React.RefObject<Map<string, Destination>>}) {
    const router = useRouter();
    const {state, retry} = useReading(query);
    const selected = new URLSearchParams(query).get('scene');
    const scene = isScene(selected) ? selected : 'jinzhou';
    function navigate(input: FortuneRequest, origin: Destination) {
        const url = reportUrl(input);
        // Safari 点击按钮不一定聚焦，显式记下来源。离开报告页后自动释放。
        positions.current.set(query, origin);
        positions.current.set(url.split('?')[1], origin === 'compare' ? 'compare' : 'reading');
        if (url === window.location.pathname + window.location.search) retry();
        else router.push(url, {scroll:false});
    }
    useEffect(() => {
        if (state.status !== 'ready') return;
        const destination = positions.current.get(query);
        if (destination) jumpTo(destination);
    }, [state, query, positions]);

    return <Scenery report scene={scene}>
        <Navbar scene={scene} onRecent={uid => {
            saveRecentUid(uid);
            navigate({uid, scene, date: getLocalDateStr(), v: 2}, 'reading');
        }}/>
        <main className="report-body">
            <p className="sr-only" role="status" aria-atomic="true">
                {state.status === 'ready' && `解签完成，${state.report.verse.title}，${state.report.score} 分，${state.report.level}。`}
            </p>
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
    const positions = useRef(new Map<string, Destination>());
    return <Report key={query} query={query} positions={positions}/>;
}
