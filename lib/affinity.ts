import { directionPhases, hourPhases, sceneElements, type FortuneReport, type Phase, type SceneId } from './contract';

export type AffinityEntry = Pick<FortuneReport, 'direction' | 'hour' | 'affinity' | 'affinityLabel'> & {
    factors: FortuneReport['explanation']['factors'];
};

// 相生环的顺序与 V2 的本命、日干映射一致。档次顺序对应各地签库中连续的三组签。
export const phases: readonly Phase[] = ['木', '火', '土', '金', '水'];
export const affinityLabels = ['天时地利', '顺势而行', '静候潮生'] as const;

/** 目标为「我」。来源相对目标沿相生环距离 0–4，依次为同、我生、我克、克我、生我。 */
export function relation(source: Phase, target: Phase): number {
    const distance = (phases.indexOf(source) - phases.indexOf(target) + phases.length) % phases.length;
    return [1, 0, -1, -2, 2][distance];
}

/** 下标为方位 × 12 + 时辰。自动摇签与推荐并列时都依赖这个顺序。 */
export function affinityTable(phase: Phase, stem: Phase, scene: SceneId): AffinityEntry[] {
    const place = sceneElements[scene];
    const byDirection = directionPhases.map(d => ({
        person: relation(d, phase), scene: relation(d, place),
    }));
    const byHour = hourPhases.map(h => ({
        person: relation(h, phase), scene: relation(h, place), stem: relation(h, stem),
    }));
    return byDirection.flatMap((d, direction) => byHour.map((h, hour) => {
        const factors: AffinityEntry['factors'] = [d.person, h.person, d.scene, h.scene, h.stem];
        const affinity = factors.reduce((sum, value) => sum + value, 0);
        const affinityLabel = affinityLabels[affinity >= 4 ? 0 : affinity >= 0 ? 1 : 2];
        return { direction, hour, affinity, factors, affinityLabel };
    }));
}
