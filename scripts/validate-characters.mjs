import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { validateCharacterData } from '../lib/characterRules.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

function readJson(relativePath, errors) {
    let text;
    try {
        text = readFileSync(join(root, relativePath), 'utf8');
    } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        errors.push(`无法读取 ${relativePath}：${message}`);
        return null;
    }
    try {
        return JSON.parse(text);
    } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        errors.push(`${relativePath} 不是合法 JSON：${message}`);
        return null;
    }
}

function extractConstLiterals(source, name) {
    const pattern = /export const ([A-Z][A-Z0-9_]*) = \[([\s\S]*?)\] as const;/g;
    for (const match of source.matchAll(pattern)) {
        if (match[1] !== name) continue;
        const body = match[2];
        const strings = [...body.matchAll(/'([^']*)'/g)].map((item) => item[1]);
        if (strings.length > 0) return strings;
        return [...body.matchAll(/(?<![\w.])(\d+)(?![\w.])/g)].map((item) => Number(item[1]));
    }
    return null;
}

function sameList(left, right) {
    if (!Array.isArray(left) || !Array.isArray(right) || left.length !== right.length) return false;
    return left.every((item, index) => item === right[index]);
}

const parseErrors = [];
const schema = readJson('data/schema.json', parseErrors);
const versions = readJson('data/versions.json', parseErrors);
const characters = readJson('data/characters.json', parseErrors);
const images = readJson('data/characterImages.json', parseErrors);
const banners = readJson('data/banners.json', parseErrors);
const names = readJson('data/characterNames.json', parseErrors);

const portraitDir = join(root, 'public', 'characters');
let portraitFiles = [];
try {
    portraitFiles = readdirSync(portraitDir);
} catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    parseErrors.push(`无法读取 public/characters：${message}`);
}

let typeSource = '';
try {
    typeSource = readFileSync(join(root, 'lib', 'characterTypes.ts'), 'utf8');
} catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    parseErrors.push(`无法读取 lib/characterTypes.ts：${message}`);
}
const syncPairs = [
    ['ELEMENTS', 'elements'],
    ['WEAPONS', 'weapons'],
    ['BODY_TYPES', 'bodyTypes'],
    ['GENDERS', 'genders'],
    ['REGIONS', 'regions'],
    ['RARITIES', 'rarities'],
    ['AVAILABILITIES', 'availabilities'],
    ['NON_PULLABLE_ID_PREFIXES', 'nonPullableIdPrefixes'],
    ['NON_PULLABLE_NAME_PREFIXES', 'nonPullableNamePrefixes'],
    ['CHARACTER_FIELDS', 'characterFields'],
    ['BANNER_FIELDS', 'bannerFields'],
];

if (schema) {
    for (const [constName, schemaKey] of syncPairs) {
        const literals = extractConstLiterals(typeSource, constName);
        if (!literals) {
            parseErrors.push(`lib/characterTypes.ts 中找不到 ${constName} 常量`);
            continue;
        }
        if (!sameList(literals, schema[schemaKey])) {
            parseErrors.push(`data/schema.json 的 ${schemaKey} 与 lib/characterTypes.ts 的 ${constName} 不一致`);
        }
    }
}

const report = validateCharacterData({
    schema,
    versions,
    characters,
    images,
    banners,
    names,
    portraitFiles,
});

const errors = [...parseErrors, ...report.errors];
if (errors.length > 0) {
    const lines = ['角色数据校验失败：', ...errors.map((error) => `- ${error}`)];
    process.stderr.write(`${lines.join('\n')}\n`);
    process.exit(1);
}

const data = report.data;
const summary = data
    ? `角色数据校验通过：图鉴 ${data.characters.length}，限定五星 ${data.limitedFiveStarNames.length}，常驻五星 ${data.standardFiveStarNames.length}，四星 ${data.fourStarNames.length}。`
    : '角色数据校验通过。';
const warningText = report.warnings.length > 0
    ? `\n${report.warnings.map((warning) => `- ${warning}`).join('\n')}`
    : '';
process.stdout.write(`${summary}${warningText}\n`);
