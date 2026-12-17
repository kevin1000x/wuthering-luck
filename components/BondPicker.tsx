'use client';

import { useState } from 'react';
import { X } from 'lucide-react';
import { Modal } from './Navbar';
import { BOND_LIMIT } from '@/lib/bond';
import { bondOrdinals } from '@/lib/destiny';
import type { WutheringElement } from '@/lib/dailyLuck';
import { inSimulatedPool, resonatorById, resonators } from '@/lib/resonators';

// 与游戏内属性的排列一致。
const elements: WutheringElement[] = ['冷凝', '热熔', '导电', '气动', '衍射', '湮灭'];
const numerals = '一二三';

type Props = {
    initial: readonly string[];
    onSave: (ids: string[]) => void;
    onClose: () => void;
};

export default function BondPicker({ initial, onSave, onClose }: Props) {
    const [picked, setPicked] = useState<string[]>([...initial]);
    const [element, setElement] = useState<WutheringElement>();
    const [note, setNote] = useState('');
    const full = picked.length >= BOND_LIMIT;
    const changed = picked.join('.') !== initial.join('.');
    const list = element ? resonators.filter(item => item.element === element) : resonators;

    function toggle(id: string) {
        const name = resonatorById(id)?.name ?? '';
        if (picked.includes(id)) {
            setPicked(picked.filter(item => item !== id));
            setNote(`已移除${name}。`);
        } else if (full) {
            setNote('本命已满三位，先移除一位再选。');
        } else {
            setPicked([...picked, id]);
            setNote(`${name}记为${bondOrdinals[picked.length]}。`);
        }
    }

    return <Modal title="本命共鸣者" onClose={onClose}>
        <div className="bond-picker">
            <p className="hint">选出一到三位，按点选先后记为第一、第二、第三本命。命定之签会更常想起他们，七十连里相逢时也会为你点亮。</p>
            <ol className="bond-slots" aria-label="已选本命">
                {[0, 1, 2].map(slot => {
                    const item = picked[slot] ? resonatorById(picked[slot]) : undefined;
                    return <li key={slot} data-stars={item?.rarity}>
                        {item ? <button type="button" onClick={() => toggle(item.id)}
                            aria-label={`移除${bondOrdinals[slot]}${item.name}`}>
                            <span className="bond-seal" aria-hidden="true">{item.name[0]}</span>
                            <span className="bond-slot-name"><small>{bondOrdinals[slot]}</small>{item.name}</span>
                            <X size={14} aria-hidden="true"/>
                        </button> : <span className="bond-slot-empty"><i aria-hidden="true">{numerals[slot]}</i>虚位以待</span>}
                    </li>;
                })}
            </ol>
            <div className="bond-filter" role="group" aria-label="按属性筛选">
                <button type="button" aria-pressed={!element} onClick={() => setElement(undefined)}>全部</button>
                {elements.map(item => <button type="button" key={item} aria-pressed={element === item}
                    onClick={() => setElement(item)}>{item}</button>)}
            </div>
            <ul className="bond-grid" aria-label="共鸣者">
                {list.map(item => {
                    const rank = picked.indexOf(item.id);
                    const outside = !inSimulatedPool(item);
                    return <li key={item.id}>
                        <button type="button" data-stars={item.rarity} aria-pressed={rank >= 0}
                            aria-disabled={full && rank < 0 ? true : undefined} onClick={() => toggle(item.id)}
                            aria-label={`${item.name}，${item.rarity} 星，${item.element}，${item.weapon}${outside ? '，不在模拟卡池' : ''}${rank >= 0 ? '，' + bondOrdinals[rank] : ''}`}>
                            <span className="bond-seal" aria-hidden="true">{item.name[0]}</span>
                            <b>{item.name}</b>
                            <small>{item.element} · {item.weapon}</small>
                            {rank >= 0 && <i className="bond-rank" aria-hidden="true">{numerals[rank]}</i>}
                            {outside && <em aria-hidden="true">池外</em>}
                        </button>
                    </li>;
                })}
            </ul>
            <p className="bond-note" role="status">{note}</p>
            <p className="hint">标「池外」的共鸣者不在本站的模拟卡池里，不会出现在七十连中，但仍可能成为命定共鸣者。</p>
            <p className="hint">本命只存在这台设备，按 UID 分开记。分享链接会带上本命，好友打开看到的命定共鸣者与你相同。</p>
            <div className="bond-actions">
                <button type="button" className="invoke" disabled={!changed} onClick={() => onSave(picked)}>
                    {picked.length || !initial.length ? '结缘' : '清空本命'}
                </button>
            </div>
        </div>
    </Modal>;
}
