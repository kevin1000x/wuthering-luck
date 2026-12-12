import type { Metadata, Viewport } from 'next';
import './globals.css';

const title = '听潮问签 · 鸣潮每日运势 | WutherLuck';
const description = '游历今州、玄方城、星炬学院、拉古那与七丘，定方位、择时辰，求一支今日签。非官方鸣潮同人娱乐工具。';

export const metadata: Metadata = {
    // 用 || 让留空的 NEXT_PUBLIC_SITE_URL 也回落默认域名；new URL('') 会让构建失败。
    metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || 'https://wuthering-luck.vercel.app'),
    title,
    description,
    referrer: 'no-referrer',
    // og:image 由 app/opengraph-image.jpg 按文件约定注入，这里不写 images。
    // 子页面不要再定义 openGraph/twitter：Next 会整体替换同名对象，丢掉这里的配置和 og:image。
    openGraph: {
        type: 'website',
        siteName: 'WutherLuck',
        locale: 'zh_CN',
        title,
        description,
    },
    twitter: {
        card: 'summary_large_image',
        title,
        description,
    },
};
export const viewport: Viewport = { themeColor: '#071523' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
    return <html lang="zh-CN"><body>{children}</body></html>;
}
