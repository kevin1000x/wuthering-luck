import { strict as assert } from 'node:assert';
import { test, type TestContext } from 'node:test';
import { chromium } from 'playwright';

async function start(t: TestContext, width: number) {
    const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
    t.after(() => browser.close());
    const page = await browser.newPage({
        baseURL: process.env.WL_ORIGIN ?? 'http://localhost:3000',
        viewport: { width, height: 900 },
        reducedMotion: 'reduce',
        locale: 'zh-CN',
    });
    page.setDefaultTimeout(15000);
    return page;
}

test('换场景采用面板上新选的方位和时辰，保留日分与七十连', async t => {
    const page = await start(t, 1440);
    await page.goto('/report?uid=123456&date=2024-02-04&scene=jinzhou&direction=0&hour=0');
    const score = page.locator('.score-sun strong');
    const previous = await score.textContent();
    const pulls = async () => {
        await page.getByRole('button', { name: '全部 70 抽' }).click();
        const cards = page.locator('.pull-draws li');
        assert.equal(await cards.count(), 70);
        return cards.evaluateAll(items => items.map(item => item.getAttribute('aria-label')));
    };
    const initial = await pulls();
    const direction = page.getByLabel('选择方位');
    const hour = page.getByLabel('选择时辰');
    await direction.selectOption('4');
    await hour.selectOption('6');
    await page.getByRole('button', { name: /星炬学院/ }).click();
    await page.locator('.verse-id').filter({ hasText: '星炬学院' }).waitFor();
    assert.equal(await direction.inputValue(), '4');
    assert.equal(await hour.inputValue(), '6');
    assert.equal(await score.textContent(), previous);
    assert.deepEqual(await pulls(), initial);
});

test('同标签页手输相同 UID 会恢复昵称，换 UID 不串名，也可以清空', async t => {
    const page = await start(t, 375);
    const nickname = page.getByRole('button', { name: '设置昵称' });
    const uid = page.getByLabel('游戏 UID');
    const submit = async (name: string) => {
        await page.getByRole('button', { name: '一键摇签' }).click();
        assert.equal(await page.locator('.player').textContent(), name + ' · UID 000123456');
        await page.getByRole('link', { name: '重新问签' }).click();
        await uid.waitFor();
    };
    await page.goto('/');
    await page.locator('.day-mark').filter({ hasText: '时' }).waitFor();
    await nickname.click();
    await page.getByRole('textbox', { name: '昵称' }).fill('青崖客');
    await page.getByRole('button', { name: '确定' }).click();
    await uid.fill('000123456');
    await submit('青崖客');
    await uid.fill('123456789');
    assert.equal(await nickname.innerText(), '昵称');
    await uid.fill('000123456');
    assert.equal(await nickname.innerText(), '青崖客');
    await submit('青崖客');
    await uid.fill('000123456');
    await nickname.click();
    await page.getByRole('button', { name: '清空昵称' }).click();
    await page.getByRole('button', { name: '确定' }).click();
    await submit('漂泊者');
    await uid.fill('000123456');
    assert.equal(await nickname.innerText(), '昵称');
});
