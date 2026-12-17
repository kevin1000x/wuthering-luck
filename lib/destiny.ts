/**
 * 命定共鸣者：每个 UID 每个签日一位，由 UID、签日、幸运属性与本命决定。
 * 散列键 `v2:destiny:<uid>:<date>` 独立于种子流：换场景、方位、时辰或好友不会改变人选，
 * 也不推进日分与七十连。改权重、图鉴顺序或散列键会改变所有玩家的命定共鸣者。
 */
import type { SceneId } from './contract';
import { hashToSeed, type GachaResult, type WutheringElement } from './dailyLuck';
import { resonatorByName, resonators, type Homeland, type Resonator } from './resonators';
import { scenes } from './scenes';

/** 基础权重 1；与幸运属性相同再加 3；第一、第二、第三本命分别再加 6、4、3。 */
export const ELEMENT_WEIGHT = 3;
export const BOND_WEIGHTS = [6, 4, 3] as const;

export type DestinyReason =
    | { kind: 'bond'; rank: number }
    | { kind: 'element'; element: WutheringElement }
    | { kind: 'met'; pull: number }
    | { kind: 'homeland'; homeland: Homeland };

export interface Destiny {
    resonator: Resonator;
    reasons: DestinyReason[];
}

export interface Meeting {
    pull: number; // 第几抽，从 1 起
    resonator: Resonator;
    rank: number; // 第几本命，从 0 起
}

export function destinyWeight(resonator: Resonator, luckyElement: WutheringElement, bond: readonly string[]): number {
    const rank = bond.indexOf(resonator.id);
    return 1 + (resonator.element === luckyElement ? ELEMENT_WEIGHT : 0) + (rank >= 0 ? BOND_WEIGHTS[rank] ?? 0 : 0);
}

export function pickDestiny(uid: string, date: string, luckyElement: WutheringElement, bond: readonly string[]): Resonator {
    const weights = resonators.map(item => destinyWeight(item, luckyElement, bond));
    const total = weights.reduce((sum, weight) => sum + weight, 0);
    // hashToSeed 最高位恒为 0（取值 0…2^31−1），不能除以 2^32 当均匀小数；权重都是整数，直接取模，与 lib/fortune.ts 一致。
    let roll = hashToSeed(`v2:destiny:${uid}:${date}`) % total;
    for (let i = 0; i < resonators.length; i++) {
        roll -= weights[i];
        if (roll < 0) return resonators[i];
    }
    return resonators[resonators.length - 1];
}

/** 七十连里与本命相逢的每一抽，按抽次排列。 */
export function bondMeetings(results: readonly GachaResult[], bond: readonly string[]): Meeting[] {
    return results.flatMap((result, index) => {
        const resonator = result.name === undefined ? undefined : resonatorByName(result.name);
        const rank = resonator ? bond.indexOf(resonator.id) : -1;
        return resonator && rank >= 0 ? [{ pull: index + 1, resonator, rank }] : [];
    });
}

export function destinyFor({ uid, date, luckyElement, scene, bond, results }: {
    uid: string; date: string; luckyElement: WutheringElement; scene: SceneId;
    bond: readonly string[]; results: readonly GachaResult[];
}): Destiny {
    const resonator = pickDestiny(uid, date, luckyElement, bond);
    const reasons: DestinyReason[] = [];
    const rank = bond.indexOf(resonator.id);
    if (rank >= 0) reasons.push({ kind: 'bond', rank });
    if (resonator.element === luckyElement) reasons.push({ kind: 'element', element: luckyElement });
    const met = results.findIndex(result => result.name === resonator.name);
    if (met >= 0) reasons.push({ kind: 'met', pull: met + 1 });
    if (resonator.homeland && resonator.homeland === scenes[scene].region) {
        reasons.push({ kind: 'homeland', homeland: resonator.homeland });
    }
    return { resonator, reasons };
}

export const bondOrdinals = ['第一本命', '第二本命', '第三本命'] as const;

export function reasonText(reason: DestinyReason): string {
    switch (reason.kind) {
        case 'bond': return bondOrdinals[reason.rank] ?? '本命';
        case 'element': return `幸运属性同为${reason.element}`;
        case 'met': return `七十连第 ${reason.pull} 抽相逢`;
        case 'homeland': return `同在${reason.homeland}`;
    }
}
