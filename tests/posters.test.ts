import assert from 'node:assert/strict';
import test from 'node:test';
import { POSTER_TEMPLATES, UPCOMING_POSTER_IDS, posterFilename, posterSize } from '../lib/posters';

test('双人海报有固定尺寸，年度共鸣者仍只是预留', () => {
    assert.deepEqual([...UPCOMING_POSTER_IDS], ['annual-resonator']);
    assert.equal(POSTER_TEMPLATES.some((template) => template.id === 'friend-compat'), true);
    assert.deepEqual(posterSize('friend-compat'), { width: 900, height: 1280 });
    assert.equal(posterFilename('friend-compat', '2026-12-16'), '双人运势_2026-12-16.png');
    assert.equal(posterFilename('daily-fortune', '2026-12-16'), '每日运势签_2026-12-16.png');
    assert.equal(posterFilename('favorite-cast', '2026-12-16'), '本命角色海报_2026-12-16.png');
});
