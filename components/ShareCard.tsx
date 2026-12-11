'use client';

import { useRef, useState } from 'react';
import { Copy, Download, Link2 } from 'lucide-react';
import { directions, hours, type FortuneReport } from '@/lib/contract';
import type { GachaResult } from '@/lib/dailyLuck';
import { reportUrl } from '@/lib/record';
import { scenes } from '@/lib/scenes';

interface ShareProps {
    report: FortuneReport;
    nickname: string;
    results: GachaResult[];
}

export default function ShareActions(props: ShareProps) {
    const { report, nickname } = props;
    const href = reportUrl({ ...report, compare: report.comparison?.uid });
    // 换签或切换对比对象后，不能再展示上次的链接或签笺。
    return <SharePanel key={href + ':' + nickname} {...props} href={href} />;
}

function SharePanel({ report, nickname, results, href }: ShareProps & { href: string }) {
    const card = useRef<HTMLDivElement>(null);
    const [saving, setSaving] = useState(false);
    const [notice, setNotice] = useState('');
    const [manualCopy, setManualCopy] = useState('');
    const [preview, setPreview] = useState('');
    const scene = scenes[report.scene];
    const { verse, comparison } = report;
    const date = report.date.replaceAll('-', '.');
    const player = nickname.trim() || '漂泊者';
    const stars = (rarity: number) => results.filter(item => item.rarity === rarity).length;
    const pulls = `模拟 ${results.length} 抽 · ${stars(5)} 金 ${stars(4)} 紫`;
    const title = `第 ${report.verseNumber} 签 · ${verse.title}`;

    async function copy(kind: 'text' | 'link') {
        const text = kind === 'link'
            ? window.location.origin + href
            : [
                `听潮问签 · ${scene.name} · ${date}`,
                `${player} 抽得${title}，${report.score} 分 · ${report.level}`,
                verse.poem,
                `${directions[report.direction]} · ${hours[report.hour]}时 · 幸运属性 ${report.luckyElement}`,
                `${pulls}（仅供娱乐）`,
            ].join('\n');

        setManualCopy('');
        try {
            await navigator.clipboard.writeText(text);
            setNotice(kind === 'link' ? '链接已复制' : '战绩已复制');
        } catch {
            setManualCopy(text);
            setNotice('无法写入剪贴板，请手动复制下方内容。');
        }
    }

    async function save() {
        if (!card.current || saving) return;
        setSaving(true);
        setManualCopy('');
        setNotice('正在绘制签笺…');
        try {
            const [{ default: html2canvas }] = await Promise.all([import('html2canvas'), document.fonts.ready]);
            const canvas = await html2canvas(card.current, {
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
            const png = canvas.toDataURL('image/png');
            setPreview(png);
            const link = document.createElement('a');
            link.href = png;
            link.download = `听潮问签-${scene.name}-${report.date}.png`;
            link.click();
            setNotice('签笺已生成。若未下载，可展开预览后长按保存。');
        } catch {
            setNotice('签笺生成失败，请重试或复制文字战绩。');
        } finally {
            setSaving(false);
        }
    }

    return (
        <div className="fortune-share">
            <div className="fortune-share-buttons">
                <button type="button" onClick={() => copy('text')}><Copy size={15} />复制战绩</button>
                <button type="button" onClick={save} disabled={saving}>
                    <Download size={15} />{saving ? '绘制中…' : '保存签笺'}
                </button>
                <button type="button" onClick={() => copy('link')}><Link2 size={15} />复制链接</button>
            </div>
            <p>链接含{comparison ? '双方' : ''} UID，文字和签笺{nickname.trim() ? '仅显示昵称' : '不含 UID'}。</p>
            <p role="status">{notice}</p>
            {manualCopy && (
                <textarea readOnly rows={4} value={manualCopy} aria-label="手动复制内容"
                    onFocus={event => event.target.select()} />
            )}
            {preview && (
                <details className="fortune-share-preview">
                    <summary>预览签笺</summary>
                    {/* 本地生成的 PNG，保留原图方便长按保存。 */}
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={preview} alt={`${scene.name} · ${title}`} />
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
