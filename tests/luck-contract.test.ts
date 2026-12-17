import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { buildDestinyReading } from '../lib/destiny';
import { getDailyFortune, getDailySeed, getFortuneForDate, isValidUid } from '../lib/dailyLuck';

const UID = '106971359';

test('固定日期的运势种子保持原值', () => {
    assert.equal(getDailySeed(UID, '2026-12-16'), 1827700375);
    assert.equal(getDailySeed(UID, '2026-08-27'), 216462481);
    assert.equal(getDailySeed('800000001', '2026-12-16'), 841023502);
});

test('固定日期的运势分数保持原值', () => {
    assert.equal(getFortuneForDate(UID, '2026-12-16'), 94);
    assert.equal(getFortuneForDate(UID, '2026-08-27'), 63);
    assert.equal(getFortuneForDate('800000001', '2026-12-16'), 47);
});

test('命定推演不会改掉同一 UID 与日期的运势', () => {
    const beforeScore = getFortuneForDate(UID, '2026-12-16');
    const beforeFortune = getDailyFortune(UID);
    buildDestinyReading({
        uid: UID,
        date: '2026-12-16',
        luckyElement: '衍射',
        pulls: beforeFortune.simulatedPull.results.map((pull) => ({
            name: pull.name,
            rarity: pull.rarity,
        })),
        profile: null,
        trend: [],
        historyAvg: beforeScore,
        historyDelta: 0,
    });
    assert.equal(getFortuneForDate(UID, '2026-12-16'), beforeScore);
    assert.deepEqual(getDailyFortune(UID), beforeFortune);
});

test('个性化模块不引用运势随机流', () => {
    for (const file of ['lib/preference.ts', 'lib/preferenceModel.ts', 'lib/destiny.ts', 'lib/posters.ts', 'lib/fortuneTier.ts']) {
        const source = readFileSync(join(process.cwd(), file), 'utf8');
        assert.equal(/from ['"]@\/lib\/dailyLuck['"]/.test(source), false, file);
        assert.equal(/from ['"]\.\/dailyLuck['"]/.test(source), false, file);
        assert.equal(source.includes('characterRules'), false, file);
        assert.equal(source.includes('validateCharacterData'), false, file);
    }
});

test('UID 与查询参数只接受 6 到 12 位数字', () => {
    assert.equal(isValidUid('123456'), true);
    assert.equal(isValidUid('123456789012'), true);
    assert.equal(isValidUid('12345'), false);
    assert.equal(isValidUid('1234567890123'), false);
    assert.equal(isValidUid('106971359 '), false);
    const params = new URLSearchParams('uid=%3Cscript%3Ealert(1)%3C/script%3E&compare=12ab');
    assert.equal(isValidUid(params.get('uid') ?? ''), false);
    assert.equal(isValidUid(params.get('compare') ?? ''), false);
});
