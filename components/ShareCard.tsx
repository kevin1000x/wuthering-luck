'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { Copy, Download, Link2, Share2 } from 'lucide-react';
import { directions, hours, type FortuneReport } from '@/lib/contract';
import type { GachaResult } from '@/lib/dailyLuck';
import { reportUrl } from '@/lib/record';
import type { Resonator } from '@/lib/resonators';
import { scenes } from '@/lib/scenes';

interface ShareProps {
    report: FortuneReport;
    nickname: string;
    results: GachaResult[];
    /** 命定共鸣者写进战绩与签笺；本命写进链接，好友打开看到同一位命定共鸣者。 */
    destiny?: Resonator;
    bond?: readonly string[];
    meetings?: number;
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

export function CompareLink({ report, bond }: { report: FortuneReport; bond?: readonly string[] }) {
    if (!report.comparison) return null;
    const href = reportUrl({ ...report, compare: report.comparison.uid, bond });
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

const printScale = 2;

async function decodeLandscape(card: HTMLElement, scene: FortuneReport['scene']) {
    const visible = card.closest('.experience')?.querySelector<HTMLImageElement>('.scenic-bg img');
    const base = new URL(`/scenes/${scene}`, window.location.href).href;
    const wide = base + '.webp';
    // 页面上的横图可能是 AVIF 或 WebP，任一已解码都直接复用
    const shown = visible && [wide, base + '.avif'].includes(visible.currentSrc) && visible.naturalWidth;
    const image = shown ? visible : new Image();
    if (image !== visible) image.src = wide;

    let timer: number | undefined;
    const timeout = new Promise<never>((_, reject) => { timer = window.setTimeout(reject, 5000); });
    try {
        await Promise.race([image.decode(), timeout]);
        return image;
    } catch {
        // 竖屏弱网下复用页面已加载的同场景图片，不再发起备用请求。
        if (image !== visible) image.removeAttribute('src');
        if (!visible || image === visible) return;
        // 横图提前失败时，竖图可能尚未解码。两张图共用同一时间上限。
        if (!visible.complete) {
            try { await Promise.race([visible.decode(), timeout]); } catch { return; }
        }
        if (!visible.naturalWidth) return;
        return visible;
    } finally {
        window.clearTimeout(timer);
    }
}

// html2canvas 会跳过请求失败的背景。直接传入已解码的像素，避免截图时再次联网取图。
function drawLandscape(card: HTMLElement, image: HTMLImageElement) {
    const frame = card.querySelector<HTMLElement>('.fortune-print-landscape')!;
    const layer = card.ownerDocument.createElement('canvas');
    layer.width = frame.clientWidth * printScale;
    layer.height = frame.clientHeight * printScale;
    layer.style.cssText = 'position:absolute;inset:0;width:100%;height:100%';
    const ctx = layer.getContext('2d');
    if (!ctx || !layer.width || !layer.height || !image.naturalWidth) throw new Error('无法绘制签笺背景');
    // 保持原背景的 cover 裁剪和 50% 42% 取景，覆盖层与文字仍由原样式绘制。
    const scale = Math.max(layer.width / image.naturalWidth, layer.height / image.naturalHeight);
    const width = image.naturalWidth * scale;
    const height = image.naturalHeight * scale;
    ctx.drawImage(image, (layer.width - width) / 2, (layer.height - height) * .42, width, height);
    frame.prepend(layer);
}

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
    const { report, nickname, bond } = props;
    // 对比中的个人分享也只包含本人 UID。本命改变时链接随之改变，签笺预览重新绘制。
    const href = reportUrl({ ...report, compare: undefined, bond });
    return <SharePanel key={href + ':' + nickname} {...props} href={href} />;
}

function SharePanel({ report, nickname, results, href, destiny, meetings = 0 }: ShareProps & { href: string }) {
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
        destiny && `命定共鸣者 ${destiny.name}${meetings ? ` · 本命相逢 ${meetings} 次` : ''}`,
        `${pulls}（仅供娱乐）`,
    ].filter(Boolean).join('\n');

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
            const [{ default: html2canvas }, landscape] = await Promise.all([
                import('html2canvas'), decodeLandscape(source, report.scene), document.fonts.ready,
            ]);
            if (!source.isConnected) return;
            if (!landscape) {
                setNotice('场景图加载失败，请检查网络后重试。');
                return;
            }
            const canvas = await html2canvas(source, {
                scale: printScale,
                backgroundColor: '#0b191e',
                logging: false,
                imageTimeout: 5000,
                ignoreElements: el => el.matches('.scenic-bg, .postcard, .score-sheet'),
                // 移到克隆文档根部，消除窄屏裁剪、祖先的变换和入场动画。
                onclone(doc, element) {
                    doc.body.appendChild(element);
                    element.style.display = 'block';
                    drawLandscape(element, landscape);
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
                <div className="fortune-print-landscape">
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
                        {destiny && <div>命定<span>{destiny.name}</span></div>}
                    </div>
                    <div className="fortune-print-results">{pulls}</div>
                    <div className="fortune-print-footer"><span>{player}</span>鸣潮同人 · 仅供娱乐</div>
                </div>
                <div className="fortune-print-frame" />
            </div>
        </div>
    );
}
