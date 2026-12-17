'use client';

import { useEffect, useRef, useState } from 'react';
import { Download, X } from 'lucide-react';
import {
    POSTER_TEMPLATES,
    canvasToBlob,
    posterFilename,
    renderPoster,
    type PosterInput,
    type PosterTemplateId,
} from '@/lib/posters';

interface PreviewState {
    url: string;
    filename: string;
    title: string;
}

interface PosterActionsProps {
    input: PosterInput;
    templateIds?: readonly PosterTemplateId[];
    note?: string;
}

const focusRing = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ww-gold';

function templateTitle(id: PosterTemplateId): string {
    const found = POSTER_TEMPLATES.find((template) => template.id === id);
    return found ? found.title : '海报';
}

export default function PosterActions({ input, templateIds, note }: PosterActionsProps) {
    const templates = POSTER_TEMPLATES.filter((template) => (
        templateIds ? templateIds.includes(template.id) : template.id !== 'friend-compat'
    ));
    const caption = note ?? '海报由 Canvas 按固定版式绘制。每日运势签和本命角色海报在这里。双人海报在好友兼容一节，年度共鸣者报告还没做。';
    const [pending, setPending] = useState<PosterTemplateId | null>(null);
    const [preview, setPreview] = useState<PreviewState | null>(null);
    const [failed, setFailed] = useState(false);
    const dialogRef = useRef<HTMLDialogElement>(null);

    useEffect(() => {
        if (!preview) return undefined;
        const url = preview.url;
        return () => URL.revokeObjectURL(url);
    }, [preview]);

    useEffect(() => {
        const dialog = dialogRef.current;
        if (!preview || !dialog) return undefined;
        if (!dialog.open) dialog.showModal();
        const previous = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        const onCancel = (event: Event) => {
            event.preventDefault();
            setPreview(null);
        };
        dialog.addEventListener('cancel', onCancel);
        return () => {
            document.body.style.overflow = previous;
            dialog.removeEventListener('cancel', onCancel);
            if (dialog.open) dialog.close();
        };
    }, [preview]);

    const openPreview = async (id: PosterTemplateId) => {
        setFailed(false);
        setPending(id);
        try {
            const canvas = renderPoster(id, input);
            const blob = await canvasToBlob(canvas);
            const url = URL.createObjectURL(blob);
            setPreview({
                url,
                filename: posterFilename(id, input.date),
                title: templateTitle(id),
            });
        } catch {
            setFailed(true);
        } finally {
            setPending(null);
        }
    };

    const download = () => {
        if (!preview) return;
        const link = document.createElement('a');
        link.href = preview.url;
        link.download = preview.filename;
        link.click();
    };

    return (
        <div>
            <div className="flex flex-wrap gap-2">
                {templates.map((template) => (
                    <button
                        key={template.id}
                        type="button"
                        onClick={() => {
                            void openPreview(template.id);
                        }}
                        disabled={pending !== null}
                        className={`min-h-11 px-4 py-2 text-sm font-display text-white/70 border border-white/15
                                 hover:text-ww-gold hover:border-ww-gold/50 disabled:opacity-50 ${focusRing}`}
                    >
                        {pending === template.id ? '绘制中…' : template.title}
                    </button>
                ))}
            </div>
            <p className="mt-2 text-xs text-white/45 leading-relaxed">
                {caption}
            </p>
            {failed && (
                <p role="alert" className="mt-2 text-sm text-ww-danger">
                    海报绘制失败，请重试。
                </p>
            )}

            {preview && (
                    <dialog
                        ref={dialogRef}
                        aria-labelledby="poster-preview-title"
                        className={`hud-panel w-full max-sm:w-screen max-sm:max-w-none sm:max-w-md max-h-[92vh] overflow-y-auto p-5 text-white border max-sm:mt-auto max-sm:mb-0 sm:m-auto backdrop:bg-black/75 ${focusRing}`}
                    >
                        <div className="flex items-start justify-between gap-3 mb-4">
                            <h4 id="poster-preview-title" className="font-display text-lg text-white">
                                {preview.title}
                            </h4>
                            <button
                                type="button"
                                onClick={() => setPreview(null)}
                                className={`min-h-11 min-w-11 inline-flex items-center justify-center text-white/60 hover:text-white ${focusRing}`}
                                aria-label="关闭"
                            >
                                <X className="size-5" />
                            </button>
                        </div>
                        {/* blob 预览不能走 next/image，尺寸在绘制时已经按 DPI 放大 */}
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                            src={preview.url}
                            alt={preview.title}
                            className="w-full h-auto border border-white/10"
                        />
                        <div className="mt-4 flex gap-2">
                            <button
                                type="button"
                                onClick={download}
                                className={`tech-button min-h-11 flex-1 inline-flex items-center justify-center gap-2 text-ww-gold font-display ${focusRing}`}
                            >
                                <Download className="size-4" />
                                保存图片
                            </button>
                            <button
                                type="button"
                                onClick={() => setPreview(null)}
                                className={`min-h-11 px-4 text-sm font-display text-white/60 border border-white/15 hover:text-white ${focusRing}`}
                            >
                                关闭
                            </button>
                        </div>
                    </dialog>
            )}
        </div>
    );
}
