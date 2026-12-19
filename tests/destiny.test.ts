import { strict as assert } from 'node:assert';
import { test, type TestContext } from 'node:test';
import { BOND_KEY, BOND_UIDS, bondParam, loadBond, parseBond, saveBond } from '../lib/bond';
import { getDailyBase, getDailyPulls } from '../lib/dailyLuck';
import { BOND_WEIGHTS, ELEMENT_WEIGHT, bondMeetings, destinyFor, destinyWeight, pickDestiny, reasonText } from '../lib/destiny';
import { reportUrl } from '../lib/record';
import { resonatorById, resonators, type Resonator } from '../lib/resonators';

function installStorage(t: TestContext, value: Partial<Storage>) {
    const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
    Object.defineProperty(globalThis, 'localStorage', { configurable: true, value });
    t.after(() => {
        if (original) Object.defineProperty(globalThis, 'localStorage', original);
        else Reflect.deleteProperty(globalThis, 'localStorage');
    });
}

function memoryStorage(initial?: string) {
    let raw: string | null = initial ?? null;
    return {
        storage: {
            getItem: (key: string) => key === BOND_KEY ? raw : null,
            setItem: (key: string, value: string) => { assert.equal(key, BOND_KEY); raw = value; },
        },
        read: () => raw,
    };
}

test('链接里的本命：丢弃未知与重复，最多三位，一位不剩视为没有', () => {
    assert.deepEqual(parseBond('jinhsi.changli.shorekeeper'), ['jinhsi', 'changli', 'shorekeeper']);
    assert.deepEqual(parseBond('jinhsi.jinhsi.nobody.xiangli-yao'), ['jinhsi', 'xiangli-yao']);
    assert.deepEqual(parseBond('a.lumi.encore.jinhsi.changli'), ['lumi', 'encore', 'jinhsi']);
    for (const empty of [null, undefined, '', '.', 'nobody', '__proto__', 'constructor.toString']) {
        assert.equal(parseBond(empty), undefined, String(empty));
    }
    assert.equal(bondParam(['jinhsi', 'xiangli-yao']), 'jinhsi.xiangli-yao');
});

test('分享链接把本命放在末尾，没有本命时与原链接完全一致', () => {
    const base = { uid: '000123', date: '2024-02-29', scene: 'lahai' as const, v: 2 as const, direction: 0, hour: 0 };
    assert.equal(reportUrl({ ...base, bond: [] }), reportUrl(base));
    const url = new URL(reportUrl({ ...base, compare: '000321', bond: ['jinhsi', 'xiangli-yao'] }), 'https://example.org');
    assert.deepEqual([...url.searchParams.keys()], ['uid', 'date', 'scene', 'direction', 'hour', 'v', 'compare', 'bond']);
    assert.equal(url.searchParams.get('bond'), 'jinhsi.xiangli-yao');
    assert.equal(url.search.includes('%'), false, '本命参数不需要转义');
});

test('本命按 UID 分开保存，清空只影响该 UID，最多记住十二个 UID', t => {
    const memory = memoryStorage();
    installStorage(t, memory.storage);
    assert.deepEqual(loadBond('000123'), []);
    assert.ok(saveBond('000123', ['jinhsi', 'changli', 'jinhsi', 'nobody', 'shorekeeper', 'encore']));
    assert.deepEqual(loadBond('000123'), ['jinhsi', 'changli', 'shorekeeper']);
    assert.ok(saveBond('654321', ['lumi']));
    assert.deepEqual(loadBond('000123'), ['jinhsi', 'changli', 'shorekeeper']);
    assert.ok(saveBond('000123', []));
    assert.deepEqual(loadBond('000123'), []);
    assert.deepEqual(loadBond('654321'), ['lumi']);
    assert.equal(saveBond('123', ['lumi']), false, '无效 UID 不写入');

    for (let i = 0; i < BOND_UIDS + 3; i++) assert.ok(saveBond(String(200000 + i), ['encore']));
    const stored = JSON.parse(memory.read()!);
    assert.equal(Object.keys(stored).length, BOND_UIDS);
    assert.ok(String(200000 + BOND_UIDS + 2) in stored, '最近保存的保留');
    assert.equal('654321' in stored, false, '最久未改的被挤出');
});

test('存储损坏时读取为空、写入重建；被拒绝时保存失败但不抛错', t => {
    const memory = memoryStorage('{"000123":{"ids":"jinhsi","ts":1},"abc":{"ids":["lumi"],"ts":2},"222222":[]}');
    installStorage(t, memory.storage);
    assert.deepEqual(loadBond('000123'), []);
    assert.ok(saveBond('000124', ['lumi']));
    assert.deepEqual(Object.keys(JSON.parse(memory.read()!)), ['000124']);

    const denied = () => { throw new Error('访问被拒绝'); };
    const storage = { getItem: denied, setItem: denied };
    Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: storage });
    assert.deepEqual(loadBond('000124'), []);
    assert.equal(saveBond('000124', ['lumi']), false);
});

test('命定共鸣者由 UID 与签日决定，不随场景变化，也不改动七十连', () => {
    const pulls = getDailyPulls('106971359', '2026-12-17');
    const { luckyElement } = getDailyBase('106971359', '2026-12-17');
    const first = destinyFor({ uid: '106971359', date: '2026-12-17', luckyElement, scene: 'jinzhou', bond: [], results: pulls.results });
    for (const scene of ['xuanfang', 'lahai', 'ragunna', 'septimont'] as const) {
        const other = destinyFor({ uid: '106971359', date: '2026-12-17', luckyElement, scene, bond: [], results: pulls.results });
        assert.equal(other.resonator, first.resonator);
    }
    assert.deepEqual(getDailyPulls('106971359', '2026-12-17'), pulls, '计算命定不推进抽卡随机流');
    // 锁定一组结果：改权重、图鉴顺序或散列键都会让所有玩家的命定共鸣者改变。
    assert.equal(pickDestiny('106971359', '2026-12-17', '湮灭', []).id, 'lumi');
    assert.equal(pickDestiny('106971359', '2026-12-17', '湮灭', ['jinhsi', 'changli', 'shorekeeper']).id, 'camellya');
    assert.equal(pickDestiny('106971359', '2026-12-17', '湮灭', ['encore', 'lumi', 'jinhsi']).id, 'phoebe');
});

test('图鉴里每一位都可能成为命定共鸣者', () => {
    // hashToSeed 最高位恒为 0；若误除以 2^32，图鉴后半（四星与池外）永远轮不到。
    const seen = new Set<string>();
    for (let i = 0; i < 3000; i++) {
        const date = new Date(Date.UTC(2024, 0, 1 + i)).toISOString().slice(0, 10);
        seen.add(pickDestiny('123456', date, getDailyBase('123456', date).luckyElement, []).id);
    }
    assert.deepEqual(resonators.filter(item => !seen.has(item.id)).map(item => item.name), []);
});

test('权重：幸运属性与本命名次叠加，三千个签日里本命与同属性明显更常出现', () => {
    const jinhsi = resonatorById('jinhsi')!;
    assert.equal(destinyWeight(jinhsi, '冷凝', []), 1);
    assert.equal(destinyWeight(jinhsi, '衍射', []), 1 + ELEMENT_WEIGHT);
    assert.equal(destinyWeight(jinhsi, '衍射', ['changli', 'jinhsi']), 1 + ELEMENT_WEIGHT + BOND_WEIGHTS[1]);

    const bond = ['lumi', 'shorekeeper', 'brant'];
    let bonded = 0;
    let sameElement = 0;
    const days = 3000;
    for (let i = 0; i < days; i++) {
        const date = new Date(Date.UTC(2024, 0, 1 + i)).toISOString().slice(0, 10);
        const pick = pickDestiny('123456', date, '导电', bond);
        if (bond.includes(pick.id)) bonded++;
        if (pick.element === '导电') sameElement++;
    }
    const weights = resonators.map(item => destinyWeight(item, '导电', bond));
    const total = weights.reduce((a, b) => a + b, 0);
    const expected = (match: (item: Resonator) => boolean) =>
        resonators.reduce((sum, item, i) => sum + (match(item) ? weights[i] : 0), 0) / total;
    const bondShare = expected(item => bond.includes(item.id));
    const elementShare = expected(item => item.element === '导电');
    assert.ok(Math.abs(bonded / days - bondShare) < 0.03, `本命出现率 ${bonded / days} 应接近 ${bondShare}`);
    assert.ok(Math.abs(sameElement / days - elementShare) < 0.03, `同属性出现率 ${sameElement / days} 应接近 ${elementShare}`);
    assert.ok(bondShare > 3 / resonators.length * 2, '三位本命的出现率至少是均匀抽取的两倍');
});

test('本命相逢按抽次列出；缘由文案覆盖名次、属性、相逢与同乡', () => {
    const results = getDailyPulls('106971359', '2026-12-17').results;
    const meetings = bondMeetings(results, ['encore', 'lumi', 'jinhsi']);
    assert.deepEqual(meetings.map(m => [m.pull, m.resonator.id, m.rank]), [[20, 'lumi', 1], [40, 'encore', 0], [68, 'lumi', 1]]);
    assert.deepEqual(bondMeetings(results, ['shorekeeper']), [], '池外角色不会相逢');

    const uid = '440517';
    const { luckyElement } = getDailyBase(uid, '2026-12-17');
    const input = { uid, date: '2026-12-17', luckyElement, bond: ['lumi'], results: getDailyPulls(uid, '2026-12-17').results };
    const destiny = destinyFor({ ...input, scene: 'jinzhou' });
    assert.equal(destiny.resonator.id, 'lumi');
    assert.deepEqual(destiny.reasons.map(reasonText), ['第一本命', '幸运属性同为导电', '七十连第 10 抽相逢', '同在瑝珑']);
    assert.deepEqual(destinyFor({ ...input, scene: 'lahai' }).reasons.map(r => r.kind), ['bond', 'element', 'met'], '换到拉海洛不再同乡');
    assert.equal(reasonText({ kind: 'bond', rank: 2 }), '第三本命');
    assert.equal(reasonText({ kind: 'homeland', homeland: '黎那汐塔' }), '同在黎那汐塔');
});
