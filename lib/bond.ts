/**
 * 本命共鸣者：每个 UID 最多三位，按先后记为第一、第二、第三本命。
 * 只存在本机（localStorage `wl-bonds`），分享链接用 `bond` 参数携带；不随求签请求发往服务端，
 * 也不改变日分、幸运属性与七十连。
 */
import { isValidUid } from './identity';
import { resonatorById } from './resonators';

export const BOND_LIMIT = 3;
export const BOND_KEY = 'wl-bonds';
/** 本机最多记住的 UID 数；超出时丢弃最久未改的。 */
export const BOND_UIDS = 12;
/** 同一页面内保存后通知各处刷新；其它标签页靠 storage 事件。 */
export const BOND_EVENT = 'wl:bond';

/** 链接参数以点号相连。未知或重复的 id 丢弃，最多取前三位；一位不剩时视为没有本命。 */
export function parseBond(value: string | null | undefined): string[] | undefined {
    if (!value) return undefined;
    const ids: string[] = [];
    for (const id of value.split('.')) {
        if (ids.length >= BOND_LIMIT) break;
        if (resonatorById(id) && !ids.includes(id)) ids.push(id);
    }
    return ids.length ? ids : undefined;
}

export function bondParam(ids: readonly string[]): string {
    return ids.join('.');
}

type Entry = { ids: string[]; ts: number };

function isEntry(value: unknown): value is Entry {
    return !!value && typeof value === 'object' && 'ids' in value && 'ts' in value &&
        Array.isArray(value.ids) && value.ids.every(id => typeof id === 'string') && Number.isFinite(value.ts);
}

// 读取被拒（隐私模式）返回 null；内容损坏视为空表，写入时整体重建。
function readEntries(): [string, Entry][] | null {
    let raw: string | null;
    try {
        raw = localStorage.getItem(BOND_KEY);
    } catch {
        return null;
    }
    if (raw === null) return [];
    try {
        const parsed: unknown = JSON.parse(raw);
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return [];
        return Object.entries(parsed).filter((pair): pair is [string, Entry] => isValidUid(pair[0]) && isEntry(pair[1]));
    } catch {
        return [];
    }
}

export function loadBond(uid: string): string[] {
    const entry = readEntries()?.find(([key]) => key === uid)?.[1];
    return entry ? parseBond(bondParam(entry.ids)) ?? [] : [];
}

/** 保存或清空（传空数组）某个 UID 的本命。写入失败返回 false，页面照常可用。 */
export function saveBond(uid: string, ids: readonly string[]): boolean {
    const entries = readEntries();
    if (!isValidUid(uid) || entries === null) return false;
    const clean = parseBond(bondParam(ids)) ?? [];
    const rest = entries.filter(([key]) => key !== uid).sort((a, b) => b[1].ts - a[1].ts);
    const next: [string, Entry][] = clean.length ? [[uid, { ids: clean, ts: Date.now() }], ...rest] : rest;
    try {
        localStorage.setItem(BOND_KEY, JSON.stringify(Object.fromEntries(next.slice(0, BOND_UIDS))));
    } catch {
        return false;
    }
    if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent(BOND_EVENT, { detail: uid }));
    return true;
}
