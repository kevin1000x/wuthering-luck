import { directions, hours, validFortuneDate, validIndex, type FortuneRequest } from './contract';
import { getLocalDateStr, isValidFriend, isValidUid } from './identity';
import { reportUrl } from './record';
import { isScene } from './scenes';

export type InvalidLink = {
    status: 'invalid';
    reason: string;
    repair?: { href: string; label: string };
};

// 只允许由规范参数重建站内链接。坏链接不会发起请求，也不在提示里回显参数。
export function parseLink(params: URLSearchParams): FortuneRequest | InvalidLink {
    const uid = params.get('uid') ?? '';
    const compare = params.get('compare') ?? undefined;
    const scene = params.get('scene') ?? 'jinzhou';
    const date = params.get('date') ?? getLocalDateStr();
    const invalid = (reason: string, repair?: InvalidLink['repair']): InvalidLink =>
        ({status: 'invalid', reason, repair});
    if (['v', 'uid', 'compare', 'scene', 'date', 'direction', 'hour'].some(key => params.getAll(key).length > 1)) {
        return invalid('链接里有重复的问签信息，请向分享者索取完整链接。');
    }
    if ((params.get('v') ?? '2') !== '2') return invalid('暂不支持这个版本的签笺，请重新问签。');
    if (!isValidUid(uid)) return invalid('游戏 UID 缺失或有误，请重新输入 6–12 位数字。');
    if (!isScene(scene)) return invalid('找不到这处场景，请回到首页重新择境。');

    const numeric = (key: string) => {
        const value = params.get(key);
        return value === null ? undefined : /^\d+$/.test(value) ? Number(value) : NaN;
    };
    const direction = numeric('direction');
    const hour = numeric('hour');
    const badFriend = compare !== undefined && !isValidFriend(uid, compare);
    const badDate = !validFortuneDate(date);
    const badDirection = !validIndex(direction, directions.length);
    const badHour = !validIndex(hour, hours.length);
    const input: FortuneRequest = {
        uid, scene, v: 2,
        date: badDate ? getLocalDateStr() : date,
        compare: badFriend ? undefined : compare,
        direction: badDirection ? undefined : direction,
        hour: badHour ? undefined : hour,
    };
    const errors = Number(badFriend) + Number(badDate) + Number(badHour || badDirection);
    if (errors > 1) return invalid('多项问签信息有误，请检查链接是否完整，或重新问签。');
    const href = reportUrl(input);
    if (badFriend) return invalid('好友 UID 无效或与本人相同，仍可单独查看原签。', { href, label: '只看个人签' });
    if (badDate) {
        // 不在失效页锁定日期。跨过午夜再打开时，仍按访问当天计算。
        const today = new URLSearchParams(href.split('?')[1]);
        today.delete('date');
        return invalid('签日应为 1900 至 2100 年间的有效日期。', {
            href: '/report?' + today.toString(), label: '改看今日签',
        });
    }
    if (badDirection || badHour) {
        const field = badDirection ? (badHour ? '方位和时辰' : '方位') : '时辰';
        return invalid(field + '有误，其他选择可以保留。', { href, label: '自动补选' + field });
    }
    return input;
}
