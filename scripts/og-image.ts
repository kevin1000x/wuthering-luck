// 重新生成分享预览图 app/opengraph-image.jpg（1200×630）。换了今州场景图或首页版式后需要重跑。
// 先 npm run build && npm start，再运行 npx tsx scripts/og-image.ts。
// WL_ORIGIN 指定服务地址，CHROMIUM_PATH 指定本机 Chrome/Chromium，与 e2e 相同。
import { chromium } from 'playwright';

async function main() {
    const origin = process.env.WL_ORIGIN ?? 'http://localhost:3000';
    const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
    try {
        const page = await browser.newPage({
            viewport: { width: 1200, height: 630 }, locale: 'zh-CN', reducedMotion: 'reduce',
        });
        await page.goto(origin + '/', { waitUntil: 'networkidle' });
        await page.locator('.scenic-loaded').waitFor();
        await page.evaluate(() => document.fonts.ready);
        // 隐藏会随日期变化或需要交互的元素，只保留品牌、标题、罗盘与五地。
        await page.addStyleTag({
            content: '.day-mark, .topbar nav, .intro form, .compass-guide, .destinations footer { visibility: hidden; }',
        });
        await page.screenshot({ path: 'app/opengraph-image.jpg', type: 'jpeg', quality: 82 });
    } finally {
        await browser.close();
    }
}

main().catch(error => {
    console.error(error);
    process.exit(1);
});
