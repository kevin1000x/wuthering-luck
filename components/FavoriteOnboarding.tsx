'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { X } from 'lucide-react';
import CharacterMark from '@/components/CharacterMark';
import { usePreference } from '@/components/usePreference';
import { CHARACTERS, getCharacterById } from '@/lib/characterCatalog';
import { ELEMENTS, type WutheringElement } from '@/lib/characterTypes';
import {
    FAVORITE_COUNT,
    MAX_COMPARISONS,
    MIN_COMPARISONS,
    clearPreference,
    consistencySentence,
    depthSentence,
    loadPreference,
    savePreferenceProfile,
    skipPreference,
    tagLabel,
    type PreferenceProfile,
    type StoredComparison,
} from '@/lib/preference';
import { selectNextPair } from '@/lib/preferenceModel';

type ElementFilter = '全部' | WutheringElement;
type WizardStep = 'pick' | 'compare' | 'done';

interface FavoriteOnboardingProps {
    showInvite?: boolean;
    showTrigger?: boolean;
    open?: boolean;
    onOpenChange?: (open: boolean) => void;
}

const focusRing = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ww-gold';

function PickStep({
    hadProfile,
    query,
    onQuery,
    elementFilter,
    onFilter,
    characters,
    selected,
    onToggle,
    saveError,
    onCompare,
    onSave,
}: {
    hadProfile: boolean;
    query: string;
    onQuery: (value: string) => void;
    elementFilter: ElementFilter;
    onFilter: (value: ElementFilter) => void;
    characters: readonly (typeof CHARACTERS)[number][];
    selected: readonly string[];
    onToggle: (id: string) => void;
    saveError: string;
    onCompare: () => void;
    onSave: () => void;
}) {
    const filters: ElementFilter[] = ['全部', ...ELEMENTS];
    const ready = selected.length === FAVORITE_COUNT;
    return (
        <div>
            <p className="text-sm text-white/60 leading-relaxed mb-4">
                按点选顺序记为第 1、2、3 本命。可以再做 5 到 10 组对比；只选人、或对比不足 5 组，会记成初步画像，不代表统计置信。这不会改变运势和七十连。
            </p>
            {hadProfile && (
                <p className="text-xs text-white/50 mb-3">重新保存会覆盖上一份画像。</p>
            )}
            <label className="block text-xs text-white/50 mb-2" htmlFor="favorite-search">搜索角色</label>
            <input
                id="favorite-search"
                value={query}
                onChange={(event) => onQuery(event.target.value)}
                maxLength={16}
                placeholder="输入名字，例如 今汐"
                className="tech-input w-full px-4 py-3 text-base text-white mb-3"
            />
            <div className="flex flex-wrap gap-2 mb-4" role="group" aria-label="按属性筛选">
                {filters.map((filter) => (
                    <button
                        key={filter}
                        type="button"
                        aria-pressed={elementFilter === filter}
                        onClick={() => onFilter(filter)}
                        className={`min-h-11 px-3 text-sm font-display border ${elementFilter === filter
                            ? 'text-ww-gold border-ww-gold/60'
                            : 'text-white/60 border-white/15 hover:text-white'
                            } ${focusRing}`}
                    >
                        {filter}
                    </button>
                ))}
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-[42vh] overflow-y-auto pr-1">
                {characters.map((character) => {
                    const rank = selected.indexOf(character.id);
                    const active = rank >= 0;
                    return (
                        <button
                            key={character.id}
                            type="button"
                            aria-pressed={active}
                            onClick={() => onToggle(character.id)}
                            className={`panel p-3 text-left min-h-11 ${active ? 'border-ww-gold/70' : ''} ${focusRing}`}
                        >
                            <span className="flex items-center gap-2">
                                <CharacterMark name={character.name} rarity={character.rarity} size="sm" />
                                <span className="min-w-0">
                                    <span className="block text-white font-display truncate">{character.name}</span>
                                    <span className="block text-xs text-white/50">{character.element} · {character.weapon}</span>
                                    {active && <span className="block text-xs text-ww-gold">本命 {rank + 1}</span>}
                                </span>
                            </span>
                        </button>
                    );
                })}
            </div>
            {characters.length === 0 && (
                <p className="text-sm text-white/55 mt-3">没有叫这个名字的角色。</p>
            )}
            <p className="text-xs text-white/45 mt-3">已选 {selected.length} / {FAVORITE_COUNT}</p>
            {saveError && <p role="alert" className="text-sm text-ww-danger mt-2">{saveError}</p>}
            <div className="mt-4 flex flex-wrap gap-2">
                <button
                    type="button"
                    disabled={!ready}
                    onClick={onCompare}
                    className={`tech-button min-h-11 px-4 text-sm font-display text-ww-gold disabled:opacity-40 ${focusRing}`}
                >
                    用这三位继续
                </button>
                <button
                    type="button"
                    disabled={!ready}
                    onClick={onSave}
                    className={`min-h-11 px-4 text-sm font-display text-white/70 border border-white/15 disabled:opacity-40 ${focusRing}`}
                >
                    只保存初步画像
                </button>
            </div>
        </div>
    );
}

function CompareStep({
    pair,
    index,
    total,
    choiceCount,
    saveError,
    onChoose,
    onSave,
    onBack,
}: {
    pair: readonly [string, string] | null;
    index: number;
    total: number;
    choiceCount: number;
    saveError: string;
    onChoose: (id: string) => void;
    onSave: () => void;
    onBack: () => void;
}) {
    if (!pair) {
        return (
            <div>
                <p className="text-sm text-white/60 mb-4">这一组本命暂时组不出对比，可以先保存初步画像。</p>
                <button
                    type="button"
                    onClick={onSave}
                    className={`tech-button min-h-11 px-4 text-sm font-display text-ww-gold ${focusRing}`}
                >
                    保存初步画像
                </button>
            </div>
        );
    }
    return (
        <div>
            <p className="text-sm text-white/60 leading-relaxed mb-1" aria-live="polite">
                第 {index} 组，最多 {total} 组。下一组按期望信息增益挑选。满 {MIN_COMPARISONS} 组可以保存初始偏好；不够就只保存初步画像，不代表统计置信。
            </p>
            <p className="text-xs text-white/45 mb-4">对比不改变今日运势和七十连。</p>
            <div className="grid grid-cols-2 gap-3">
                {pair.map((id) => {
                    const character = getCharacterById(id);
                    if (!character) return null;
                    return (
                        <button
                            key={id}
                            type="button"
                            onClick={() => onChoose(id)}
                            className={`panel p-4 text-left min-h-[8.5rem] hover:border-ww-gold/50 ${focusRing}`}
                        >
                            <CharacterMark name={character.name} rarity={character.rarity} />
                            <span className="block mt-3 text-lg font-display text-white">{character.name}</span>
                            <span className="block text-sm text-white/55">{character.element} · {character.weapon}</span>
                            <span className="block text-xs text-white/40 mt-1">{character.region}</span>
                        </button>
                    );
                })}
            </div>
            {saveError && <p role="alert" className="text-sm text-ww-danger mt-3">{saveError}</p>}
            <div className="mt-4 flex flex-wrap gap-2">
                <button
                    type="button"
                    onClick={onSave}
                    className={choiceCount >= MIN_COMPARISONS
                        ? `tech-button min-h-11 px-4 text-sm font-display text-ww-gold ${focusRing}`
                        : `min-h-11 px-4 text-sm font-display text-white/70 border border-white/15 ${focusRing}`}
                >
                    {choiceCount >= MIN_COMPARISONS ? '生成初始标签' : '保存初步画像'}
                </button>
                <button
                    type="button"
                    onClick={onBack}
                    className={`min-h-11 px-4 text-sm font-display text-white/55 ${focusRing}`}
                >
                    返回重选
                </button>
            </div>
        </div>
    );
}

function DoneStep({
    saved,
    onClose,
    onRestart,
    onClear,
}: {
    saved: PreferenceProfile;
    onClose: () => void;
    onRestart: () => void;
    onClear: () => void;
}) {
    return (
        <div>
            <p className="text-sm text-white/70 leading-relaxed mb-2">{depthSentence(saved)}</p>
            <p className="text-sm text-white/60 leading-relaxed mb-4">{consistencySentence(saved)}</p>
            <ol className="space-y-2 mb-4">
                {saved.favoriteIds.map((id, index) => {
                    const character = getCharacterById(id);
                    if (!character) return null;
                    return (
                        <li key={id} className="panel p-3 flex items-center gap-3">
                            <CharacterMark name={character.name} rarity={character.rarity} size="sm" />
                            <span className="text-white font-display">本命 {index + 1} · {character.name}</span>
                            <span className="text-xs text-white/50">{character.element} · {character.weapon}</span>
                        </li>
                    );
                })}
            </ol>
            {saved.tags.length === 0 ? (
                <p className="text-sm text-white/60 mb-4">没有亲和度越过显示阈值，所以还没有偏好标签。</p>
            ) : (
                <ul className="flex flex-wrap gap-2 mb-4">
                    {saved.tags.map((tag) => (
                        <li
                            key={`${tag.kind}-${tag.value}`}
                            title={`岭回归系数 ${tag.affinity.toFixed(2)}，不是置信度`}
                            className="px-3 py-2 text-sm text-white/80 border border-ww-gold/40"
                        >
                            {tagLabel(tag)}
                        </li>
                    ))}
                </ul>
            )}
            <p className="text-sm text-white/55 mb-4">完整的属性、武器、地区和稀有度条形在结果页的偏好亲和里。</p>
            <div className="flex flex-wrap gap-2">
                <button
                    type="button"
                    onClick={onClose}
                    className={`tech-button min-h-11 px-4 text-sm font-display text-ww-gold ${focusRing}`}
                >
                    完成
                </button>
                <button
                    type="button"
                    onClick={onRestart}
                    className={`min-h-11 px-4 text-sm font-display text-white/70 border border-white/15 ${focusRing}`}
                >
                    重新选择
                </button>
                <button
                    type="button"
                    onClick={onClear}
                    className={`min-h-11 px-4 text-sm font-display text-white/55 ${focusRing}`}
                >
                    清除本命
                </button>
            </div>
        </div>
    );
}

function FavoriteWizard({ onClose }: { onClose: () => void }) {
    const dialogRef = useRef<HTMLDialogElement>(null);
    const [step, setStep] = useState<WizardStep>('pick');
    const [selected, setSelected] = useState<string[]>(() => {
        const current = loadPreference().profile;
        return current ? [...current.favoriteIds] : [];
    });
    const [choices, setChoices] = useState<StoredComparison[]>([]);
    const [query, setQuery] = useState('');
    const [elementFilter, setElementFilter] = useState<ElementFilter>('全部');
    const [saved, setSaved] = useState<PreferenceProfile | null>(null);
    const [saveError, setSaveError] = useState('');
    const [hadProfile] = useState(() => loadPreference().profile !== null);

    const pair = useMemo(
        () => (selected.length === FAVORITE_COUNT ? selectNextPair(selected, choices) : null),
        [selected, choices],
    );
    const filtered = useMemo(() => {
        const keyword = query.trim();
        return CHARACTERS.filter((character) => {
            if (elementFilter !== '全部' && character.element !== elementFilter) return false;
            if (keyword && !character.name.includes(keyword)) return false;
            return true;
        });
    }, [elementFilter, query]);

    const onCloseRef = useRef(onClose);
    useEffect(() => {
        onCloseRef.current = onClose;
    }, [onClose]);

    useEffect(() => {
        const dialog = dialogRef.current;
        if (!dialog) return undefined;
        if (!dialog.open) dialog.showModal();
        const search = dialog.querySelector<HTMLInputElement>('#favorite-search');
        search?.focus();
        const previous = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        const onCancel = (event: Event) => {
            event.preventDefault();
            onCloseRef.current();
        };
        dialog.addEventListener('cancel', onCancel);
        return () => {
            document.body.style.overflow = previous;
            dialog.removeEventListener('cancel', onCancel);
            if (dialog.open) dialog.close();
        };
    }, []);

    const toggle = (id: string) => {
        setSelected((current) => {
            if (current.includes(id)) return current.filter((item) => item !== id);
            if (current.length >= FAVORITE_COUNT) return current;
            return [...current, id];
        });
    };

    const commit = (ids: string[], comparisons: StoredComparison[]) => {
        const profile = savePreferenceProfile(ids, comparisons);
        if (!profile) {
            setSaveError('没能写入本地画像。请确认浏览器允许本站保存本地数据。');
            return;
        }
        setSaved(profile);
        setSaveError('');
        setStep('done');
    };

    const choose = (chosenId: string) => {
        if (!pair) return;
        if (chosenId !== pair[0] && chosenId !== pair[1]) return;
        const next = [...choices, { leftId: pair[0], rightId: pair[1], chosenId }];
        if (next.length >= MAX_COMPARISONS) {
            commit(selected, next);
            return;
        }
        setChoices(next);
    };
    const title = step === 'pick'
        ? '选择三位本命'
        : step === 'compare'
            ? '你更喜欢哪一位？'
            : saved?.depth === 'initial'
                ? '初始偏好标签'
                : '初步画像';

    return (
            <dialog
                ref={dialogRef}
                aria-labelledby="favorite-title"
                className={`hud-panel w-full max-sm:w-screen max-sm:max-w-none sm:max-w-2xl max-h-[92vh] overflow-y-auto p-5 md:p-6 text-white border max-sm:mt-auto max-sm:mb-0 sm:m-auto backdrop:bg-black/75 ${focusRing}`}
            >
                <div className="flex items-start justify-between gap-3 mb-4">
                    <div>
                        <p className="text-xs font-display tracking-[0.2em] text-ww-gold/80">本机可选</p>
                        <h2 id="favorite-title" className="text-xl font-display text-white mt-1">{title}</h2>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        className={`min-h-11 min-w-11 inline-flex items-center justify-center text-white/60 hover:text-white ${focusRing}`}
                        aria-label="关闭"
                    >
                        <X className="size-5" />
                    </button>
                </div>

                {step === 'pick' && (
                    <PickStep
                        hadProfile={hadProfile}
                        query={query}
                        onQuery={setQuery}
                        elementFilter={elementFilter}
                        onFilter={setElementFilter}
                        characters={filtered}
                        selected={selected}
                        onToggle={toggle}
                        saveError={saveError}
                        onCompare={() => {
                            setChoices([]);
                            setStep('compare');
                        }}
                        onSave={() => commit(selected, [])}
                    />
                )}

                {step === 'compare' && (
                    <CompareStep
                        pair={pair}
                        index={choices.length + 1}
                        total={MAX_COMPARISONS}
                        choiceCount={choices.length}
                        saveError={saveError}
                        onChoose={choose}
                        onSave={() => commit(selected, choices)}
                        onBack={() => {
                            setChoices([]);
                            setStep('pick');
                        }}
                    />
                )}

                {step === 'done' && saved && (
                    <DoneStep
                        saved={saved}
                        onClose={onClose}
                        onRestart={() => {
                            setSaved(null);
                            setChoices([]);
                            setStep('pick');
                        }}
                        onClear={() => {
                            clearPreference();
                            onClose();
                        }}
                    />
                )}
            </dialog>
    );
}

export default function FavoriteOnboarding({
    showInvite = false,
    showTrigger = false,
    open,
    onOpenChange,
}: FavoriteOnboardingProps) {
    const { ready, profile, skipped } = usePreference();
    const [internalOpen, setInternalOpen] = useState(false);
    const isControlled = open !== undefined;
    const actualOpen = isControlled ? open : internalOpen;
    const onOpenChangeRef = useRef(onOpenChange);
    useEffect(() => {
        onOpenChangeRef.current = onOpenChange;
    }, [onOpenChange]);

    const close = useCallback(() => {
        onOpenChangeRef.current?.(false);
        if (open === undefined) setInternalOpen(false);
    }, [open]);

    const openWizard = useCallback(() => {
        onOpenChangeRef.current?.(true);
        if (open === undefined) setInternalOpen(true);
    }, [open]);
    const inviteVisible = showInvite && ready && !profile && !skipped && !actualOpen;
    const top = profile ? getCharacterById(profile.favoriteIds[0]) : undefined;
    const triggerLabel = profile && top ? `本命 · ${top.name}` : '选择本命角色';

    return (
        <>
            {inviteVisible && (
                <section className="max-w-lg mx-auto mb-8" aria-labelledby="favorite-invite-title">
                    <div className="hud-panel p-5 md:p-6">
                        <p className="text-xs font-display tracking-[0.2em] text-ww-gold/80 mb-2">可选 · 第一次来也可以跳过</p>
                        <h2 id="favorite-invite-title" className="text-lg font-display text-white mb-2">选出三位本命角色</h2>
                        <p className="text-sm text-white/60 leading-relaxed mb-4">
                            点三位最喜欢的共鸣者，还可以做 5 到 10 组对比，生成初始偏好标签。只做很短的一轮会记成初步画像，不代表统计置信。不选也能查运势。
                        </p>
                        <div className="flex flex-wrap gap-2">
                            <button
                                type="button"
                                onClick={openWizard}
                                className={`tech-button min-h-11 px-4 text-sm font-display text-ww-gold ${focusRing}`}
                            >
                                开始选择
                            </button>
                            <button
                                type="button"
                                onClick={() => {
                                    skipPreference();
                                }}
                                className={`min-h-11 px-4 text-sm font-display text-white/65 border border-white/15 hover:text-white ${focusRing}`}
                            >
                                以后再说
                            </button>
                        </div>
                        <p className="mt-3 text-xs text-white/45">只写在这台设备里，不上传。未配置云端同步时也一样。</p>
                    </div>
                </section>
            )}

            {showTrigger && ready && !inviteVisible && (
                <div className="max-w-lg mx-auto mb-8 text-center">
                    <button
                        type="button"
                        onClick={openWizard}
                        className={`min-h-11 px-4 text-sm font-display text-white/60 border border-white/15 hover:text-ww-gold hover:border-ww-gold/50 ${focusRing}`}
                    >
                        {triggerLabel}
                    </button>
                </div>
            )}

            {actualOpen && <FavoriteWizard onClose={close} />}
        </>
    );
}
