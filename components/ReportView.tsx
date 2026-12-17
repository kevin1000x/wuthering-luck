'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Compass, CalendarDays, RefreshCw, ScrollText, Sparkles, Stamp, Users } from 'lucide-react';
import Navbar from './Navbar';
import { SceneTabs, Scenery } from './Scenery';
import { CompareLink } from './ShareCard';
import PullResults from './PullResults';
import HistoryHeatmap from './HistoryHeatmap';
import TrendChart from './TrendChart';
import Choices from './Choices';
import HourTable from './HourTable';
import Destiny, { useBond } from './Destiny';
import { parseBond, saveBond } from '@/lib/bond';
import { getDailyPulls } from '@/lib/dailyLuck';
import { bondMeetings, destinyFor } from '@/lib/destiny';
import { getLocalDateStr, isValidUid } from '@/lib/identity';
import { sceneElements, type FortuneReport, type FortuneRequest } from '@/lib/contract';
import { resonatorById } from '@/lib/resonators';
import { isScene, scenes } from '@/lib/scenes';
import { reportUrl, saveRecentUid } from '@/lib/record';
import Reading from './Reading';
import { parseLink } from '@/lib/readingLink';
import { ReadingState, type PendingReading } from './ReadingState';

type Destination = 'reading' | 'destiny' | 'recast' | 'pulls' | 'calendar' | 'compare';
type Position = { section: Destination; selectedDate?: string };
type ReportState = PendingReading | { status: 'ready'; report: FortuneReport; position?: Position };

function useReading(query: string) {
    const [state, setState] = useState<ReportState>({status: 'loading'});
    const [attempt, retry] = useState(0);
    useEffect(() => {
        const params = new URLSearchParams(query);
        const input = parseLink(params);
        if ('status' in input) {
            setState(input);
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
                    if (active) setState(res.status === 400
                        ? {status: 'invalid', reason: '请检查问签信息，或向分享者索取完整链接。'}
                        : {status: 'error', reason: '解签服务暂时不可用，请稍后再试。'});
                    return;
                }
                const report: FortuneReport = await res.json();
                if (active) setState({status: 'ready', report, position: window.history.state?.wlPosition});
            } catch {
                if (active) setState({
                    status: 'error',
                    reason: controller.signal.aborted ? '等待时间过长，请重新连接。' :
                        navigator.onLine ? '连接中断，请检查网络后再试。' : '当前处于离线状态，联网后可以继续解签。',
                });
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

function jumpTo(id: Destination) {
    const el = document.getElementById(id);
    el?.focus({preventScroll: true});
    if (id === 'reading') window.scrollTo(0, 0);
    else el?.scrollIntoView({block: 'start'});
}

function Sections() {
    const items = [
        ['reading', '签文', ScrollText], ['destiny', '命定', Stamp], ['recast', '择境', Compass],
        ['pulls', '七十连', Sparkles], ['calendar', '运势历', CalendarDays], ['compare', '好友对比', Users],
    ] as const;
    return <nav className="sections" aria-label="报告章节">
        {items.map(([id, label, Icon]) => <button key={id} type="button" onClick={() => jumpTo(id)}>
            <Icon size={17}/>{label}
        </button>)}
    </nav>;
}

type Navigate = (input: FortuneRequest, origin: Destination) => void;
type PanelProps = {report: FortuneReport; current: FortuneRequest; navigate: Navigate};

/** 换到推荐组合：方位与时辰取此地最优，场景、日期和好友不变。 */
function recommendedInput(report: FortuneReport, current: FortuneRequest): FortuneRequest {
    return {...current, direction: report.bestDirection, hour: report.bestHour};
}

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
            {!best && <button className="small-action optimal-button"
                onClick={() => navigate(recommendedInput(report, current), 'recast')}>取推荐方位与吉时</button>}
        </div>
        {report.explanation && <HourTable report={report} direction={direction} hour={hour} onHour={setHour}/>}
        <p className="hint">点选其他场景直接换签。换选只影响契合与签文，日分和七十连保持不变。</p>
    </section>;
}

function Comparison({report, current, navigate, bond}: PanelProps & {bond: readonly string[]}) {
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
        {comparison ? <CompareLink report={report} bond={bond}/> : <p className="hint">输入好友的 UID 即可比较日分。对比页面的网址会包含双方 UID。</p>}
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

function Sheet({report, navigate, selectedDate, bondParam}: {
    report: FortuneReport; navigate: Navigate; selectedDate?: string; bondParam: string | null;
}) {
    const {uid, scene, date, direction, hour, comparison} = report;
    const current: FortuneRequest = {uid, scene, date, v: 2, direction, hour, compare: comparison?.uid};
    const props = {report, current, navigate};
    const pulls = getDailyPulls(uid, date);
    const bond = useBond(uid, bondParam);
    const [notice, setNotice] = useState('');
    const destiny = destinyFor({uid, date, scene, luckyElement: report.luckyElement, bond: bond.ids, results: pulls.results});
    const meetings = bondMeetings(pulls.results, bond.ids);

    function keepBond(ids: string[]) {
        const saved = saveBond(uid, ids);
        // 存进本机后改由本机记录提供本命，链接里的本命随之去掉；本机存不下时把选择留在当前链接里。都不新增历史记录。
        if (bond.linked || !saved) {
            // 只传本站自己的状态：带着 Next 的内部标记（__NA）调用时，Next 视为内部跳转，不会同步 useSearchParams。
            const {wlPosition} = window.history.state ?? {};
            window.history.replaceState({wlPosition}, '', reportUrl({...current, bond: saved ? [] : ids}));
        }
        const names = ids.flatMap(id => resonatorById(id)?.name ?? []).join('、');
        setNotice(!saved ? '浏览器未允许本地存储，本命只保留在当前链接里。' : names ? `已结缘：${names}。` : '已清空本命。');
    }

    return <>
        <div id="reading" role="group" aria-label={`签日 ${date}，${report.verse.title}，${report.score} 分`} tabIndex={-1} className="report-heading">
            <Link href={scene === 'jinzhou' ? '/' : `/scene/${scene}`}><ArrowLeft size={17}/> 重新问签</Link>
            <ReturnToday current={current} navigate={navigate}/>
            <span>{date}　{report.ganzhi}日 · {report.term}</span>
        </div>
        <Reading report={report} pulls={pulls} destiny={destiny.resonator} bond={bond.ids} meetings={meetings.length}
            onRecommend={() => navigate(recommendedInput(report, current), 'reading')}/>
        <Sections/>
        {comparison && <Comparison {...props} bond={bond.ids}/>}
        <Destiny date={date} destiny={destiny} bond={bond.ids} linked={bond.linked} meetings={meetings}
            notice={notice} onSave={keepBond}/>
        <Recast {...props}/>
        <div id="pulls" role="group" aria-label="逐抽记录" tabIndex={-1}>
            <PullResults results={pulls.results} meetings={meetings}/>
        </div>
        <div id="calendar" role="group" aria-label="运势历" className="calendar-grid" tabIndex={-1}>
            <TrendChart days={report.days}/>
            <HistoryHeatmap days={report.days} selectedDate={selectedDate}
                onRead={date => navigate({...current, date}, 'calendar')}/>
        </div>
        {!comparison && <Comparison {...props} bond={bond.ids}/>}
        <footer>非官方同人作品 <i/> 仅供娱乐，运势不影响实际唤取概率</footer>
    </>;
}

function Report({query, bondParam}: {query: string; bondParam: string | null}) {
    const {state, retry} = useReading(query);
    const selected = new URLSearchParams(query).get('scene');
    const scene = isScene(selected) ? selected : 'jinzhou';
    function navigate(input: FortuneRequest, origin: Destination) {
        // 同一 UID 内换签时保留链接里的本命；换到别的 UID 不带过去。
        const sameUid = new URLSearchParams(query).get('uid') === input.uid;
        const url = reportUrl({...input, bond: sameUid ? parseBond(bondParam) : undefined});
        // 相同的签可能在历史中出现多次，各自记录来源。使用 App Router 支持的 History API。
        const from: Position = {section: origin, selectedDate: origin === 'calendar' ? input.date : undefined};
        const to: Position = {section: origin === 'compare' ? 'compare' : 'reading'};
        const same = url === window.location.pathname + window.location.search;
        window.history.replaceState({...window.history.state, wlPosition: same ? to : from}, '');
        if (same) retry();
        else window.history.pushState({wlPosition: to}, '', url);
    }
    useEffect(() => {
        if (state.status !== 'ready') return;
        const destination = state.position;
        if (destination?.selectedDate) {
            // 窄屏下周曲线在上方。直接聚焦回看过的日期，便于继续用方向键选日。
            const day = document.querySelector<HTMLButtonElement>('#calendar button[aria-pressed="true"]');
            if (day) {
                day.focus({preventScroll: true});
                day.scrollIntoView({block: 'center'});
                return;
            }
        }
        if (destination) jumpTo(destination.section);
    }, [state]);

    return <Scenery report scene={scene}>
        <Navbar scene={scene} onRecent={uid => {
            saveRecentUid(uid);
            navigate({uid, scene, date: getLocalDateStr(), v: 2}, 'reading');
        }}/>
        <main className="report-body">
            <p className="sr-only" role="status" aria-atomic="true">
                {state.status === 'ready' && `解签完成，${state.report.verse.title}，${state.report.score} 分，${state.report.level}。`}
            </p>
            {state.status === 'ready' ? <Sheet key={state.report.date} report={state.report} bondParam={bondParam}
                navigate={navigate} selectedDate={state.position?.selectedDate}/> :
                <ReadingState state={state} scene={scene} retry={retry}/>}
        </main>
    </Scenery>;
}

export default function ReportView() {
    // 本命只影响命定与高亮：不进入求签请求，改动时也不重新解签。
    const params = new URLSearchParams(useSearchParams().toString());
    const bondParam = params.get('bond');
    params.delete('bond');
    const query = params.toString();
    return <Report key={query} query={query} bondParam={bondParam}/>;
}
