'use client';

import { FormEvent, useEffect, useRef, useState, useTransition } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { CircleUserRound, Feather, SunMoon, X } from 'lucide-react';
import Navbar, { Modal } from '@/components/Navbar';
import Choices from '@/components/Choices';
import Compass from '@/components/Compass';
import { Scenery, SceneTabs } from '@/components/Scenery';
import { directions, directionPhases, hours, sceneElements, type SceneId } from '@/lib/contract';
import { isValidUid, getLocalDateStr } from '@/lib/identity';
import { currentHour, isScene, readNickname, scenes, setNickname } from '@/lib/scenes';
import { reportUrl, saveRecentUid } from '@/lib/record';

// 魔法链接回跳时，地址栏带着一次性凭证（PKCE 的 ?code= 或 implicit 的 #access_token=）。
function authCallbackPending() {
    return process.env.NEXT_PUBLIC_CLOUD_SYNC === 'true' &&
        (new URLSearchParams(location.search).has('code') || new URLSearchParams(location.hash.slice(1)).has('access_token'));
}

function DayMark() {
    const [day, setDay] = useState('');
    useEffect(() => {
        const update = () => {
            const now = new Date();
            const lunar = new Intl.DateTimeFormat('zh-CN-u-ca-chinese', {
                month: 'long', day: 'numeric',
            }).formatToParts(now);
            const month = lunar.find(part => part.type === 'month')?.value;
            const n = Number(lunar.find(part => part.type === 'day')?.value);
            const digit = '十一二三四五六七八九'[n % 10];
            const date = n <= 10 ? '初' + digit : n === 20 ? '二十' : n === 30 ? '三十' : (n < 20 ? '十' : '廿') + digit;
            const prefix = month?.endsWith('月') && n && n <= 30 ? month + date : getLocalDateStr(now);
            setDay(prefix + '  ·  ' + hours[currentHour(now)] + '时');
        };
        update();
        const timer = setInterval(update, 30000);
        return () => clearInterval(timer);
    }, []);
    return <div className="day-mark"><SunMoon size={18}/>{day || '鸣潮每日运势'}<b /></div>;
}

// 原生 replaceState 会保留原路由树。报告页后退时，地址可能已经不同于静态页的 initialScene。
function sceneAtPath(pathname: string, initialScene: SceneId): SceneId {
    const id = pathname.match(/^\/scene\/([^/]+)$/)?.[1];
    if (isScene(id)) return id;
    // 兼容服务端将 /?scene=… 改写到对应的静态场景页。
    if (typeof window === 'undefined' || new URLSearchParams(window.location.search).has('scene')) return initialScene;
    return 'jinzhou';
}

export default function Home({initialScene}: {initialScene: SceneId}) {
    const router = useRouter();
    const pathname = usePathname();
    const [scene, setScene] = useState(() => sceneAtPath(pathname, initialScene));
    const [uid, setUid] = useState('');
    const [draft, setDraft] = useState<{ uid?: string; name: string }>();
    // 允许先起昵称再填 UID。已有 UID 的修改只作用于该玩家，空串表示主动清空。
    const targetUid = uid.trim();
    const editedName = draft && (!draft.uid || draft.uid === targetUid) ? draft.name : undefined;
    const name = editedName ?? (isValidUid(targetUid) ? readNickname(targetUid) : '');
    const [editing, setEditing] = useState(false);
    const [error, setError] = useState('');
    const [direction, setDirection] = useState<number>();
    const [hour, setHour] = useState<number>();
    const [animating, setAnimating] = useState(false);
    const [pending, startTransition] = useTransition();
    const casting = animating || pending;
    const uidInput = useRef<HTMLInputElement>(null);
    const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
    const signIn = useRef<Promise<unknown>>(undefined);

    useEffect(() => () => {
        clearTimeout(timer.current);
        timer.current = undefined;
    }, []);
    useEffect(() => {
        // 云收藏只挂在「最近查询」弹窗里，回跳凭证必须在到达时就交给 Supabase：客户端初始化会解析、保存并清掉它们。
        // 若等用户打开弹窗，先求签跳到报告页，凭证就随地址一起丢了。
        if (!authCallbackPending()) return;
        signIn.current = import('@/lib/supabase')
            .then(({ getSupabase, isSupabaseConfigured }) => isSupabaseConfigured ? getSupabase().auth.getSession() : null)
            .catch(() => null);
    }, []);
    useEffect(() => setScene(sceneAtPath(pathname, initialScene)), [pathname, initialScene]);

    function switchScene(next: SceneId) {
        // 只分享地点。使用 App Router 接管的原生 History API，保留输入和焦点，不增加后退步骤。
        // 若可选的云收藏登录回调仍待处理，避免覆盖其一次性参数。
        if (!authCallbackPending()) window.history.replaceState(null, '', next === 'jinzhou' ? '/' : '/scene/' + next);
        setScene(next);
    }

    function cast(target: string, nickname?: string) {
        if (casting) return;
        if (!isValidUid(target)) {
            setError('请输入 6–12 位数字 UID');
            uidInput.current?.focus();
            return;
        }
        setError('');
        setUid(target);
        setAnimating(true);
        const url = reportUrl({ v: 2, scene, uid: target, date: getLocalDateStr(), direction, hour });
        router.prefetch('/report');
        const id = setTimeout(async () => {
            // 回跳凭证保存完再离开首页；等待期间页面已卸载就作废。
            await signIn.current;
            if (timer.current !== id) return;
            saveRecentUid(target);
            if (nickname !== undefined) setNickname(target, nickname);
            startTransition(() => router.push(url));
            setAnimating(false);
        }, window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 820);
        timer.current = id;
    }

    function editNickname(e: FormEvent<HTMLFormElement>) {
        e.preventDefault();
        setDraft({
            uid: isValidUid(targetUid) ? targetUid : undefined,
            name: String(new FormData(e.currentTarget).get('nickname') || '').trim(),
        });
        setEditing(false);
    }

    return (
        <Scenery scene={scene}>
            <Navbar scene={scene} busy={casting}
                onRecent={id => cast(id, draft && (!draft.uid || draft.uid === id) ? draft.name : undefined)}/>
            <main className="hero">
                <div className="intro">
                    <DayMark />
                    <h1>听潮问签<span className="seal">鸣潮</span></h1>
                    <p className="tagline">{scenes[scene].motif}。</p>
                    <form onSubmit={e => { e.preventDefault(); cast(targetUid, editedName); }}>
                        <fieldset disabled={casting}>
                            <div className={`uid-field ${error ? 'invalid' : ''}`}>
                                <CircleUserRound size={20}/>
                                <input ref={uidInput} aria-label="游戏 UID" value={uid} aria-invalid={!!error}
                                    aria-describedby={error ? 'uid-error' : undefined}
                                    inputMode="numeric" enterKeyHint="go" autoComplete="off" placeholder="输入鸣潮 UID（6–12 位数字）"
                                    onChange={e => { setUid(e.target.value); setError(''); }} />
                                <button type="button" aria-label={name ? `设置昵称（当前：${name}）` : '设置昵称'}
                                    onClick={() => setEditing(true)}>
                                    <Feather size={16}/><span>{name || '昵称'}</span>
                                </button>
                            </div>
                            {error && <p role="alert" id="uid-error" className="input-error">{error}</p>}
                            <Choices direction={direction} hour={hour} onDirection={setDirection} onHour={setHour}/>
                            <button className="invoke" type="submit">
                                <span aria-hidden="true"/>{casting ? scenes[scene].action : (direction == null && hour == null ? '一键摇签' : '起盘求签')}<span aria-hidden="true"/>
                            </button>
                        </fieldset>
                    </form>
                </div>
                <div className="dial-wrap">
                    <Compass scene={scene} value={direction} onSelect={setDirection}
                        onActivate={() => cast(targetUid, editedName)} spinning={casting}/>
                    <div className="compass-guide" aria-live="polite">
                        {direction == null ? '拖动指针定向，轻点盘心求签' :
                            <><b>{directions[direction]}属{directionPhases[direction]}</b><i/>{scenes[scene].name}属{sceneElements[scene]}</>}
                    </div>
                </div>
            </main>
            <div className="destinations">
                <SceneTabs scene={scene} onChange={switchScene} disabled={casting}/>
                <footer>非官方同人作品 <i/> 仅供娱乐，运势不影响实际唤取概率</footer>
            </div>
            {editing && <Modal onClose={() => setEditing(false)} title="设置昵称">
                <form className="nick-form" onSubmit={editNickname}>
                    <p className="hint">选填，显示在报告与分享签笺上，不影响运势。</p>
                    <label className="uid-field">
                        <input name="nickname" aria-label="昵称" defaultValue={name} placeholder="你的昵称" maxLength={20} autoComplete="off"/>
                        <button type="button" aria-label="清空昵称" onClick={e => {
                            const input = e.currentTarget.form?.elements.namedItem('nickname') as HTMLInputElement;
                            input.value = '';
                            input.focus();
                        }}><X size={16}/></button>
                    </label>
                    <button type="submit" className="invoke">确定</button>
                </form>
            </Modal>}
        </Scenery>
    );
}
