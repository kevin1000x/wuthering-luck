/**
 * 角色图鉴的封闭枚举。
 * 与 data/schema.json 必须逐项一致，校验脚本会核对两边。
 * 这里的数组顺序只用于对照，不参与运势或抽卡随机。
 */

export const ELEMENTS = [
    '热熔',
    '衍射',
    '气动',
    '冷凝',
    '导电',
    '湮灭',
] as const;
export type WutheringElement = (typeof ELEMENTS)[number];

export const WEAPONS = [
    '迅刀',
    '长刃',
    '佩枪',
    '臂铠',
    '音感仪',
] as const;
export type Weapon = (typeof WEAPONS)[number];

/**
 * 体型按模型档位，不按剧情年龄：
 * 幼女 = 最小号女性，少女 = 青少年女性，成女 = 成年女性，
 * 少男 = 青少年男性，成男 = 成年男性。
 */
export const BODY_TYPES = [
    '幼女',
    '少女',
    '成女',
    '少男',
    '成男',
] as const;
export type BodyType = (typeof BODY_TYPES)[number];

export const GENDERS = ['女', '男'] as const;
export type Gender = (typeof GENDERS)[number];

/** 地区取国家或主要势力所在地，不写到城市。 */
export const REGIONS = [
    '瑝珑',
    '黎那汐塔',
    '黑海岸',
    '新联邦',
] as const;
export type Region = (typeof REGIONS)[number];

export const RARITIES = [4, 5] as const;
export type CatalogRarity = (typeof RARITIES)[number];

/**
 * 卡池归属。图鉴可以是 catalog；可抽取角色必须和 data/banners.json 的名单一致。
 * limited = 限定五星，standard = 常驻五星，four-star = 四星。
 */
export const AVAILABILITIES = ['limited', 'standard', 'four-star', 'catalog'] as const;
export type Availability = (typeof AVAILABILITIES)[number];

/** 图鉴可以收录，但不得写入 data/banners.json。 */
export const NON_PULLABLE_ID_PREFIXES = ['rover'] as const;
export const NON_PULLABLE_NAME_PREFIXES = ['漂泊者'] as const;

export const CHARACTER_FIELDS = [
    'id',
    'name',
    'nameEn',
    'element',
    'weapon',
    'rarity',
    'bodyType',
    'gender',
    'region',
    'releaseVersion',
    'availability',
] as const;

export const BANNER_FIELDS = [
    'limitedFiveStars',
    'standardFiveStars',
    'fourStars',
] as const;

export type BannerField = (typeof BANNER_FIELDS)[number];

export interface CharacterProfile {
    id: string;
    name: string;
    nameEn: string;
    element: WutheringElement;
    weapon: Weapon;
    rarity: CatalogRarity;
    bodyType: BodyType;
    gender: Gender;
    region: Region;
    releaseVersion: string;
    availability: Availability;
}

export interface ValidatedCharacterData {
    characters: readonly CharacterProfile[];
    limitedFiveStarNames: readonly string[];
    standardFiveStarNames: readonly string[];
    fourStarNames: readonly string[];
    slugByName: Readonly<Record<string, string>>;
}

export interface CharacterDataReport {
    errors: readonly string[];
    warnings: readonly string[];
    data: ValidatedCharacterData | null;
}

export interface CharacterDataInput {
    schema: unknown;
    versions: unknown;
    characters: unknown;
    images: unknown;
    banners: unknown;
    /** 抽卡页面用的 id → 中文名。不传则跳过这份对照。 */
    names?: unknown;
    /** 不传则跳过立绘文件检查（浏览器包没有目录列表）。 */
    portraitFiles?: readonly string[];
}
