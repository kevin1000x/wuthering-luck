import { SolarDay } from 'tyme4ts';
import { directions, directionPhases, hours, hourPhases, sceneElements, REPORT_INDEX, WINDOW_DAYS } from './contract';
import type { DayScore, FortuneReport, FortuneRequest, Phase } from './contract';
import { getDailyBase, hashToSeed, isValidUid } from './dailyLuck';
import { verses } from './verses';

// 以相生次序排列。
const phases: Phase[] = ['木', '火', '土', '金', '水'];
const seasonPhases: Phase[] = ['木', '火', '金', '水'];

function parseDay(date: string): SolarDay {
    const [year, month, day] = date.split('-').map(Number);
    return SolarDay.fromYmd(year, month, day);
}

function validIndex(value: unknown, length: number) {
    return value === undefined ||
        (typeof value === 'number' && Number.isInteger(value) && value >= 0 && value < length);
}

export function isFortuneRequest(body: unknown): body is FortuneRequest {
    if (typeof body !== 'object' || body === null || Array.isArray(body)) return false;
    const { uid, compare, date, scene, direction, hour, v } = body as Record<string, unknown>;
    if (v !== 2 || typeof uid !== 'string' || !isValidUid(uid)) return false;
    if (compare !== undefined && (typeof compare !== 'string' || !isValidUid(compare))) return false;
    if (typeof scene !== 'string' || !Object.prototype.hasOwnProperty.call(sceneElements, scene)) return false;
    if (!validIndex(direction, directions.length) || !validIndex(hour, hours.length)) return false;
    if (typeof date !== 'string' || !/^(?:19\d\d|20\d\d|2100)-\d\d-\d\d$/.test(date)) return false;
    try {
        parseDay(date); // 拒绝 2 月 30 日等不存在的公历日，禁止自动进位。
        return true;
    } catch {
        return false;
    }
}

/** 目标为「我」。来源相对目标沿相生环距离 0–4，依次为同、我生、我克、克我、生我。 */
function relation(source: Phase, target: Phase) {
    const distance = (phases.indexOf(source) - phases.indexOf(target) + 5) % 5;
    return [1, 0, -1, -2, 2][distance];
}

function personalPhase(uid: string) {
    return phases[hashToSeed(`v2:phase:${uid}`) % phases.length];
}

/** 全程使用客户端选定的公历日，避免服务器时区和夏令时影响分享复现。 */
function calendar(day: SolarDay) {
    const date = [
        day.getYear(), String(day.getMonth()).padStart(2, '0'), String(day.getDay()).padStart(2, '0'),
    ].join('-');
    const cycle = day.getSixtyCycleDay().getSixtyCycle();
    const termDay = day.getTermDay();
    const term = termDay.getSolarTerm();
    // tyme4ts 以冬至为 0，立春为 3。按交节日换季，每六个节气一季。
    const season = seasonPhases[Math.floor(((term.getIndex() + 21) % 24) / 6)];
    return {
        date,
        ganzhi: cycle.getName(),
        stem: phases[cycle.getHeavenStem().getElement().getIndex()],
        term: term.getName(),
        onTerm: termDay.getDayIndex() === 0,
        season,
    };
}

function dailyScore(uid: string, personal: Phase, day: ReturnType<typeof calendar>) {
    const { luckScore, luckyElement } = getDailyBase(uid, day.date);
    // 先按十分计，避免 0.7 倍基础值遇到半分舍入误差。
    const base = (150 + 7 * luckScore) / 10;
    const stemBonus = 5 * relation(day.stem, personal);
    const seasonBonus = 3 * relation(day.season, personal);
    const score = Math.max(0, Math.min(100, Math.round(base + stemBonus + seasonBonus)));
    return { score, luckyElement, base, stemBonus, seasonBonus };
}

function level(score: number) {
    if (score >= 90) return '超吉';
    if (score >= 75) return '大吉';
    if (score >= 60) return '中吉';
    if (score >= 40) return '小吉';
    if (score >= 25) return '平';
    if (score >= 10) return '小凶';
    return '大凶';
}

function draw(request: FortuneRequest, personal: Phase, stem: Phase) {
    const scene = sceneElements[request.scene];
    const key = `v2:${request.uid}:${request.date}:${request.scene}`;
    // 八方和十二时辰分别只算一次，推荐与当前签均取自相同的五项明细。
    const byDirection = directionPhases.map(d => ({
        person: relation(d, personal), scene: relation(d, scene),
    }));
    const byHour = hourPhases.map(h => ({
        person: relation(h, personal), scene: relation(h, scene), stem: relation(h, stem),
    }));

    // 吉时与吉方取同一最优组合，平分时独立散列打破平局，不受手动换选影响。
    const pairs = byDirection.flatMap((d, direction) => byHour.map((h, hour) => {
        const factors: FortuneReport['explanation']['factors'] = [d.person, h.person, d.scene, h.scene, h.stem];
        const affinity = factors.reduce((sum, value) => sum + value, 0);
        return { direction, hour, factors, affinity };
    }));
    const bestScore = Math.max(...pairs.map(pair => pair.affinity));
    const ties = pairs.filter(pair => pair.affinity === bestScore);
    const best = ties[hashToSeed(`${key}:best`) % ties.length];
    const automatic = pairs[hashToSeed(`${key}:auto`) % pairs.length];
    const direction = request.direction ?? automatic.direction;
    const hour = request.hour ?? automatic.hour;
    const { affinity, factors } = pairs[direction * byHour.length + hour];
    const tier = affinity >= 4 ? 0 : affinity >= 0 ? 1 : 2;
    const labels = ['天时地利', '顺势而行', '静候潮生'] as const;
    const index = tier * 8 + hashToSeed(`${key}:verse:${direction}:${hour}`) % 8;
    return {
        direction, hour, affinity, affinityLabel: labels[tier],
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
        v: 2, uid, date, scene, score, level: level(score), phase, days,
        luckyElement,
        ganzhi: today.ganzhi, term: today.term,
        ...reading,
        explanation: { stem: today.stem, season: today.season, ...basis, factors, bestAffinity },
    };
    if (compare) {
        const other = dailyScore(compare, personalPhase(compare), today).score;
        report.comparison = { uid: compare, score: other, level: level(other) };
    }
    return report;
}
