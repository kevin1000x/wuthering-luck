import { strict as assert } from 'node:assert';
import { test, type TestContext } from 'node:test';
import { start as startBrowser } from './browser';

async function start(t: TestContext, width: number) {
    const page = await startBrowser(t, width);
    await page.goto('/');
    await page.locator('.day-mark').filter({ hasText: '时' }).waitFor();
    const center = page.getByRole('button', { name: /点击中心求签/ });
    return { page, center, direction: page.getByLabel('选择方位'), uid: page.getByLabel('游戏 UID') };
}

test('罗盘忽略中键、第二根手指和取消手势，拖出盘心定向，轻触求签', async t => {
    const { page, center, direction, uid } = await start(t, 1440);
    const box = await center.boundingBox();
    assert.ok(box);
    const x = box.x + box.width / 2;
    const y = box.y + box.height / 2;
    const mouse = page.mouse;
    await center.click({ button: 'middle' });
    await mouse.move(x, y);
    await mouse.down();
    await center.dispatchEvent('pointerdown', { pointerId: 23, pointerType: 'touch', isPrimary: false });
    await center.dispatchEvent('pointerup', { pointerId: 23, pointerType: 'touch', isPrimary: false });
    await mouse.up();
    await mouse.down();
    await mouse.move(x - box.width, y);
    await mouse.move(x, y);
    await mouse.up();
    assert.equal(await direction.inputValue(), '');
    assert.notEqual(await uid.getAttribute('aria-invalid'), 'true');

    await mouse.down();
    await mouse.move(x + box.width, y);
    await mouse.up();
    assert.equal(await direction.inputValue(), '2');
    assert.equal(await page.getByRole('button', { name: /正东 · 震卦/ }).getAttribute('aria-pressed'), 'true');

    await uid.fill('000123456');
    await mouse.move(x, y - box.height / 3);
    await mouse.down();
    await mouse.move(x + 2, y - box.height / 3);
    await mouse.up();
    await page.locator('.player').waitFor();
    assert.equal(new URL(page.url()).searchParams.get('direction'), '2');
});

test('方位可点选，方向键越过正北时循环，盘心支持键盘求签', async t => {
    const { page, center, direction, uid } = await start(t, 375);
    await uid.fill('000123456');
    const north = page.getByRole('button', { name: /正北 · 坎卦/ });
    await north.click();
    assert.equal(await direction.inputValue(), '0');
    await north.press('ArrowLeft');
    assert.equal(await direction.inputValue(), '7');
    assert.equal(await page.locator('.bearing:focus').getAttribute('aria-pressed'), 'true');
    await page.keyboard.press('ArrowRight');
    assert.equal(await direction.inputValue(), '0');
    await center.press('ArrowDown');
    assert.equal(await direction.inputValue(), '1');
    await page.keyboard.press('Enter');
    await page.locator('.player').waitFor();
    assert.equal(new URL(page.url()).searchParams.get('direction'), '1');
});
