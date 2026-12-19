'use client';

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Feather } from 'lucide-react';
import BondPicker from './BondPicker';
import { BOND_EVENT, BOND_KEY, loadBond, parseBond } from '@/lib/bond';
import { reasonText, type Destiny as DestinyResult, type Meeting } from '@/lib/destiny';
import { getLocalDateStr } from '@/lib/identity';
import { inSimulatedPool, resonatorById } from '@/lib/resonators';

/** 链接里的本命优先（分享出去的签保持原样），否则读本机为该 UID 保存的本命。 */
export function useBond(uid: string, bondParam: string | null) {
    const linked = useMemo(() => parseBond(bondParam), [bondParam]);
    const [local, setLocal] = useState(() => loadBond(uid));
    useEffect(() => {
        const refresh = () => setLocal(loadBond(uid));
        const onStorage = (event: StorageEvent) => {
            if (event.key === null || event.key === BOND_KEY) refresh();
        };
        refresh();
        window.addEventListener(BOND_EVENT, refresh);
        window.addEventListener('storage', onStorage);
        return () => {
            window.removeEventListener(BOND_EVENT, refresh);
            window.removeEventListener('storage', onStorage);
        };
    }, [uid]);
    return { ids: linked ?? local, linked: linked !== undefined };
}

type Reveal = 'shown' | 'pending';

// 印章滚动到眼前才落下。减少动态效果或不支持 IntersectionObserver 时直接显示。
function useReveal() {
    const ref = useRef<HTMLDivElement>(null);
    const [reveal, setReveal] = useState<Reveal>('shown');
    useLayoutEffect(() => {
        const el = ref.current;
        if (!el || typeof IntersectionObserver !== 'function' ||
            window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
        const box = el.getBoundingClientRect();
        if (box.top < window.innerHeight * .85 && box.bottom > 0) return;
        setReveal('pending');
        const observer = new IntersectionObserver(([entry]) => {
            if (!entry.isIntersecting) return;
            setReveal('shown');
            observer.disconnect();
        }, { threshold: .4 });
        observer.observe(el);
        return () => observer.disconnect();
    }, []);
    return { ref, reveal };
}

function clauses(line: string) {
    const comma = line.indexOf('，');
    return comma < 0 ? [line] : [line.slice(0, comma + 1), line.slice(comma + 1)];
}

function dayLabel(date: string) {
    if (date === getLocalDateStr()) return '今日';
    const [, month, day] = date.split('-').map(Number);
    return `${month} 月 ${day} 日`;
}

type Props = {
    date: string;
    destiny: DestinyResult;
    bond: readonly string[];
    linked: boolean;
    meetings: readonly Meeting[];
    notice: string;
    onSave: (ids: string[]) => void;
};

export default function Destiny({ date, destiny, bond, linked, meetings, notice, onSave }: Props) {
    const [open, setOpen] = useState(false);
    const { ref, reveal } = useReveal();
    const { resonator, reasons } = destiny;
    const chosen = bond.flatMap(id => resonatorById(id) ?? []);
    const [glyph] = resonator.name;
    const day = dayLabel(date);

    return <section id="destiny" className="report-panel destiny" tabIndex={-1} aria-labelledby="destiny-title">
        <div className="detail-heading">
            <h2 id="destiny-title">命定共鸣者</h2>
            <span>{day}命定 · 依 UID、签日与本命而定</span>
        </div>
        <div ref={ref} className="destiny-card" data-stars={resonator.rarity} data-reveal={reveal} data-glyph={glyph}>
            <div className="destiny-seal" aria-hidden="true"><span>{glyph}</span></div>
            <div className="destiny-copy">
                <p className="destiny-kicker">
                    <span>{resonator.element}</span><i/><span>{resonator.weapon}</span><i/>
                    <span className="destiny-stars"><span aria-hidden="true">{'★'.repeat(resonator.rarity)}</span>
                        <span className="sr-only">{resonator.rarity} 星</span></span>
                </p>
                <h3 className="destiny-name">{resonator.name}</h3>
                <ul className="destiny-reasons" aria-label="命定缘由">
                    {reasons.length ? reasons.map(reason => <li key={reason.kind} data-kind={reason.kind}>{reasonText(reason)}</li>)
                        : <li>随缘而至</li>}
                </ul>
            </div>
            {/* 宽屏竖排成两行，窄屏横排。 */}
            <p className="destiny-line">{clauses(resonator.line).map(part => <span key={part}>{part}</span>)}</p>
        </div>
        <div className="bond-strip">
            <div className="bond-head">
                <span>本命共鸣者</span>
                <small>{linked ? '随分享链接而来' : chosen.length ? `已结缘 ${chosen.length} 位` : '尚未结缘'}</small>
            </div>
            {chosen.length ? <ol className="bond-list">
                {chosen.map((item, rank) => {
                    const met = meetings.filter(meeting => meeting.rank === rank);
                    return <li key={item.id} data-stars={item.rarity} data-met={met.length ? '' : undefined}>
                        <span className="bond-seal" aria-hidden="true">{item.name[0]}</span>
                        <span>
                            <b>{item.name}</b>
                            <small>{met.length ? `七十连第 ${met.map(m => m.pull).join('、')} 抽相逢`
                                : inSimulatedPool(item) ? `${day === '今日' ? '今日' : '当日'}七十连未遇` : '不在模拟卡池'}</small>
                        </span>
                    </li>;
                })}
            </ol> : <p className="bond-empty">选出一到三位本命，命定之签会更常想起他们；七十连里相逢时，也会为你点亮。</p>}
            <button type="button" className="small-action" aria-haspopup="dialog" onClick={() => setOpen(true)}>
                <Feather size={15} aria-hidden="true"/>{chosen.length ? '更换本命' : '结缘本命'}
            </button>
        </div>
        <p className="hint bond-notice" role="status">{notice}</p>
        <p className="detail-foot">命定与本命仅供娱乐，不改变日分、七十连或游戏实际概率。</p>
        {open && <BondPicker initial={bond} onClose={() => setOpen(false)} onSave={ids => {
            setOpen(false);
            onSave(ids);
        }}/>}
    </section>;
}
