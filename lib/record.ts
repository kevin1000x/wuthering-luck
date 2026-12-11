/**
 * 战绩分享与对比链接工具（浏览器本地存储）
 */

import type { FortuneRequest } from './contract';
import { isValidUid } from './dailyLuck';

export interface RecentUid {
    uid: string;
    ts: number;
}

const RECENT_KEY = 'ww-luck-recent-uids';
const RECENT_LIMIT = 6;

/** 只写入复现这张签所需的参数。正北和子时的值都是 0。 */
export function reportUrl(input: FortuneRequest): string {
    const { uid, date, scene, direction, hour, v, compare } = input;
    const params = new URLSearchParams({ uid, date, scene });
    if (direction != null) params.set('direction', String(direction));
    if (hour != null) params.set('hour', String(hour));
    params.set('v', String(v));
    if (compare) params.set('compare', compare);
    return `/report?${params.toString()}`;
}

export function loadRecentUids(): RecentUid[] {
    try {
        const raw = localStorage.getItem(RECENT_KEY);
        if (!raw) return [];
        const parsed: unknown = JSON.parse(raw);
        if (!Array.isArray(parsed)) return [];
        return parsed.filter(item =>
            typeof item?.uid === 'string' && isValidUid(item.uid) && Number.isFinite(item.ts)
        ).slice(0, RECENT_LIMIT);
    } catch {
        return [];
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

/** 距今的相对天数文案 */
export function relativeDayLabel(ts: number): string {
    const dayMs = 24 * 60 * 60 * 1000;
    const startOfToday = new Date().setHours(0, 0, 0, 0);
    const diff = Math.floor((startOfToday - new Date(ts).setHours(0, 0, 0, 0)) / dayMs);
    if (diff <= 0) return '今天';
    if (diff === 1) return '昨天';
    return `${diff}天前`;
}
