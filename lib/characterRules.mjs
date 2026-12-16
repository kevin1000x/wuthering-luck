/**
 * 角色 JSON 的引用完整性校验。
 * 只接受已经 JSON.parse 过的数据，不读文件、不执行字符串。
 * 图鉴收录不等于可抽取：可抽取名单只看 banners。
 */

const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const VERSION_PATTERN = /^\d+\.\d+$/;
const KNOWN_BANNERS = {
    limitedFiveStars: 5,
    standardFiveStars: 5,
    fourStars: 4,
};
const ALLOWED_PORTRAIT_FILES = new Set(['README.txt']);

const SCHEMA_FIELDS = [
    'elements',
    'weapons',
    'bodyTypes',
    'genders',
    'regions',
    'rarities',
    'availabilities',
    'nonPullableIdPrefixes',
    'nonPullableNamePrefixes',
    'characterFields',
    'bannerFields',
];

/** 图鉴上的归属必须和 banners.json 的名单一致。catalog 不能进卡池。 */
const BANNER_BY_AVAILABILITY = {
    limited: 'limitedFiveStars',
    standard: 'standardFiveStars',
    'four-star': 'fourStars',
    catalog: null,
};

function isRecord(value) {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function exactKeys(value, keys) {
    if (!isRecord(value)) return false;
    const actual = Object.keys(value);
    if (actual.length !== keys.length) return false;
    const present = new Set(actual);
    return keys.every((key) => present.has(key));
}

function slugFromEnglishName(nameEn) {
    return nameEn.trim().toLowerCase().replace(/\s+/g, '-');
}

function isNonPullable(id, name, schema) {
    const idLower = id.toLowerCase();
    const idHit = schema.nonPullableIdPrefixes.some((prefix) => {
        const normalized = String(prefix).toLowerCase();
        return idLower === normalized || idLower.startsWith(`${normalized}-`);
    });
    if (idHit) return true;
    return schema.nonPullableNamePrefixes.some((prefix) => name.startsWith(prefix));
}

function pushUnique(errors, seen, value, label) {
    if (seen.has(value)) {
        errors.push(`${label}重复：${value}`);
        return false;
    }
    seen.add(value);
    return true;
}

function readStringList(value, label, errors) {
    if (!Array.isArray(value) || value.length === 0 || value.some((item) => typeof item !== 'string' || item === '')) {
        errors.push(`${label}必须是非空字符串数组`);
        return [];
    }
    return value;
}

/**
 * @param {{
 *   schema: unknown,
 *   versions: unknown,
 *   characters: unknown,
 *   images: unknown,
 *   banners: unknown,
 *   names?: unknown,
 *   portraitFiles?: readonly string[],
 * }} input
 */
export function validateCharacterData(input) {
    const errors = [];
    const warnings = [];

    const schema = readSchema(input.schema, errors);
    const versionIds = readVersions(input.versions, errors);
    const characters = readCharacters(input.characters, schema, versionIds, errors);
    const images = readImages(input.images, errors);
    const banners = readBanners(input.banners, schema, errors);

    if (!schema || characters.length === 0 || !images || !banners) {
        return { errors, warnings, data: null };
    }

    const byId = new Map();
    for (const character of characters) {
        byId.set(character.id, character);
    }

    for (const [id, slug] of Object.entries(images)) {
        const character = byId.get(id);
        if (!character) {
            errors.push(`立绘映射指向不存在的角色 id：${id}`);
            continue;
        }
        const expected = slugFromEnglishName(character.nameEn);
        if (slug !== expected) {
            errors.push(`立绘 slug 与英文名不一致：${character.name}（${character.nameEn}）应为 ${expected}，实际为 ${slug}`);
        }
    }

    const slugOwners = new Map();
    for (const [id, slug] of Object.entries(images)) {
        const previous = slugOwners.get(slug);
        if (previous) {
            errors.push(`立绘 slug 重复：${slug}（${previous} 与 ${id}）`);
        } else {
            slugOwners.set(slug, id);
        }
    }

    /** @type {Record<string, string[]>} */
    const namesByBanner = {
        limitedFiveStars: [],
        standardFiveStars: [],
        fourStars: [],
    };
    const poolOwner = new Map();

    for (const field of schema.bannerFields) {
        const ids = banners[field];
        const expectedRarity = KNOWN_BANNERS[field];
        if (expectedRarity === undefined) {
            errors.push(`卡池字段 ${field} 尚未接入校验与抽卡逻辑`);
            continue;
        }
        if (!Array.isArray(ids) || ids.length === 0) {
            errors.push(`卡池 ${field} 必须是非空数组`);
            continue;
        }
        const seenInPool = new Set();
        for (const id of ids) {
            if (typeof id !== 'string' || !SLUG_PATTERN.test(id)) {
                errors.push(`卡池 ${field} 含有非法角色 id：${String(id)}`);
                continue;
            }
            if (seenInPool.has(id)) {
                errors.push(`卡池 ${field} 重复收录：${id}`);
                continue;
            }
            seenInPool.add(id);
            const character = byId.get(id);
            if (!character) {
                errors.push(`卡池 ${field} 引用了图鉴中不存在的角色：${id}`);
                continue;
            }
            const previousPool = poolOwner.get(id);
            if (previousPool) {
                errors.push(`角色 ${character.name}（${id}）同时出现在 ${previousPool} 与 ${field}`);
            } else {
                poolOwner.set(id, field);
            }
            if (character.rarity !== expectedRarity) {
                errors.push(`角色 ${character.name} 星级为 ${character.rarity}，不能放入 ${field}`);
            }
            if (isNonPullable(character.id, character.name, schema)) {
                errors.push(`不可抽取角色 ${character.name}（${id}）不能进入卡池 ${field}`);
            }
            if (!Object.prototype.hasOwnProperty.call(images, id)) {
                errors.push(`可抽取角色 ${character.name}（${id}）缺少立绘 slug`);
            }
            namesByBanner[field].push(character.name);
        }
    }

    for (const character of characters) {
        if (!schema.availabilitySet.has(character.availability)) continue;
        if (!Object.prototype.hasOwnProperty.call(BANNER_BY_AVAILABILITY, character.availability)) {
            errors.push(`卡池归属 ${character.availability} 尚未接入校验`);
            continue;
        }
        const expected = BANNER_BY_AVAILABILITY[character.availability];
        const actual = poolOwner.get(character.id) ?? null;
        if (expected === null) {
            if (actual) {
                errors.push(`图鉴角色 ${character.name}（${character.id}）标记为不可抽取，不能进入 ${actual}`);
            } else {
                warnings.push(`图鉴角色未进入任何卡池（不可抽取）：${character.name}（${character.id}）`);
            }
            continue;
        }
        if (actual !== expected) {
            errors.push(`角色 ${character.name}（${character.id}）的归属是 ${character.availability}，卡池 ${actual ?? '未入池'} 与之不符`);
        }
    }

    if (input.names != null) {
        checkNames(input.names, characters, errors);
    }

    if (input.portraitFiles) {
        checkPortraits(input.portraitFiles, new Set(Object.values(images)), errors, warnings);
    }

    if (errors.length > 0) {
        return { errors, warnings, data: null };
    }

    /** @type {Record<string, string>} */
    const slugByName = {};
    for (const character of characters) {
        const slug = images[character.id];
        if (slug) slugByName[character.name] = slug;
    }

    return {
        errors,
        warnings,
        data: {
            characters,
            limitedFiveStarNames: namesByBanner.limitedFiveStars,
            standardFiveStarNames: namesByBanner.standardFiveStars,
            fourStarNames: namesByBanner.fourStars,
            slugByName,
        },
    };
}

function readSchema(value, errors) {
    if (!exactKeys(value, SCHEMA_FIELDS)) {
        errors.push('data/schema.json 字段不完整或含未知字段');
        return null;
    }
    const schema = {
        elements: readStringList(value.elements, '属性枚举', errors),
        weapons: readStringList(value.weapons, '武器枚举', errors),
        bodyTypes: readStringList(value.bodyTypes, '体型枚举', errors),
        genders: readStringList(value.genders, '性别枚举', errors),
        regions: readStringList(value.regions, '地区枚举', errors),
        availabilities: readStringList(value.availabilities, '卡池归属枚举', errors),
        nonPullableIdPrefixes: readStringList(value.nonPullableIdPrefixes, '不可抽取 id 前缀', errors),
        nonPullableNamePrefixes: readStringList(value.nonPullableNamePrefixes, '不可抽取名称前缀', errors),
        characterFields: readStringList(value.characterFields, '角色字段', errors),
        bannerFields: readStringList(value.bannerFields, '卡池字段', errors),
        rarities: [],
    };
    if (!Array.isArray(value.rarities) || value.rarities.length === 0 || value.rarities.some((item) => item !== 4 && item !== 5)) {
        errors.push('星级枚举只能包含 4 和 5');
    } else {
        schema.rarities = value.rarities;
    }
    schema.elementSet = new Set(schema.elements);
    schema.weaponSet = new Set(schema.weapons);
    schema.bodyTypeSet = new Set(schema.bodyTypes);
    schema.genderSet = new Set(schema.genders);
    schema.regionSet = new Set(schema.regions);
    schema.raritySet = new Set(schema.rarities);
    schema.availabilitySet = new Set(schema.availabilities);
    for (const [label, list] of [
        ['属性', schema.elements],
        ['武器', schema.weapons],
        ['体型', schema.bodyTypes],
        ['性别', schema.genders],
        ['地区', schema.regions],
        ['卡池归属', schema.availabilities],
        ['角色字段', schema.characterFields],
        ['卡池字段', schema.bannerFields],
    ]) {
        const seen = new Set();
        for (const item of list) {
            if (seen.has(item)) errors.push(`${label}枚举重复：${item}`);
            seen.add(item);
        }
    }
    return schema;
}

function readVersions(value, errors) {
    if (!isRecord(value) || !exactKeys(value, ['versions'])) {
        errors.push('data/versions.json 必须只包含 versions 数组');
        return new Set();
    }
    if (!Array.isArray(value.versions)) {
        errors.push('data/versions.json 的 versions 必须是数组');
        return new Set();
    }
    const ids = new Set();
    for (const version of value.versions) {
        if (typeof version !== 'string' || !VERSION_PATTERN.test(version)) {
            errors.push(`实装版本号非法：${String(version)}`);
            continue;
        }
        if (ids.has(version)) errors.push(`实装版本号重复：${version}`);
        ids.add(version);
    }
    return ids;
}

function readCharacters(value, schema, versionIds, errors) {
    if (!schema) return [];
    if (!isRecord(value) || !exactKeys(value, ['characters']) || !Array.isArray(value.characters)) {
        errors.push('data/characters.json 必须只包含 characters 数组');
        return [];
    }
    if (value.characters.length === 0) {
        errors.push('角色图鉴为空');
        return [];
    }
    const characters = [];
    const ids = new Set();
    const names = new Set();
    const englishNames = new Set();
    for (const entry of value.characters) {
        if (!isRecord(entry) || !exactKeys(entry, schema.characterFields)) {
            errors.push('角色条目字段不完整或含未知字段');
            continue;
        }
        const id = entry.id;
        const name = entry.name;
        const nameEn = entry.nameEn;
        if (typeof id !== 'string' || !SLUG_PATTERN.test(id)) {
            errors.push(`角色 id 必须是小写 slug：${String(id)}`);
            continue;
        }
        if (typeof name !== 'string' || name.trim() !== name || name === '' || /[\u0000-\u001F<>]/.test(name)) {
            errors.push(`角色中文名非法：${String(name)}`);
            continue;
        }
        if (typeof nameEn !== 'string' || nameEn.trim() === '' || !SLUG_PATTERN.test(slugFromEnglishName(nameEn))) {
            errors.push(`角色英文名无法变成安全 slug：${String(nameEn)}`);
            continue;
        }
        pushUnique(errors, ids, id, '角色 id');
        pushUnique(errors, names, name, '角色中文名');
        pushUnique(errors, englishNames, nameEn, '角色英文名');
        if (!schema.elementSet.has(entry.element)) {
            errors.push(`角色 ${name} 的属性不在枚举中：${String(entry.element)}`);
        }
        if (!schema.weaponSet.has(entry.weapon)) {
            errors.push(`角色 ${name} 的武器不在枚举中：${String(entry.weapon)}`);
        }
        if (!schema.bodyTypeSet.has(entry.bodyType)) {
            errors.push(`角色 ${name} 的体型不在枚举中：${String(entry.bodyType)}`);
        }
        if (!schema.genderSet.has(entry.gender)) {
            errors.push(`角色 ${name} 的性别不在枚举中：${String(entry.gender)}`);
        }
        if (!schema.regionSet.has(entry.region)) {
            errors.push(`角色 ${name} 的地区不在枚举中：${String(entry.region)}`);
        }
        if (!schema.raritySet.has(entry.rarity)) {
            errors.push(`角色 ${name} 的星级不在枚举中：${String(entry.rarity)}`);
        }
        if (!schema.availabilitySet.has(entry.availability)) {
            errors.push(`角色 ${name} 的卡池归属不在枚举中：${String(entry.availability)}`);
        } else if ((entry.availability === 'limited' || entry.availability === 'standard') && entry.rarity !== 5) {
            errors.push(`角色 ${name} 标为五星池，星级却是 ${String(entry.rarity)}`);
        } else if (entry.availability === 'four-star' && entry.rarity !== 4) {
            errors.push(`角色 ${name} 标为四星，星级却是 ${String(entry.rarity)}`);
        }
        if (typeof entry.releaseVersion !== 'string' || !versionIds.has(entry.releaseVersion)) {
            errors.push(`角色 ${name} 的实装版本未在 data/versions.json 登记：${String(entry.releaseVersion)}`);
        }
        characters.push(entry);
    }
    return characters;
}

function checkNames(value, characters, errors) {
    if (!isRecord(value) || !exactKeys(value, ['names']) || !isRecord(value.names)) {
        errors.push('data/characterNames.json 必须只包含 names 对象');
        return;
    }
    const listed = value.names;
    const known = new Set();
    for (const character of characters) {
        known.add(character.id);
        if (listed[character.id] !== character.name) {
            errors.push(`抽卡名单中的中文名与图鉴不一致：${character.id} 应为 ${character.name}，实际为 ${String(listed[character.id])}`);
        }
    }
    for (const id of Object.keys(listed)) {
        if (!known.has(id)) errors.push(`抽卡名单包含图鉴中不存在的角色：${id}`);
    }
}

function readImages(value, errors) {
    if (!isRecord(value) || !exactKeys(value, ['images']) || !isRecord(value.images)) {
        errors.push('data/characterImages.json 必须只包含 images 对象');
        return null;
    }
    for (const [id, slug] of Object.entries(value.images)) {
        if (!SLUG_PATTERN.test(id) || typeof slug !== 'string' || !SLUG_PATTERN.test(slug)) {
            errors.push(`立绘映射非法：${id} → ${String(slug)}`);
        }
    }
    return value.images;
}

function readBanners(value, schema, errors) {
    if (!schema) return null;
    if (!isRecord(value) || !exactKeys(value, schema.bannerFields)) {
        errors.push('data/banners.json 的卡池字段与 schema 不一致');
        return null;
    }
    return value;
}

function checkPortraits(fileNames, slugs, errors, warnings) {
    const present = new Set();
    for (const fileName of fileNames) {
        if (ALLOWED_PORTRAIT_FILES.has(fileName)) continue;
        if (!fileName.endsWith('.png')) {
            errors.push(`public/characters/ 出现非 PNG 立绘或多余文件：${fileName}`);
            continue;
        }
        const stem = fileName.slice(0, -'.png'.length);
        if (!slugs.has(stem)) {
            errors.push(`立绘文件没有对应的 slug 映射：${fileName}`);
            continue;
        }
        present.add(stem);
    }
    const missing = [...slugs].filter((slug) => !present.has(slug));
    if (missing.length > 0) {
        warnings.push(`缺少 ${missing.length} 张立绘 PNG，界面会使用稀有度渐变：${missing.join('、')}`);
    }
}
