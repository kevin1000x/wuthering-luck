import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { start } from './browser';

const link = '/report?uid=000003&date=2024-02-29&scene=xuanfang&direction=0&hour=0&v=2';

test('对比时个人链接只带本人 UID，桌面签笺可下载并默认折叠', async t => {
    const page = await start(t, 1440);
    await page.addInitScript({ content: `
        Object.defineProperty(navigator, 'clipboard', { value: {
            writeText: async (text) => { document.body.dataset.copied = text; },
        } });
    ` });
    await page.goto(link + '&compare=654321');
    const copied = () => page.evaluate(() => document.body.dataset.copied ?? '');
    const origin = new URL(page.url()).origin;
    await page.getByRole('button', { name: '复制链接', exact: true }).click();
    assert.equal(await copied(), origin + link);
    await page.getByRole('button', { name: '复制对比链接' }).click();
    assert.equal(await copied(), origin + link + '&compare=654321');
    await page.getByRole('button', { name: '复制战绩' }).click();
    assert.doesNotMatch(await copied(), /000003|654321/);
    assert.match(await copied(), /2024\.02\.29/);

    const [download] = await Promise.all([
        page.waitForEvent('download'),
        page.getByRole('button', { name: '保存签笺' }).click(),
    ]);
    assert.equal(download.suggestedFilename(), '听潮问签-玄方城-2024-02-29.png');
    const preview = page.getByText('预览签笺', { exact: true });
    await preview.waitFor();
    assert.equal(await page.locator('.fortune-share-preview img').isVisible(), false);
    await preview.click();
    const [retry] = await Promise.all([
        page.waitForEvent('download'),
        page.getByRole('link', { name: '重新下载' }).click(),
    ]);
    assert.equal(retry.suggestedFilename(), download.suggestedFilename());
});

test('窄屏拒绝剪贴板时选中可复制内容，签笺直接展开，系统分享仅传图片', async t => {
    const page = await start(t, 360);
    await page.addInitScript({ content: `
        Object.defineProperties(navigator, {
            clipboard: { value: undefined },
            canShare: { value: (data) => data.files?.length === 1 },
            share: { value: async (data) => {
                document.body.dataset.shared = JSON.stringify([Object.keys(data), data.files?.[0]?.type]);
            } },
        });
    ` });
    await page.goto(link);
    await page.getByRole('button', { name: '复制链接' }).press('Enter');
    const manual = page.getByRole('textbox', { name: '手动复制内容' });
    await page.locator('textarea[readonly]:focus').waitFor();
    assert.equal(await manual.inputValue(), new URL(page.url()).origin + link);
    assert.ok(await manual.evaluate((field: HTMLTextAreaElement) =>
        field.selectionStart === 0 && field.selectionEnd === field.value.length));
    await page.getByRole('button', { name: '保存签笺' }).click();
    const image = page.locator('.fortune-share-preview img');
    await image.waitFor();
    assert.equal(await image.evaluate(async (el: HTMLImageElement) => {
        await el.decode();
        return el.naturalWidth;
    }), 960);
    assert.equal(await manual.isVisible(), true);
    await page.getByRole('button', { name: '系统分享' }).click();
    assert.equal(await page.evaluate(() => document.body.dataset.shared), JSON.stringify([['files'], 'image/png']));
});

test('窄屏导出横图请求失败时，等待并复用加载中的竖图', async t => {
    const page = await start(t, 390);
    let release!: () => void;
    const waiting = new Promise<void>(resolve => { release = resolve; });
    await page.route('**/scenes/xuanfang-mobile.avif', async route => {
        await waiting;
        await route.continue();
    });
    await page.goto(link, {waitUntil: 'domcontentloaded'});
    const save = page.getByRole('button', { name: '保存签笺' });
    await save.waitFor();
    const scene = page.locator('.scenic-bg img');
    assert.equal(await scene.evaluate((image: HTMLImageElement) => image.complete), false);

    const requests: string[] = [];
    page.on('request', request => {
        const path = new URL(request.url()).pathname;
        if (path === '/scenes/xuanfang.webp' || path === '/scenes/xuanfang-mobile.avif') requests.push(path);
    });
    await page.route('**/scenes/xuanfang.webp', route => route.abort('failed'));
    const failed = page.waitForEvent('requestfailed', req => req.url().endsWith('/scenes/xuanfang.webp'));
    await save.click();
    await failed;
    release();
    const image = page.locator('.fortune-share-preview img');
    await image.waitFor();
    // 在图头与地名之间横向取样。缺图时只有垂直渐变，同一行像素颜色相同。
    const colors = await image.evaluate(async (png: HTMLImageElement) => {
        await png.decode();
        const canvas = document.createElement('canvas');
        canvas.width = 700;
        canvas.height = 1;
        const ctx = canvas.getContext('2d')!;
        ctx.drawImage(png, 130, 260, 700, 1, 0, 0, 700, 1);
        return new Set(new Uint32Array(ctx.getImageData(0, 0, 700, 1).data.buffer)).size;
    });
    assert.ok(colors > 20, '签笺应包含场景细节');
    assert.deepEqual(requests, ['/scenes/xuanfang.webp']);
});
