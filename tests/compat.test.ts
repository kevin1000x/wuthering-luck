import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import { CHARACTERS } from '../lib/characterCatalog';
import {
    buildOverlap,
    exportPreferenceCode,
    exportPreferenceJson,
    parsePreferencePayload,
    readDualLuck,
} from '../lib/compat';
import { getDailyFortune, getFortuneForDate } from '../lib/dailyLuck';
import {
    PREFERENCE_STORAGE_KEY,
    materializeProfile,
    savePreferenceProfile,
    type StoredComparison,
} from '../lib/preference';
import { installMemoryStorage } from './memoryStorage';

const UID = '106971359';

function ids(): [string, string, string] {
    return [CHARACTERS[0].id, CHARACTERS[1].id, CHARACTERS[2].id];
}

test.beforeEach(() => {
    installMemoryStorage();
});

test('分享码和 JSON 可以往返，脏字段不会进来', () => {
    const favoriteIds = ids();
    const comparisons: StoredComparison[] = [{
        leftId: favoriteIds[0],
        rightId: favoriteIds[1],
        chosenId: favoriteIds[0],
    }];
    const profile = materializeProfile(favoriteIds, comparisons, 12);
    const code = exportPreferenceCode(profile);
    const fromCode = parsePreferencePayload(code);
    assert.equal(fromCode.ok, true);
    if (!fromCode.ok) return;
    assert.deepEqual(fromCode.data.favoriteIds, favoriteIds);
    assert.deepEqual(fromCode.data.comparisons, comparisons);
    assert.equal(fromCode.profile.tags.some((tag) => tag.value.includes('<')), false);

    const fromJson = parsePreferencePayload(exportPreferenceJson(profile));
    assert.equal(fromJson.ok, true);
    if (!fromJson.ok) return;
    assert.deepEqual(fromJson.data.favoriteIds, favoriteIds);

    const evil = `WW1.${Buffer.from(JSON.stringify({
        version: 1,
        favoriteIds: ['<img>', favoriteIds[1], favoriteIds[2]],
        comparisons: [],
        updatedAt: 1,
        tags: [{ kind: 'element', value: '<img>', affinity: 9 }],
    }), 'utf8').toString('base64url')}`;
    const rejected = parsePreferencePayload(evil);
    assert.equal(rejected.ok, false);
    if (!rejected.ok) assert.equal(rejected.message.includes('<'), false);

    assert.equal(parsePreferencePayload('').ok, false);
    assert.equal(parsePreferencePayload('WW1.' + 'A'.repeat(9000)).ok, false);
    assert.equal(localStorage.getItem(PREFERENCE_STORAGE_KEY), null);
});

test('读取分享码本身不写本地档案，覆盖才会写入', () => {
    const favoriteIds = ids();
    const profile = materializeProfile(favoriteIds, [], 3);
    const parsed = parsePreferencePayload(exportPreferenceCode(profile));
    assert.equal(parsed.ok, true);
    assert.equal(localStorage.getItem(PREFERENCE_STORAGE_KEY), null);
    assert.ok(savePreferenceProfile(favoriteIds, []));
    const stored = loadStoredIds();
    assert.deepEqual(stored, favoriteIds);
});

test('短会话不报亲和余弦，长会话给出方向而不是百分比', () => {
    const mine = materializeProfile(ids(), [], 1);
    const friendIds: [string, string, string] = [CHARACTERS[0].id, CHARACTERS[3].id, CHARACTERS[4].id];
    const friend = materializeProfile(friendIds, [], 1);
    const short = buildOverlap(mine, friend);
    assert.equal(short.cosine, null);
    assert.equal(short.sharedFavoriteIds[0], CHARACTERS[0].id);
    assert.match(short.note, /不代表统计置信/);
    assert.equal(short.note.includes('%'), false);

    const pair = {
        leftId: CHARACTERS[0].id,
        rightId: CHARACTERS[1].id,
        chosenId: CHARACTERS[0].id,
    };
    const longMine = materializeProfile(ids(), Array.from({ length: 5 }, () => pair), 1);
    const longFriend = materializeProfile(friendIds, Array.from({ length: 5 }, () => pair), 1);
    const long = buildOverlap(longMine, longFriend);
    assert.equal(typeof long.cosine, 'number');
    assert.ok(long.cosine !== null && long.cosine >= -1 && long.cosine <= 1);
    assert.match(long.note, /余弦/);
    assert.match(long.note, /没有置信度/);
    assert.equal(long.note.includes('%'), false);
});

test('双人运势只读，不改变原 UID 的种子和分数', () => {
    const before = getDailyFortune(UID);
    const dual = readDualLuck(UID, '800000001');
    assert.ok(dual);
    assert.equal(dual.mine.seed, before.seed);
    assert.equal(dual.mine.luckScore, before.luckScore);
    assert.equal(dual.friend.userId, '800000001');
    assert.deepEqual(getDailyFortune(UID), before);
    assert.equal(getFortuneForDate(UID, '2026-12-16'), 94);
    assert.equal(getFortuneForDate('800000001', '2026-12-16'), 47);
    assert.equal(readDualLuck('12ab', UID), null);
    assert.equal(readDualLuck('<img>', '800000001'), null);
    const again = readDualLuck(UID, '800000001');
    assert.deepEqual(again, dual);
});

test('兼容模块和画像界面不打包角色校验器', () => {
    for (const file of [
        'lib/compat.ts',
        'lib/preferenceModel.ts',
        'components/AffinityChart.tsx',
        'components/FriendCompat.tsx',
        'components/FavoriteOnboarding.tsx',
        'components/DestinyPanel.tsx',
    ]) {
        const source = readFileSync(join(process.cwd(), file), 'utf8');
        assert.equal(source.includes('characterRules'), false, file);
        assert.equal(source.includes('validateCharacterData'), false, file);
    }
});

function loadStoredIds(): string[] | null {
    const raw = localStorage.getItem(PREFERENCE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { profile: { favoriteIds: string[] } };
    return parsed.profile.favoriteIds;
}
