import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { SolarDay } from 'tyme4ts';
import { POST } from '../app/api/fortune/route';
import * as history from '../app/api/fortune/history/route';
import { phases, relation } from '../lib/affinity';
import { directions, directionPhases, EARTH_DAYS, hours, hourPhases, sceneElements, WINDOW_DAYS } from '../lib/contract';
import type { FortuneRequest, Phase, SceneId } from '../lib/contract';
import { getDailyPulls, hashToSeed } from '../lib/dailyLuck';
import { getFortuneReport, scoreLevel, seasonOf } from '../lib/fortune';
import { dailyPullLuck, percentileOf, pullLuckStats } from '../lib/pullLuck';
import { PULL_LUCK_QUANTILES } from '../lib/pullLuckTable';
import { scoreBands, scoreTone } from '../lib/scoreTone';
import { verses } from '../lib/verses';

const sample: FortuneRequest = { uid: '123456', date: '2024-02-04', scene: 'jinzhou', v: 2 };

function request(body: unknown) {
    return new Request('https://example.org/api/fortune', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: typeof body === 'string' ? body : JSON.stringify(body),
    });
}

test('立春交节换季，按日干与节气修正七十连手气，子时不跨日', () => {
    const report = getFortuneReport({ ...sample, direction: 0, hour: 0 });
    assert.equal(report.term, '立春');
    assert.equal(report.ganzhi, '戊戌');
    assert.equal(report.phase, '水');
    assert.equal(report.luckyElement, '衍射');
    // 七十连 1 金（歪，首金第 16 抽）、7 个四星，手气分位 49。戊土克水，春木为水所生。正北、子时均为水，今州为木。
    assert.equal(report.score, Math.round(15 + 0.7 * 49 - 5 * 2 + 3 * 0));
    assert.equal(report.level, '平');
    assert.equal(report.affinity, 1 + 1 + 2 + 2 - 1);
    assert.deepEqual(report.explanation, {
        stem: '土', season: '木',
        pulls: { five: 1, fiveUp: 0, firstFive: 16, four: 7, percentile: 49 },
        base: 49.3, stemBonus: -10, seasonBonus: 0,
        factors: [1, 1, 2, 2, -1], bestAffinity: 5,
    });
    assert.equal(getFortuneReport({ ...sample, date: '2024-02-03' }).term, '大寒');
    assert.equal(getFortuneReport({ ...sample, direction: 4, hour: 6 }).affinity, 0);
    assert.equal(getFortuneReport({ ...sample, direction: 1, hour: 1 }).affinity, -5);
});

test('四立前十八日为土旺用事，五种本命的全年时节修正均值接近 0', () => {
    const season = (date: string) => getFortuneReport({ ...sample, date }).explanation.season;
    // 2024 年立春 2-4、立夏 5-5、立秋 8-7、立冬 11-7。土旺取四立之前的十八天。
    for (const [before, first, last, start, previous, next] of [
        ['2024-01-16', '2024-01-17', '2024-02-03', '2024-02-04', '水', '木'],
        ['2024-04-16', '2024-04-17', '2024-05-04', '2024-05-05', '木', '火'],
        ['2024-07-19', '2024-07-20', '2024-08-06', '2024-08-07', '火', '金'],
        ['2024-10-19', '2024-10-20', '2024-11-06', '2024-11-07', '金', '水'],
    ]) {
        assert.equal(season(before), previous, before);
        assert.equal(season(first), '土', first);
        assert.equal(season(last), '土', last);
        assert.equal(season(start), next, start);
    }
    // 四年共 1461 天。修正值按日计权，五种本命的均值差应远小于 1 分。
    const counts = new Map<Phase, number>();
    let day = SolarDay.fromYmd(2024, 1, 1);
    for (let i = 0; i < 1461; i++, day = day.next(1)) {
        const current = seasonOf(day);
        counts.set(current, (counts.get(current) ?? 0) + 1);
    }
    assert.equal(counts.size, 5);
    for (const phase of phases) {
        let sum = 0;
        for (const [current, n] of counts) sum += n * 3 * relation(current, phase);
        assert.ok(Math.abs(sum / 1461) < 0.1, `${phase} 时节修正均值 ${sum / 1461}`);
    }
});

test('每年恰有 72 个土旺日，日期范围两端也能生成报告', () => {
    for (const year of [1900, 2024, 2100]) {
        let earth = 0;
        for (let day = SolarDay.fromYmd(year, 1, 1); day.getYear() === year; day = day.next(1)) {
            if (seasonOf(day) === '土') earth++;
        }
        assert.equal(earth, 4 * EARTH_DAYS, String(year));
    }
    for (const date of ['1900-01-01', '2100-12-31']) {
        const report = getFortuneReport({ ...sample, date });
        assert.equal(report.days.length, WINDOW_DAYS, date);
        assert.ok(Number.isInteger(report.score) && report.score >= 0 && report.score <= 100, date);
    }
});

test('运势色与等级一一对应，分界固定，同一等级只有一种颜色', () => {
    const toneOf = new Map<string, string>();
    for (let score = 0; score <= 100; score++) {
        const level = scoreLevel(score);
        const tone = scoreTone(score);
        assert.equal(toneOf.get(level) ?? tone, tone, `${score} 分 ${level}`);
        toneOf.set(level, tone);
    }
    assert.deepEqual(Object.fromEntries(toneOf), {
        大凶: 'text-ww-danger', 小凶: 'text-ww-danger', 平: 'text-ww-amber',
        小吉: 'text-ww-mint', 中吉: 'text-ww-mint', 大吉: 'text-ww-gold', 超吉: 'text-ww-gold',
    });
    // 只验一一对应时，等级和颜色的分界一起平移也能通过，所以把分界写死。图例直接读 scoreBands。
    const edges: [number, string][] = [
        [0, '大凶'], [9, '大凶'], [10, '小凶'], [24, '小凶'], [25, '平'], [39, '平'], [40, '小吉'],
        [59, '小吉'], [60, '中吉'], [74, '中吉'], [75, '大吉'], [89, '大吉'], [90, '超吉'], [100, '超吉'],
    ];
    for (const [score, level] of edges) assert.equal(scoreLevel(score), level, `${score} 分`);
    assert.deepEqual(scoreBands.map(({ min, max }) => [min, max]), [[0, 24], [25, 39], [40, 74], [75, 100]]);
});

test('解签保留五项契合顺序，日分只在合计后取整并限制在 0–100 分', () => {
    const other = getFortuneReport({ ...sample, scene: 'xuanfang', direction: 1, hour: 3 });
    assert.equal(directionPhases[other.direction], '土');
    assert.equal(hourPhases[other.hour], '木');
    assert.deepEqual(other.explanation.factors, [-2, 0, 2, -1, -2]);
    for (const [uid, date, base, score] of [
        ['100018', '2024-02-04', 39.5, 39],
        ['100569', '2026-12-14', 15, 0], // 七十连没出金、分位 0，修正 −16
        ['100725', '2026-12-14', 85, 100], // 七十连 4 金、分位 100，修正 +16
    ] as const) {
        const result = getFortuneReport({ ...sample, uid, date });
        assert.equal(result.explanation.base, base);
        const { stemBonus, seasonBonus } = result.explanation;
        assert.equal(result.score, score);
        assert.equal(result.score, Math.max(0, Math.min(100, Math.round(base + stemBonus + seasonBonus))));
    }
});

function correlation(xs: number[], ys: number[]) {
    const mean = (a: number[]) => a.reduce((sum, n) => sum + n, 0) / a.length;
    const mx = mean(xs), my = mean(ys);
    let sxy = 0, sxx = 0, syy = 0;
    xs.forEach((x, i) => { sxy += (x - mx) * (ys[i] - my); sxx += (x - mx) ** 2; syy += (ys[i] - my) ** 2; });
    return sxy / Math.sqrt(sxx * syy);
}

test('日分基础项取当天七十连手气，出金多的日子不会判成平', () => {
    const scores: number[] = [], golds: number[] = [];
    for (let i = 0; i < 1500; i++) {
        const uid = String(100000 + hashToSeed(`score:uid:${i}`) % 900000);
        const date = new Date(Date.UTC(2020, 0, 1) + hashToSeed(`score:date:${i}`) % 3650 * 864e5).toISOString().slice(0, 10);
        const report = getFortuneReport({ ...sample, uid, date });
        const { pulls, base } = report.explanation;
        const { five, fiveUp, firstFive, four } = pullLuckStats(getDailyPulls(uid, date));
        assert.deepEqual({ ...pulls, percentile: 0 }, { five, fiveUp, firstFive, four, percentile: 0 }, `${uid} ${date}`);
        assert.equal(base, (150 + 7 * pulls.percentile) / 10);
        // 三金以上分位至少 98，扣满修正仍有 68 分；没出金分位至多 16，加满修正最多 42 分。
        if (five >= 3) assert.ok(report.score >= 68, `${uid} ${date} ${five} 金只有 ${report.score} 分`);
        if (five === 0) assert.ok(report.score <= 42, `${uid} ${date} 没出金却有 ${report.score} 分`);
        scores.push(report.score);
        golds.push(five);
    }
    assert.ok(correlation(scores, golds) > 0.6);
});

test('手气分位按分位表取中位名次，随键值单调，另一组签日上近似均匀', () => {
    assert.equal(PULL_LUCK_QUANTILES.length, 1001);
    const keys = [...PULL_LUCK_QUANTILES, ...PULL_LUCK_QUANTILES.map(key => key + 1)].sort((a, b) => a - b);
    let previous = 0;
    for (const key of keys) {
        const percentile = percentileOf(key);
        assert.ok(percentile >= previous, `${key}`);
        previous = percentile;
    }
    assert.equal(percentileOf(-1), 0);
    assert.equal(percentileOf(Number.MAX_SAFE_INTEGER), 100);
    // 文档承诺的边界：三金以上分位至少 98，没出金至多 16。键值按出金数分段，段首段尾即极值。
    assert.ok(percentileOf(3e8) >= 98);
    assert.ok(percentileOf(1e8 - 1) <= 16);
    // 十等分各占约一成；0 和 100 因取整各少半个百分点，首尾两段因此略有偏差。
    const buckets = new Array(10).fill(0);
    const n = 20000;
    for (let i = 0; i < n; i++) {
        const uid = String(100000000 + hashToSeed(`test:uid:${i}`) % 900000000);
        const date = new Date(Date.UTC(1990, 0, 1) + hashToSeed(`test:date:${i}`) % 40000 * 864e5).toISOString().slice(0, 10);
        buckets[Math.min(9, Math.floor(dailyPullLuck(uid, date).percentile / 10))]++;
    }
    for (const count of buckets) assert.ok(Math.abs(count / n - 0.1) < 0.02, buckets.join(','));
});

test('五地各 96 种选择共用一个日分，吉时方位全局最优，签号和契合档次对应', () => {
    const baseline = getFortuneReport(sample);
    const tiers = new Set<string>();
    for (const scene of Object.keys(sceneElements) as SceneId[]) {
        const current = { ...sample, scene };
        const auto = getFortuneReport(current);
        let max = -Infinity;
        for (let direction = 0; direction < directions.length; direction++) {
            for (let hour = 0; hour < hours.length; hour++) {
                const result = getFortuneReport({ ...current, direction, hour });
                max = Math.max(max, result.affinity);
                assert.equal(result.direction, direction);
                assert.equal(result.hour, hour);
                assert.equal(result.score, baseline.score);
                const { pulls, base, stemBonus, seasonBonus, factors, bestAffinity } = result.explanation;
                assert.deepEqual(pulls, baseline.explanation.pulls);
                assert.equal(base, baseline.explanation.base);
                assert.equal(stemBonus, baseline.explanation.stemBonus);
                assert.equal(seasonBonus, baseline.explanation.seasonBonus);
                assert.equal(Math.round(base + stemBonus + seasonBonus), result.score);
                assert.equal(factors.reduce((sum, n) => sum + n, 0), result.affinity);
                assert.equal(bestAffinity, auto.explanation.bestAffinity);
                assert.equal(result.luckyElement, baseline.luckyElement);
                assert.equal(result.bestDirection, auto.bestDirection);
                assert.equal(result.bestHour, auto.bestHour);
                const tier = result.affinity >= 4 ? 0 : result.affinity >= 0 ? 1 : 2;
                assert.equal(result.affinityLabel, ['天时地利', '顺势而行', '静候潮生'][tier]);
                assert.equal(Math.floor((result.verseNumber - 1) / 8), tier);
                assert.ok(result.verse?.poem);
                assert.equal(result.verse, verses[scene][result.verseNumber - 1]);
                tiers.add(result.affinityLabel);
            }
        }
        assert.equal(auto.explanation.bestAffinity, max);
        assert.equal(getFortuneReport({
            ...current, direction: auto.bestDirection, hour: auto.bestHour,
        }).affinity, max);
    }
    assert.equal(tiers.size, 3);
});

test('摇签与显式择时的链接可重放，单选方位或时辰时仅补齐缺失项', () => {
    const auto = getFortuneReport(sample);
    assert.deepEqual(auto, getFortuneReport(sample));
    assert.deepEqual(auto, getFortuneReport({ ...sample, direction: auto.direction, hour: auto.hour }));
    assert.equal(getFortuneReport({ ...sample, direction: 0 }).hour, auto.hour);
    assert.equal(getFortuneReport({ ...sample, hour: 0 }).direction, auto.direction);
});

test('近 30 日与七日趋势按报告日统一推演，覆盖闰日、跨年与交节标识', () => {
    const leap = getFortuneReport({ ...sample, date: '2024-02-29' });
    assert.equal(leap.days.length, 34);
    assert.equal(leap.days[0].date, '2024-01-31');
    assert.equal(leap.days[29].score, leap.score);
    assert.equal(leap.score, 59);
    assert.deepEqual(leap.days.slice(-7).map(day => day.date), [
        '2024-02-27', '2024-02-28', '2024-02-29', '2024-03-01', '2024-03-02', '2024-03-03', '2024-03-04',
    ]);
    assert.deepEqual(leap.days.filter(day => day.term).map(day => [day.date, day.term]), [
        ['2024-02-04', '立春'], ['2024-02-19', '雨水'],
    ]);
    const year = getFortuneReport({ ...sample, date: '2026-12-31' });
    assert.equal(year.days[33].date, '2027-01-04');
    for (const { date, score } of year.days) {
        assert.equal(getFortuneReport({ ...sample, date }).score, score);
        assert.ok(Number.isInteger(score) && score >= 0 && score <= 100);
    }
});

test('好友按同日计分，API 禁止缓存且不回显额外字段或上传七十连结果', async () => {
    const compare = '000003';
    const other = getFortuneReport({ ...sample, uid: compare });
    const mine = getFortuneReport(sample);
    const response = await POST(request({ ...sample, compare, extra: 'unused' }));
    assert.equal(response.status, 200);
    assert.match(response.headers.get('Cache-Control') ?? '', /no-store/);
    assert.deepEqual(await response.json(), {
        ...mine, comparison: { uid: compare, score: other.score, level: other.level },
    });
});

test('非法 JSON、版本、UID、好友、日期、地图、方向和时辰均拒绝且不回显 UID', async () => {
    const bad = [
        { v: 1 }, { v: '2' }, { uid: 123456 }, { uid: '12345' }, { uid: '1234567890123' },
        { compare: '12345x' }, { compare: null }, { compare: sample.uid }, { date: '2024-02-30' }, { date: '2023-02-29' },
        { date: '2024-2-4' }, { date: '2101-01-01' }, { date: '1899-12-31' },
        { scene: '__proto__' }, { scene: 'toString' }, { scene: 'nowhere' },
        { direction: '0' }, { direction: 8 }, { direction: -1 }, { hour: 12 }, { hour: 0.5 }, { hour: null },
    ];
    for (const body of [null, '{', [], ...bad.map(fields => ({ ...sample, ...fields }))]) {
        const response = await POST(request(body));
        assert.equal(response.status, 400, JSON.stringify(body));
        assert.match(response.headers.get('Cache-Control') ?? '', /no-store/);
        assert.ok(!(await response.text()).includes(sample.uid));
    }
});

test('云端历史读写入口默认关闭', () => {
    assert.equal(history.GET().status, 404);
    assert.equal(history.POST().status, 404);
});
