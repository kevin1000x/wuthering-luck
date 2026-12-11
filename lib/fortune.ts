import { SolarDay } from 'tyme4ts';
import { directions, hours, sceneElements, REPORT_INDEX, WINDOW_DAYS } from './contract';
import type { DayScore, FortuneReport, FortuneRequest, Phase } from './contract';
import { getDailyBase, hashToSeed, isValidUid } from './dailyLuck';
import { verses } from './verses';

// 以相生次序排列。方位和时辰下标分别从正北、子时开始。
const phases: Phase[] = ['木', '火', '土', '金', '水'];
const directionPhases: Phase[] = ['水', '土', '木', '木', '火', '土', '金', '金'];
const hourPhases: Phase[] = ['水', '土', '木', '木', '土', '火', '火', '土', '金', '金', '土', '水'];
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
    const base = getDailyBase(uid, day.date).luckScore;
    const bonus = 5 * relation(day.stem, personal) + 3 * relation(day.season, personal);
    // 先按十分计，避免 0.7 倍基础值遇到半分舍入误差。
    return Math.max(0, Math.min(100, Math.round((150 + 7 * base + 10 * bonus) / 10)));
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
    const scoreAt = (direction: number, hour: number) => {
        const d = directionPhases[direction];
        const h = hourPhases[hour];
        return relation(d, personal) + relation(h, personal) +
            relation(d, scene) + relation(h, scene) + relation(h, stem);
    };

    // 吉时与吉方取同一最优组合，平分时独立散列打破平局，不受手动换选影响。
    const pairs = directions.flatMap((_, direction) => hours.map((_, hour) => ({
        direction, hour, affinity: scoreAt(direction, hour),
    })));
    const bestScore = Math.max(...pairs.map(pair => pair.affinity));
    const ties = pairs.filter(pair => pair.affinity === bestScore);
    const best = ties[hashToSeed(`${key}:best`) % ties.length];
    const automatic = pairs[hashToSeed(`${key}:auto`) % pairs.length];
    const direction = request.direction ?? automatic.direction;
    const hour = request.hour ?? automatic.hour;
    const affinity = scoreAt(direction, hour);
    const tier = affinity >= 4 ? 0 : affinity >= 0 ? 1 : 2;
    const labels = ['天时地利', '顺势而行', '静候潮生'] as const;
    const index = tier * 8 + hashToSeed(`${key}:verse:${direction}:${hour}`) % 8;
    return {
        direction, hour, affinity, affinityLabel: labels[tier],
        bestDirection: best.direction, bestHour: best.hour,
        verse: verses[request.scene][index], verseNumber: index + 1,
    };
}

export function getFortuneReport(request: FortuneRequest): FortuneReport {
    const { uid, date, scene, compare } = request;
    const phase = personalPhase(uid);
    const anchor = parseDay(date);
    const today = calendar(anchor);
    const days: DayScore[] = Array.from({ length: WINDOW_DAYS }, (_, i) => {
        const day = i === REPORT_INDEX ? today : calendar(anchor.next(i - REPORT_INDEX));
        return {
            date: day.date,
            score: dailyScore(uid, phase, day),
            ...(day.onTerm && { term: day.term }),
        };
    });
    const score = days[REPORT_INDEX].score;
    const report: FortuneReport = {
        v: 2, uid, date, scene, score, level: level(score), phase, days,
        luckyElement: getDailyBase(uid, date).luckyElement,
        ganzhi: today.ganzhi, term: today.term,
        ...draw(request, phase, today.stem),
    };
    if (compare) {
        const other = dailyScore(compare, personalPhase(compare), today);
        report.comparison = { uid: compare, score: other, level: level(other) };
    }
    return report;
}
