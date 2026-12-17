import assert from 'node:assert/strict';
import test from 'node:test';
import { CHARACTERS } from '../lib/characterCatalog';
import { getDailyFortune, getFortuneForDate } from '../lib/dailyLuck';
import {
    CATALOG_PULL,
    FAVORITE_BUMP,
    characterUtility,
    fitPreference,
    selectNextPair,
    traitValue,
    type TagKind,
} from '../lib/preferenceModel';

const KINDS: readonly TagKind[] = ['element', 'weapon', 'bodyType', 'region', 'gender', 'rarity'];

function favorites(): [string, string, string] {
    return [CHARACTERS[0].id, CHARACTERS[1].id, CHARACTERS[2].id];
}

function differentPair() {
    const left = CHARACTERS[0];
    const right = CHARACTERS.find((character) => character.element !== left.element);
    assert.ok(right);
    const third = CHARACTERS.find((character) => character.id !== left.id && character.id !== right.id);
    assert.ok(third);
    return { left, right, third };
}

test('没有对比时亲和度等于本命先验', () => {
    const ids = favorites();
    const fit = fitPreference(ids, []);
    const counts = new Map<string, number>();
    for (const id of ids) {
        const character = CHARACTERS.find((item) => item.id === id);
        assert.ok(character);
        for (const kind of KINDS) {
            const key = `${kind}:${traitValue(character, kind)}`;
            counts.set(key, (counts.get(key) ?? 0) + 1);
        }
    }
    for (const item of fit.affinities) {
        const catalog = CHARACTERS.filter((character) => traitValue(character, item.kind) === item.value).length;
        const expected = Math.max(0, (counts.get(`${item.kind}:${item.value}`) ?? 0) - 1) * FAVORITE_BUMP
            - CATALOG_PULL * (catalog / CHARACTERS.length);
        assert.ok(Math.abs(item.affinity - expected) < 1e-6, `${item.kind}:${item.value}`);
        assert.equal(Number.isFinite(item.affinity), true);
    }
    assert.equal(fit.consistency.total, 0);
    assert.equal(fit.consistency.agreed, 0);
});

test('重复选择会拉开效用，但单次对比被岭惩罚压住', () => {
    const { left, right, third } = differentPair();
    const ids: [string, string, string] = [left.id, right.id, third.id];
    const once = [{ leftId: left.id, rightId: right.id, chosenId: left.id }];
    const many = Array.from({ length: 8 }, () => once[0]);
    const base = fitPreference(ids, []);
    const one = fitPreference(ids, once);
    const eight = fitPreference(ids, many);
    const gap = (fit: typeof base) => characterUtility(fit.affinities, left) - characterUtility(fit.affinities, right);
    assert.ok(gap(one) > gap(base));
    assert.ok(gap(eight) > gap(one));
    let distance = 0;
    for (let i = 0; i < base.affinities.length; i += 1) {
        const delta = one.affinities[i].affinity - base.affinities[i].affinity;
        distance += delta * delta;
    }
    assert.ok(Math.sqrt(distance) > 0);
    assert.ok(Math.sqrt(distance) < 1.5);
    assert.equal(eight.consistency.agreed, 8);
    assert.equal(eight.consistency.total, 8);
});

test('下一题只由已有回答决定，不使用 Math.random，也不重复', () => {
    const ids = favorites();
    const random = Math.random;
    Math.random = () => {
        throw new Error('选题不应使用 Math.random');
    };
    try {
        const first = selectNextPair(ids, []);
        const again = selectNextPair(ids, []);
        assert.ok(first);
        assert.deepEqual(first, again);
        assert.notEqual(first[0], first[1]);
        const left = CHARACTERS.find((character) => character.id === first[0]);
        const right = CHARACTERS.find((character) => character.id === first[1]);
        assert.ok(left && right);
        const sameTraits = KINDS.every((kind) => traitValue(left, kind) === traitValue(right, kind));
        assert.equal(sameTraits, false);
        const next = selectNextPair(ids, [{ leftId: first[0], rightId: first[1], chosenId: first[0] }]);
        assert.ok(next);
        const key = (pair: readonly [string, string]) => (pair[0] < pair[1] ? `${pair[0]}|${pair[1]}` : `${pair[1]}|${pair[0]}`);
        assert.notEqual(key(first), key(next));
    } finally {
        Math.random = random;
    }
});

test('偏好拟合不改运势种子', () => {
    const before = getDailyFortune('106971359');
    fitPreference(favorites(), []);
    selectNextPair(favorites(), []);
    assert.deepEqual(getDailyFortune('106971359'), before);
    assert.equal(getFortuneForDate('106971359', '2026-12-16'), 94);
});
