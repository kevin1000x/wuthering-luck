/**
 * 好友兼容只在本机完成：分享码、JSON、共同本命、两份今日运势。
 * 不建账号，不把好友画像写进本机偏好，除非使用者明确覆盖。
 * 双人运势调用 getDailyFortune 的只读结果。该函数每次按 UID 和本地日期重算，不保留随机状态。
 */

import { getCharacterById } from '@/lib/characterCatalog';
import { getDailyFortune, isValidUid, type DailyFortuneData } from '@/lib/dailyLuck';
import {
    MIN_COMPARISONS,
    materializeProfile,
    sanitizePreferenceInput,
    tagLabel,
    type PreferenceProfile,
    type SanitizedPreference,
} from '@/lib/preference';
import type { TraitAffinity } from '@/lib/preferenceModel';

const SHARE_PREFIX = 'WW1.';
const MAX_PAYLOAD = 8000;

export interface OverlapReport {
    sharedFavoriteIds: readonly string[];
    sharedTagLabels: readonly string[];
    cosine: number | null;
    note: string;
}

export interface DualLuck {
    mine: DailyFortuneData;
    friend: DailyFortuneData;
}

export type PayloadResult =
    | { ok: true; data: SanitizedPreference; profile: PreferenceProfile }
    | { ok: false; message: string };

function payloadMessage(kind: 'empty' | 'malformed' | 'rejected'): string {
    switch (kind) {
        case 'empty':
            return '还没有粘贴分享码。';
        case 'malformed':
            return '这份分享码无法读取。';
        case 'rejected':
            return '分享码里的角色或对比无法核对，已丢弃。';
        default: {
            const exhaustive: never = kind;
            return exhaustive;
        }
    }
}

function bytesToBase64Url(bytes: Uint8Array): string {
    let binary = '';
    bytes.forEach((byte) => {
        binary += String.fromCharCode(byte);
    });
    return btoa(binary).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/g, '');
}

function base64UrlToBytes(text: string): Uint8Array | null {
    if (!/^[A-Za-z0-9_-]+$/.test(text)) return null;
    const padded = text + '='.repeat((4 - (text.length % 4)) % 4);
    try {
        const binary = atob(padded.replaceAll('-', '+').replaceAll('_', '/'));
        const bytes = new Uint8Array(binary.length);
        for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
        return bytes;
    } catch {
        return null;
    }
}

function exportBody(profile: PreferenceProfile): SanitizedPreference {
    return {
        favoriteIds: [profile.favoriteIds[0], profile.favoriteIds[1], profile.favoriteIds[2]],
        comparisons: profile.comparisons.map((comparison) => ({ ...comparison })),
        updatedAt: profile.updatedAt,
    };
}

export function exportPreferenceJson(profile: PreferenceProfile): string {
    return JSON.stringify({ version: 1, ...exportBody(profile) });
}

export function exportPreferenceCode(profile: PreferenceProfile): string {
    const bytes = new TextEncoder().encode(exportPreferenceJson(profile));
    return `${SHARE_PREFIX}${bytesToBase64Url(bytes)}`;
}

function decodeText(text: string): string | null {
    const trimmed = text.trim();
    if (!trimmed || trimmed.length > MAX_PAYLOAD) return null;
    if (trimmed.startsWith('{')) return trimmed;
    if (!trimmed.startsWith(SHARE_PREFIX)) return null;
    const bytes = base64UrlToBytes(trimmed.slice(SHARE_PREFIX.length));
    if (!bytes) return null;
    try {
        return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    } catch {
        return null;
    }
}

export function parsePreferencePayload(text: string): PayloadResult {
    if (!text.trim()) return { ok: false, message: payloadMessage('empty') };
    if (text.length > MAX_PAYLOAD) return { ok: false, message: payloadMessage('malformed') };
    const decoded = decodeText(text);
    if (!decoded) return { ok: false, message: payloadMessage('malformed') };
    try {
        const sanitized = sanitizePreferenceInput(JSON.parse(decoded) as unknown);
        if (!sanitized) return { ok: false, message: payloadMessage('rejected') };
        return {
            ok: true,
            data: sanitized,
            profile: materializeProfile(sanitized.favoriteIds, sanitized.comparisons, sanitized.updatedAt),
        };
    } catch {
        return { ok: false, message: payloadMessage('malformed') };
    }
}

export function affinityCosine(
    left: readonly TraitAffinity[],
    right: readonly TraitAffinity[],
): number | null {
    const rightByKey = new Map(right.map((item) => [`${item.kind}:${item.value}`, item.affinity]));
    let dot = 0;
    let leftNorm = 0;
    let rightNorm = 0;
    for (const item of left) {
        const other = rightByKey.get(`${item.kind}:${item.value}`) ?? 0;
        dot += item.affinity * other;
        leftNorm += item.affinity * item.affinity;
    }
    for (const item of right) rightNorm += item.affinity * item.affinity;
    if (leftNorm < 1e-8 || rightNorm < 1e-8) return null;
    return dot / Math.sqrt(leftNorm * rightNorm);
}

export function buildOverlap(mine: PreferenceProfile, friend: PreferenceProfile): OverlapReport {
    const sharedFavoriteIds = mine.favoriteIds.filter((id) => friend.favoriteIds.includes(id));
    const friendTags = new Set(friend.tags.map((tag) => `${tag.kind}:${tag.value}`));
    const sharedTagLabels = mine.tags
        .filter((tag) => friendTags.has(`${tag.kind}:${tag.value}`))
        .map((tag) => tagLabel(tag));
    const names = sharedFavoriteIds.flatMap((id) => {
        const name = getCharacterById(id)?.name;
        return name ? [name] : [];
    });
    const nameText = names.length > 0 ? names.join('、') : '没有';
    const short = mine.comparisons.length < MIN_COMPARISONS || friend.comparisons.length < MIN_COMPARISONS;
    if (short) {
        return {
            sharedFavoriteIds,
            sharedTagLabels,
            cosine: null,
            note: `共同本命：${nameText}。至少一方不足 ${MIN_COMPARISONS} 组对比，只列出名单，不代表统计置信。`,
        };
    }
    const cosine = affinityCosine(mine.affinities, friend.affinities);
    const direction = cosine === null
        ? '亲和系数接近 0，不算方向重叠。'
        : `亲和方向余弦 ${cosine.toFixed(2)}，这是两边系数的接近程度。`;
    return {
        sharedFavoriteIds,
        sharedTagLabels,
        cosine,
        note: `共同本命：${nameText}。${direction}没有置信度。`,
    };
}

export function readDualLuck(mineUid: string, friendUid: string): DualLuck | null {
    if (!isValidUid(mineUid) || !isValidUid(friendUid)) return null;
    return {
        mine: getDailyFortune(mineUid),
        friend: getDailyFortune(friendUid),
    };
}
