export const scoreBands = [
    { min: 0, max: 24, tone: 'text-ww-danger' },
    { min: 25, max: 49, tone: 'text-ww-amber' },
    { min: 50, max: 74, tone: 'text-ww-mint' },
    { min: 75, max: 100, tone: 'text-ww-gold' },
] as const;

export function scoreTone(score: number) {
    return scoreBands.find(band => score <= band.max)?.tone ?? scoreBands[scoreBands.length - 1].tone;
}
