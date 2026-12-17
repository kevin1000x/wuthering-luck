import assert from 'node:assert/strict';
import test from 'node:test';
import { CHARACTERS } from '../lib/characterCatalog';
import {
    MAX_COMPARISONS,
    MIN_COMPARISONS,
    PREFERENCE_STORAGE_KEY,
    clearPreference,
    consistencySentence,
    depthSentence,
    derivePreferenceTags,
    loadPreference,
    savePreferenceProfile,
    skipPreference,
    tagLabel,
    type StoredComparison,
} from '../lib/preference';
import { installMemoryStorage } from './memoryStorage';

function threeIds(): [string, string, string] {
    const ids = CHARACTERS.slice(0, 3).map((character) => character.id);
    assert.equal(ids.length, 3);
    return [ids[0], ids[1], ids[2]];
}

function sharedElementTrio(): [string, string, string] {
    const buckets = new Map<string, string[]>();
    for (const character of CHARACTERS) {
        const list = buckets.get(character.element) ?? [];
        list.push(character.id);
        buckets.set(character.element, list);
    }
    let shared: [string, string[]] | undefined;
    buckets.forEach((ids, element) => {
        if (!shared && ids.length >= 2) shared = [element, ids];
    });
    if (shared === undefined) {
        throw new Error('图鉴里没有两个同属性角色');
    }
    const [element, ids] = shared;
    const other = CHARACTERS.find((character) => character.element !== element);
    assert.ok(other);
    return [ids[0], ids[1], other.id];
}

function splitElements(): [string, string, string] {
    const picked: string[] = [];
    const seen = new Set<string>();
    for (const character of CHARACTERS) {
        if (seen.has(character.element)) continue;
        seen.add(character.element);
        picked.push(character.id);
        if (picked.length === 3) break;
    }
    assert.equal(picked.length, 3);
    return [picked[0], picked[1], picked[2]];
}

test.beforeEach(() => {
    installMemoryStorage();
});

test('损坏或带标记的本地画像会被丢掉', () => {
    localStorage.setItem(PREFERENCE_STORAGE_KEY, '<script>alert(1)</script>');
    assert.deepEqual(loadPreference(), { profile: null, skipped: false });
    assert.equal(localStorage.getItem(PREFERENCE_STORAGE_KEY), null);

    localStorage.setItem(PREFERENCE_STORAGE_KEY, JSON.stringify({
        version: 2,
        skipped: false,
        profile: null,
    }));
    assert.equal(loadPreference().profile, null);
    assert.equal(localStorage.getItem(PREFERENCE_STORAGE_KEY), null);

    localStorage.setItem(
        PREFERENCE_STORAGE_KEY,
        '{"version":1,"skipped":false,"profile":{"favoriteIds":["<img src=x onerror=alert(1)>","changli","yinlin"],"comparisons":[],"updatedAt":1,"tags":[{"kind":"element","value":"<script>","picks":99}]}}',
    );
    assert.equal(loadPreference().profile, null);
    assert.equal(localStorage.getItem(PREFERENCE_STORAGE_KEY), null);
});

test('合法画像会回读，存储里的标签字符串不会被采用', () => {
    const ids = threeIds();
    const saved = savePreferenceProfile(ids, []);
    assert.ok(saved);
    const raw = JSON.parse(localStorage.getItem(PREFERENCE_STORAGE_KEY) ?? '{}') as {
        profile: { tags?: unknown };
    };
    raw.profile.tags = [{ kind: 'element', value: 'not-a-catalog-trait', picks: 1 }];
    const withAffinities = raw as { profile: { tags?: unknown; affinities?: unknown } };
    withAffinities.profile.affinities = [{ kind: 'element', value: '<img>', affinity: 9 }];
    localStorage.setItem(PREFERENCE_STORAGE_KEY, JSON.stringify(raw));

    const loaded = loadPreference().profile;
    assert.ok(loaded);
    assert.deepEqual(loaded.favoriteIds, ids);
    assert.equal(loaded.tags.some((tag) => tag.value === 'not-a-catalog-trait'), false);
    assert.equal(loaded.tags.some((tag) => tag.value.includes('<')), false);
    assert.equal(loaded.affinities.some((item) => item.value.includes('<')), false);
    for (const tag of loaded.tags) {
        assert.equal(tagLabel(tag).includes('<'), false);
    }
});

test('重复、未知或不够三位的本命不能保存', () => {
    const ids = threeIds();
    assert.equal(savePreferenceProfile([ids[0], ids[0], ids[1]], []), null);
    assert.equal(savePreferenceProfile([ids[0], ids[1], 'not-a-real-id'], []), null);
    assert.equal(savePreferenceProfile([ids[0], ids[1]], []), null);
    assert.equal(localStorage.getItem(PREFERENCE_STORAGE_KEY), null);
});

test('不在对局里的选项会被丢掉，超过 10 组只留 10 组', () => {
    const ids = threeIds();
    const good: StoredComparison = { leftId: ids[0], rightId: ids[1], chosenId: ids[0] };
    const bad: StoredComparison = { leftId: ids[0], rightId: ids[1], chosenId: '<script>' };
    const saved = savePreferenceProfile(ids, [bad, good]);
    assert.ok(saved);
    assert.equal(saved.comparisons.length, 1);
    assert.equal(saved.comparisons[0]?.chosenId, ids[0]);

    const many = Array.from({ length: 12 }, () => good);
    const capped = savePreferenceProfile(ids, many);
    assert.ok(capped);
    assert.equal(capped.comparisons.length, MAX_COMPARISONS);
});

test('不足 5 组是初步画像，满 5 组才是初始标签', () => {
    const ids = threeIds();
    const pair: StoredComparison = { leftId: ids[0], rightId: ids[1], chosenId: ids[1] };
    const preliminary = savePreferenceProfile(ids, Array.from({ length: MIN_COMPARISONS - 1 }, () => pair));
    assert.ok(preliminary);
    assert.equal(preliminary.depth, 'preliminary');
    assert.match(depthSentence(preliminary), /不代表统计置信/);
    assert.equal(depthSentence(preliminary).includes('%'), false);
    assert.match(consistencySentence(preliminary), /不代表统计置信/);
    assert.equal(consistencySentence(preliminary).includes('%'), false);

    const initial = savePreferenceProfile(ids, Array.from({ length: MIN_COMPARISONS }, () => pair));
    assert.ok(initial);
    assert.equal(initial.depth, 'initial');
    assert.match(depthSentence(initial), /最大后验/);
    assert.match(depthSentence(initial), /没有置信度/);
    assert.match(consistencySentence(initial), /没有置信度/);
    assert.equal(depthSentence(initial).includes('%'), false);
    assert.equal(consistencySentence(initial).includes('%'), false);
});

test('短流程只在属性明显多数时贴标签', () => {
    const shared = sharedElementTrio();
    const sharedCharacter = CHARACTERS.find((character) => character.id === shared[0]);
    assert.ok(sharedCharacter);
    const sharedTags = derivePreferenceTags(shared, []);
    assert.equal(
        sharedTags.some((tag) => tag.kind === 'element' && tag.value === sharedCharacter.element),
        true,
    );

    const splitTags = derivePreferenceTags(splitElements(), []);
    assert.equal(splitTags.some((tag) => tag.kind === 'element'), false);
});

test('跳过和清除只改本地标记', () => {
    const ids = threeIds();
    assert.ok(savePreferenceProfile(ids, []));
    assert.equal(skipPreference(), true);
    const skipped = loadPreference();
    assert.equal(skipped.skipped, true);
    assert.deepEqual(skipped.profile?.favoriteIds, ids);
    assert.equal(clearPreference(), true);
    assert.deepEqual(loadPreference(), { profile: null, skipped: false });
});
