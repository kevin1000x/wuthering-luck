/**
 * 本命画像只读写 localStorage，不参与每日运势种子。
 * 标签、亲和度和一致率在读回时按图鉴重算，存储里的标签字符串一律不用。
 * 对比选题在 preferenceModel.ts，使用单独的岭回归后验，不推进运势 LCG。
 */

import { getCharacterById } from '@/lib/characterCatalog';
import type { Gender } from '@/lib/characterTypes';
import {
    fitPreference,
    traitValue,
    type ChoiceConsistency,
    type PreferenceTag,
    type TagKind,
    type TraitAffinity,
} from '@/lib/preferenceModel';

export type { ChoiceConsistency, PreferenceTag, TagKind, TraitAffinity };
export { traitValue };

export const PREFERENCE_STORAGE_KEY = 'ww-luck-preference-v1';
export const PREFERENCE_EVENT = 'ww-preference-updated';

export const FAVORITE_COUNT = 3;
export const MIN_COMPARISONS = 5;
export const MAX_COMPARISONS = 10;

const ID_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export type ProfileDepth = 'preliminary' | 'initial';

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
    affinities: readonly TraitAffinity[];
    consistency: ChoiceConsistency;
    depth: ProfileDepth;
    updatedAt: number;
}

export interface PreferenceState {
    profile: PreferenceProfile | null;
    skipped: boolean;
}

export interface SanitizedPreference {
    favoriteIds: [string, string, string];
    comparisons: StoredComparison[];
    updatedAt: number;
}

interface StoredPreference {
    version: 1;
    skipped: boolean;
    profile: SanitizedPreference | null;
}

const EMPTY_STATE: PreferenceState = { profile: null, skipped: false };

function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isCatalogId(value: unknown): value is string {
    return typeof value === 'string' && ID_PATTERN.test(value) && getCharacterById(value) !== undefined;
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
        case 'rarity':
            return `偏爱${tag.value}`;
        default: {
            const exhaustive: never = tag.kind;
            return exhaustive;
        }
    }
}

export function depthSentence(profile: PreferenceProfile): string {
    switch (profile.depth) {
        case 'preliminary':
            return `初步画像：已选 3 位本命，对比 ${profile.comparisons.length} 组，不足 ${MIN_COMPARISONS} 组。系数向本命先验收缩，不代表统计置信。`;
        case 'initial':
            return `初始偏好：${profile.comparisons.length} 组独立对比的岭回归最大后验。没有置信区间，没有置信度。`;
        default: {
            const exhaustive: never = profile.depth;
            return exhaustive;
        }
    }
}

export function consistencySentence(profile: PreferenceProfile): string {
    const { agreed, total } = profile.consistency;
    if (total <= 0) return '还没有对比，算不出选择一致率。';
    const count = `留一一致 ${agreed}/${total} 组`;
    switch (profile.depth) {
        case 'preliminary':
            return `${count}。样本不足 ${MIN_COMPARISONS} 组，这个数字不稳定，不代表统计置信。`;
        case 'initial':
            return `${count}。它只说明这些选择和模型是否自洽，没有置信度。`;
        default: {
            const exhaustive: never = profile.depth;
            return exhaustive;
        }
    }
}

export function derivePreferenceTags(
    favoriteIds: readonly string[],
    comparisons: readonly StoredComparison[],
): PreferenceTag[] {
    return [...fitPreference(favoriteIds, comparisons).tags];
}

export function materializeProfile(
    favoriteIds: readonly [string, string, string],
    comparisons: readonly StoredComparison[],
    updatedAt: number,
): PreferenceProfile {
    const fit = fitPreference(favoriteIds, comparisons);
    return {
        version: 1,
        favoriteIds,
        comparisons,
        tags: fit.tags,
        affinities: fit.affinities,
        consistency: fit.consistency,
        depth: comparisons.length >= MIN_COMPARISONS ? 'initial' : 'preliminary',
        updatedAt,
    };
}

export function cleanComparisons(value: unknown): StoredComparison[] {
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

export function cleanFavoriteIds(value: unknown): [string, string, string] | null {
    if (!Array.isArray(value) || value.length !== FAVORITE_COUNT) return null;
    if (!value.every(isCatalogId)) return null;
    const ids = [value[0], value[1], value[2]];
    if (new Set(ids).size !== FAVORITE_COUNT) return null;
    return [ids[0], ids[1], ids[2]];
}

function finiteTime(value: unknown): number {
    return typeof value === 'number' && Number.isFinite(value) ? value : 0;
}

/** 本地档案和分享正文共用。不读取标签、亲和度或其他附加字段。 */
export function sanitizePreferenceBody(value: unknown): SanitizedPreference | null {
    if (!isRecord(value)) return null;
    const favoriteIds = cleanFavoriteIds(value.favoriteIds);
    if (!favoriteIds) return null;
    return {
        favoriteIds,
        comparisons: cleanComparisons(value.comparisons),
        updatedAt: finiteTime(value.updatedAt),
    };
}

/** 分享码和导入 JSON。版本必须是 1，多余字段会被丢掉。 */
export function sanitizePreferenceInput(value: unknown): SanitizedPreference | null {
    if (!isRecord(value) || value.version !== 1) return null;
    return sanitizePreferenceBody(value);
}

function toPublicProfile(stored: SanitizedPreference): PreferenceProfile {
    return materializeProfile(stored.favoriteIds, stored.comparisons, stored.updatedAt);
}

function normalizeStored(value: unknown): PreferenceState | null {
    if (!isRecord(value) || value.version !== 1 || typeof value.skipped !== 'boolean') return null;
    if (value.profile === null) return { profile: null, skipped: value.skipped };
    const sanitized = sanitizePreferenceBody(value.profile);
    if (!sanitized) return null;
    return { skipped: value.skipped, profile: toPublicProfile(sanitized) };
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
                favoriteIds: [
                    current.profile.favoriteIds[0],
                    current.profile.favoriteIds[1],
                    current.profile.favoriteIds[2],
                ],
                comparisons: [...current.profile.comparisons],
                updatedAt: current.profile.updatedAt,
            }
            : null,
    });
}

export function clearPreference(): boolean {
    return writeStored({ version: 1, skipped: false, profile: null });
}
