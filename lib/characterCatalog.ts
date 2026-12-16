import bannersJson from '@/data/banners.json' with { type: 'json' };
import charactersJson from '@/data/characters.json' with { type: 'json' };
import imagesJson from '@/data/characterImages.json' with { type: 'json' };
import schemaJson from '@/data/schema.json' with { type: 'json' };
import versionsJson from '@/data/versions.json' with { type: 'json' };
import { validateCharacterData } from '@/lib/characterRules.mjs';
import type { CharacterProfile } from '@/lib/characterTypes';

const report = validateCharacterData({
    schema: schemaJson,
    versions: versionsJson,
    characters: charactersJson,
    images: imagesJson,
    banners: bannersJson,
});

if (!report.data) {
    throw new Error(`角色数据无效：\n${report.errors.join('\n')}`);
}

const catalog = report.data;

/** 图鉴全文。未进入卡池的角色不会被抽卡模拟点名。 */
export const CHARACTERS: readonly CharacterProfile[] = catalog.characters;

/**
 * 以下三个名单的顺序来自 data/banners.json，
 * 是辅助随机流的点名顺序。不要在这里排序。
 */
export const LIMITED_FIVE_STAR_NAMES: readonly string[] = catalog.limitedFiveStarNames;
export const STANDARD_FIVE_STAR_NAMES: readonly string[] = catalog.standardFiveStarNames;
export const FOUR_STAR_NAMES: readonly string[] = catalog.fourStarNames;

const slugByName: Readonly<Record<string, string>> = catalog.slugByName;

/** 角色中文名 → public/characters/{slug}.png。未知名字返回 undefined。 */
export function getCharacterImageSlug(name: string): string | undefined {
    const slug = slugByName[name];
    if (slug === undefined) return undefined;
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
        throw new Error(`立绘 slug 不安全：${slug}`);
    }
    return slug;
}
