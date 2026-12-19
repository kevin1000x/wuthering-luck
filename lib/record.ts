/**
 * 战绩分享与对比链接工具（浏览器本地存储）
 */

import type { FortuneRequest } from './contract';
import { isValidUid } from './identity';

export interface RecentUid {
    uid: string;
    ts: number;
}

const RECENT_KEY = 'ww-luck-recent-uids';
const RECENT_LIMIT = 6;

/**
 * 只写入复现这张签所需的参数。正北和子时的值都是 0。
 * 本命（lib/bond.ts）放在末尾，只决定命定共鸣者与七十连高亮，不随求签请求发往服务端。
 */
export function reportUrl(input: FortuneRequest & { bond?: readonly string[] }): string {
    const { uid, date, scene, direction, hour, v, compare, bond } = input;
    const params = new URLSearchParams({ uid, date, scene });
    if (direction != null) params.set('direction', String(direction));
    if (hour != null) params.set('hour', String(hour));
    params.set('v', String(v));
    if (compare) params.set('compare', compare);
    if (bond?.length) params.set('bond', bond.join('.'));
    return `/report?${params.toString()}`;
}

// 读取失败和空列表要区分，否则删除时可能覆盖未能读取的原始记录。
function readRecentEntries(): unknown[] | null {
    try {
        const raw = localStorage.getItem(RECENT_KEY);
        if (raw === null) return [];
        const parsed: unknown = JSON.parse(raw);
        return Array.isArray(parsed) ? parsed : null;
    } catch {
        return null;
    }
}

function visibleEntries(entries: unknown[]): RecentUid[] {
    return entries.filter((item): item is RecentUid =>
        !!item && typeof item === 'object' && 'uid' in item && 'ts' in item &&
        typeof item.uid === 'string' && isValidUid(item.uid) && Number.isFinite(item.ts)
    ).slice(0, RECENT_LIMIT);
}

export function loadRecentUids(): RecentUid[] {
    return visibleEntries(readRecentEntries() ?? []);
}

/** 只移除指定 UID 的本机查询记录，保留其它条目的原始内容和顺序。 */
export function removeRecentUid(uid: string): { ok: boolean; items: RecentUid[] } {
    const entries = readRecentEntries();
    if (!entries) return { ok: false, items: [] };
    const rest = entries.filter(item =>
        !(item && typeof item === 'object' && 'uid' in item && item.uid === uid)
    );
    try {
        if (rest.length !== entries.length) localStorage.setItem(RECENT_KEY, JSON.stringify(rest));
        return { ok: true, items: visibleEntries(rest) };
    } catch {
        return { ok: false, items: visibleEntries(entries) };
    }
}

/** 记录一次查询（去重置顶，超限截断） */
export function saveRecentUid(uid: string): RecentUid[] {
    const now = Date.now();
    const next = [
        { uid, ts: now },
        ...loadRecentUids().filter(r => r.uid !== uid),
    ].slice(0, RECENT_LIMIT);
    try {
        localStorage.setItem(RECENT_KEY, JSON.stringify(next));
    } catch {
        // 隐私模式等场景下写入失败不影响主流程
    }
    return next;
}

// 用当地年月日计算日序，避开夏令时切换时 23 或 25 小时的自然日。
function dayNumber(date: Date): number {
    return Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000;
}

export function relativeDayLabel(ts: number, today = new Date()): string {
    const diff = dayNumber(today) - dayNumber(new Date(ts));
    if (diff <= 0) return '今天';
    if (diff === 1) return '昨天';
    return `${diff}天前`;
}
