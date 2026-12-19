import { strict as assert } from 'node:assert';
import type { TestContext } from 'node:test';
import { chromium } from 'playwright';

export async function start(t: TestContext, width: number, timezoneId = 'Asia/Shanghai') {
    const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
    const errors: string[] = [];
    t.after(async () => {
        await browser.close();
        assert.deepEqual(errors, [], '浏览器脚本不应出现异常');
    });
    const page = await browser.newPage({
        baseURL: process.env.WL_ORIGIN ?? 'http://localhost:3000',
        viewport: { width, height: width < 500 ? 812 : 900 },
        reducedMotion: 'reduce',
        locale: 'zh-CN',
        timezoneId,
    });
    page.on('pageerror', error => errors.push(error.message));
    page.setDefaultTimeout(15000);
    return page;
}
