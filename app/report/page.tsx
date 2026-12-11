import { Suspense } from 'react';
import type { Metadata } from 'next';
import ReportView from '@/components/ReportView';
import '../report.css';
import '@/components/details.css';
import '@/components/share.css';

export const metadata: Metadata = {
    title: '运势签笺 · 听潮问签 | WutherLuck',
    robots: { index: false, follow: false },
};

export default function ReportPage() {
    return <Suspense fallback={<div className="loading">正在解签…</div>}><ReportView /></Suspense>;
}
