// CSP：静态页拿不到每次请求的 nonce，Next 的内联 hydration 脚本和 React 的内联 style 只能靠 'unsafe-inline'。
const isDev = process.env.NODE_ENV !== 'production';
// Vercel 预览部署会注入工具栏和评论（vercel.live）。只在预览构建放行，生产环境仍只认同源。
// 来源清单见 https://vercel.com/docs/vercel-toolbar/managing-toolbar
const isPreview = process.env.VERCEL_ENV === 'preview';

const scriptSrc = ["'self'", "'unsafe-inline'"];
const styleSrc = ["'self'", "'unsafe-inline'"];
// html2canvas 用 data: 图片测字体基线，签笺预览图是 blob: 地址。
const imgSrc = ["'self'", 'data:', 'blob:'];
const fontSrc = ["'self'", 'data:'];
const connectSrc = ["'self'"];
const frameSrc = [];

if (isDev) {
  scriptSrc.push("'unsafe-eval'");
  connectSrc.push('ws:');
}

if (isPreview) {
  scriptSrc.push('https://vercel.live');
  styleSrc.push('https://vercel.live');
  imgSrc.push('https://vercel.live', 'https://vercel.com');
  fontSrc.push('https://vercel.live', 'https://assets.vercel.com');
  connectSrc.push('https://vercel.live', 'wss://ws-us3.pusher.com');
  frameSrc.push("'self'", 'https://vercel.live');
}

if (process.env.NEXT_PUBLIC_CLOUD_SYNC === 'true' && process.env.NEXT_PUBLIC_SUPABASE_URL) {
  try {
    const url = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL);
    // URL 解析会放行主机名里的 ; , *，拼进 CSP 会截断指令或变成通配。
    if (['https:', 'http:'].includes(url.protocol) && !/[;,*]/.test(url.hostname)) {
      // Realtime 地址与 supabase-js 的推导一致：https→wss，http→ws。
      connectSrc.push(url.origin, url.origin.replace(/^http/, 'ws'));
    }
  } catch {
    // URL 无效时不放宽连接策略。
  }
}

const contentSecurityPolicy = [
  "default-src 'self'",
  `script-src ${scriptSrc.join(' ')}`,
  `style-src ${styleSrc.join(' ')}`,
  `img-src ${imgSrc.join(' ')}`,
  `font-src ${fontSrc.join(' ')}`,
  `connect-src ${connectSrc.join(' ')}`,
  ...(frameSrc.length ? [`frame-src ${frameSrc.join(' ')}`] : []),
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "object-src 'none'",
].join('; ');

/** @type {import('next').NextConfig} */
module.exports = {
  devIndicators: false,
  poweredByHeader: false,
  async headers() {
    return [{
      source: '/:path*',
      headers: [
        { key: 'Content-Security-Policy', value: contentSecurityPolicy },
        { key: 'X-Frame-Options', value: 'DENY' },
        { key: 'X-Content-Type-Options', value: 'nosniff' },
        { key: 'Referrer-Policy', value: 'no-referrer' },
        { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
      ],
    }];
  },
  // 在首屏加载前分流旧版链接。Next 会将原查询参数传递到目标页面。
  async redirects() {
    return [{
      source: '/',
      has: [{ type: 'query', key: 'uid' }],
      destination: '/report',
      permanent: false,
    }];
  },
  async rewrites() {
    return { beforeFiles: [{
      source: '/',
      has: [{ type: 'query', key: 'scene', value: '(?<region>jinzhou|xuanfang|lahai|ragunna|septimont)' }],
      destination: '/scene/:region',
    }] };
  },
};
