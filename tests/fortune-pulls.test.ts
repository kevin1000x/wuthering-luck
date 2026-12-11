import { createHash } from 'node:crypto';
import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { getDailyPulls } from '../lib/dailyLuck';

// 从原版 6b563d6 的 getDailyFortune(uid).simulatedPull 采样，冻结本地日历日。
// 对整个 JSON 求摘要，覆盖每一抽的星级、UP、序号、角色名及总计。
const snapshots = [
    ['123456', '2024-02-29', '29d4e08ef278ea286e0537df3ee1278e64387ce51569716a975660033731a4df'],
    ['106971359', '2026-12-11', 'd31009a8b08be744cb19818b2c5501d14f47b2682a3bd63906d39cd1b642dad9'],
    ['000003', '2026-01-01', '0286026c73950e62cf14ac465c29f5431afd336d945fa7765a51cdfb0f7419fc'],
    ['999999999999', '2027-01-01', '553067d71db8a084c630c80c60c329f94b28540e092102e00dc8cf986e415875'],
    ['123456789', '2026-12-31', '730b614271098daacaefb6d50d675da81125930b92726e3e3d12e5e05acbc64d'],
    ['130005', '2026-12-11', 'a0ff62906071c6670b56220a89442b2afd0d0f02e35a23f15eec858982274f0e'],
];

test('V2 每日七十连保持原序列，含闰日、前导零、零金及双金', () => {
    for (const [uid, date, digest] of snapshots) {
        const pulls = getDailyPulls(uid, date);
        assert.equal(pulls.results.length, 70);
        assert.equal(createHash('sha256').update(JSON.stringify(pulls)).digest('hex'), digest, uid + ' ' + date);
    }
});
