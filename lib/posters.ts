/**
 * 分享海报用 Canvas 2D 直接绘制，不走 html2canvas。
 * 逻辑坐标固定，画布按 devicePixelRatio 放大（2–3 倍），文字落在整数位置。
 * 这样手机上不会因为 DOM 截图的字号、绝对定位和 scale:2 发虚。
 *
 * 已上线模板见 POSTER_TEMPLATES。年度共鸣者报告预留 id：annual-resonator，
 * 放进模板表并在 drawPoster 补分支后才会出现在界面上。
 */

import { fortuneTier, type FortuneTier } from '@/lib/fortuneTier';
import type { ProfileDepth } from '@/lib/preference';

export const UPCOMING_POSTER_IDS = ['annual-resonator'] as const;

export const POSTER_TEMPLATES = [
    {
        id: 'daily-fortune',
        title: '每日运势签',
        description: '分数、幸运属性、命定签文与七日趋势',
        width: 750,
        height: 1200,
    },
    {
        id: 'favorite-cast',
        title: '本命角色海报',
        description: '三位本命、偏好标签与今日命定',
        width: 900,
        height: 1280,
    },
    {
        id: 'friend-compat',
        title: '双人运势海报',
        description: '双方今日运势、共同本命与亲和重叠',
        width: 900,
        height: 1280,
    },
] as const;

export type PosterTemplateId = (typeof POSTER_TEMPLATES)[number]['id'];

export interface PosterFavorite {
    name: string;
    element: string;
    weapon: string;
    rarity: number;
}

export interface PosterProfile {
    depth: ProfileDepth;
    comparisonCount: number;
    favorites: readonly PosterFavorite[];
    tagLabels: readonly string[];
}

export interface PosterFriend {
    uid: string;
    luckScore: number;
    luckLevel: string;
    luckyElement: string;
    favoriteNames: readonly string[];
    sharedFavoriteNames: readonly string[];
    overlapNote: string;
}

export interface PosterInput {
    uid: string;
    date: string;
    luckScore: number;
    luckLevel: string;
    luckyElement: string;
    pullCount: number;
    fiveStars: number;
    fourStars: number;
    wishlistHitNames: readonly string[];
    story: string;
    alignmentLabel: string;
    trend: readonly { label: string; score: number }[];
    historyAvg: number;
    historyDelta: number;
    depthNote: string;
    destinedName: string;
    destinedElement: string;
    destinedWeapon: string;
    destinedRegion: string;
    profile: PosterProfile | null;
    friend: PosterFriend | null;
}

const FONT = '"PingFang SC", "Noto Sans CJK SC", "Noto Sans SC", "Microsoft YaHei", "WenQuanYi Micro Hei", sans-serif';

const INK = '#0c0c10';
const PANEL = '#14141a';
const LINE = 'rgba(255,255,255,0.10)';
const GOLD = '#d4af37';
const GOLD_LINE = 'rgba(212,175,55,0.55)';
const TEXT = 'rgba(255,255,255,0.92)';
const BODY = 'rgba(255,255,255,0.78)';
const MUTED = 'rgba(255,255,255,0.55)';
const FAINT = 'rgba(255,255,255,0.40)';

function tierHex(tier: FortuneTier): string {
    switch (tier) {
        case 'great':
            return '#d4af37';
        case 'fair':
            return '#34d399';
        case 'watch':
            return '#fbbf24';
        case 'low':
            return '#f87171';
        default: {
            const exhaustive: never = tier;
            return exhaustive;
        }
    }
}

export function posterSize(id: PosterTemplateId): { width: number; height: number } {
    switch (id) {
        case 'daily-fortune':
            return { width: 750, height: 1200 };
        case 'favorite-cast':
            return { width: 900, height: 1280 };
        case 'friend-compat':
            return { width: 900, height: 1280 };
        default: {
            const exhaustive: never = id;
            return exhaustive;
        }
    }
}

export function posterFilename(id: PosterTemplateId, date: string): string {
    switch (id) {
        case 'daily-fortune':
            return `每日运势签_${date}.png`;
        case 'favorite-cast':
            return `本命角色海报_${date}.png`;
        case 'friend-compat':
            return `双人运势_${date}.png`;
        default: {
            const exhaustive: never = id;
            return exhaustive;
        }
    }
}

function wrapText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
    const lines: string[] = [];
    let current = '';
    for (const ch of text) {
        const next = current + ch;
        if (current && ctx.measureText(next).width > maxWidth) {
            lines.push(current);
            current = ch;
        } else {
            current = next;
        }
    }
    if (current) lines.push(current);
    return lines;
}

function fillBackground(ctx: CanvasRenderingContext2D, width: number, height: number) {
    ctx.fillStyle = INK;
    ctx.fillRect(0, 0, width, height);
    ctx.strokeStyle = GOLD_LINE;
    ctx.lineWidth = 1;
    ctx.strokeRect(24.5, 24.5, width - 49, height - 49);
    ctx.beginPath();
    ctx.moveTo(24, 42);
    ctx.lineTo(24, 24);
    ctx.lineTo(42, 24);
    ctx.moveTo(width - 42, height - 24);
    ctx.lineTo(width - 24, height - 24);
    ctx.lineTo(width - 24, height - 42);
    ctx.stroke();
}

function hairline(ctx: CanvasRenderingContext2D, x: number, y: number, width: number) {
    ctx.strokeStyle = GOLD_LINE;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x, y + 0.5);
    ctx.lineTo(x + width, y + 0.5);
    ctx.stroke();
}

function panel(ctx: CanvasRenderingContext2D, x: number, y: number, width: number, height: number) {
    ctx.fillStyle = PANEL;
    ctx.fillRect(x, y, width, height);
    ctx.strokeStyle = LINE;
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 0.5, y + 0.5, width - 1, height - 1);
}

function drawWrapped(
    ctx: CanvasRenderingContext2D,
    text: string,
    x: number,
    y: number,
    maxWidth: number,
    lineHeight: number,
    maxLines: number,
): number {
    const lines = wrapText(ctx, text, maxWidth).slice(0, maxLines);
    lines.forEach((line, index) => {
        ctx.fillText(line, x, y + index * lineHeight);
    });
    return y + lines.length * lineHeight;
}

function monogram(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    size: number,
    name: string,
    rarity: number,
) {
    ctx.fillStyle = '#101016';
    ctx.fillRect(x, y, size, size);
    ctx.strokeStyle = rarity >= 5 ? GOLD : '#9b59b6';
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 1.5, y + 1.5, size - 3, size - 3);
    ctx.fillStyle = TEXT;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `600 ${Math.round(size * 0.42)}px ${FONT}`;
    ctx.fillText(name.slice(0, 1) || '?', x + size / 2, y + size / 2 + 1);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
}

function drawTrend(
    ctx: CanvasRenderingContext2D,
    trend: PosterInput['trend'],
    x: number,
    y: number,
    width: number,
) {
    if (trend.length === 0) return;
    const gap = width / trend.length;
    const barWidth = Math.min(36, gap - 12);
    trend.forEach((point, index) => {
        const height = Math.max(6, Math.round((point.score / 100) * 88));
        const barX = x + index * gap + (gap - barWidth) / 2;
        const barY = y + 96 - height;
        ctx.fillStyle = tierHex(fortuneTier(point.score));
        ctx.globalAlpha = point.label === '今天' ? 1 : 0.78;
        ctx.fillRect(barX, barY, barWidth, height);
        ctx.globalAlpha = 1;
        if (point.label === '今天') {
            ctx.strokeStyle = GOLD;
            ctx.strokeRect(barX - 2.5, barY - 2.5, barWidth + 5, height + 5);
        }
        ctx.fillStyle = MUTED;
        ctx.font = `500 16px ${FONT}`;
        ctx.textAlign = 'center';
        ctx.fillText(point.label, barX + barWidth / 2, y + 108);
        ctx.font = `600 15px ${FONT}`;
        ctx.fillStyle = TEXT;
        ctx.fillText(String(point.score), barX + barWidth / 2, barY - 22);
        ctx.textAlign = 'left';
    });
}

function drawDailyFortune(ctx: CanvasRenderingContext2D, input: PosterInput) {
    const width = 750;
    fillBackground(ctx, width, 1200);
    ctx.textBaseline = 'top';
    ctx.textAlign = 'left';
    ctx.fillStyle = GOLD;
    ctx.font = `500 18px ${FONT}`;
    ctx.fillText('鸣潮运势', 56, 56);
    ctx.fillStyle = TEXT;
    ctx.font = `700 48px ${FONT}`;
    ctx.fillText('每日运势签', 56, 86);
    ctx.fillStyle = MUTED;
    ctx.font = `500 20px ${FONT}`;
    ctx.fillText(`${input.date}    UID ${input.uid}`, 56, 148);
    hairline(ctx, 56, 192, width - 112);

    const scoreColor = tierHex(fortuneTier(input.luckScore));
    ctx.fillStyle = scoreColor;
    ctx.font = `700 132px ${FONT}`;
    ctx.fillText(String(input.luckScore), 56, 214);
    ctx.fillStyle = scoreColor;
    ctx.font = `600 28px ${FONT}`;
    ctx.fillText(input.luckLevel, 56, 360);

    const rows: [string, string][] = [
        ['幸运属性', input.luckyElement],
        ['命定共鸣者', `${input.destinedName} · ${input.destinedElement} · ${input.destinedWeapon}`],
        ['偏好契合', input.alignmentLabel],
        ['七十连', `${input.pullCount} 抽 · ${input.fiveStars} 个五星 · ${input.fourStars} 个四星`],
        ['心愿命中', input.wishlistHitNames.length > 0 ? input.wishlistHitNames.join('、') : '这一轮没有点到心愿'],
    ];
    rows.forEach((row, index) => {
        const y = 430 + index * 58;
        panel(ctx, 56, y, width - 112, 50);
        ctx.fillStyle = FAINT;
        ctx.font = `500 16px ${FONT}`;
        ctx.fillText(row[0], 76, y + 16);
        ctx.fillStyle = TEXT;
        ctx.font = `600 20px ${FONT}`;
        const value = row[1].length > 28 ? `${row[1].slice(0, 27)}…` : row[1];
        ctx.textAlign = 'right';
        ctx.fillText(value, width - 76, y + 14);
        ctx.textAlign = 'left';
    });

    panel(ctx, 56, 730, width - 112, 168);
    ctx.fillStyle = BODY;
    ctx.font = `500 22px ${FONT}`;
    drawWrapped(ctx, input.story, 76, 750, width - 152, 32, 4);

    ctx.fillStyle = MUTED;
    ctx.font = `500 16px ${FONT}`;
    ctx.fillText('七日趋势', 56, 918);
    drawTrend(ctx, input.trend, 48, 940, width - 96);

    ctx.fillStyle = FAINT;
    ctx.font = `500 16px ${FONT}`;
    const delta = input.historyDelta === 0
        ? '与昨日持平'
        : input.historyDelta > 0
            ? `较昨日 +${input.historyDelta}`
            : `较昨日 ${input.historyDelta}`;
    ctx.fillText(`近 30 日均分 ${input.historyAvg} · ${delta}`, 56, 1088);
    ctx.fillText('同一 UID 同一天，运势与七十连不变', 56, 1116);
    drawWrapped(ctx, input.depthNote, 56, 1144, width - 112, 24, 2);
}

function drawFavoriteCast(ctx: CanvasRenderingContext2D, input: PosterInput) {
    const width = 900;
    fillBackground(ctx, width, 1280);
    ctx.textBaseline = 'top';
    ctx.textAlign = 'left';
    ctx.fillStyle = GOLD;
    ctx.font = `500 18px ${FONT}`;
    ctx.fillText('鸣潮运势', 56, 56);
    ctx.fillStyle = TEXT;
    ctx.font = `700 48px ${FONT}`;
    ctx.fillText('本命角色', 56, 86);
    ctx.fillStyle = MUTED;
    ctx.font = `500 20px ${FONT}`;
    ctx.fillText(`${input.date}    UID ${input.uid}`, 56, 148);
    hairline(ctx, 56, 196, width - 112);

    const favorites = input.profile?.favorites ?? [];
    if (favorites.length === 0) {
        panel(ctx, 56, 230, width - 112, 220);
        ctx.fillStyle = TEXT;
        ctx.font = `600 28px ${FONT}`;
        ctx.fillText('还没有选择本命', 84, 280);
        ctx.fillStyle = BODY;
        ctx.font = `500 22px ${FONT}`;
        drawWrapped(ctx, '这张海报留着三位本命的位置。选定之后才会写上名字和偏好标签，不会编造人选。', 84, 340, width - 168, 34, 3);
    } else {
        favorites.slice(0, 3).forEach((favorite, index) => {
            const cardWidth = 248;
            const x = 56 + index * (cardWidth + 22);
            panel(ctx, x, 230, cardWidth, 320);
            monogram(ctx, x + 74, 258, 100, favorite.name, favorite.rarity);
            ctx.fillStyle = GOLD;
            ctx.font = `600 16px ${FONT}`;
            ctx.textAlign = 'center';
            ctx.fillText(`本命 ${index + 1}`, x + cardWidth / 2, 376);
            ctx.fillStyle = TEXT;
            ctx.font = `700 28px ${FONT}`;
            ctx.fillText(favorite.name, x + cardWidth / 2, 408);
            ctx.fillStyle = MUTED;
            ctx.font = `500 18px ${FONT}`;
            ctx.fillText(favorite.element, x + cardWidth / 2, 452);
            ctx.fillText(favorite.weapon, x + cardWidth / 2, 480);
            ctx.fillText(favorite.rarity === 5 ? '五星' : '四星', x + cardWidth / 2, 508);
            ctx.textAlign = 'left';
        });
    }

    ctx.fillStyle = MUTED;
    ctx.font = `500 16px ${FONT}`;
    ctx.fillText('偏好标签', 56, 580);
    const labels = input.profile?.tagLabels ?? [];
    if (!input.profile) {
        ctx.fillStyle = BODY;
        ctx.font = `500 22px ${FONT}`;
        ctx.fillText('完成选择后，这里显示由本命和对比归纳出的标签。', 56, 616);
    } else if (labels.length === 0) {
        ctx.fillStyle = BODY;
        ctx.font = `500 22px ${FONT}`;
        drawWrapped(ctx, '这几位的属性没有形成明显多数，所以没有贴标签。', 56, 616, width - 112, 32, 2);
    } else {
        let cursor = 56;
        let row = 616;
        ctx.font = `600 20px ${FONT}`;
        labels.forEach((label) => {
            const chipWidth = ctx.measureText(label).width + 36;
            if (cursor + chipWidth > width - 56) {
                cursor = 56;
                row += 56;
            }
            ctx.strokeStyle = GOLD_LINE;
            ctx.strokeRect(cursor + 0.5, row + 0.5, chipWidth, 40);
            ctx.fillStyle = TEXT;
            ctx.fillText(label, cursor + 18, row + 9);
            cursor += chipWidth + 12;
        });
    }

    panel(ctx, 56, 760, width - 112, 250);
    ctx.fillStyle = FAINT;
    ctx.font = `500 16px ${FONT}`;
    ctx.fillText('今日命定', 80, 784);
    ctx.fillStyle = TEXT;
    ctx.font = `700 36px ${FONT}`;
    ctx.fillText(input.destinedName, 80, 816);
    ctx.fillStyle = MUTED;
    ctx.font = `500 20px ${FONT}`;
    ctx.fillText(`${input.destinedRegion} · ${input.destinedElement} · ${input.destinedWeapon}`, 80, 868);
    ctx.fillStyle = BODY;
    ctx.font = `500 22px ${FONT}`;
    drawWrapped(ctx, input.story, 80, 912, width - 160, 32, 3);

    ctx.fillStyle = MUTED;
    ctx.font = `500 18px ${FONT}`;
    ctx.fillText(`幸运属性 ${input.luckyElement} · 契合 ${input.alignmentLabel}`, 56, 1048);
    ctx.fillStyle = FAINT;
    ctx.font = `500 16px ${FONT}`;
    const compareText = input.profile
        ? `已保存 ${input.profile.comparisonCount} 组对比`
        : '尚未保存对比';
    ctx.fillText(compareText, 56, 1088);
    drawWrapped(ctx, input.depthNote, 56, 1124, width - 112, 26, 2);
    ctx.fillStyle = FAINT;
    ctx.fillText('本命只存在这台设备 · 不改变运势分数和七十连', 56, 1204);
}

function drawScoreSide(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    title: string,
    uid: string,
    score: number,
    level: string,
    element: string,
) {
    panel(ctx, x, y, 380, 280);
    ctx.fillStyle = FAINT;
    ctx.font = `500 16px ${FONT}`;
    ctx.fillText(title, x + 24, y + 24);
    ctx.fillStyle = MUTED;
    ctx.font = `500 18px ${FONT}`;
    ctx.fillText(`UID ${uid}`, x + 24, y + 52);
    ctx.fillStyle = tierHex(fortuneTier(score));
    ctx.font = `700 84px ${FONT}`;
    ctx.fillText(String(score), x + 24, y + 88);
    ctx.fillStyle = TEXT;
    ctx.font = `600 22px ${FONT}`;
    ctx.fillText(level, x + 24, y + 186);
    ctx.fillStyle = MUTED;
    ctx.font = `500 20px ${FONT}`;
    ctx.fillText(`幸运属性 ${element}`, x + 24, y + 224);
}

function drawFriendCompat(ctx: CanvasRenderingContext2D, input: PosterInput) {
    const width = 900;
    fillBackground(ctx, width, 1280);
    ctx.textBaseline = 'top';
    ctx.textAlign = 'left';
    ctx.fillStyle = GOLD;
    ctx.font = `500 18px ${FONT}`;
    ctx.fillText('鸣潮运势', 56, 56);
    ctx.fillStyle = TEXT;
    ctx.font = `700 48px ${FONT}`;
    ctx.fillText('双人运势', 56, 86);
    ctx.fillStyle = MUTED;
    ctx.font = `500 20px ${FONT}`;
    ctx.fillText(input.date, 56, 148);
    hairline(ctx, 56, 196, width - 112);

    if (!input.friend) {
        panel(ctx, 56, 230, width - 112, 220);
        ctx.fillStyle = TEXT;
        ctx.font = `600 28px ${FONT}`;
        ctx.fillText('还没有读入好友', 84, 280);
        ctx.fillStyle = BODY;
        ctx.font = `500 22px ${FONT}`;
        drawWrapped(ctx, '读入分享码并填写对方 UID 之后，这里才会写上两份今日运势和共同本命。不会编造对方的角色。', 84, 340, width - 168, 34, 3);
        return;
    }

    drawScoreSide(ctx, 56, 230, '我', input.uid, input.luckScore, input.luckLevel, input.luckyElement);
    drawScoreSide(
        ctx,
        464,
        230,
        '好友',
        input.friend.uid,
        input.friend.luckScore,
        input.friend.luckLevel,
        input.friend.luckyElement,
    );

    ctx.fillStyle = MUTED;
    ctx.font = `500 16px ${FONT}`;
    ctx.fillText('共同本命', 56, 540);
    const shared = input.friend.sharedFavoriteNames;
    ctx.fillStyle = TEXT;
    ctx.font = `600 28px ${FONT}`;
    const sharedText = shared.length > 0 ? shared.join('、') : '没有共同本命';
    drawWrapped(ctx, sharedText, 56, 572, width - 112, 36, 2);

    ctx.fillStyle = MUTED;
    ctx.font = `500 16px ${FONT}`;
    ctx.fillText('好友本命', 56, 660);
    ctx.fillStyle = BODY;
    ctx.font = `500 22px ${FONT}`;
    const friendNames = input.friend.favoriteNames.length > 0
        ? input.friend.favoriteNames.join('、')
        : '这份分享码没有可用的本命名单';
    drawWrapped(ctx, friendNames, 56, 692, width - 112, 32, 2);

    panel(ctx, 56, 780, width - 112, 280);
    ctx.fillStyle = FAINT;
    ctx.font = `500 16px ${FONT}`;
    ctx.fillText('重叠说明', 80, 804);
    ctx.fillStyle = BODY;
    ctx.font = `500 24px ${FONT}`;
    drawWrapped(ctx, input.friend.overlapNote, 80, 844, width - 160, 36, 5);

    ctx.fillStyle = FAINT;
    ctx.font = `500 18px ${FONT}`;
    drawWrapped(ctx, '只在这台设备上临时计算。没有账号，不上传。余弦不是匹配置信度。同一 UID 同一天，运势和七十连不变。', 56, 1100, width - 112, 28, 3);
}

function drawPoster(ctx: CanvasRenderingContext2D, id: PosterTemplateId, input: PosterInput) {
    switch (id) {
        case 'daily-fortune':
            drawDailyFortune(ctx, input);
            return;
        case 'favorite-cast':
            drawFavoriteCast(ctx, input);
            return;
        case 'friend-compat':
            drawFriendCompat(ctx, input);
            return;
        default: {
            const exhaustive: never = id;
            throw new Error(exhaustive);
        }
    }
}

export function renderPoster(id: PosterTemplateId, input: PosterInput): HTMLCanvasElement {
    const { width, height } = posterSize(id);
    const ratio = Math.min(3, Math.max(2, window.devicePixelRatio || 2));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    const ctx = canvas.getContext('2d');
    if (!ctx) {
        throw new Error('canvas');
    }
    ctx.scale(ratio, ratio);
    drawPoster(ctx, id, input);
    return canvas;
}

export function canvasToBlob(canvas: HTMLCanvasElement): Promise<Blob> {
    return new Promise((resolve, reject) => {
        canvas.toBlob((blob) => {
            if (blob) resolve(blob);
            else reject(new Error('blob'));
        }, 'image/png');
    });
}
