import { hours, sceneElements, type SceneId } from './contract';

export const scenes = {
    jinzhou: { name: '今州', region: '瑝珑', accent: '#9de8e8', action: '惊蛰启签', motif: '雷起云端，天光破晓' },
    xuanfang: { name: '玄方城', region: '瑝珑', accent: '#ffb699', action: '活字落印', motif: '字模归位，梁鸢衔书' },
    lahai: { name: '星炬学院', region: '拉海洛', accent: '#b9bcff', action: '点亮星炬', motif: '校准星轨，静候星光' },
    ragunna: { name: '拉古那', region: '黎那汐塔', accent: '#b2dcff', action: '水镜揭面', motif: '潮生水巷，帷幕轻启' },
    septimont: { name: '七丘', region: '黎那汐塔', accent: '#ffd58c', action: '桂冠加冕', motif: '点亮桂叶，荣光将至' },
} as const;

export const sceneIds = Object.keys(scenes) as SceneId[];
export function isScene(value?: string | null): value is SceneId {
    return !!value && Object.hasOwn(sceneElements, value);
}

export function currentHour(date = new Date()) {
    return Math.floor(((date.getHours() + 1) % 24) / 2);
}
export function hourRange(hour: number) {
    const show = (n: number) => String(n % 24).padStart(2, '0') + ':00';
    return show(hour * 2 + 23) + '–' + show(hour * 2 + 1);
}
export function hourText(hour: number) {
    return hours[hour] + '时 ' + hourRange(hour);
}
export function readNickname(uid: string) {
    try { return sessionStorage.getItem('wl:name:' + uid)?.slice(0, 20) ?? ''; } catch { return ''; }
}

export function setNickname(uid: string, name: string) {
    try {
        if (name) sessionStorage.setItem('wl:name:' + uid, name);
        else sessionStorage.removeItem('wl:name:' + uid);
    } catch { /* 隐私模式不影响求签 */ }
}
