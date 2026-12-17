/**
 * 独立成对选择的岭回归最大后验。
 * 每个对比是一条独立的逻辑回归观测，特征是两边角色标签的差值。
 * 高斯先验的精度就是岭惩罚。最大后验与「带 L2 的逻辑回归」是同一件事。
 * 下一题用拉普拉斯近似下的期望信息增益，不调用 Math.random，也不碰运势随机流。
 */

import { CHARACTERS } from '@/lib/characterCatalog';
import {
    BODY_TYPES,
    ELEMENTS,
    GENDERS,
    REGIONS,
    WEAPONS,
    type CharacterProfile,
} from '@/lib/characterTypes';

export const RIDGE_LAMBDA = 4;
export const FAVORITE_BUMP = 0.9;
export const CATALOG_PULL = 0.15;
export const TAG_AFFINITY_MIN = 0.35;

export type TagKind = 'element' | 'weapon' | 'bodyType' | 'region' | 'gender' | 'rarity';

export const AFFINITY_KINDS: readonly TagKind[] = [
    'element',
    'weapon',
    'bodyType',
    'region',
    'gender',
    'rarity',
];

export interface TraitAffinity {
    kind: TagKind;
    value: string;
    affinity: number;
}

export interface PreferenceTag {
    kind: TagKind;
    value: string;
    /** 该标签的岭回归系数。不是置信度，也不是百分比。 */
    affinity: number;
}

export interface ChoiceConsistency {
    agreed: number;
    total: number;
}

export interface PreferenceFit {
    affinities: readonly TraitAffinity[];
    tags: readonly PreferenceTag[];
    consistency: ChoiceConsistency;
}

export interface ChoiceObservation {
    leftId: string;
    rightId: string;
    chosenId: string;
}

interface FeatureAxis {
    kind: TagKind;
    value: string;
}

const GH_NODES = [0, 0.958572464613819, -0.958572464613819, 2.020182870456086, -2.020182870456086];
const GH_WEIGHTS = [0.945308720482942, 0.393619323152241, 0.393619323152241, 0.019953242059046, 0.019953242059046];
const GH_NORM = Math.sqrt(Math.PI);

function valuesFor(kind: TagKind): readonly string[] {
    switch (kind) {
        case 'element':
            return ELEMENTS;
        case 'weapon':
            return WEAPONS;
        case 'bodyType':
            return BODY_TYPES;
        case 'region':
            return REGIONS;
        case 'gender':
            return GENDERS;
        case 'rarity':
            return ['4星', '5星'];
        default: {
            const exhaustive: never = kind;
            return exhaustive;
        }
    }
}

const FEATURES: readonly FeatureAxis[] = AFFINITY_KINDS.flatMap((kind) => (
    valuesFor(kind).map((value) => ({ kind, value }))
));

export function traitValue(character: CharacterProfile, kind: TagKind): string {
    switch (kind) {
        case 'element':
            return character.element;
        case 'weapon':
            return character.weapon;
        case 'bodyType':
            return character.bodyType;
        case 'region':
            return character.region;
        case 'gender':
            return character.gender;
        case 'rarity':
            return character.rarity === 5 ? '5星' : '4星';
        default: {
            const exhaustive: never = kind;
            return exhaustive;
        }
    }
}

function featureVector(character: CharacterProfile): number[] {
    return FEATURES.map((feature) => (traitValue(character, feature.kind) === feature.value ? 1 : 0));
}

const VECTOR_BY_ID = new Map(CHARACTERS.map((character) => [character.id, featureVector(character)]));

const CATALOG_COUNTS = FEATURES.map((feature) => (
    CHARACTERS.reduce((sum, character) => (
        traitValue(character, feature.kind) === feature.value ? sum + 1 : sum
    ), 0)
));

function dot(left: readonly number[], right: readonly number[]): number {
    let sum = 0;
    for (let i = 0; i < left.length; i += 1) sum += left[i] * right[i];
    return sum;
}

function sigmoid(value: number): number {
    if (value >= 0) return 1 / (1 + Math.exp(-value));
    const exp = Math.exp(value);
    return exp / (1 + exp);
}

function bernoulliEntropy(probability: number): number {
    const p = Math.min(1 - 1e-12, Math.max(1e-12, probability));
    return -p * Math.log(p) - (1 - p) * Math.log(1 - p);
}

function solve(matrix: readonly (readonly number[])[], vector: readonly number[]): number[] {
    const size = vector.length;
    const rows = matrix.map((row, index) => [...row, vector[index]]);
    for (let col = 0; col < size; col += 1) {
        let pivot = col;
        for (let row = col + 1; row < size; row += 1) {
            if (Math.abs(rows[row][col]) > Math.abs(rows[pivot][col])) pivot = row;
        }
        if (pivot !== col) {
            const swap = rows[col];
            rows[col] = rows[pivot];
            rows[pivot] = swap;
        }
        const diag = rows[col][col];
        const scale = Math.abs(diag) < 1e-10 ? (diag >= 0 ? 1e-10 : -1e-10) : diag;
        for (let colIndex = col; colIndex <= size; colIndex += 1) rows[col][colIndex] /= scale;
        for (let row = 0; row < size; row += 1) {
            if (row === col) continue;
            const factor = rows[row][col];
            if (factor === 0) continue;
            for (let colIndex = col; colIndex <= size; colIndex += 1) {
                rows[row][colIndex] -= factor * rows[col][colIndex];
            }
        }
    }
    return rows.map((row) => row[size]);
}

function invert(matrix: readonly (readonly number[])[]): number[][] {
    const size = matrix.length;
    const columns = Array.from({ length: size }, (_, index) => {
        const basis = new Array<number>(size).fill(0);
        basis[index] = 1;
        return solve(matrix, basis);
    });
    return Array.from({ length: size }, (_, row) => columns.map((column) => column[row]));
}

function priorVector(favoriteIds: readonly string[]): number[] {
    const counts = new Array<number>(FEATURES.length).fill(0);
    for (const id of favoriteIds) {
        const vector = VECTOR_BY_ID.get(id);
        if (!vector) continue;
        for (let i = 0; i < vector.length; i += 1) counts[i] += vector[i];
    }
    const catalogSize = Math.max(1, CHARACTERS.length);
    return FEATURES.map((_, index) => (
        Math.max(0, counts[index] - 1) * FAVORITE_BUMP - CATALOG_PULL * (CATALOG_COUNTS[index] / catalogSize)
    ));
}

function difference(chosenId: string, otherId: string): number[] | null {
    const chosen = VECTOR_BY_ID.get(chosenId);
    const other = VECTOR_BY_ID.get(otherId);
    if (!chosen || !other) return null;
    const delta = chosen.map((value, index) => value - other[index]);
    if (delta.every((value) => value === 0)) return null;
    return delta;
}

function observationRows(comparisons: readonly ChoiceObservation[]): number[][] {
    const rows: number[][] = [];
    for (const comparison of comparisons) {
        if (comparison.chosenId !== comparison.leftId && comparison.chosenId !== comparison.rightId) continue;
        const otherId = comparison.chosenId === comparison.leftId ? comparison.rightId : comparison.leftId;
        const delta = difference(comparison.chosenId, otherId);
        if (delta) rows.push(delta);
    }
    return rows;
}

interface Posterior {
    beta: number[];
    information: number[][];
}

function fitPosterior(favoriteIds: readonly string[], comparisons: readonly ChoiceObservation[]): Posterior {
    const mean = priorVector(favoriteIds);
    const beta = mean.slice();
    const size = beta.length;
    let information = Array.from({ length: size }, (_, row) => {
        const line = new Array<number>(size).fill(0);
        line[row] = RIDGE_LAMBDA;
        return line;
    });
    const rows = observationRows(comparisons);
    for (let iteration = 0; iteration < 16; iteration += 1) {
        const gradient = beta.map((value, index) => -RIDGE_LAMBDA * (value - mean[index]));
        information = Array.from({ length: size }, (_, row) => {
            const line = new Array<number>(size).fill(0);
            line[row] = RIDGE_LAMBDA;
            return line;
        });
        for (const row of rows) {
            const probability = sigmoid(dot(row, beta));
            const weight = probability * (1 - probability);
            const residual = 1 - probability;
            for (let i = 0; i < size; i += 1) {
                if (row[i] === 0) continue;
                gradient[i] += residual * row[i];
                for (let j = 0; j < size; j += 1) {
                    if (row[j] === 0) continue;
                    information[i][j] += weight * row[i] * row[j];
                }
            }
        }
        const step = solve(information, gradient);
        if (step.some((value) => !Number.isFinite(value))) break;
        let largest = 0;
        for (let i = 0; i < size; i += 1) {
            beta[i] += step[i];
            largest = Math.max(largest, Math.abs(step[i]));
        }
        if (largest < 1e-9) break;
    }
    return { beta, information };
}

function affinitiesFrom(beta: readonly number[]): TraitAffinity[] {
    return FEATURES.map((feature, index) => ({
        kind: feature.kind,
        value: feature.value,
        affinity: beta[index] ?? 0,
    }));
}

function tagsFrom(affinities: readonly TraitAffinity[]): PreferenceTag[] {
    const tags: PreferenceTag[] = [];
    for (const kind of AFFINITY_KINDS) {
        const group = affinities.filter((item) => item.kind === kind);
        let best: TraitAffinity | null = null;
        let tied = false;
        for (const item of group) {
            if (!best || item.affinity > best.affinity + 1e-9) {
                best = item;
                tied = false;
            } else if (Math.abs(item.affinity - best.affinity) <= 1e-9) {
                tied = true;
            }
        }
        if (!tied && best && best.affinity >= TAG_AFFINITY_MIN) {
            tags.push({ kind, value: best.value, affinity: best.affinity });
        }
    }
    return tags;
}

function leaveOneOut(
    favoriteIds: readonly string[],
    comparisons: readonly ChoiceObservation[],
): ChoiceConsistency {
    let agreed = 0;
    comparisons.forEach((comparison, index) => {
        const heldOut = comparisons.filter((_, item) => item !== index);
        const fitted = fitPosterior(favoriteIds, heldOut);
        const otherId = comparison.chosenId === comparison.leftId ? comparison.rightId : comparison.leftId;
        const chosen = VECTOR_BY_ID.get(comparison.chosenId);
        const other = VECTOR_BY_ID.get(otherId);
        if (!chosen || !other) return;
        if (dot(chosen, fitted.beta) > dot(other, fitted.beta) + 1e-9) agreed += 1;
    });
    return { agreed, total: comparisons.length };
}

export function fitPreference(
    favoriteIds: readonly string[],
    comparisons: readonly ChoiceObservation[],
): PreferenceFit {
    const fitted = fitPosterior(favoriteIds, comparisons);
    const affinities = affinitiesFrom(fitted.beta);
    return {
        affinities,
        tags: tagsFrom(affinities),
        consistency: leaveOneOut(favoriteIds, comparisons),
    };
}

export function characterUtility(affinities: readonly TraitAffinity[], character: CharacterProfile): number {
    let sum = 0;
    for (const item of affinities) {
        if (traitValue(character, item.kind) === item.value) sum += item.affinity;
    }
    return sum;
}

function pairKey(leftId: string, rightId: string): string {
    return leftId < rightId ? `${leftId}|${rightId}` : `${rightId}|${leftId}`;
}

function expectedInformationGain(
    beta: readonly number[],
    covariance: readonly (readonly number[])[],
    leftId: string,
    rightId: string,
): number {
    const delta = difference(leftId, rightId);
    if (!delta) return 0;
    const mean = dot(delta, beta);
    let variance = 0;
    for (let i = 0; i < delta.length; i += 1) {
        if (delta[i] === 0) continue;
        let row = 0;
        for (let j = 0; j < delta.length; j += 1) {
            if (delta[j] === 0) continue;
            row += covariance[i][j] * delta[j];
        }
        variance += delta[i] * row;
    }
    variance = Math.max(0, variance);
    const scale = Math.sqrt(1 + (Math.PI * variance) / 8);
    const predictive = sigmoid(mean / scale);
    const sigma = Math.sqrt(variance);
    let expected = 0;
    if (sigma < 1e-8) {
        expected = bernoulliEntropy(sigmoid(mean));
    } else {
        for (let i = 0; i < GH_NODES.length; i += 1) {
            const z = mean + sigma * Math.SQRT2 * GH_NODES[i];
            expected += (GH_WEIGHTS[i] / GH_NORM) * bernoulliEntropy(sigmoid(z));
        }
    }
    return Math.max(0, bernoulliEntropy(predictive) - expected);
}

/**
 * 在还没问过的角色对里，选期望信息增益最大的一组。
 * 同一组本命和同一串回答得到同一组题。平局按 id 字典序打破，没有额外随机数。
 */
export function selectNextPair(
    favoriteIds: readonly string[],
    comparisons: readonly ChoiceObservation[],
): [string, string] | null {
    if (CHARACTERS.length < 2) return null;
    const asked = new Set(comparisons.map((comparison) => pairKey(comparison.leftId, comparison.rightId)));
    const fitted = fitPosterior(favoriteIds, comparisons);
    const covariance = invert(fitted.information);
    let bestScore = 0;
    let bestKey = '';
    let best: [string, string] | null = null;
    for (let i = 0; i < CHARACTERS.length; i += 1) {
        for (let j = i + 1; j < CHARACTERS.length; j += 1) {
            const leftId = CHARACTERS[i].id;
            const rightId = CHARACTERS[j].id;
            const key = pairKey(leftId, rightId);
            if (asked.has(key)) continue;
            const score = expectedInformationGain(fitted.beta, covariance, leftId, rightId);
            if (score <= 1e-12) continue;
            const ordered: [string, string] = leftId < rightId ? [leftId, rightId] : [rightId, leftId];
            const better = !best || score > bestScore + 1e-12;
            const tie = Math.abs(score - bestScore) <= 1e-12 && key < bestKey;
            if (better || tie) {
                bestScore = score;
                bestKey = key;
                best = ordered;
            }
        }
    }
    return best;
}
