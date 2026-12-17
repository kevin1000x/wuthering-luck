'use client';

import { useMemo } from 'react';
import CharacterMark from '@/components/CharacterMark';
import AffinityChart from '@/components/AffinityChart';
import PosterActions from '@/components/PosterActions';
import { elementIcons } from '@/components/elementVisuals';
import { getCharacterById, isPullableCharacterName } from '@/lib/characterCatalog';
import { alignmentTitle, type DestinyReading } from '@/lib/destiny';
import { fortuneTier, type FortuneTier } from '@/lib/fortuneTier';
import type { PosterInput } from '@/lib/posters';
import { consistencySentence, skipPreference, type PreferenceProfile } from '@/lib/preference';

interface DestinyPanelProps {
    ready: boolean;
    reading: DestinyReading | null;
    profile: PreferenceProfile | null;
    skipped: boolean;
    posterInput: PosterInput | null;
    onEdit: () => void;
}

function tierClass(tier: FortuneTier): string {
    switch (tier) {
        case 'great':
            return 'bg-ww-gold/75';
        case 'fair':
            return 'bg-ww-mint/70';
        case 'watch':
            return 'bg-ww-amber/70';
        case 'low':
            return 'bg-ww-danger/70';
        default: {
            const exhaustive: never = tier;
            return exhaustive;
        }
    }
}

function alignmentClass(band: DestinyReading['alignment']): string {
    switch (band) {
        case '高':
            return 'text-ww-mint';
        case '中':
            return 'text-ww-amber';
        case '低':
            return 'text-white/75';
        case '未设置':
            return 'text-white/55';
        default: {
            const exhaustive: never = band;
            return exhaustive;
        }
    }
}

export default function DestinyPanel({
    ready,
    reading,
    profile,
    skipped,
    posterInput,
    onEdit,
}: DestinyPanelProps) {
    const outsidePool = useMemo(() => {
        if (!profile) return [];
        return profile.favoriteIds.flatMap((id) => {
            const character = getCharacterById(id);
            if (!character || isPullableCharacterName(character.name)) return [];
            return [character.name];
        });
    }, [profile]);

    return (
        <section id="destiny-posters" className="reveal-in scroll-mt-28" aria-labelledby="destiny-heading">
            <div className="section-head mb-4">
                <span className="index">02</span>
                <h3 id="destiny-heading" className="text-lg md:text-xl font-bold text-white font-display tracking-wide whitespace-nowrap">
                    今日命定共鸣者
                </h3>
                <span className="text-xs text-white/45 font-display tracking-[0.25em] uppercase">Destined</span>
                <span className="rule" />
            </div>

            <div className="hud-panel corner-brackets p-6 md:p-8 space-y-6">
                {!ready || !reading ? (
                    <p className="text-white/55 text-sm font-display">正在读取本机的本命画像…</p>
                ) : (
                    <>
                        <div className="flex items-center gap-4">
                            <CharacterMark name={reading.character.name} rarity={reading.character.rarity} />
                            <div className="min-w-0">
                                <p className="text-white/45 text-xs font-display tracking-[0.18em]">命定共鸣者</p>
                                <p className="text-2xl font-display text-white truncate">{reading.character.name}</p>
                                <p className="text-sm text-white/60">
                                    {reading.character.region} · {reading.character.element} · {reading.character.weapon}
                                </p>
                            </div>
                        </div>

                        <div className="grid sm:grid-cols-3 gap-3">
                            <div className="panel rounded-sm p-4">
                                <p className="text-white/45 text-xs font-display tracking-[0.16em] mb-2">幸运属性</p>
                                <div className="flex items-center gap-2 text-white">
                                    {elementIcons[reading.luckyElement]}
                                    <span className="font-display text-lg">{reading.luckyElement}</span>
                                </div>
                            </div>
                            <div className="panel rounded-sm p-4">
                                <p className="text-white/45 text-xs font-display tracking-[0.16em] mb-2">偏好契合</p>
                                <p className={`font-display text-lg ${alignmentClass(reading.alignment)}`}>
                                    {reading.alignment} · {alignmentTitle(reading.alignment)}
                                </p>
                                <ul className="mt-2 space-y-1 text-xs text-white/55 leading-relaxed">
                                    {reading.alignmentReasons.map((reason) => (
                                        <li key={reason}>{reason}</li>
                                    ))}
                                </ul>
                            </div>
                            <div className="panel rounded-sm p-4">
                                <p className="text-white/45 text-xs font-display tracking-[0.16em] mb-2">心愿命中</p>
                                {reading.wishlistHits.length === 0 ? (
                                    <p className="text-sm text-white/70 leading-relaxed">七十连没有点到本命。</p>
                                ) : (
                                    <ul className="space-y-1 text-sm text-white/80">
                                        {reading.wishlistHits.slice(0, 6).map((hit) => (
                                            <li key={`${hit.pullIndex}-${hit.name}`}>
                                                第 {hit.pullIndex} 抽 · {hit.name}
                                            </li>
                                        ))}
                                    </ul>
                                )}
                                {outsidePool.length > 0 && (
                                    <p className="mt-2 text-xs text-white/50 leading-relaxed">
                                        {outsidePool.join('、')}不在可抽取卡池里，七十连不会点到。
                                    </p>
                                )}
                            </div>
                        </div>

                        <div className="panel rounded-sm p-4 md:p-5">
                            <p className="text-white/45 text-xs font-display tracking-[0.16em] mb-2">今日签文</p>
                            <p className="text-white/80 leading-relaxed">{reading.story}</p>
                        </div>

                        <div>
                            <p className="text-white/45 text-xs font-display tracking-[0.16em] mb-3">七日趋势</p>
                            <div className="flex items-end gap-2 h-24">
                                {posterInput?.trend.map((point) => (
                                    <div key={point.label} className="flex-1 flex flex-col items-center justify-end h-full gap-1">
                                        <span className="text-xs text-white/55 tabular-nums">{point.score}</span>
                                        <div
                                            className={`w-full max-w-8 ${tierClass(fortuneTier(point.score))} ${point.label === '今天' ? 'outline outline-1 outline-ww-gold' : ''}`}
                                            style={{ height: `${Math.max(8, Math.round(point.score * 0.56))}px` }}
                                        />
                                        <span className="text-xs text-white/50">{point.label}</span>
                                    </div>
                                ))}
                            </div>
                            <p className="mt-3 text-sm text-white/60">{reading.trendNote}</p>
                            <p className="mt-1 text-sm text-white/60">{reading.historyNote}</p>
                        </div>

                        <p className="text-sm text-white/55 leading-relaxed border-t border-[color:var(--gold-hair)] pt-4">
                            {reading.depthNote}
                        </p>

                        {profile && (
                            <div className="border-t border-[color:var(--gold-hair)] pt-4">
                                <p className="text-white/45 text-xs font-display tracking-[0.16em] mb-2">偏好亲和</p>
                                <p className="text-sm text-white/60 leading-relaxed mb-3">{consistencySentence(profile)}</p>
                                <AffinityChart affinities={profile.affinities} depth={profile.depth} />
                            </div>
                        )}

                        {posterInput && <PosterActions input={posterInput} />}

                        <div className="flex flex-wrap items-center gap-2">
                            <button
                                type="button"
                                onClick={onEdit}
                                className="tech-button min-h-11 px-4 text-sm font-display text-ww-gold"
                            >
                                {profile ? '修改本命' : '选择本命角色'}
                            </button>
                            <a
                                href="#friend-compat"
                                className="inline-flex items-center min-h-11 px-4 text-sm font-display text-white/60 border border-white/15 hover:text-ww-gold"
                            >
                                好友兼容
                            </a>
                            {!profile && !skipped && (
                                <button
                                    type="button"
                                    onClick={() => {
                                        skipPreference();
                                    }}
                                    className="min-h-11 px-4 text-sm font-display text-white/60 border border-white/15 hover:text-white"
                                >
                                    以后再说
                                </button>
                            )}
                        </div>
                    </>
                )}
            </div>
        </section>
    );
}
