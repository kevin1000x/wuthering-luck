import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { affinityTable, relation } from '../lib/affinity';
import { directionPhases, hourPhases, sceneElements, type SceneId } from '../lib/contract';
import { getFortuneReport } from '../lib/fortune';

test('五行关系按来源行、目标列计算，生我与我生不可互换', () => {
    const order = ['木', '火', '土', '金', '水'] as const;
    assert.deepEqual(order.map(source => order.map(target => relation(source, target))), [
        [1, 2, -2, -1, 0],
        [0, 1, 2, -2, -1],
        [-1, 0, 1, 2, -2],
        [-2, -1, 0, 1, 2],
        [2, -2, -1, 0, 1],
    ]);
});

test('五地、五种本命和五种日干的预览均按八方各十二时辰排列', () => {
    for (const scene of Object.keys(sceneElements) as SceneId[]) {
        const place = sceneElements[scene];
        for (const phase of Object.values(sceneElements)) {
            for (const stem of Object.values(sceneElements)) {
                const rows = affinityTable(phase, stem, scene);
                assert.equal(rows.length, 96);
                rows.forEach(({ direction, hour, affinity, factors, affinityLabel }, index) => {
                    assert.equal(direction, Math.floor(index / 12));
                    assert.equal(hour, index % 12);
                    const d = directionPhases[direction];
                    const h = hourPhases[hour];
                    assert.deepEqual(factors, [
                        relation(d, phase), relation(h, phase), relation(d, place), relation(h, place), relation(h, stem),
                    ]);
                    assert.equal(affinity, factors.reduce((sum, value) => sum + value, 0));
                    assert.equal(affinityLabel, affinity >= 4 ? '天时地利' : affinity >= 0 ? '顺势而行' : '静候潮生');
                });
            }
        }
    }
});

test('预览与解签一致，保留原版自动选择、并列推荐与签号', () => {
    // 抽取共享模块之前的基线。地区、自动方位和时辰、推荐方位和时辰、签号。
    for (const [scene, direction, hour, bestDirection, bestHour, verseNumber] of [
        ['jinzhou', 1, 8, 0, 0, 24],
        ['xuanfang', 1, 0, 6, 8, 10],
        ['lahai', 7, 0, 2, 5, 17],
        ['ragunna', 3, 9, 6, 9, 3],
        ['septimont', 1, 5, 6, 6, 16],
    ] as const) {
        const report = getFortuneReport({ uid: '123456', date: '2024-02-04', v: 2, scene });
        assert.deepEqual(
            [report.direction, report.hour, report.bestDirection, report.bestHour, report.verseNumber],
            [direction, hour, bestDirection, bestHour, verseNumber],
        );
        const table = affinityTable(report.phase, report.explanation.stem, scene);
        assert.deepEqual(table[direction * 12 + hour], {
            direction, hour, affinity: report.affinity, affinityLabel: report.affinityLabel,
            factors: report.explanation.factors,
        });
        assert.equal(table[bestDirection * 12 + bestHour].affinity, report.explanation.bestAffinity);
    }
});
