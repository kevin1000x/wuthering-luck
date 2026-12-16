import charactersJson from '@/data/characters.json' with { type: 'json' };
import type { CharacterProfile } from '@/lib/characterTypes';

export {
    FOUR_STAR_NAMES,
    LIMITED_FIVE_STAR_NAMES,
    STANDARD_FIVE_STAR_NAMES,
    getCharacterImageSlug,
} from '@/lib/gachaRoster';

/**
 * 图鉴全文，含属性、武器、体型等标签。
 * 抽卡模拟不引用本数组；需要标签时再读这里或 data/characters.json。
 * 字段形状由 npm run validate:characters 把关，这里只做类型收窄。
 */
export const CHARACTERS: readonly CharacterProfile[] = charactersJson.characters as readonly CharacterProfile[];
