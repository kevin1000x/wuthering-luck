import { SolarDay } from 'tyme4ts';
import { affinityLabels, affinityTable, phases, relation } from './affinity';
import { directions, EARTH_DAYS, hours, sceneElements, REPORT_INDEX, WINDOW_DAYS, validFortuneDate, validIndex } from './contract';
import type { DayScore, FortuneReport, FortuneRequest, Phase } from './contract';
import { getDailyBase, hashToSeed, isValidUid } from './dailyLuck';
import { isValidFriend } from './identity';
import { dailyPullLuck } from './pullLuck';
import { verses } from './verses';

const seasonPhases: Phase[] = ['木', '火', '金', '水'];

function parseDay(date: string): SolarDay {
    const [year, month, day] = date.split('-').map(Number);
    return SolarDay.fromYmd(year, month, day);
}

export function isFortuneRequest(body: unknown): body is FortuneRequest {
    if (typeof body !== 'object' || body === null || Array.isArray(body)) return false;
    const { uid, compare, date, scene, direction, hour, v } = body as Record<string, unknown>;
    if (v !== 2 || typeof uid !== 'string' || !isValidUid(uid)) return false;
    if (compare !== undefined && (typeof compare !== 'string' || !isValidFriend(uid, compare))) return false;
    if (typeof scene !== 'string' || !Object.prototype.hasOwnProperty.call(sceneElements, scene)) return false;
    if (!validIndex(direction, directions.length) || !validIndex(hour, hours.length)) return false;
    return validFortuneDate(date);
}

function personalPhase(uid: string) {
    return phases[hashToSeed(`v2:phase:${uid}`) % phases.length];
}

/**
 * tyme4ts 以冬至为 0，立春为 3。按四立交节日换季，每六个节气一季。
 * 四立前十八日为土旺用事，时节属土。五行各占约五分之一的年份，五种本命的全年时节修正均值都接近 0。
 */
export function seasonOf(day: SolarDay): Phase {
    const term = day.getTermDay().getSolarTerm();
    const offset = (term.getIndex() + 21) % 24; // 立春为 0
    const nextStart = term.next(6 - offset % 6);
    if (nextStart.getSolarDay().subtract(day) <= EARTH_DAYS) return '土';
    return seasonPhases[Math.floor(offset / 6)];
}

/** 全程使用客户端选定的公历日，避免服务器时区和夏令时影响分享复现。 */
function calendar(day: SolarDay) {
    const date = [
        day.getYear(), String(day.getMonth()).padStart(2, '0'), String(day.getDay()).padStart(2, '0'),
    ].join('-');
    const cycle = day.getSixtyCycleDay().getSixtyCycle();
    const termDay = day.getTermDay();
    const term = termDay.getSolarTerm();
    const season = seasonOf(day);
    return {
        date,
        ganzhi: cycle.getName(),
        stem: phases[cycle.getHeavenStem().getElement().getIndex()],
        term: term.getName(),
        onTerm: termDay.getDayIndex() === 0,
        season,
    };
}

/** 基础项取当天模拟七十连的手气分位，出金越多、越早、越少歪，日分越高；五行只做加减修正。 */
function dailyScore(uid: string, personal: Phase, day: ReturnType<typeof calendar>) {
    const { luckyElement } = getDailyBase(uid, day.date);
    const pulls = dailyPullLuck(uid, day.date);
    // 先按十分计，避免 0.7 倍基础值遇到半分舍入误差。
    const base = (150 + 7 * pulls.percentile) / 10;
    const stemBonus = 5 * relation(day.stem, personal);
    const seasonBonus = 3 * relation(day.season, personal);
    const score = Math.max(0, Math.min(100, Math.round(base + stemBonus + seasonBonus)));
    return { score, luckyElement, pulls, base, stemBonus, seasonBonus };
}

export function scoreLevel(score: number) {
    if (score >= 90) return '超吉';
    if (score >= 75) return '大吉';
    if (score >= 60) return '中吉';
    if (score >= 40) return '小吉';
    if (score >= 25) return '平';
    if (score >= 10) return '小凶';
    return '大凶';
}

function draw(request: FortuneRequest, personal: Phase, stem: Phase) {
    const key = `v2:${request.uid}:${request.date}:${request.scene}`;
    const pairs = affinityTable(personal, stem, request.scene);

    // 吉时与吉方取同一最优组合，平分时独立散列打破平局，不受手动换选影响。
    const bestScore = Math.max(...pairs.map(pair => pair.affinity));
    const ties = pairs.filter(pair => pair.affinity === bestScore);
    const best = ties[hashToSeed(`${key}:best`) % ties.length];
    const automatic = pairs[hashToSeed(`${key}:auto`) % pairs.length];
    const direction = request.direction ?? automatic.direction;
    const hour = request.hour ?? automatic.hour;
    const { affinity, factors, affinityLabel } = pairs[direction * hours.length + hour];
    const tier = affinityLabels.indexOf(affinityLabel);
    const index = tier * 8 + hashToSeed(`${key}:verse:${direction}:${hour}`) % 8;
    return {
        direction, hour, affinity, affinityLabel,
        bestDirection: best.direction, bestHour: best.hour,
        factors, bestAffinity: bestScore,
        verse: verses[request.scene][index], verseNumber: index + 1,
    };
}

export function getFortuneReport(request: FortuneRequest): FortuneReport {
    const { uid, date, scene, compare } = request;
    const phase = personalPhase(uid);
    const anchor = parseDay(date);
    const today = calendar(anchor);
    const { score, luckyElement, ...basis } = dailyScore(uid, phase, today);
    const { factors, bestAffinity, ...reading } = draw(request, phase, today.stem);
    const days: DayScore[] = Array.from({ length: WINDOW_DAYS }, (_, i) => {
        const day = i === REPORT_INDEX ? today : calendar(anchor.next(i - REPORT_INDEX));
        return {
            date: day.date,
            score: i === REPORT_INDEX ? score : dailyScore(uid, phase, day).score,
            ...(day.onTerm && { term: day.term }),
        };
    });
    const report: FortuneReport = {
        v: 2, uid, date, scene, score, level: scoreLevel(score), phase, days,
        luckyElement,
        ganzhi: today.ganzhi, term: today.term,
        ...reading,
        explanation: { stem: today.stem, season: today.season, ...basis, factors, bestAffinity },
    };
    if (compare) {
        const other = dailyScore(compare, personalPhase(compare), today).score;
        report.comparison = { uid: compare, score: other, level: scoreLevel(other) };
    }
    return report;
}
