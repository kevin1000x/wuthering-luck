/**
 * 新界面用的运势色带。只决定展示颜色，不参与种子或抽卡。
 * 与 tailwind 语义色一致：75+ 金 / 50–74 薄荷 / 25–49 琥珀 / 25 以下赤。
 */

export type FortuneTier = 'great' | 'fair' | 'watch' | 'low';

export function fortuneTier(score: number): FortuneTier {
    if (score >= 75) return 'great';
    if (score >= 50) return 'fair';
    if (score >= 25) return 'watch';
    return 'low';
}
