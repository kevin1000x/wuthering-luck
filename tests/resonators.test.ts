import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { getCharacterImageSlug, getDailyPulls } from '../lib/dailyLuck';
import { inSimulatedPool, resonatorById, resonatorByName, resonators } from '../lib/resonators';

test('图鉴的 id 与名字唯一，id 只用小写字母、数字和连字符', () => {
    assert.equal(new Set(resonators.map(item => item.id)).size, resonators.length);
    assert.equal(new Set(resonators.map(item => item.name)).size, resonators.length);
    for (const item of resonators) {
        assert.match(item.id, /^[a-z0-9]+(?:-[a-z0-9]+)*$/, item.id);
        assert.ok(!item.id.includes('.'), '点号用于分隔链接里的本命');
        assert.equal(resonatorById(item.id), item);
        assert.equal(resonatorByName(item.name), item);
        assert.ok(item.line.length >= 8 && item.line.length <= 20, item.name + ' 的签语长度');
        assert.ok(item.line.endsWith('。'), item.name + ' 的签语以句号收尾');
    }
});

test('模拟卡池里出现的每个名字都在图鉴中，slug 与星级一致', () => {
    // 遍历足够多的签日，覆盖三张卡池的全部名字（UP 五星 13、常驻五星 5、四星 11）。
    const seen = new Map<string, number>();
    for (let n = 0; n < 4000 && seen.size < 29; n++) {
        for (const result of getDailyPulls(String(100000 + n * 7919), '2026-12-17').results) {
            if (result.name) seen.set(result.name, result.rarity);
        }
    }
    assert.equal(seen.size, 29, '三张卡池共 29 位');
    for (const [name, rarity] of seen) {
        const item = resonatorByName(name);
        assert.ok(item, name + ' 缺少图鉴条目');
        assert.equal(item.id, getCharacterImageSlug(name), name + ' 的 slug');
        assert.equal(item.rarity, rarity, name + ' 的星级');
        assert.ok(inSimulatedPool(item));
    }
    const outside = resonators.filter(item => !inSimulatedPool(item)).map(item => item.name);
    assert.deepEqual(outside, ['忌炎', '守岸人', '珂莱塔', '坎特蕾拉', '夏空', '弗洛洛']);
});
