/**
 * 抽卡页面用的点名表和立绘 slug。
 * 只读三份小文件，不加载图鉴标签、版本表或完整校验器。
 * 名单顺序来自 data/banners.json，不要在这里排序。
 */

import bannersJson from '@/data/banners.json' with { type: 'json' };
import imagesJson from '@/data/characterImages.json' with { type: 'json' };
import namesJson from '@/data/characterNames.json' with { type: 'json' };

const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

function stringRecord(value: object): Record<string, string> {
    const record: Record<string, string> = {};
    for (const [key, item] of Object.entries(value)) {
        if (typeof item === 'string') record[key] = item;
    }
    return record;
}

const namesById = stringRecord(namesJson.names);
const slugsById = stringRecord(imagesJson.images);

function rosterNames(ids: readonly string[]): readonly string[] {
    return ids.map((id) => {
        const name = namesById[id];
        if (name === undefined) {
            throw new Error(`抽卡名单缺少角色名：${id}`);
        }
        return name;
    });
}

export const LIMITED_FIVE_STAR_NAMES: readonly string[] = rosterNames(bannersJson.limitedFiveStars);
export const STANDARD_FIVE_STAR_NAMES: readonly string[] = rosterNames(bannersJson.standardFiveStars);
export const FOUR_STAR_NAMES: readonly string[] = rosterNames(bannersJson.fourStars);

const slugByName: Record<string, string> = {};
for (const [id, name] of Object.entries(namesById)) {
    const slug = slugsById[id];
    if (slug !== undefined) slugByName[name] = slug;
}

/** 角色中文名 → public/characters/{slug}.png。未知名字返回 undefined。 */
export function getCharacterImageSlug(name: string): string | undefined {
    const slug = slugByName[name];
    if (slug === undefined) return undefined;
    if (!SLUG_PATTERN.test(slug)) {
        throw new Error(`立绘 slug 不安全：${slug}`);
    }
    return slug;
}
