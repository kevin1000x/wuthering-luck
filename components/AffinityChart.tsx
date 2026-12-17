'use client';

import {
    Bar,
    BarChart,
    Cell,
    ReferenceLine,
    ResponsiveContainer,
    Tooltip,
    XAxis,
    YAxis,
} from 'recharts';
import { AFFINITY_KINDS, type TagKind, type TraitAffinity } from '@/lib/preferenceModel';
import type { ProfileDepth } from '@/lib/preference';

interface AffinityChartProps {
    affinities: readonly TraitAffinity[];
    depth: ProfileDepth;
}

interface ChartRow {
    key: string;
    label: string;
    affinity: number;
}

interface TipProps {
    active?: boolean;
    payload?: Array<{ payload?: ChartRow }>;
}

function kindTitle(kind: TagKind): string {
    switch (kind) {
        case 'element':
            return '属性';
        case 'weapon':
            return '武器';
        case 'bodyType':
            return '体型';
        case 'region':
            return '地区';
        case 'gender':
            return '性别';
        case 'rarity':
            return '稀有度';
        default: {
            const exhaustive: never = kind;
            return exhaustive;
        }
    }
}

function depthCaption(depth: ProfileDepth): string {
    switch (depth) {
        case 'preliminary':
            return '不足 5 组对比，条形会靠向本命先验，不代表统计置信。';
        case 'initial':
            return '这是最多 10 组对比上的岭回归系数，没有置信区间。';
        default: {
            const exhaustive: never = depth;
            return exhaustive;
        }
    }
}

function AffinityTip({ active, payload }: TipProps) {
    const row = payload?.[0]?.payload;
    if (!active || !row) return null;
    return (
        <div className="panel px-3 py-2">
            <p className="text-sm text-white">{row.label}</p>
            <p className="text-sm text-ww-gold tabular-nums">{row.affinity.toFixed(2)}</p>
        </div>
    );
}

function KindBars({ title, rows }: { title: string; rows: readonly ChartRow[] }) {
    const height = rows.length * 32 + 8;
    return (
        <div>
            <p className="text-xs text-white/50 font-display tracking-[0.16em] mb-1">{title}</p>
            <div style={{ height }}>
                <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                        layout="vertical"
                        data={[...rows]}
                        margin={{ top: 4, right: 12, bottom: 0, left: 4 }}
                    >
                        <XAxis
                            type="number"
                            tick={{ fill: 'rgba(255,255,255,0.45)', fontSize: 11 }}
                            tickFormatter={(value: number) => value.toFixed(1)}
                            axisLine={false}
                            tickLine={false}
                        />
                        <YAxis
                            type="category"
                            dataKey="label"
                            width={84}
                            reversed
                            tick={{ fill: 'rgba(255,255,255,0.72)', fontSize: 12 }}
                            axisLine={false}
                            tickLine={false}
                        />
                        <Tooltip content={<AffinityTip />} cursor={{ fill: 'rgba(255,255,255,0.04)' }} />
                        <ReferenceLine x={0} stroke="rgba(212,175,55,0.45)" />
                        <Bar dataKey="affinity" barSize={10} isAnimationActive={false}>
                            {rows.map((row) => (
                                <Cell
                                    key={row.key}
                                    fill={row.affinity >= 0 ? '#d4af37' : 'rgba(255,255,255,0.35)'}
                                />
                            ))}
                        </Bar>
                    </BarChart>
                </ResponsiveContainer>
            </div>
        </div>
    );
}

export default function AffinityChart({ affinities, depth }: AffinityChartProps) {
    if (affinities.length === 0) {
        return <p className="text-sm text-white/60">还没有可画的亲和度。</p>;
    }
    return (
        <div>
            <p className="text-sm text-white/60 leading-relaxed mb-3">
                条形是各标签的岭回归系数。正值表示在这些对比里更常被留下的方向。{depthCaption(depth)}
            </p>
            <ul className="sr-only">
                {affinities.map((item) => (
                    <li key={`${item.kind}-${item.value}`}>
                        {kindTitle(item.kind)} {item.value} {item.affinity.toFixed(2)}
                    </li>
                ))}
            </ul>
            <div className="grid md:grid-cols-2 gap-4">
                {AFFINITY_KINDS.map((kind) => {
                    const rows = affinities
                        .filter((item) => item.kind === kind)
                        .map((item) => ({
                            key: `${item.kind}-${item.value}`,
                            label: item.value,
                            affinity: item.affinity,
                        }))
                        .sort((left, right) => right.affinity - left.affinity);
                    return <KindBars key={kind} title={kindTitle(kind)} rows={rows} />;
                })}
            </div>
        </div>
    );
}
