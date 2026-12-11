import { Suspense } from 'react';
import type { Metadata } from 'next';
import ReportView from '@/components/ReportView';
import { ReadingLoader } from '@/components/ReadingState';
import '../report.css';
import '@/components/details.css';
import '@/components/share.css';

export const metadata: Metadata = {
    title: '运势签笺 · 听潮问签 | WutherLuck',
    robots: { index: false, follow: false },
};

export default function ReportPage() {
    return <Suspense fallback={<main className="report-pending"><ReadingLoader/></main>}><ReportView /></Suspense>;
}
