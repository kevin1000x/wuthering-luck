import charactersJson from '@/data/characters.json' with { type: 'json' };
import type { CharacterProfile } from '@/lib/characterTypes';
import {
    FOUR_STAR_NAMES,
    LIMITED_FIVE_STAR_NAMES,
    STANDARD_FIVE_STAR_NAMES,
    getCharacterImageSlug,
} from '@/lib/gachaRoster';

export {
    FOUR_STAR_NAMES,
    LIMITED_FIVE_STAR_NAMES,
    STANDARD_FIVE_STAR_NAMES,
    getCharacterImageSlug,
};

/**
 * 图鉴全文，含属性、武器、体型等标签。
 * 抽卡模拟不引用本数组；需要标签时再读这里或 data/characters.json。
 * 字段形状由 npm run validate:characters 把关，这里只做类型收窄，不打包校验器。
 */
export const CHARACTERS: readonly CharacterProfile[] = charactersJson.characters as readonly CharacterProfile[];

const characterById = new Map(CHARACTERS.map((character) => [character.id, character]));

const pullableNames = new Set<string>();
LIMITED_FIVE_STAR_NAMES.forEach((name) => {
    pullableNames.add(name);
});
STANDARD_FIVE_STAR_NAMES.forEach((name) => {
    pullableNames.add(name);
});
FOUR_STAR_NAMES.forEach((name) => {
    pullableNames.add(name);
});

/** 按图鉴 id 取档案。未知 id 返回 undefined，调用方不得直接展示原字符串。 */
export function getCharacterById(id: string): CharacterProfile | undefined {
    return characterById.get(id);
}

/** 名字是否出现在可抽取卡池。图鉴角色不会因为被收藏就进入七十连。 */
export function isPullableCharacterName(name: string): boolean {
    return pullableNames.has(name);
}
