// 生成 lib/pullLuckTable.ts：沿真实路径 getDailyPulls(uid, date) 抽样，统计七十连手气的分位点。
// 抽样用固定的散列序列，重跑结果完全一致。改了 pullLuckKey 的排序规则才需要重新生成。
// 用法：npx tsx scripts/pull-luck-table.ts
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { getDailyPulls, hashToSeed } from '../lib/dailyLuck';
import { pullLuckKey, pullLuckStats } from '../lib/pullLuck';

const SAMPLES = 1_000_000;
const STEPS = 1000; // 分位点 0‰–1000‰，共 1001 个
const FIRST_DAY = Date.UTC(1900, 0, 1);
const DAYS = Math.round((Date.UTC(2100, 11, 31) - FIRST_DAY) / 864e5) + 1;

const keys = new Float64Array(SAMPLES);
for (let i = 0; i < SAMPLES; i++) {
    const uid = String(100000000 + hashToSeed(`pull-luck:uid:${i}`) % 900000000);
    const date = new Date(FIRST_DAY + (hashToSeed(`pull-luck:date:${i}`) % DAYS) * 864e5).toISOString().slice(0, 10);
    keys[i] = pullLuckKey(pullLuckStats(getDailyPulls(uid, date)));
}
keys.sort();

const quantiles = Array.from({ length: STEPS + 1 }, (_, j) => keys[Math.round(j * (SAMPLES - 1) / STEPS)]);
const rows: string[] = [];
for (let i = 0; i < quantiles.length; i += 8) rows.push('    ' + quantiles.slice(i, i + 8).join(', ') + ',');
const source = `// 由 scripts/pull-luck-table.ts 生成，勿手改。抽样 ${SAMPLES} 个签日，${STEPS + 1} 个分位点。
// 每个值是 lib/pullLuck.ts 的 pullLuckKey，按「出金数 → UP 五星数 → 首金早晚 → 四星数 → UP 四星数」排序。
export const PULL_LUCK_QUANTILES: readonly number[] = [
${rows.join('\n')}
];
`;
writeFileSync(join(__dirname, '..', 'lib', 'pullLuckTable.ts'), source);
console.log(`写入 ${quantiles.length} 个分位点；不同键值 ${new Set(keys).size} 个`);
