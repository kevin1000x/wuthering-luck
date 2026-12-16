'use client';

interface CharacterMarkProps {
    name: string;
    rarity: number;
    size?: 'sm' | 'md';
}

/** 缺立绘时的稀有度占位。五星金线、四星紫线，不做金色色块。 */
export default function CharacterMark({ name, rarity, size = 'md' }: CharacterMarkProps) {
    const dim = size === 'sm' ? 'size-11 text-lg' : 'size-14 text-2xl';
    const border = rarity >= 5 ? 'border-ww-gold/70' : 'border-ww-purple/70';
    const background = rarity >= 5
        ? 'linear-gradient(160deg, rgba(212,175,55,0.28), rgba(12,12,16,0.9))'
        : 'linear-gradient(160deg, rgba(155,89,182,0.28), rgba(12,12,16,0.9))';

    return (
        <div
            className={`${dim} ${border} border flex items-center justify-center font-display text-white/90 shrink-0`}
            style={{ background }}
            aria-hidden="true"
        >
            {name.slice(0, 1) || '?'}
        </div>
    );
}
