'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import { BookOpen, ChevronRight, History, Trash2, X } from 'lucide-react';
import { loadRecentUids, removeRecentUid, relativeDayLabel, type RecentUid } from '@/lib/record';
import { scenes } from '@/lib/scenes';
import type { SceneId } from '@/lib/contract';

const CloudSync = dynamic(() => import('./CloudSync'), { ssr: false });

export function Modal({ title, onClose, children }: {title: string; onClose: () => void; children: React.ReactNode}) {
    const ref = useRef<HTMLDialogElement>(null);
    useEffect(() => {
        const dialog = ref.current!;
        const active = document.activeElement;
        const opener = active instanceof HTMLElement && active !== document.body ? active : null;
        // iOS Safari 15.3、Firefox 97 及更早没有 <dialog>：改为全屏浮层（见 globals.css 的 data-fallback），
        // 并把焦点移进浮层，Esc 才能关闭；点遮罩关闭沿用下方的 onClick。
        const native = typeof dialog.showModal === 'function';
        if (native) {
            dialog.showModal();
        } else {
            dialog.setAttribute('open', '');
            dialog.setAttribute('role', 'dialog');
            dialog.setAttribute('aria-modal', 'true');
            dialog.dataset.fallback = '';
            dialog.tabIndex = -1;
            dialog.focus();
        }
        return () => {
            if (native) dialog.close();
            else dialog.removeAttribute('open');
            // 弹窗卸载后焦点会落到 body，交还给打开它的按钮；别处已接管焦点或按钮已不在页面上时不动。
            const current = document.activeElement;
            if (opener?.isConnected && (!current || current === document.body)) opener.focus();
        };
    }, []);
    return <dialog className="wl-modal" aria-label={title} ref={ref}
        onCancel={onClose} onClick={event => {if (event.target === ref.current) onClose();}}
        onKeyDown={event => {
            if (event.key === 'Escape' && typeof ref.current?.showModal !== 'function') onClose();
        }}>
        <div className="modal-sheet">
            <div className="modal-heading">
                <h2>{title}</h2>
                <button type="button" aria-label="关闭" onClick={onClose}><X size={21}/></button>
            </div>
            {children}
        </div>
    </dialog>;
}

export function Brand() {
    return <span className="brand">
        <svg viewBox="0 0 52 48" width="48" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
            <path d="M7 29A20 20 0 0 1 23 5M29 5a20 20 0 0 1 16 24M14 40q12 8 24 0"/>
            <path d="M26 1l1.9 5L26 10l-1.9-4Z" fill="currentColor"/>
            <path d="M1 34Q9 32 17 19l6 9m-4-5 7-11 9 14 4-5 5 7q3 4 7 5M26 12v10l4 4" />
            <path d="M3 37c12-2 13-11 24-6s12 4 21 2M10 39c11-10 16 3 31-1" />
        </svg>
        <span>WutherLuck</span>
    </span>;
}

export default function Navbar({ scene, onRecent, busy = false }: {scene: SceneId; onRecent: (uid: string) => void; busy?: boolean}) {
    const [modal, setModal] = useState<'guide' | 'recent'>();
    const [recent, setRecent] = useState<RecentUid[]>([]);
    const [notice, setNotice] = useState('');
    const close = () => setModal(undefined);
    return (
        <header className="topbar">
            <Link href="/" aria-label="WutherLuck 听潮问签首页"><Brand /></Link>
            <nav aria-label="问签工具">
                <button disabled={busy} onClick={() => {
                    setRecent(loadRecentUids());
                    setNotice('');
                    setModal('recent');
                }} aria-label="最近查询"><History/><span>最近查询</span></button>
                <i />
                <button onClick={() => setModal('guide')} aria-label="问签指南"><BookOpen/><span>问签指南</span></button>
            </nav>
            {modal === 'guide' && <Modal title="问签指南" onClose={close}>
                <div className="guide">
                    <h3>一 · 择境</h3>
                    <p>当前在{scenes[scene].region}的{scenes[scene].name}。切换下方风景，即可换一套签文与仪式。输入 6–12 位数字 UID，无需登录。</p>
                    <h3>二 · 定向择时</h3>
                    <p>点选罗盘方位或拖动指针，选择十二时辰。也可以一键摇签，让罗盘代选。同一日、同一 UID 与选择会得到同一签。子时跨午夜，日分在当地零点更新。</p>
                    <h3>三 · 解签</h3>
                    <p>每日分数结合 UID、日干和节气。方位、时辰与地区的五行关系决定本次契合度。换选不会改变日分、幸运属性或模拟七十连。</p>
                    <h3>数据与说明</h3>
                    <p>UID 随求签请求发往本站计算，服务不将签文记录写入数据库。最近 6 个 UID 保存在此设备，昵称仅在当前标签页使用。分享链接包含 UID，请谨慎转发。</p>
                    <p>《鸣潮》非官方同人娱乐工具。签诗、五行配属和仪式均为本站创作，无法预测或改变游戏概率。</p>
                    <a href="https://github.com/kevin1000x/wuthering-luck" target="_blank" rel="noreferrer">在 GitHub 查看项目 ↗</a>
                </div>
            </Modal>}
            {modal === 'recent' && <Modal title="最近查询" onClose={close}>
                <p className="hint">仅保留本机最近 6 个 UID，点选即可查看今日签。</p>
                {recent.length > 0 ? recent.map(r => <div key={r.uid} className="recent-line">
                    <button className="recent-item" onClick={() => { close(); onRecent(r.uid); }}>
                        <span>UID {r.uid}</span><small>{relativeDayLabel(r.ts)}</small><ChevronRight size={16}/>
                    </button>
                    <button className="remove-recent" aria-label={`移除 UID ${r.uid} 的本机记录`}
                        onClick={event => {
                            const result = removeRecentUid(r.uid);
                            if (!result.ok) {
                                setNotice('无法移除，请检查浏览器的本地存储权限。');
                                return;
                            }
                            const row = event.currentTarget.parentElement;
                            const target = row?.nextElementSibling ?? row?.previousElementSibling;
                            const next = target?.querySelector('button') ?? row?.closest('dialog')?.querySelector('button');
                            setRecent(result.items);
                            setNotice('已从本机最近查询中移除该 UID。');
                            next?.focus();
                        }}>
                        <Trash2 size={16}/>
                    </button>
                </div>) : <p className="empty">尚无查询记录</p>}
                <p className="hint" role="status">{notice}</p>
                {process.env.NEXT_PUBLIC_CLOUD_SYNC === 'true' && <CloudSync/>}
            </Modal>}
        </header>
    );
}
