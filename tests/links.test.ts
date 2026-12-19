import { strict as assert } from 'node:assert';
import { test, type TestContext } from 'node:test';
import type { FortuneRequest } from '../lib/contract';
import { getLocalDateStr, isValidUid } from '../lib/identity';
import { loadRecentUids, relativeDayLabel, removeRecentUid, reportUrl, saveRecentUid } from '../lib/record';
import { currentHour, hourRange, isScene, readNickname, sceneIds, setNickname } from '../lib/scenes';

const sample: FortuneRequest = {
    uid: '000123', date: '2024-02-29', scene: 'jinzhou', v: 2,
};

test('五地报告分享保留闰日、前导零、正北、子时与好友，排除昵称及计算结果', () => {
    for (const scene of sceneIds) {
        const report = { ...sample, scene, direction: 0, hour: 0, compare: '000321', nickname: '漂泊者', score: 77 };
        const url = new URL(reportUrl(report), 'https://example.org');
        assert.equal(url.pathname, '/report');
        assert.deepEqual(Object.fromEntries(url.searchParams), {
            uid: '000123', date: '2024-02-29', scene, direction: '0', hour: '0', v: '2', compare: '000321',
        });
        assert.ok(isScene(scene));
    }
    assert.equal(isScene('constructor'), false);
    assert.equal(isScene('unknown'), false);
});

test('摇签省略缺失选项，单独择时或定向仍可还原', () => {
    for (const choice of [{}, { hour: 11 }, { direction: 7 }]) {
        const query = new URL(reportUrl({ ...sample, ...choice }), 'https://example.org').searchParams;
        assert.equal(query.get('hour'), 'hour' in choice ? '11' : null);
        assert.equal(query.get('direction'), 'direction' in choice ? '7' : null);
        assert.equal(query.has('compare'), false);
    }
});

test('子时跨午夜，按当地钟点划分十二时辰', () => {
    assert.equal(hourRange(0), '23:00–01:00');
    for (const [hour, expected] of [[0, 0], [1, 1], [22, 11], [23, 0]]) {
        assert.equal(currentHour(new Date(2026, 1, 2, hour, 0)), expected);
        assert.equal(currentHour(new Date(2026, 1, 2, hour, 59)), expected);
    }
});

test('本地日期与查询标签按日历日换算，跨越夏令时的 23 或 25 小时仍是一天', t => {
    const original = process.env.TZ;
    t.after(() => {
        if (original === undefined) delete process.env.TZ;
        else process.env.TZ = original;
    });
    process.env.TZ = 'America/Los_Angeles';
    const spring = new Date(2026, 2, 9);
    const fall = new Date(2026, 10, 2);
    assert.equal(getLocalDateStr(new Date('2026-03-09T06:59:59Z')), '2026-03-08');
    assert.equal(getLocalDateStr(spring), '2026-03-09');
    for (const today of [spring, fall]) {
        const yesterday = new Date(today);
        yesterday.setDate(today.getDate() - 1);
        assert.equal((today.getTime() - yesterday.getTime()) / 3600000, today === spring ? 23 : 25);
        assert.equal(relativeDayLabel(today.getTime(), today), '今天');
        assert.equal(relativeDayLabel(yesterday.getTime(), today), '昨天');
        yesterday.setDate(yesterday.getDate() - 1);
        assert.equal(relativeDayLabel(yesterday.getTime(), today), '2天前');
    }
});

function installStorage(t: TestContext, key: 'localStorage' | 'sessionStorage', value: Partial<Storage>) {
    const original = Object.getOwnPropertyDescriptor(globalThis, key);
    Object.defineProperty(globalThis, key, { configurable: true, value });
    t.after(() => {
        if (original) Object.defineProperty(globalThis, key, original);
        else Reflect.deleteProperty(globalThis, key);
    });
}

test('最近查询兼容原存储，去重置顶，只保留六个有效 UID', t => {
    let raw = '{';
    installStorage(t, 'localStorage', {
        getItem: key => key === 'ww-luck-recent-uids' ? raw : null,
        setItem(key, value) {
            assert.equal(key, 'ww-luck-recent-uids');
            raw = value;
        },
    });
    assert.deepEqual(loadRecentUids(), []);
    raw = JSON.stringify([null, { uid: '123', ts: 1 }, { uid: 123456, ts: 1 },
        { uid: '123456', ts: null }, { uid: '000123', ts: 1 }]);
    assert.deepEqual(loadRecentUids(), [{ uid: '000123', ts: 1 }]);

    for (const uid of ['123456', '223456', '323456', '423456', '523456', '623456', '323456']) {
        assert.deepEqual(saveRecentUid(uid), loadRecentUids());
    }
    assert.deepEqual(loadRecentUids().map(item => item.uid), [
        '323456', '623456', '523456', '423456', '223456', '123456',
    ]);
});

test('移除指定 UID 只改本地最近记录，保留前导零、昵称和其它条目', t => {
    assert.ok(isValidUid('000123'));
    const keep = [{ uid: '0000123', ts: 3 }, { uid: '123456', ts: 1 }];
    let raw = JSON.stringify([keep[0], { uid: '000123', ts: 2 }, keep[1]]);
    let writes = 0;
    installStorage(t, 'sessionStorage', { getItem: () => '青崖客' });
    installStorage(t, 'localStorage', {
        getItem: key => key === 'ww-luck-recent-uids' ? raw : null,
        setItem(key, value) {
            assert.equal(key, 'ww-luck-recent-uids');
            raw = value;
            writes++;
        },
    });
    assert.deepEqual(removeRecentUid('000123'), { ok: true, items: keep });
    assert.deepEqual(loadRecentUids(), keep);
    assert.equal(readNickname('000123'), '青崖客');
    assert.deepEqual(removeRecentUid('000123'), { ok: true, items: keep });
    assert.equal(writes, 1);
    assert.deepEqual(removeRecentUid('123456').items, [keep[0]]);
    assert.deepEqual(removeRecentUid('0000123'), { ok: true, items: [] });
    assert.deepEqual(loadRecentUids(), []);
});

test('删除时存储损坏不覆盖，写入失败返回原列表', t => {
    const entries = [{ uid: '000123', ts: 2 }, { uid: '123456', ts: 1 }];
    let raw = '{';
    let writes = 0;
    installStorage(t, 'localStorage', {
        getItem: () => raw,
        setItem() { writes++; throw new Error('存储空间不足'); },
    });
    assert.deepEqual(removeRecentUid('000123'), { ok: false, items: [] });
    assert.equal(writes, 0);
    raw = JSON.stringify(entries);
    assert.deepEqual(removeRecentUid('000123'), { ok: false, items: entries });
    assert.deepEqual(loadRecentUids(), entries);
    assert.equal(writes, 1);
});

test('昵称只写入当前会话，按 UID 隔离并允许清空', t => {
    const names = new Map<string, string>();
    installStorage(t, 'sessionStorage', {
        getItem: key => names.get(key) ?? null,
        setItem: (key, value) => { names.set(key, value); },
        removeItem: key => { names.delete(key); },
    });
    setNickname('000123', '今州来客');
    assert.equal(readNickname('000123'), '今州来客');
    assert.equal(readNickname('000124'), '');
    setNickname('000123', '');
    assert.equal(readNickname('000123'), '');
    assert.equal(names.size, 0);
});

test('隐私模式禁用存储时仍可求签', t => {
    const denied = () => { throw new Error('访问被拒绝'); };
    const storage = { getItem: denied, setItem: denied, removeItem: denied };
    installStorage(t, 'sessionStorage', storage);
    installStorage(t, 'localStorage', storage);
    setNickname('000123', '漂泊者');
    assert.equal(readNickname('000123'), '');
    assert.equal(saveRecentUid('000123')[0].uid, '000123');
    assert.deepEqual(loadRecentUids(), []);
    assert.deepEqual(removeRecentUid('000123'), { ok: false, items: [] });
});
