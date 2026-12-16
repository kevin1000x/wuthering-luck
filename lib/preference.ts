/**
 * 本命与偏好标签。只读写 localStorage，不参与每日运势种子。
 * 对比配对用单独的盐和随机流，不会推进 lib/dailyLuck.ts 的 LCG。
 * 读回的数据先做结构校验，展示时只使用图鉴里的名字，避免把存储字符串直接渲染。
 */

import { CHARACTERS, getCharacterById } from '@/lib/characterCatalog';
import type { CharacterProfile, Gender } from '@/lib/characterTypes';

export const PREFERENCE_STORAGE_KEY = 'ww-luck-preference-v1';
export const PREFERENCE_EVENT = 'ww-preference-updated';

export const FAVORITE_COUNT = 3;
export const MIN_COMPARISONS = 5;
export const MAX_COMPARISONS = 10;

const PAIR_SALT = 'ww_preference_pairs_v1';
const ID_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export type TagKind = 'element' | 'weapon' | 'bodyType' | 'region' | 'gender';
export type ProfileDepth = 'preliminary' | 'initial';

export interface PreferenceTag {
    kind: TagKind;
    value: string;
    /** 本命加权与对比胜出的次数。只说明归纳来源，不是置信度。 */
    picks: number;
}

export interface StoredComparison {
    leftId: string;
    rightId: string;
    chosenId: string;
}

export interface PreferenceProfile {
    version: 1;
    favoriteIds: readonly [string, string, string];
    comparisons: readonly StoredComparison[];
    tags: readonly PreferenceTag[];
    depth: ProfileDepth;
    updatedAt: number;
}

export interface PreferenceState {
    profile: PreferenceProfile | null;
    skipped: boolean;
}

interface StoredPreference {
    version: 1;
    skipped: boolean;
    profile: {
        favoriteIds: [string, string, string];
        comparisons: StoredComparison[];
        updatedAt: number;
    } | null;
}

const EMPTY_STATE: PreferenceState = { profile: null, skipped: false };

const TAG_KINDS: readonly TagKind[] = ['element', 'weapon', 'bodyType', 'region', 'gender'];

function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isCatalogId(value: unknown): value is string {
    return typeof value === 'string' && ID_PATTERN.test(value) && getCharacterById(value) !== undefined;
}

/** FNV-1a。与运势用的 djb2 变体不是同一条哈希。 */
function hash32(input: string): number {
    let hash = 0x811c9dc5;
    for (let i = 0; i < input.length; i++) {
        hash ^= input.charCodeAt(i);
        hash = Math.imul(hash, 0x01000193);
    }
    return hash >>> 0;
}

/** mulberry32。只服务偏好配对，不读取、不推进运势随机流。 */
function mulberry32(seed: number): () => number {
    let state = seed >>> 0;
    return () => {
        state = (state + 0x6d2b79f5) | 0;
        let t = Math.imul(state ^ (state >>> 15), 1 | state);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

export function traitValue(character: CharacterProfile, kind: TagKind): string {
    switch (kind) {
        case 'element':
            return character.element;
        case 'weapon':
            return character.weapon;
        case 'bodyType':
            return character.bodyType;
        case 'region':
            return character.region;
        case 'gender':
            return character.gender;
        default: {
            const exhaustive: never = kind;
            return exhaustive;
        }
    }
}

function genderPhrase(value: Gender): string {
    switch (value) {
        case '女':
            return '更常选择女性共鸣者';
        case '男':
            return '更常选择男性共鸣者';
        default: {
            const exhaustive: never = value;
            return exhaustive;
        }
    }
}

export function tagLabel(tag: PreferenceTag): string {
    switch (tag.kind) {
        case 'element':
            return `偏爱${tag.value}`;
        case 'weapon':
            return `偏爱${tag.value}`;
        case 'bodyType':
            return `偏爱${tag.value}体型`;
        case 'region':
            return `偏爱${tag.value}`;
        case 'gender':
            if (tag.value === '女' || tag.value === '男') return genderPhrase(tag.value);
            return '性别偏好';
        default: {
            const exhaustive: never = tag.kind;
            return exhaustive;
        }
    }
}

export function depthSentence(profile: PreferenceProfile): string {
    switch (profile.depth) {
        case 'preliminary':
            return `初步画像：已选 3 位本命，对比 ${profile.comparisons.length} 组，不足 ${MIN_COMPARISONS} 组，不代表统计置信。`;
        case 'initial':
            return `初始偏好：来自 ${profile.comparisons.length} 组对比的标签归纳，不是统计模型，没有置信度。`;
        default: {
            const exhaustive: never = profile.depth;
            return exhaustive;
        }
    }
}

/**
 * 由本命和对比胜出者归纳标签。
 * 不足 5 组时，至少要有两位本命属性相同才贴标签，避免一次点击被说成偏好。
 * 这里没有 MAP、信息增益或回归，只取每一类里唯一的领先项。
 */
export function derivePreferenceTags(
    favoriteIds: readonly string[],
    comparisons: readonly StoredComparison[],
): PreferenceTag[] {
    const minWeight = comparisons.length >= MIN_COMPARISONS ? 3 : 4;
    const tags: PreferenceTag[] = [];

    for (const kind of TAG_KINDS) {
        const weights = new Map<string, number>();
        const add = (id: string, amount: number) => {
            const character = getCharacterById(id);
            if (!character) return;
            const value = traitValue(character, kind);
            weights.set(value, (weights.get(value) ?? 0) + amount);
        };
        for (const id of favoriteIds) add(id, 2);
        for (const comparison of comparisons) add(comparison.chosenId, 1);

        let bestValue = '';
        let bestWeight = 0;
        let tied = false;
        weights.forEach((weight, value) => {
            if (weight > bestWeight) {
                bestValue = value;
                bestWeight = weight;
                tied = false;
            } else if (weight === bestWeight) {
                tied = true;
            }
        });
        if (!tied && bestValue && bestWeight >= minWeight) {
            tags.push({ kind, value: bestValue, picks: bestWeight });
        }
    }

    return tags;
}

function profileDepth(comparisonCount: number): ProfileDepth {
    return comparisonCount >= MIN_COMPARISONS ? 'initial' : 'preliminary';
}

function cleanComparisons(value: unknown): StoredComparison[] {
    if (!Array.isArray(value)) return [];
    const cleaned: StoredComparison[] = [];
    for (const item of value) {
        if (cleaned.length >= MAX_COMPARISONS) break;
        if (!isRecord(item)) continue;
        const { leftId, rightId, chosenId } = item;
        if (!isCatalogId(leftId) || !isCatalogId(rightId) || !isCatalogId(chosenId)) continue;
        if (leftId === rightId) continue;
        if (chosenId !== leftId && chosenId !== rightId) continue;
        cleaned.push({ leftId, rightId, chosenId });
    }
    return cleaned;
}

function cleanFavoriteIds(value: unknown): [string, string, string] | null {
    if (!Array.isArray(value) || value.length !== FAVORITE_COUNT) return null;
    if (!value.every(isCatalogId)) return null;
    const ids = [value[0], value[1], value[2]];
    if (new Set(ids).size !== FAVORITE_COUNT) return null;
    return [ids[0], ids[1], ids[2]];
}

function toPublicProfile(stored: NonNullable<StoredPreference['profile']>): PreferenceProfile {
    const comparisons = stored.comparisons;
    return {
        version: 1,
        favoriteIds: stored.favoriteIds,
        comparisons,
        tags: derivePreferenceTags(stored.favoriteIds, comparisons),
        depth: profileDepth(comparisons.length),
        updatedAt: stored.updatedAt,
    };
}

function normalizeStored(value: unknown): PreferenceState | null {
    if (!isRecord(value) || value.version !== 1 || typeof value.skipped !== 'boolean') return null;
    if (value.profile === null) {
        return { profile: null, skipped: value.skipped };
    }
    if (!isRecord(value.profile)) return null;
    const favoriteIds = cleanFavoriteIds(value.profile.favoriteIds);
    if (!favoriteIds) return null;
    const updatedAt = typeof value.profile.updatedAt === 'number' && Number.isFinite(value.profile.updatedAt)
        ? value.profile.updatedAt
        : 0;
    return {
        skipped: value.skipped,
        profile: toPublicProfile({
            favoriteIds,
            comparisons: cleanComparisons(value.profile.comparisons),
            updatedAt,
        }),
    };
}

function readStored(): PreferenceState | null {
    if (typeof window === 'undefined') return EMPTY_STATE;
    const raw = localStorage.getItem(PREFERENCE_STORAGE_KEY);
    if (!raw) return EMPTY_STATE;
    try {
        return normalizeStored(JSON.parse(raw) as unknown);
    } catch {
        return null;
    }
}

function writeStored(data: StoredPreference): boolean {
    if (typeof window === 'undefined') return false;
    try {
        localStorage.setItem(PREFERENCE_STORAGE_KEY, JSON.stringify(data));
        window.dispatchEvent(new Event(PREFERENCE_EVENT));
        return true;
    } catch {
        return false;
    }
}

export function loadPreference(): PreferenceState {
    if (typeof window === 'undefined') return EMPTY_STATE;
    try {
        const state = readStored();
        if (!state) {
            localStorage.removeItem(PREFERENCE_STORAGE_KEY);
            return EMPTY_STATE;
        }
        return state;
    } catch {
        return EMPTY_STATE;
    }
}

export function savePreferenceProfile(
    favoriteIds: readonly string[],
    comparisons: readonly StoredComparison[],
): PreferenceProfile | null {
    const ids = cleanFavoriteIds([...favoriteIds]);
    if (!ids) return null;
    const stored: StoredPreference = {
        version: 1,
        skipped: false,
        profile: {
            favoriteIds: ids,
            comparisons: cleanComparisons(comparisons),
            updatedAt: Date.now(),
        },
    };
    if (!writeStored(stored)) return null;
    return loadPreference().profile;
}

export function skipPreference(): boolean {
    const current = loadPreference();
    return writeStored({
        version: 1,
        skipped: true,
        profile: current.profile
            ? {
                favoriteIds: [current.profile.favoriteIds[0], current.profile.favoriteIds[1], current.profile.favoriteIds[2]],
                comparisons: [...current.profile.comparisons],
                updatedAt: current.profile.updatedAt,
            }
            : null,
    });
}

export function clearPreference(): boolean {
    return writeStored({ version: 1, skipped: false, profile: null });
}

/**
 * 预先生成最多 10 组不重复配对。
 * 配对在全图鉴里均匀抽取，不按信息增益挑人；同一组本命得到同一组顺序。
 */
export function buildComparisonPairs(favoriteIds: readonly string[]): [string, string][] {
    const ids = CHARACTERS.map((character) => character.id);
    if (ids.length < 2) return [];
    const rng = mulberry32(hash32(`${PAIR_SALT}|${favoriteIds.join(',')}`));
    const pairs: [string, string][] = [];
    const seen = new Set<string>();
    let guard = 0;
    while (pairs.length < MAX_COMPARISONS && guard < 400) {
        guard += 1;
        const left = ids[Math.floor(rng() * ids.length)];
        const right = ids[Math.floor(rng() * ids.length)];
        if (left === right) continue;
        const key = left < right ? `${left}|${right}` : `${right}|${left}`;
        if (seen.has(key)) continue;
        seen.add(key);
        pairs.push([left, right]);
    }
    return pairs;
}
