import type { WutheringElement } from './dailyLuck';

export const sceneElements = {
    jinzhou: '木', xuanfang: '金', lahai: '火', ragunna: '水', septimont: '土',
} as const;
export type SceneId = keyof typeof sceneElements;
export type Phase = typeof sceneElements[SceneId];

export const directions = ['正北', '东北', '正东', '东南', '正南', '西南', '正西', '西北'] as const;
export const hours = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'] as const;

// 前端解析分享链接和 API 入口共用。按 UTC 回读，拒绝自动进位和夏令时偏移。
export function validFortuneDate(value: unknown): value is string {
    if (typeof value !== 'string' || !/^(?:19\d\d|20\d\d|2100)-\d\d-\d\d$/.test(value)) return false;
    const stamp = Date.parse(value + 'T00:00:00Z');
    return Number.isFinite(stamp) && new Date(stamp).toISOString().slice(0, 10) === value;
}

export function validIndex(value: unknown, length: number) {
    return value === undefined ||
        (typeof value === 'number' && Number.isInteger(value) && value >= 0 && value < length);
}

// 与上方顺序对应，供契合计算和界面解签共用。
export const directionPhases: readonly Phase[] = ['水', '土', '木', '木', '火', '土', '金', '金'];
export const hourPhases: readonly Phase[] = ['水', '土', '木', '木', '土', '火', '火', '土', '金', '金', '土', '水'];
export type Verse = { title: string; poem: string; meaning: string; place: string; ritual: string };

export interface FortuneRequest {
    uid: string;
    date: string;
    scene: SceneId;
    direction?: number; // 从正北顺时针，0–7，留空自动摇签
    hour?: number; // 子时为 0，0–11
    compare?: string;
    v: 2;
}

/** 四立之前土旺用事的天数，取《素问·太阴阳明论》「各十八日寄治」。服务端判定时节和解签文案共用。 */
export const EARTH_DAYS = 18;

// 近三十日含签日。趋势图复用历史最后三天，向后再推四天。
export const HISTORY_DAYS = 30;
export const REPORT_INDEX = HISTORY_DAYS - 1;
export const TREND_BEFORE = 2;
export const TREND_AFTER = 4;
export const WINDOW_DAYS = HISTORY_DAYS + TREND_AFTER;

export interface DayScore {
    date: string;
    score: number;
    term?: string; // 仅交节当日标注
}

/** 当天模拟七十连的手气摘要，日分基础项由 percentile 折算。 */
export interface PullLuck {
    five: number; // 五星数
    fiveUp: number; // 其中 UP 五星数
    firstFive: number | null; // 首个五星在第几抽，没出金为 null
    four: number; // 四星数
    percentile: number; // 手气分位 0–100：胜过多少比例的签日
}

export interface FortuneReport extends Required<Omit<FortuneRequest, 'compare'>> {
    score: number;
    level: string;
    luckyElement: WutheringElement;
    phase: Phase;
    ganzhi: string;
    term: string; // 当日所在节气
    affinity: number;
    affinityLabel: '天时地利' | '顺势而行' | '静候潮生';
    bestDirection: number;
    bestHour: number;
    explanation: {
        stem: Phase;
        season: Phase;
        pulls: PullLuck;
        base: number; // 15 + 0.7 × 七十连手气分位，精确到 0.1 分
        stemBonus: number;
        seasonBonus: number;
        factors: [number, number, number, number, number]; // 向对人、时对人、向对景、时对景、时对日干
        bestAffinity: number;
    };
    verse: Verse;
    verseNumber: number;
    days: DayScore[];
    comparison?: { uid: string; score: number; level: string };
}
