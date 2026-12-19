/** 用字符串校验 UID，保留前导零。 */
export function isValidUid(value: string): boolean {
    return /^\d{6,12}$/.test(value);
}

/** 好友 UID 须合法且不是本人。分享链接解析和接口校验共用这一条，两边规则不会再分叉。 */
export function isValidFriend(uid: string, friend: string): boolean {
    return isValidUid(friend) && friend !== uid;
}

/** 以访问者当地午夜为换日边界。 */
export function getLocalDateStr(date = new Date()): string {
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${date.getFullYear()}-${month}-${day}`;
}
