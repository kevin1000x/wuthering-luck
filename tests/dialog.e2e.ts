import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { start } from './browser';

const link = '/report?uid=123456&date=2024-02-04&scene=jinzhou&direction=0&hour=0';

test('关闭弹窗后焦点回到打开它的按钮', async t => {
    const page = await start(t, 1440);
    await page.goto(link);
    const trigger = page.getByRole('button', { name: '五行解签' });
    await trigger.focus();
    await page.keyboard.press('Enter');
    await page.getByRole('dialog', { name: '五行解签' }).waitFor();
    await page.keyboard.press('Escape');
    await page.locator('dialog').waitFor({ state: 'detached' });
    assert.equal(await trigger.evaluate(el => el === document.activeElement), true);
});

test('不支持 <dialog> 时退化为全屏浮层，Esc 与点遮罩都能关闭', async t => {
    const page = await start(t, 390);
    // iOS Safari 15.3、Firefox 97 及更早没有 showModal。
    await page.addInitScript('delete HTMLDialogElement.prototype.showModal');
    await page.goto(link);
    const trigger = page.getByRole('button', { name: '问签指南' });
    await trigger.click();
    const dialog = page.getByRole('dialog', { name: '问签指南' });
    await dialog.waitFor();
    assert.equal(await dialog.getAttribute('data-fallback'), '');
    assert.equal(await dialog.evaluate(el => el === document.activeElement), true);
    const box = await dialog.boundingBox();
    const viewport = await page.evaluate(() => [document.documentElement.clientWidth, document.documentElement.clientHeight]);
    assert.deepEqual([box?.x, box?.y, box?.width, box?.height], [0, 0, ...viewport]);
    await page.keyboard.press('Escape');
    await dialog.waitFor({ state: 'detached' });
    assert.equal(await trigger.evaluate(el => el === document.activeElement), true);
    await trigger.click();
    await dialog.waitFor();
    await page.mouse.click(5, 5);
    await dialog.waitFor({ state: 'detached' });
});
