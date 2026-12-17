/**
 * 共鸣者图鉴：本命选择与命定共鸣者共用。签语为本站原创，不引用游戏文本。
 * 模拟七十连的卡池仍以 lib/dailyLuck.ts 为准（顺序冻结），这里只补充展示信息；
 * tests/resonators.test.ts 核对两边的名字、slug 与星级。
 */
import { getCharacterImageSlug, type WutheringElement } from './dailyLuck';

export type Weapon = '迅刀' | '长刃' | '佩枪' | '臂铠' | '音感仪';
/** 只标注与五地场景对应、且归属明确的地区；其余留空，不参与「同乡」判断。 */
export type Homeland = '瑝珑' | '黎那汐塔';

export interface Resonator {
    /** 与立绘槽位、分享链接里的本命参数一致：小写字母、数字和连字符。 */
    id: string;
    name: string;
    rarity: 4 | 5;
    element: WutheringElement;
    weapon: Weapon;
    homeland?: Homeland;
    /** 命定揭晓时的一句签语。 */
    line: string;
}

export const resonators: readonly Resonator[] = [
    // 五星：本站模拟 UP 池
    { id: 'jinhsi', name: '今汐', rarity: 5, element: '衍射', weapon: '长刃', homeland: '瑝珑', line: '令尹执灯而行，今州万家同明。' },
    { id: 'zhezhi', name: '折枝', rarity: 5, element: '冷凝', weapon: '音感仪', homeland: '瑝珑', line: '笔落山河成卷，墨色自有生机。' },
    { id: 'changli', name: '长离', rarity: 5, element: '热熔', weapon: '迅刀', homeland: '瑝珑', line: '一子落定全局，火光照见先机。' },
    { id: 'yinlin', name: '吟霖', rarity: 5, element: '导电', weapon: '音感仪', homeland: '瑝珑', line: '丝线牵动雷光，真相不会久藏。' },
    { id: 'camellya', name: '椿', rarity: 5, element: '湮灭', weapon: '迅刀', line: '椿花开到最盛，不问明日如何。' },
    { id: 'roccia', name: '洛可可', rarity: 5, element: '湮灭', weapon: '臂铠', homeland: '黎那汐塔', line: '幕布还没拉开，笑声已经到场。' },
    { id: 'phoebe', name: '菲比', rarity: 5, element: '衍射', weapon: '音感仪', homeland: '黎那汐塔', line: '祷声轻如潮汐，心事因此安定。' },
    { id: 'zani', name: '赞妮', rarity: 5, element: '衍射', weapon: '臂铠', homeland: '黎那汐塔', line: '准点下班的信条，今日也要守住。' },
    { id: 'cartethyia', name: '卡提希娅', rarity: 5, element: '气动', weapon: '迅刀', homeland: '黎那汐塔', line: '风起剑鸣之时，潮声为她让路。' },
    { id: 'brant', name: '布兰特', rarity: 5, element: '热熔', weapon: '迅刀', homeland: '黎那汐塔', line: '扬帆与登台都是好戏，火焰为他开场。' },
    { id: 'lupa', name: '露帕', rarity: 5, element: '热熔', weapon: '长刃', homeland: '黎那汐塔', line: '狼烟一起，看台上已满是欢呼。' },
    { id: 'augusta', name: '奥古斯塔', rarity: 5, element: '导电', weapon: '长刃', homeland: '黎那汐塔', line: '以雷霆为冠，她的步伐便是号令。' },
    // 五星：本站模拟常驻池（相里要沿用原版位置，见 AGENTS.md 关键契约 1）
    { id: 'verina', name: '维里奈', rarity: 5, element: '衍射', weapon: '音感仪', line: '草木低语，她总能听懂答案。' },
    { id: 'encore', name: '安可', rarity: 5, element: '热熔', weapon: '音感仪', line: '羊羊又走远了，跟上去就有惊喜。' },
    { id: 'lingyang', name: '凌阳', rarity: 5, element: '冷凝', weapon: '臂铠', homeland: '瑝珑', line: '狮鼓一响，冰雪也添了喜气。' },
    { id: 'jianxin', name: '鉴心', rarity: 5, element: '气动', weapon: '臂铠', homeland: '瑝珑', line: '气沉丹田，心静则诸事顺遂。' },
    { id: 'calcharo', name: '卡卡罗', rarity: 5, element: '导电', weapon: '长刃', line: '接下的委托，雷声必定送达。' },
    { id: 'xiangli-yao', name: '相里要', rarity: 5, element: '导电', weapon: '臂铠', homeland: '瑝珑', line: '推演千遍不厌，机关终有解法。' },
    // 四星
    { id: 'chixia', name: '炽霞', rarity: 4, element: '热熔', weapon: '佩枪', homeland: '瑝珑', line: '巡街的火花，今日也照常热闹。' },
    { id: 'yangyang', name: '秧秧', rarity: 4, element: '气动', weapon: '迅刀', homeland: '瑝珑', line: '听一阵好风，烦恼随之散去。' },
    { id: 'taoqi', name: '桃祈', rarity: 4, element: '湮灭', weapon: '长刃', homeland: '瑝珑', line: '盾立身前，今日也能安心偷闲。' },
    { id: 'baizhi', name: '白芷', rarity: 4, element: '冷凝', weapon: '音感仪', homeland: '瑝珑', line: '记录详尽，凡事都能从容应对。' },
    { id: 'mortefi', name: '莫特斐', rarity: 4, element: '热熔', weapon: '佩枪', homeland: '瑝珑', line: '反复校准之后，偏差终将归零。' },
    { id: 'aalto', name: '秋水', rarity: 4, element: '气动', weapon: '佩枪', line: '雾里传来的消息，总比风快一步。' },
    { id: 'sanhua', name: '散华', rarity: 4, element: '冷凝', weapon: '迅刀', homeland: '瑝珑', line: '霜刃出鞘，护在身侧寸步不离。' },
    { id: 'danjin', name: '丹瑾', rarity: 4, element: '湮灭', weapon: '迅刀', homeland: '瑝珑', line: '以身为刃，锋芒自有代价。' },
    { id: 'yuanwu', name: '渊武', rarity: 4, element: '导电', weapon: '臂铠', homeland: '瑝珑', line: '拳馆的门开着，雷拳稳如磐石。' },
    { id: 'lumi', name: '灯灯', rarity: 4, element: '导电', weapon: '长刃', homeland: '瑝珑', line: '灯火一路相随，使命必达。' },
    { id: 'youhu', name: '釉瑚', rarity: 4, element: '冷凝', weapon: '臂铠', homeland: '瑝珑', line: '打开匣子之前，好运还在里面。' },
    // 五星：未收录于本站模拟卡池，可选为本命，也会成为命定共鸣者，但不会出现在七十连中
    { id: 'jiyan', name: '忌炎', rarity: 5, element: '气动', weapon: '长刃', homeland: '瑝珑', line: '将军按刀不语，风自身后而起。' },
    { id: 'shorekeeper', name: '守岸人', rarity: 5, element: '衍射', weapon: '音感仪', line: '她立在潮汐之间，替你记住来路。' },
    { id: 'carlotta', name: '珂莱塔', rarity: 5, element: '冷凝', weapon: '佩枪', homeland: '黎那汐塔', line: '枪声落处，冰花次第绽开。' },
    { id: 'cantarella', name: '坎特蕾拉', rarity: 5, element: '湮灭', weapon: '音感仪', homeland: '黎那汐塔', line: '梦潮轻摇，灯下夜色温柔。' },
    { id: 'ciaccona', name: '夏空', rarity: 5, element: '气动', weapon: '佩枪', homeland: '黎那汐塔', line: '起调之后，风替她唱完下半句。' },
    { id: 'phrolova', name: '弗洛洛', rarity: 5, element: '湮灭', weapon: '音感仪', homeland: '黎那汐塔', line: '一曲终了，暗处仍有回声。' },
];

const byId = new Map(resonators.map(item => [item.id, item]));
const byName = new Map(resonators.map(item => [item.name, item]));

export function resonatorById(id: string): Resonator | undefined {
    return byId.get(id);
}

export function resonatorByName(name: string): Resonator | undefined {
    return byName.get(name);
}

/** 是否收录在本站的模拟卡池里，也就是能否在七十连中出现。 */
export function inSimulatedPool(resonator: Resonator): boolean {
    return getCharacterImageSlug(resonator.name) === resonator.id;
}
