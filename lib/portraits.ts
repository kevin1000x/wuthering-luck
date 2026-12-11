import { getCharacterImageSlug } from './dailyLuck';

interface Portrait {
    file: string;
    source: string;
    license: string;
}

// 仅登记已确认可用于本站的本地文件。没有授权图时直接显示文字印，不请求占位 URL。
const portraits: Partial<Record<string, Portrait>> = {};

export function portraitPath(name: string): string | undefined {
    const slug = getCharacterImageSlug(name);
    const portrait = slug && portraits[slug];
    return portrait ? `/characters/${portrait.file}` : undefined;
}
