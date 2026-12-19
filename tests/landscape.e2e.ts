import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import type { Locator } from 'playwright';
import { start } from './browser';

// 点击会触发 Playwright 自动滚动。先测量完整边界，并检查中心点能否命中控件。
async function inView(control: Locator) {
    const visible = await control.evaluate(el => {
        const {left, top, right, bottom, width, height} = el.getBoundingClientRect();
        return width > 0 && height > 0 && left >= 0 && top >= 0 && right <= innerWidth && bottom <= innerHeight
            && el.contains(document.elementFromPoint(left + width / 2, top + height / 2));
    });
    assert.ok(visible, `${control} 未完整显示或被遮挡`);
}

for (const [width, height] of [[540, 520], [568, 320], [667, 375], [844, 390], [320, 568]]) {
    test(`${width}×${height} 首屏可直接求签，罗盘与表单不重叠`, async t => {
        const page = await start(t, width);
        await page.setViewportSize({width, height});
        await page.goto('/');
        await page.locator('.day-mark').filter({hasText: '时'}).waitFor({state: 'attached'});
        await page.evaluate(() => document.fonts.ready.then(() => true));

        const uid = page.getByLabel('游戏 UID');
        await inView(uid);
        await inView(page.getByRole('button', {name: '一键摇签'}));
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
        const dial = await page.locator('.luopan').boundingBox();
        assert.ok(dial);
        for (const selector of ['.hero fieldset', '.seal']) {
            const box = await page.locator(selector).boundingBox();
            assert.ok(box);
            assert.ok(dial.x + dial.width <= box.x || box.x + box.width <= dial.x ||
                dial.y + dial.height <= box.y || box.y + box.height <= dial.y, '罗盘覆盖 ' + selector);
        }

        if (width === 667) {
            await page.getByRole('button', {name: '问签指南'}).click();
            const guide = page.getByRole('dialog', {name: '问签指南'});
            const end = guide.getByRole('link');
            await end.evaluate(el => el.scrollIntoView({block: 'end'}));
            await inView(end);
            await inView(guide.getByRole('button', {name: '关闭'}));
        }
        if (width === 320) {
            const direction = page.getByLabel('选择方位');
            await uid.fill('000123456');
            await direction.selectOption('3');
            await page.setViewportSize({width: height, height: width});
            assert.equal(await uid.inputValue(), '000123456');
            assert.equal(await direction.inputValue(), '3');
            await page.getByRole('button', {name: '起盘求签'}).click();
            await page.locator('.score-sun').waitFor();
            const params = new URL(page.url()).searchParams;
            assert.equal(params.get('uid'), '000123456');
            assert.equal(params.get('direction'), '3');
        }
    });
}
