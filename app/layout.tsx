import type { Metadata, Viewport } from 'next';
import './globals.css';
import './report.css';
import '../components/details.css';
import '../components/share.css';

export const metadata: Metadata = {
    title: '听潮问签 · 鸣潮每日运势 | WutherLuck',
    description: '游历今州、玄方城、星炬学院、拉古那与七丘，定方位、择时辰，求一支今日签。非官方鸣潮同人娱乐工具。',
    referrer: 'no-referrer',
};
export const viewport: Viewport = { themeColor: '#071523' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
    return <html lang="zh-CN"><body>{children}</body></html>;
}
