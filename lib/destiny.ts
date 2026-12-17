/**
 * 每日命定共鸣者。
 * 使用独立盐 ww_destined_resonator_v1 / ww_destiny_copy_v1，
 * 不调用 getDailyFortune，也不推进运势或七十连的随机流。
 * 偏好只改变人选、契合说明、心愿高亮和签文。
 */

import { CHARACTERS, getCharacterById } from '@/lib/characterCatalog';
import type { CharacterProfile, WutheringElement } from '@/lib/characterTypes';
import {
    depthSentence,
    traitValue,
    type PreferenceProfile,
} from '@/lib/preference';
import { characterUtility } from '@/lib/preferenceModel';

const PICK_SALT = 'ww_destined_resonator_v1';
const COPY_SALT = 'ww_destiny_copy_v1';

export type AlignmentBand = '高' | '中' | '低' | '未设置';

export interface DestinyPull {
    name?: string;
    rarity: 3 | 4 | 5;
}

export interface DestinyTrendPoint {
    label: string;
    score: number;
}

export interface WishlistHit {
    pullIndex: number;
    name: string;
    rarity: 3 | 4 | 5;
}

export interface DestinyInput {
    uid: string;
    date: string;
    luckyElement: WutheringElement;
    pulls: readonly DestinyPull[];
    profile: PreferenceProfile | null;
    trend: readonly DestinyTrendPoint[];
    historyAvg: number;
    historyDelta: number;
}

export interface DestinyReading {
    character: CharacterProfile;
    luckyElement: WutheringElement;
    alignment: AlignmentBand;
    alignmentReasons: readonly string[];
    story: string;
    wishlistHits: readonly WishlistHit[];
    trendNote: string;
    historyNote: string;
    depthNote: string;
}

function hash32(input: string): number {
    let hash = 0x811c9dc5;
    for (let i = 0; i < input.length; i++) {
        hash ^= input.charCodeAt(i);
        hash = Math.imul(hash, 0x01000193);
    }
    return hash >>> 0;
}

function mulberry32(seed: number): () => number {
    let state = seed >>> 0;
    return () => {
        state = (state + 0x6d2b79f5) | 0;
        let t = Math.imul(state ^ (state >>> 15), 1 | state);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

function favoriteBonus(rank: number): number {
    switch (rank) {
        case 0:
            return 12;
        case 1:
            return 8;
        case 2:
            return 5;
        default:
            return 0;
    }
}

function destinyWeight(
    character: CharacterProfile,
    profile: PreferenceProfile | null,
    luckyElement: WutheringElement,
): number {
    let weight = 1;
    if (character.element === luckyElement) weight += 6;
    if (!profile) return weight;
    weight += favoriteBonus(profile.favoriteIds.indexOf(character.id));
    weight += characterUtility(profile.affinities, character);
    return weight < 0.25 ? 0.25 : weight;
}

function pickWeighted(profile: PreferenceProfile | null, luckyElement: WutheringElement, rng: () => number): CharacterProfile {
    const weights = CHARACTERS.map((character) => destinyWeight(character, profile, luckyElement));
    const total = weights.reduce((sum, weight) => sum + weight, 0);
    let roll = rng() * total;
    for (let i = 0; i < CHARACTERS.length; i++) {
        roll -= weights[i];
        if (roll < 0) return CHARACTERS[i];
    }
    return CHARACTERS[CHARACTERS.length - 1];
}

export function findWishlistHits(
    pulls: readonly DestinyPull[],
    profile: PreferenceProfile | null,
): WishlistHit[] {
    if (!profile) return [];
    const names = new Set(
        profile.favoriteIds
            .map((id) => getCharacterById(id)?.name)
            .filter((name): name is string => name !== undefined),
    );
    const hits: WishlistHit[] = [];
    pulls.forEach((pull, index) => {
        if (!pull.name || !names.has(pull.name)) return;
        hits.push({ pullIndex: index + 1, name: pull.name, rarity: pull.rarity });
    });
    return hits;
}

function alignmentFor(
    character: CharacterProfile,
    profile: PreferenceProfile | null,
    luckyElement: WutheringElement,
    hits: readonly WishlistHit[],
): { band: AlignmentBand; reasons: string[] } {
    if (!profile) {
        return {
            band: '未设置',
            reasons: ['还没有本命画像，命定人选只参考今日幸运属性'],
        };
    }
    const reasons: string[] = [];
    const favoriteElements = new Set(
        profile.favoriteIds
            .map((id) => getCharacterById(id)?.element)
            .filter((element): element is WutheringElement => element !== undefined),
    );
    const elementTags = profile.tags.filter((tag) => tag.kind === 'element').map((tag) => tag.value);
    if (favoriteElements.has(luckyElement) || elementTags.includes(luckyElement)) {
        reasons.push('幸运属性与本命或偏好标签同属一系');
    }
    if (hits.length > 0) reasons.push('七十连命中心愿角色');
    if (profile.favoriteIds.includes(character.id)) reasons.push('命定共鸣者在本命三位之中');
    const matched = profile.tags.filter((tag) => traitValue(character, tag.kind) === tag.value);
    if (matched.length > 0) reasons.push(`命定共鸣者贴合 ${matched.length} 个偏好标签`);

    let band: AlignmentBand = '低';
    if (reasons.length >= 2) band = '高';
    else if (reasons.length === 1) band = '中';
    return { band, reasons: reasons.length > 0 ? reasons : ['今日与已保存的偏好几乎没有重叠'] };
}

function storyFor(
    uid: string,
    date: string,
    character: CharacterProfile,
    luckyElement: WutheringElement,
    profile: PreferenceProfile | null,
    hits: readonly WishlistHit[],
): string {
    const templates = [
        `今日命定共鸣者是${character.name}，${character.element}、${character.weapon}。幸运属性【${luckyElement}】。`,
        `${character.name}应在今日的签上。${character.region}，${character.weapon}，属性${character.element}。`,
        `命定之名写下${character.name}。今日【${luckyElement}】当令，由${character.weapon}相接。`,
    ];
    const index = hash32(`${uid}_${date}_${COPY_SALT}`) % templates.length;
    const seenHits = new Set<string>();
    const uniqueHits: string[] = [];
    hits.forEach((hit) => {
        if (seenHits.has(hit.name)) return;
        seenHits.add(hit.name);
        uniqueHits.push(hit.name);
    });
    const hitLine = uniqueHits.length > 0
        ? `七十连点到心愿：${uniqueHits.join('、')}。`
        : profile
            ? '七十连没有点到心愿名单。'
            : '';
    const caveat = profile
        ? profile.depth === 'preliminary'
            ? '这是初步画像下的签文，不代表统计置信。'
            : '这是岭回归最大后验下的签文，没有置信度。'
        : '尚未设置本命，这一句只按幸运属性挑人。';
    return `${templates[index]}${hitLine}${caveat}`;
}

function trendNoteFor(trend: readonly DestinyTrendPoint[]): string {
    const today = trend.find((point) => point.label === '今天');
    const todayScore = today?.score ?? 0;
    const higher = trend.filter((point) => point.score > todayScore).length;
    return `七日趋势里今天 ${todayScore} 分，排在第 ${higher + 1} 位。完整曲线见下方趋势图。`;
}

function historyNoteFor(avg: number, delta: number): string {
    const deltaText = delta === 0 ? '与昨日持平' : delta > 0 ? `较昨日 +${delta}` : `较昨日 ${delta}`;
    return `近 30 日均分 ${avg}，${deltaText}。按本地日期推演，不另存档。`;
}

export function buildDestinyReading(input: DestinyInput): DestinyReading {
    const rng = mulberry32(hash32(`${input.uid}_${input.date}_${PICK_SALT}`));
    const character = pickWeighted(input.profile, input.luckyElement, rng);
    const wishlistHits = findWishlistHits(input.pulls, input.profile);
    const alignment = alignmentFor(character, input.profile, input.luckyElement, wishlistHits);
    const depthNote = input.profile
        ? depthSentence(input.profile)
        : '尚未设置本命。下面的人选只按今日幸运属性从图鉴挑出，七十连结果不会因此改变。';
    return {
        character,
        luckyElement: input.luckyElement,
        alignment: alignment.band,
        alignmentReasons: alignment.reasons,
        story: storyFor(input.uid, input.date, character, input.luckyElement, input.profile, wishlistHits),
        wishlistHits,
        trendNote: trendNoteFor(input.trend),
        historyNote: historyNoteFor(input.historyAvg, input.historyDelta),
        depthNote,
    };
}

export function alignmentTitle(band: AlignmentBand): string {
    switch (band) {
        case '高':
            return '多处对上';
        case '中':
            return '有一处对上';
        case '低':
            return '几乎错开';
        case '未设置':
            return '未使用偏好';
        default: {
            const exhaustive: never = band;
            return exhaustive;
        }
    }
}
