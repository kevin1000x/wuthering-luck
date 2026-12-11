'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { Copy, Download, Link2, Share2 } from 'lucide-react';
import { directions, hours, type FortuneReport } from '@/lib/contract';
import type { GachaResult } from '@/lib/dailyLuck';
import { reportUrl } from '@/lib/record';
import { scenes } from '@/lib/scenes';

interface ShareProps {
    report: FortuneReport;
    nickname: string;
    results: GachaResult[];
}

function useClipboard() {
    const note = useId();
    const field = useRef<HTMLTextAreaElement>(null);
    const attempt = useRef(0);
    const [status, setStatus] = useState('');
    const [manual, setManual] = useState<{ text: string }>();

    useEffect(() => {
        if (!manual) return;
        field.current?.focus();
        field.current?.select();
    }, [manual]);

    async function copy(text: string, label: string) {
        const current = ++attempt.current;
        setManual(undefined);
        setStatus('');
        try {
            await navigator.clipboard.writeText(text);
            if (current === attempt.current) setStatus(label + '已复制');
        } catch {
            if (current !== attempt.current) return;
            setManual({ text });
            setStatus('无法写入剪贴板，请手动复制下方内容。');
        }
    }

    const feedback = <>
        <p role="status" id={note}>{status}</p>
        {manual && <textarea ref={field} readOnly rows={4} value={manual.text} aria-label="手动复制内容"
            aria-describedby={note} onFocus={event => event.target.select()} />}
    </>;
    return { copy, feedback };
}

export function CompareLink({ report }: { report: FortuneReport }) {
    if (!report.comparison) return null;
    const href = reportUrl({ ...report, compare: report.comparison.uid });
    return <CompareButton key={href} href={href} />;
}

function CompareButton({ href }: { href: string }) {
    const privacy = useId();
    const { copy, feedback } = useClipboard();
    return <div className="fortune-share fortune-share-compare">
        <button type="button" className="small-action" aria-describedby={privacy}
            onClick={() => copy(window.location.origin + href, '对比链接')}>
            <Link2 size={15} aria-hidden="true" />复制对比链接
        </button>
        <p id={privacy}>对比链接含双方 UID，请先征得好友同意。</p>
        {feedback}
    </div>;
}

type Preview = { url: string; name: string; mobile: boolean; file?: File };

function download({ url, name }: Preview) {
    const link = document.createElement('a');
    link.href = url;
    link.download = name;
    link.click();
}

function shareableFile(png: Blob, name: string) {
    if (typeof navigator.share !== 'function' || typeof navigator.canShare !== 'function' || typeof File === 'undefined') return;
    try {
        const file = new File([png], name, { type: 'image/png' });
        return navigator.canShare({ files: [file] }) ? file : undefined;
    } catch {
        // 部分内嵌浏览器具备 Web Share 接口，但不支持文件。
        return;
    }
}

export default function ShareActions(props: ShareProps) {
    const { report, nickname } = props;
    // 对比中的个人分享也只包含本人 UID。
    const href = reportUrl({ ...report, compare: undefined });
    return <SharePanel key={href + ':' + nickname} {...props} href={href} />;
}

function SharePanel({ report, nickname, results, href }: ShareProps & { href: string }) {
    const card = useRef<HTMLDivElement>(null);
    const saveButton = useRef<HTMLButtonElement>(null);
    const privacy = useId();
    const { copy, feedback } = useClipboard();
    const [saving, setSaving] = useState(false);
    const [notice, setNotice] = useState('');
    const [preview, setPreview] = useState<Preview>();
    const scene = scenes[report.scene];
    const { verse } = report;
    const date = report.date.replaceAll('-', '.');
    const player = nickname.trim() || '漂泊者';
    const stars = (rarity: number) => results.filter(item => item.rarity === rarity).length;
    const pulls = `模拟 ${results.length} 抽 · ${stars(5)} 金 ${stars(4)} 紫`;
    const title = `第 ${report.verseNumber} 签 · ${verse.title}`;
    const record = [
        `听潮问签 · ${scene.name} · ${date}`,
        `${player} 抽得${title}，${report.score} 分 · ${report.level}`,
        verse.poem,
        `${directions[report.direction]} · ${hours[report.hour]}时 · 幸运属性 ${report.luckyElement}`,
        `${pulls}（仅供娱乐）`,
    ].join('\n');

    useEffect(() => () => {
        if (preview) URL.revokeObjectURL(preview.url);
    }, [preview]);

    async function save() {
        const source = card.current;
        if (!source || saving) return;
        if (preview) {
            download(preview);
            setNotice('已重新请求下载签笺。');
            return;
        }
        setSaving(true);
        setNotice('正在绘制签笺…');
        try {
            const [{ default: html2canvas }] = await Promise.all([import('html2canvas'), document.fonts.ready]);
            if (!source.isConnected) return;
            const canvas = await html2canvas(source, {
                scale: 2,
                backgroundColor: '#0b191e',
                logging: false,
                imageTimeout: 5000,
                // 移到克隆文档根部，消除窄屏裁剪、祖先的变换和入场动画。
                onclone(doc, element) {
                    doc.body.appendChild(element);
                    element.style.display = 'block';
                },
            });
            const png = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/png'));
            if (!source.isConnected) return;
            if (!png) throw new Error('无法生成 PNG');
            const name = `听潮问签-${scene.name}-${report.date}.png`;
            const mobile = window.matchMedia('(max-width: 800px), (pointer: coarse)').matches;
            const result = { name, mobile, file: shareableFile(png, name), url: URL.createObjectURL(png) };
            setPreview(result);
            download(result);
            setNotice(mobile ? '签笺已生成，也可长按图片保存。' : '签笺已生成，可展开预览重新下载。');
        } catch {
            setNotice('签笺生成失败，请重试或复制文字战绩。');
        } finally {
            setSaving(false);
        }
    }

    // 独立点击触发系统面板，保留浏览器要求的用户手势。只传图片。
    async function share() {
        if (!preview?.file) return;
        try {
            await navigator.share({ files: [preview.file] });
            setNotice('已交给系统分享。');
        } catch (error) {
            setNotice(error instanceof DOMException && error.name === 'AbortError'
                ? '已取消分享。' : '系统分享不可用，请直接下载签笺。');
        }
    }

    return (
        <div className="fortune-share">
            <div className="fortune-share-buttons">
                <button type="button" onClick={() => copy(record, '战绩')} aria-describedby={privacy}>
                    <Copy size={15} aria-hidden="true" />复制战绩
                </button>
                <button ref={saveButton} type="button" onClick={save} aria-disabled={saving} aria-describedby={privacy}>
                    <Download size={15} aria-hidden="true" />{saving ? '绘制中…' : '保存签笺'}
                </button>
                <button type="button" onClick={() => copy(window.location.origin + href, '链接')} aria-describedby={privacy}>
                    <Link2 size={15} aria-hidden="true" />复制链接
                </button>
            </div>
            <p id={privacy}>链接仅含本人 UID，战绩和签笺{nickname.trim() ? '仅显示昵称' : '不含 UID'}。</p>
            {feedback}
            <p role="status">{notice}</p>
            {preview && (
                <details open={preview.mobile} className="fortune-share-preview">
                    <summary>预览签笺</summary>
                    <div className="fortune-share-options">
                        <a href={preview.url} download={preview.name}><Download size={15} aria-hidden="true" />重新下载</a>
                        {preview.file && <button type="button" aria-describedby={privacy} onClick={share}>
                            <Share2 size={15} aria-hidden="true" />系统分享
                        </button>}
                    </div>
                    {/* 本地生成的 PNG，保留原图方便长按保存。 */}
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={preview.url} alt={`${scene.name} · ${title} · ${report.score} 分 · ${verse.poem}`}
                        onLoad={event => {
                            // 生成期间用户已滚走时保持阅读位置。
                            const rect = saveButton.current?.getBoundingClientRect();
                            if (preview.mobile && rect && rect.top > 0 && rect.bottom <= window.innerHeight) {
                                event.currentTarget.closest('details')?.scrollIntoView({block: 'nearest'});
                            }
                        }}/>
                </details>
            )}

            <div aria-hidden="true" className="fortune-print" ref={card}>
                <div className="fortune-print-landscape" style={{ backgroundImage: `url(/scenes/${report.scene}.webp)` }}>
                    <div className="fortune-print-header">
                        <div className="fortune-print-sign">听潮<br/>问签</div>
                        <div>WutherLuck<br /><span>潮起有时，万象有声</span></div>
                        <div>{date}<br /><span>{report.ganzhi}日 · {report.term}</span></div>
                    </div>
                    <div className="fortune-print-location">
                        <div style={{ color: scene.accent }}>{scene.region}</div>
                        <div>{scene.name}</div>
                    </div>
                    <div className="fortune-print-ring">
                        <div>{report.score}</div>
                        <span>{report.level}</span>
                    </div>
                </div>
                <div className="fortune-print-body">
                    <div className="fortune-print-title">第 {report.verseNumber} 签 · {report.affinityLabel}</div>
                    <div className="fortune-print-name">{verse.title}</div>
                    <div className="fortune-print-poem">{verse.poem}</div>
                    <div className="fortune-print-gloss">{verse.meaning}</div>
                    <div className="fortune-print-facts">
                        <div>方位<span>{directions[report.direction]}</span></div>
                        <div>时辰<span>{hours[report.hour]}时</span></div>
                        <div>幸运属性<span>{report.luckyElement}</span></div>
                    </div>
                    <div className="fortune-print-results">{pulls}</div>
                    <div className="fortune-print-footer"><span>{player}</span>鸣潮同人 · 仅供娱乐</div>
                </div>
                <div className="fortune-print-frame" />
            </div>
        </div>
    );
}
