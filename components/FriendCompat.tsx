'use client';

import { useMemo, useState } from 'react';
import PosterActions from '@/components/PosterActions';
import { getCharacterById } from '@/lib/characterCatalog';
import {
    buildOverlap,
    exportPreferenceCode,
    exportPreferenceJson,
    parsePreferencePayload,
    readDualLuck,
} from '@/lib/compat';
import { isValidUid, type DailyFortuneData } from '@/lib/dailyLuck';
import type { PosterInput } from '@/lib/posters';
import { savePreferenceProfile, type PreferenceProfile } from '@/lib/preference';

interface FriendCompatProps {
    ready: boolean;
    profile: PreferenceProfile | null;
    mine: DailyFortuneData;
    posterInput: PosterInput | null;
}

const focusRing = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ww-gold';

function catalogNames(ids: readonly string[]): string[] {
    return ids.flatMap((id) => {
        const name = getCharacterById(id)?.name;
        return name ? [name] : [];
    });
}

function ShareActions({ profile }: { profile: PreferenceProfile }) {
    const [copied, setCopied] = useState(false);
    const [failed, setFailed] = useState(false);

    const copyCode = async () => {
        setFailed(false);
        try {
            await navigator.clipboard.writeText(exportPreferenceCode(profile));
            setCopied(true);
            window.setTimeout(() => setCopied(false), 2000);
        } catch {
            setCopied(false);
            setFailed(true);
        }
    };

    const downloadJson = () => {
        const blob = new Blob([exportPreferenceJson(profile)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = '本命画像.json';
        link.click();
        window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    };

    return (
        <div className="flex flex-wrap gap-2">
            <button
                type="button"
                onClick={() => { void copyCode(); }}
                className={`tech-button min-h-11 px-4 text-sm font-display text-ww-gold ${focusRing}`}
            >
                {copied ? '已复制分享码' : '复制分享码'}
            </button>
            <button
                type="button"
                onClick={downloadJson}
                className={`min-h-11 px-4 text-sm font-display text-white/70 border border-white/15 ${focusRing}`}
            >
                下载 JSON
            </button>
            {failed && <p role="alert" className="text-sm text-ww-danger">没能写入剪贴板。</p>}
        </div>
    );
}

export default function FriendCompat({ ready, profile, mine, posterInput }: FriendCompatProps) {
    const [raw, setRaw] = useState('');
    const [notice, setNotice] = useState('');
    const [friendProfile, setFriendProfile] = useState<PreferenceProfile | null>(null);
    const [friendUid, setFriendUid] = useState('');

    const dual = useMemo(
        () => (isValidUid(friendUid) ? readDualLuck(mine.userId, friendUid) : null),
        [friendUid, mine.userId],
    );
    const overlap = profile && friendProfile ? buildOverlap(profile, friendProfile) : null;
    const friendPoster = useMemo<PosterInput | null>(() => {
        if (!posterInput || !dual) return null;
        const favoriteNames = friendProfile ? catalogNames(friendProfile.favoriteIds) : [];
        const sharedFavoriteNames = overlap ? catalogNames(overlap.sharedFavoriteIds) : [];
        return {
            ...posterInput,
            friend: {
                uid: dual.friend.userId,
                luckScore: dual.friend.luckScore,
                luckLevel: dual.friend.luckLevel,
                luckyElement: dual.friend.luckyElement,
                favoriteNames,
                sharedFavoriteNames,
                overlapNote: overlap?.note ?? '还没有读入好友画像，这里只比较两份今日运势。',
            },
        };
    }, [posterInput, dual, friendProfile, overlap]);

    const readPayload = (text: string) => {
        const result = parsePreferencePayload(text);
        if (!result.ok) {
            setFriendProfile(null);
            setNotice(result.message);
            return;
        }
        setFriendProfile(result.profile);
        setNotice('已读入。这份画像只在当前页面里用来对比，还没有写入本机。');
    };

    const adopt = () => {
        if (!friendProfile) return;
        const saved = savePreferenceProfile(friendProfile.favoriteIds, friendProfile.comparisons);
        setNotice(saved ? '已用这份画像覆盖本机。' : '没能写入本机画像。');
    };

    const onFile = (file: File | undefined) => {
        if (!file) return;
        if (file.size > 8000) {
            setFriendProfile(null);
            setNotice('文件太大，已丢弃。');
            return;
        }
        const reader = new FileReader();
        reader.onload = () => {
            readPayload(typeof reader.result === 'string' ? reader.result : '');
        };
        reader.onerror = () => setNotice('文件无法读取。');
        reader.readAsText(file);
    };

    return (
        <section id="friend-compat" className="reveal-in scroll-mt-28" aria-labelledby="friend-compat-title">
            <div className="section-head mb-4">
                <span className="index">07</span>
                <h3 id="friend-compat-title" className="text-lg md:text-xl font-bold text-white font-display tracking-wide whitespace-nowrap">
                    好友兼容
                </h3>
                <span className="text-xs text-white/45 font-display tracking-[0.16em]">本机</span>
                <span className="rule" />
            </div>
            <div className="hud-panel corner-brackets p-6 md:p-8 space-y-5">
                {!ready ? (
                    <p className="text-sm text-white/55">正在读取本机画像…</p>
                ) : (
                    <>
                        <p className="text-sm text-white/60 leading-relaxed">
                            分享码和导出文件只在这台设备上生成、读取。没有账号，也不会上传。对方的编号只用来重算今日运势，不改变你的分数和七十连。
                        </p>
                        {profile ? (
                            <ShareActions profile={profile} />
                        ) : (
                            <p className="text-sm text-white/60">先保存三位本命，才能导出分享码。没有画像也可以先比两份今日运势。</p>
                        )}

                        <div>
                            <label htmlFor="friend-code" className="block text-xs text-white/50 mb-2">好友分享码或 JSON</label>
                            <textarea
                                id="friend-code"
                                value={raw}
                                onChange={(event) => setRaw(event.target.value)}
                                maxLength={8000}
                                rows={4}
                                className="tech-input w-full px-4 py-3 text-base text-white"
                                placeholder="粘贴 WW1. 开头的分享码，或画像 JSON"
                            />
                            <div className="mt-2 flex flex-wrap gap-2">
                                <button
                                    type="button"
                                    onClick={() => readPayload(raw)}
                                    className={`tech-button min-h-11 px-4 text-sm font-display text-ww-gold ${focusRing}`}
                                >
                                    读取并对比
                                </button>
                                <button
                                    type="button"
                                    onClick={adopt}
                                    disabled={!friendProfile}
                                    className={`min-h-11 px-4 text-sm font-display text-white/70 border border-white/15 disabled:opacity-40 ${focusRing}`}
                                >
                                    用这份覆盖本机
                                </button>
                            </div>
                            <label htmlFor="friend-file" className="block text-xs text-white/50 mt-3 mb-2">或选择 JSON 文件</label>
                            <input
                                id="friend-file"
                                type="file"
                                accept="application/json,.json"
                                onChange={(event) => {
                                    onFile(event.target.files?.[0]);
                                    event.target.value = '';
                                }}
                                className={`block w-full text-sm text-white/70 ${focusRing}`}
                            />
                        </div>

                        {notice && <p role="status" className="text-sm text-white/70">{notice}</p>}

                        {friendProfile && (
                            <div className="panel p-4">
                                <p className="text-xs text-white/45 mb-2">读入的本命</p>
                                <p className="text-white">{catalogNames(friendProfile.favoriteIds).join('、')}</p>
                                {overlap && (
                                    <>
                                        <p className="mt-3 text-sm text-white/70 leading-relaxed">{overlap.note}</p>
                                        {overlap.sharedTagLabels.length > 0 && (
                                            <p className="mt-2 text-sm text-white/60">共同标签：{overlap.sharedTagLabels.join('、')}</p>
                                        )}
                                    </>
                                )}
                            </div>
                        )}

                        <div>
                            <label htmlFor="friend-uid" className="block text-xs text-white/50 mb-2">好友 UID</label>
                            <input
                                id="friend-uid"
                                value={friendUid}
                                onChange={(event) => {
                                    const value = event.target.value;
                                    if (value === '' || /^\d+$/.test(value)) setFriendUid(value);
                                }}
                                inputMode="numeric"
                                autoComplete="off"
                                maxLength={12}
                                placeholder="6 到 12 位数字"
                                className="tech-input w-full px-4 py-3 text-base text-white"
                            />
                        </div>

                        {dual && (
                            <div className="grid sm:grid-cols-2 gap-3">
                                <div className="panel p-4">
                                    <p className="text-xs text-white/45">我的今日运势 · UID {dual.mine.userId}</p>
                                    <p className="text-3xl font-display text-ww-gold tabular-nums">{dual.mine.luckScore}</p>
                                    <p className="text-sm text-white/70">{dual.mine.luckLevel}</p>
                                    <p className="text-sm text-white/55">幸运属性 {dual.mine.luckyElement}</p>
                                </div>
                                <div className="panel p-4">
                                    <p className="text-xs text-white/45">好友今日运势 · UID {dual.friend.userId}</p>
                                    <p className="text-3xl font-display text-white tabular-nums">{dual.friend.luckScore}</p>
                                    <p className="text-sm text-white/70">{dual.friend.luckLevel}</p>
                                    <p className="text-sm text-white/55">幸运属性 {dual.friend.luckyElement}</p>
                                </div>
                            </div>
                        )}

                        {friendPoster && (
                            <PosterActions
                                input={friendPoster}
                                templateIds={['friend-compat']}
                                note="双人海报只画这次读入的数据和两份今日运势，不上传，也没有账号。"
                            />
                        )}
                    </>
                )}
            </div>
        </section>
    );
}
