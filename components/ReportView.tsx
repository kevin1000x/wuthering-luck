'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Copy, Scan } from 'lucide-react';
import { getCharacterById } from '@/lib/characterCatalog';
import { getDailyFortune, generateTrendData, getFortuneForDate, getLocalDateStr, isValidUid } from '@/lib/dailyLuck';
import { alignmentTitle, buildDestinyReading } from '@/lib/destiny';
import type { PosterInput } from '@/lib/posters';
import { tagLabel } from '@/lib/preference';
import ScoreDisplay from '@/components/ScoreDisplay';
import TrendChart from '@/components/TrendChart';
import PullResults from '@/components/PullResults';
import ROIAnalysis from '@/components/ROIAnalysis';
import CompareCard from '@/components/CompareCard';
import HistoryHeatmap from '@/components/HistoryHeatmap';
import DestinyPanel from '@/components/DestinyPanel';
import FavoriteOnboarding from '@/components/FavoriteOnboarding';
import FriendCompat from '@/components/FriendCompat';
import WaveDecoration from '@/components/WaveDecoration';
import Navbar from '@/components/Navbar';
import { usePreference } from '@/components/usePreference';
import { elementIcons, ELEMENT_ECHO_SETS } from '@/components/elementVisuals';
import { buildRecordText, buildCompareLink } from '@/lib/record';

/**
 * /report 结果页视图。
 * UID 与对比对象全部来自 URL 参数（可分享、可回退），
 * 数据由确定性算法同步计算，无需加载状态。
 */
export default function ReportView() {
    const searchParams = useSearchParams();
    const uid = searchParams.get('uid') ?? '';
    const compareUid = searchParams.get('compare') ?? '';

    const uidValid = isValidUid(uid);
    const compareValid = isValidUid(compareUid);

    const fortune = useMemo(
        () => (uidValid ? getDailyFortune(uid) : null),
        [uid, uidValid]
    );
    const trendData = useMemo(
        () => (uidValid ? generateTrendData(uid) : []),
        [uid, uidValid]
    );
    const compareData = useMemo(
        () => (compareValid ? getDailyFortune(compareUid) : null),
        [compareUid, compareValid]
    );

    const [copied, setCopied] = useState<'record' | 'link' | null>(null);
    const [editorOpen, setEditorOpen] = useState(false);
    const { ready: preferenceReady, profile, skipped } = usePreference();

    const historySummary = useMemo(() => {
        if (!uidValid) return { avg: 0, delta: 0 };
        const scores: number[] = [];
        const now = new Date();
        for (let i = 29; i >= 0; i -= 1) {
            const day = new Date(now);
            day.setDate(day.getDate() - i);
            scores.push(getFortuneForDate(uid, getLocalDateStr(day)));
        }
        const todayScore = scores[scores.length - 1] ?? 0;
        const yesterdayScore = scores[scores.length - 2] ?? todayScore;
        const avg = Math.round(scores.reduce((sum, score) => sum + score, 0) / scores.length);
        return { avg, delta: todayScore - yesterdayScore };
    }, [uid, uidValid]);

    const reading = useMemo(() => {
        if (!fortune || !preferenceReady) return null;
        return buildDestinyReading({
            uid: fortune.userId,
            date: fortune.date,
            luckyElement: fortune.luckyElement,
            pulls: fortune.simulatedPull.results.map((pull) => ({
                name: pull.name,
                rarity: pull.rarity,
            })),
            profile,
            trend: trendData.map((point) => ({ label: point.label, score: point.score })),
            historyAvg: historySummary.avg,
            historyDelta: historySummary.delta,
        });
    }, [fortune, preferenceReady, profile, trendData, historySummary]);

    const wishlistNames = useMemo(() => {
        if (!profile) return undefined;
        return profile.favoriteIds.flatMap((id) => {
            const name = getCharacterById(id)?.name;
            return name ? [name] : [];
        });
    }, [profile]);

    const posterInput = useMemo<PosterInput | null>(() => {
        if (!fortune || !reading) return null;
        const favorites = profile?.favoriteIds.flatMap((id) => {
            const character = getCharacterById(id);
            if (!character) return [];
            return [{
                name: character.name,
                element: character.element,
                weapon: character.weapon,
                rarity: character.rarity,
            }];
        }) ?? [];
        const hitNames = reading.wishlistHits.reduce<string[]>((names, hit) => {
            if (!names.includes(hit.name)) names.push(hit.name);
            return names;
        }, []);
        return {
            uid: fortune.userId,
            date: fortune.date,
            luckScore: fortune.luckScore,
            luckLevel: fortune.luckLevel,
            luckyElement: fortune.luckyElement,
            pullCount: fortune.simulatedPull.pullCount,
            fiveStars: fortune.simulatedPull.totalFiveStars,
            fourStars: fortune.simulatedPull.totalFourStars,
            wishlistHitNames: hitNames,
            story: reading.story,
            alignmentLabel: `${reading.alignment} · ${alignmentTitle(reading.alignment)}`,
            trend: trendData.map((point) => ({ label: point.label, score: point.score })),
            historyAvg: historySummary.avg,
            historyDelta: historySummary.delta,
            depthNote: reading.depthNote,
            destinedName: reading.character.name,
            destinedElement: reading.character.element,
            destinedWeapon: reading.character.weapon,
            destinedRegion: reading.character.region,
            profile: profile
                ? {
                    depth: profile.depth,
                    comparisonCount: profile.comparisons.length,
                    favorites,
                    tagLabels: profile.tags.map((tag) => tagLabel(tag)),
                }
                : null,
            friend: null,
        };
    }, [fortune, reading, profile, trendData, historySummary]);

    const handleCopyRecord = async () => {
        if (!fortune) return;
        try {
            await navigator.clipboard.writeText(buildRecordText(fortune, window.location.origin));
            setCopied('record');
            setTimeout(() => setCopied(null), 2000);
        } catch {
            setCopied(null);
        }
    };

    const handleCopyCompareLink = async () => {
        if (!fortune) return;
        try {
            const link = buildCompareLink(fortune.userId, compareData?.userId ?? null, window.location.origin);
            await navigator.clipboard.writeText(link);
            setCopied('link');
            setTimeout(() => setCopied(null), 2000);
        } catch {
            setCopied(null);
        }
    };

    // 链接无效：给出去路而不是死页
    if (!fortune) {
        return (
            <main className="min-h-screen relative overflow-hidden">
                <Navbar />
                <WaveDecoration />
                <div className="relative z-10 max-w-6xl mx-auto px-4 pt-44 pb-12 text-center">
                    <Scan className="w-14 h-14 mx-auto mb-6 text-white/30" />
                    <p className="text-white/50 font-display tracking-wider mb-2">链接无效或缺少 UID</p>
                    <p className="text-white/30 text-sm font-display mb-8">
                        正确的分享链接形如 /report?uid=你的UID
                    </p>
                    <Link
                        href="/"
                        className="tech-button inline-flex items-center px-6 py-3 rounded-sm text-ww-gold font-display"
                    >
                        返回首页重新检测
                    </Link>
                </div>
            </main>
        );
    }

    return (
        <main className="min-h-screen relative overflow-hidden">
            <Navbar />
            <WaveDecoration />

            <FavoriteOnboarding open={editorOpen} onOpenChange={setEditorOpen} />

            <div className="relative z-10 max-w-6xl mx-auto px-4 pt-24 pb-12">
                {/* 返回条 */}
                <div className="flex justify-end mb-6">
                    <Link
                        href="/"
                        className="flex items-center gap-1.5 px-4 py-2 rounded-sm text-sm font-display
                                 text-white/50 hover:text-ww-gold transition-colors
                                 bg-white/5 border border-white/10 hover:border-ww-gold/40"
                    >
                        ← 返回重新检测
                    </Link>
                </div>

                <div className="space-y-12">
                    {/* 01 检测结果 */}
                    <ScoreDisplay
                        score={fortune.luckScore}
                        level={fortune.luckLevel}
                        luckyElement={fortune.luckyElement}
                        elementIcon={elementIcons[fortune.luckyElement]}
                        echoSets={ELEMENT_ECHO_SETS[fortune.luckyElement]}
                        recommendation={fortune.recommendation}
                        action={
                            <div className="shrink-0 self-center flex items-center gap-2">
                                <button
                                    type="button"
                                    onClick={handleCopyRecord}
                                    className="flex items-center gap-1.5 min-h-11 px-4 py-2 rounded-sm
                                             bg-white/5 border border-white/10 hover:border-ww-gold/40
                                             text-white/60 hover:text-ww-gold transition-colors
                                             font-display text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ww-gold"
                                >
                                    <Copy className="w-4 h-4" />
                                    {copied === 'record' ? '已复制' : '复制战绩'}
                                </button>
                                <a
                                    href="#destiny-posters"
                                    className="flex items-center gap-1.5 min-h-11 px-4 py-2 rounded-sm
                                             bg-white/5 border border-white/10 hover:border-ww-gold/40
                                             text-white/60 hover:text-ww-gold transition-colors
                                             font-display text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ww-gold"
                                >
                                    分享海报
                                </a>
                            </div>
                        }
                    />

                    {/* 好友对比（?compare= 分享链接触发） */}
                    {compareData && (
                        <div className="reveal-in">
                            <CompareCard
                                mine={fortune}
                                theirs={compareData}
                                copied={copied === 'link'}
                                onCopyLink={handleCopyCompareLink}
                            />
                        </div>
                    )}

                    <DestinyPanel
                        ready={preferenceReady}
                        reading={reading}
                        profile={profile}
                        skipped={skipped}
                        posterInput={posterInput}
                        onEdit={() => setEditorOpen(true)}
                    />

                    {/* 03 命运模拟 */}
                    <div className="reveal-in">
                        <div className="section-head mb-4">
                            <span className="index">03</span>
                            <h3 className="text-lg md:text-xl font-bold text-white font-display tracking-wide whitespace-nowrap">命运模拟七十连</h3>
                            <span className="text-xs text-white/35 font-display tracking-[0.25em] uppercase hidden sm:inline">Gacha Simulation</span>
                            <span className="text-white/35 text-xs hidden lg:inline">进入软保底区间，大概率出金</span>
                            <span className="rule" />
                        </div>
                        <PullResults results={fortune.simulatedPull.results} wishlistNames={wishlistNames} />
                    </div>

                    {/* 04 运势趋势 */}
                    <div className="reveal-in">
                        <div className="section-head mb-4">
                            <span className="index">04</span>
                            <h3 className="text-lg md:text-xl font-bold text-white font-display tracking-wide whitespace-nowrap">运势趋势预测</h3>
                            <span className="text-xs text-white/35 font-display tracking-[0.25em] uppercase">Trend</span>
                            <span className="rule" />
                        </div>
                        <div className="hud-panel p-6 md:p-8">
                            <TrendChart data={trendData} />
                        </div>
                    </div>

                    {/* 05 投资策略 */}
                    <div className="reveal-in">
                        <div className="section-head mb-4">
                            <span className="index">05</span>
                            <h3 className="text-lg md:text-xl font-bold text-white font-display tracking-wide whitespace-nowrap">投资策略分析</h3>
                            <span className="text-xs text-white/35 font-display tracking-[0.25em] uppercase">Strategy</span>
                            <span className="rule" />
                        </div>
                        <ROIAnalysis
                            score={fortune.luckScore}
                            luckyElement={fortune.luckyElement}
                        />
                    </div>

                    {/* 05 历史规律 */}
                    <HistoryHeatmap uid={fortune.userId} />

                    <FriendCompat
                        ready={preferenceReady}
                        profile={profile}
                        mine={fortune}
                        posterInput={posterInput}
                    />

                    {/* 数据信息 */}
                    <footer className="text-center text-white/40 text-sm pt-8">
                        <div className="divider-gold w-32 mx-auto mb-6" />
                        <p className="font-display tracking-wider">
                            命运种子: <span className="gold-number">{fortune.seed}</span>
                            <span className="mx-4 opacity-30">|</span>
                            日期: <span className="text-white/55">{fortune.date}</span>
                        </p>
                        <p className="mt-2 text-white/35">* 同一用户ID同一天的结果始终一致</p>
                    </footer>
                </div>
            </div>
        </main>
    );
}
