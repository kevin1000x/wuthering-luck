import { Suspense } from 'react';
import type { Metadata } from 'next';
import ReportView from '@/components/ReportView';
import { ReadingLoader } from '@/components/ReadingState';
import '../report.css';
import '@/components/details.css';
import '@/components/share.css';
import '@/components/destiny.css';

// 分享预览沿用根布局的 openGraph/twitter；这里不要覆盖它们，任何元数据都不能带 UID。
export const metadata: Metadata = {
    title: '运势签笺 · 听潮问签 | WutherLuck',
    robots: { index: false, follow: false },
};

export default function ReportPage() {
    return <Suspense fallback={<main className="report-pending"><ReadingLoader/></main>}><ReportView /></Suspense>;
}
