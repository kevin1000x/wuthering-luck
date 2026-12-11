import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { getLocalDateStr } from '../lib/identity';
import { parseLink } from '../lib/readingLink';
import { isFortuneRequest } from '../lib/fortune';

const sample = 'uid=000123456&date=2000-02-29&scene=septimont&direction=0&hour=0&v=2';
const read = (query: string) => parseLink(new URLSearchParams(query));

test('修复单类错误时保留有效输入，正北、子时和前导零不丢失', () => {
    const valid = read(sample);
    assert.ok(isFortuneRequest(valid));
    const compare = '654321';
    for (const [query, expected] of [
        [sample + '&compare=000123456', valid],
        [sample + '&compare=0', valid],
        [sample.replace('hour=0', 'hour=') + '&compare=' + compare, {...valid, hour: undefined, compare}],
        [sample.replace('direction=0', 'direction=8'), {...valid, direction: undefined}],
        [sample.replace('direction=0&hour=0', 'direction=-1&hour=x'), {...valid, direction: undefined, hour: undefined}],
        [sample.replace('2000-02-29', '1900-02-29'), {...valid, date: getLocalDateStr()}],
        [sample.replace('2000-02-29', '2100-02-29'), {...valid, date: getLocalDateStr()}],
    ] as const) {
        const result = read(query);
        assert.ok('status' in result && result.repair);
        const restored = read(result.repair.href.split('?')[1]);
        assert.ok(isFortuneRequest(restored));
        assert.deepEqual(restored, expected);
    }
});

test('多重错误、重复参数和未知场景或版本不猜测玩家意图', () => {
    for (const query of [
        sample + '&uid=999999', sample + '&direction=1', sample.replace('v=2', 'v=3'),
        sample.replace('septimont', 'constructor'), sample.replace('000123456', '12345'),
        sample.replace('hour=0', 'hour=12') + '&compare=xxx',
    ]) {
        const result = read(query);
        assert.ok('status' in result && !result.repair);
    }
});
