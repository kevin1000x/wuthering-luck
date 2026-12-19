// 边界与 lib/fortune.ts 的等级一致：凶为赤、平为琥珀、小吉与中吉为薄荷、大吉与超吉为金。
export const scoreBands = [
    { min: 0, max: 24, tone: 'text-ww-danger' },
    { min: 25, max: 39, tone: 'text-ww-amber' },
    { min: 40, max: 74, tone: 'text-ww-mint' },
    { min: 75, max: 100, tone: 'text-ww-gold' },
] as const;

export function scoreTone(score: number) {
    return scoreBands.find(band => score <= band.max)?.tone ?? scoreBands[scoreBands.length - 1].tone;
}
