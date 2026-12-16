import assert from 'node:assert/strict';
import test from 'node:test';
import { CHARACTERS } from '../lib/characterCatalog';
import { buildDestinyReading, findWishlistHits } from '../lib/destiny';
import { derivePreferenceTags, type PreferenceProfile, type StoredComparison } from '../lib/preference';

function profile(depthComparisons: number): PreferenceProfile {
    const ids: [string, string, string] = [CHARACTERS[0].id, CHARACTERS[1].id, CHARACTERS[2].id];
    const pair: StoredComparison = { leftId: ids[0], rightId: ids[1], chosenId: ids[0] };
    const comparisons = Array.from({ length: depthComparisons }, () => pair);
    return {
        version: 1,
        favoriteIds: ids,
        comparisons,
        tags: derivePreferenceTags(ids, comparisons),
        depth: depthComparisons >= 5 ? 'initial' : 'preliminary',
        updatedAt: 1,
    };
}

test('心愿只按本命角色名对照已有抽卡结果', () => {
    const saved = profile(0);
    const names = saved.favoriteIds.map((id) => CHARACTERS.find((character) => character.id === id)?.name);
    assert.ok(names[0] && names[1]);
    const pulls = [
        { name: names[0], rarity: 5 as const },
        { name: '不存在的角色', rarity: 4 as const },
        { name: names[1], rarity: 4 as const },
        { rarity: 3 as const },
    ];
    const snapshot = structuredClone(pulls);
    const hits = findWishlistHits(pulls, saved);
    assert.deepEqual(pulls, snapshot);
    assert.deepEqual(hits.map((hit) => hit.pullIndex), [1, 3]);
    assert.equal(findWishlistHits(pulls, null).length, 0);
});

test('同一 UID 和日期的命定结果稳定，签文不声称统计置信', () => {
    const saved = profile(0);
    const input = {
        uid: '106971359',
        date: '2026-12-16',
        luckyElement: CHARACTERS[0].element,
        pulls: [{ name: CHARACTERS[0].name, rarity: 5 as const }],
        profile: saved,
        trend: [
            { label: '昨天', score: 40 },
            { label: '今天', score: 70 },
        ],
        historyAvg: 55,
        historyDelta: 12,
    };
    const first = buildDestinyReading(input);
    const second = buildDestinyReading(input);
    assert.equal(first.character.id, second.character.id);
    assert.equal(first.story, second.story);
    assert.equal(first.alignment, second.alignment);
    assert.match(first.story, /不代表统计置信/);
    assert.equal(first.story.includes('%'), false);
    assert.equal(first.wishlistHits[0]?.pullIndex, 1);
    assert.match(first.historyNote, /近 30 日均分 55/);
    assert.match(first.historyNote, /不另存档/);
    assert.match(first.trendNote, /今天 70 分/);

    const initial = buildDestinyReading({ ...input, profile: profile(5) });
    assert.match(initial.story, /不是统计模型/);
    assert.equal(initial.depthNote.includes('%'), false);

    const plain = buildDestinyReading({ ...input, profile: null, pulls: input.pulls });
    assert.equal(plain.alignment, '未设置');
    assert.equal(plain.wishlistHits.length, 0);
    assert.match(plain.story, /只按幸运属性/);
    assert.equal(plain.story.includes('统计置信'), false);
});
