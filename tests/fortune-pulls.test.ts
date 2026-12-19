import { createHash } from 'node:crypto';
import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { getDailyPulls, type PullSimResult } from '../lib/dailyLuck';

const sha = (text: string) => createHash('sha256').update(text).digest('hex');
/** 去掉角色名，只留每一抽的星级、UP、序号与总计。 */
const sequence = (pulls: PullSimResult) => JSON.stringify(pulls, (key, value) => key === 'name' ? undefined : value);

// 本地日历日固定。第三列不含角色名，取自原版 6b563d6 的 getDailyFortune(uid).simulatedPull，永远不能变。
// 第四列含角色名：2026-12-19 相里要从常驻池移入限定池，约一半五星的名字随之改变（序列不变）。
// 以后改卡池同样只会让第四列失败，确认是有意为之再更新。
const snapshots = [
    ['123456', '2024-02-29',
        'e6965ad1133cce36873c2d8e0356e330f42d654a040458b2b8465831429f5208',
        'd73015109bd392eaae92afb7c02a34e0a759efc9fcbaaba586ee2c3165b5a1ba'],
    ['106971359', '2026-12-11',
        '30666ee9bcaf8ed02b8229ae7979a606925b700b3e88388ea91ef5e01f45c275',
        'd31009a8b08be744cb19818b2c5501d14f47b2682a3bd63906d39cd1b642dad9'],
    ['000003', '2026-01-01',
        '6cbce3f9becef02780320bb885f610805eeb4a9a0879b93e9d0addd434d9d8f5',
        '4a950908d5eee2d9ab9cf325ced29ae2348e47eecf919eaa78e053295c843fcc'],
    ['999999999999', '2027-01-01',
        '49d7f0deee706339bd5f5e24b15411e5b911648b582c55806a9c17af0fc44bd7',
        '3d1abda9ecb7fe7dd91a4b74aeb634f183353c3597b29b21a08671155cb67c29'],
    ['123456789', '2026-12-31',
        'fe97e5107f340c01b0c77a8d91443407aad75a42187c26250746691e5f506a5a',
        '730b614271098daacaefb6d50d675da81125930b92726e3e3d12e5e05acbc64d'],
    ['130005', '2026-12-11',
        'd37c0db741a351a67042b4a99333d49a65537be5af87f960dfcbe311ea46e457',
        'a0ff62906071c6670b56220a89442b2afd0d0f02e35a23f15eec858982274f0e'],
];

test('V2 每日七十连保持原版出货序列，含闰日、前导零、零金及双金', () => {
    for (const [uid, date, digest] of snapshots) {
        const pulls = getDailyPulls(uid, date);
        assert.equal(pulls.results.length, 70);
        assert.equal(sha(sequence(pulls)), digest, uid + ' ' + date);
    }
});

test('角色名按当前卡池分配，相里要只作为限定五星出现', () => {
    for (const [uid, date, , digest] of snapshots) {
        assert.equal(sha(JSON.stringify(getDailyPulls(uid, date))), digest, uid + ' ' + date);
    }
    let seen = 0;
    for (let i = 0; i < 2000; i++) {
        for (const result of getDailyPulls(String(100000 + i * 7919), '2026-12-17').results) {
            if (result.name !== '相里要') continue;
            seen++;
            assert.equal(result.isUp, true);
        }
    }
    assert.ok(seen > 0, '抽样里应出现相里要');
});
