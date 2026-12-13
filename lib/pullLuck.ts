/**
 * 七十连手气：日分的基础项由当天模拟七十连折算，分数和抽卡结果从此同向。
 * 只读取 getDailyPulls 的结果，不改动任何随机流，七十连仍与 V1 逐抽一致。
 */
import type { PullLuck } from './contract';
import { getDailyPulls, type PullSimResult } from './dailyLuck';
import { PULL_LUCK_QUANTILES } from './pullLuckTable';

export function pullLuckStats({ results }: PullSimResult) {
    let five = 0, fiveUp = 0, four = 0, fourUp = 0;
    let firstFive: number | null = null;
    for (let i = 0; i < results.length; i++) {
        const { rarity, isUp } = results[i];
        if (rarity === 5) {
            five++;
            if (isUp) fiveUp++;
            if (firstFive === null) firstFive = i + 1;
        } else if (rarity === 4) {
            four++;
            if (isUp) fourUp++;
        }
    }
    return { five, fiveUp, firstFive, four, fourUp };
}

/**
 * 按「出金数 → UP 五星数 → 首金早晚 → 四星数 → UP 四星数」的字典序编码成一个整数。
 * 每段都小于 100，各占两位十进制，前一段永远压过后一段。
 */
export function pullLuckKey({ five, fiveUp, firstFive, four, fourUp }: ReturnType<typeof pullLuckStats>) {
    const early = firstFive === null ? 0 : 71 - firstFive;
    return (((five * 100 + fiveUp) * 100 + early) * 100 + four) * 100 + fourUp;
}

/**
 * 在分位表里取中位名次：与分位点相同取这段并列的中点，落在两点之间取间隔中点。
 * 结果是 0–100 的整数，即「胜过多少比例的签日」。
 */
export function percentileOf(key: number, table: readonly number[] = PULL_LUCK_QUANTILES) {
    const below = firstIndex(table, value => value >= key);
    const upTo = firstIndex(table, value => value > key);
    const rank = upTo > below ? (below + upTo - 1) / 2 : below - 0.5;
    return Math.round(100 * Math.min(1, Math.max(0, rank / (table.length - 1))));
}

function firstIndex(table: readonly number[], test: (value: number) => boolean) {
    let lo = 0, hi = table.length;
    while (lo < hi) {
        const mid = (lo + hi) >> 1;
        if (test(table[mid])) hi = mid;
        else lo = mid + 1;
    }
    return lo;
}

export function dailyPullLuck(uid: string, date: string): PullLuck {
    const stats = pullLuckStats(getDailyPulls(uid, date));
    const { five, fiveUp, firstFive, four } = stats;
    return { five, fiveUp, firstFive, four, percentile: percentileOf(pullLuckKey(stats)) };
}
