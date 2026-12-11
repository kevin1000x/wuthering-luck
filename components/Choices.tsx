'use client';

import { ChevronDown, Clock3, Compass as CompassIcon } from 'lucide-react';
import { directions, hours } from '@/lib/contract';
import { currentHour, hourRange } from '@/lib/scenes';

interface Props {
    direction?: number;
    hour?: number;
    onDirection: (n?: number) => void;
    onHour: (n?: number) => void;
}

export default function Choices({ direction, hour, onDirection, onHour }: Props) {
    return <div className="choices">
        <label>
            <CompassIcon size={18}/><span>{direction == null ? '随缘定向' : directions[direction]}</span>
            <ChevronDown size={16}/>
            <select aria-label="选择方位" value={direction ?? ''} onChange={e => onDirection(e.target.value === '' ? undefined : Number(e.target.value))}>
                <option value="">随缘定向</option>
                {directions.map((d, i) => <option key={i} value={i}>{d}</option>)}
            </select>
        </label>
        <label>
            <Clock3 size={18}/><span>{hour == null ? '随缘择时' : hours[hour] + '时'}</span>
            <ChevronDown size={16}/>
            <select aria-label="选择时辰" value={hour ?? ''} onChange={e => {
                const value = e.target.value;
                onHour(value === '' ? undefined : value === 'now' ? currentHour() : Number(value));
            }}>
                <option value="">随缘择时</option>
                <option value="now">取当前时辰</option>
                {hours.map((h, i) => <option key={i} value={i}>{h}时 · {hourRange(i)}</option>)}
            </select>
        </label>
    </div>;
}
