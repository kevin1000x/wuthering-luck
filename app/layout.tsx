import type { Metadata, Viewport } from 'next';
import './globals.css';

const title = '听潮问签 · 鸣潮每日运势 | WutherLuck';
const description = '游历今州、玄方城、星炬学院、拉古那与七丘，定方位、择时辰，求一支今日签。非官方鸣潮同人娱乐工具。';

/**
 * 分享图等绝对地址用的域名，构建时确定。Vercel 预览构建里 Next 会把 opengraph-image 自动换成预览域名，
 * 这里只决定生产和自托管：先看 NEXT_PUBLIC_SITE_URL，再看 Vercel 的生产域名，最后用默认域名。
 */
function siteUrl() {
    const configured = process.env.NEXT_PUBLIC_SITE_URL?.trim();
    if (configured) {
        try {
            return new URL(configured);
        } catch {
            throw new Error(`NEXT_PUBLIC_SITE_URL 需要是含 https:// 的完整网址，当前为「${configured}」`);
        }
    }
    const production = process.env.VERCEL_PROJECT_PRODUCTION_URL;
    return new URL(production ? `https://${production}` : 'https://wuthering-luck.vercel.app');
}

export const metadata: Metadata = {
    metadataBase: siteUrl(),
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
