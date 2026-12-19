import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { start } from './browser';

const link = '/report?uid=123456&date=2024-02-04&scene=jinzhou&direction=0&hour=0&v=2';

test('窄屏键盘预览十二时辰，零契合仅在换签后提交并与解签一致', async t => {
    const page = await start(t, 320);
    await page.goto(link);
    const panel = page.locator('#recast');
    const direction = panel.getByLabel('选择方位');
    const hour = panel.getByLabel('选择时辰');
    const toggle = panel.getByRole('button', { name: '十二时辰表', exact: true });
    const table = panel.getByRole('group', { name: '十二时辰契合度' });
    const now = panel.locator('.affinity-now');
    const original = page.url();
    assert.match(await now.innerText(), /契合\s*\+5/);
    assert.match(await now.innerText(), /天时地利/);
    let requests = 0;
    page.on('request', request => {
        if (new URL(request.url()).pathname === '/api/fortune') requests++;
    });

    await direction.selectOption('');
    assert.match(await now.innerText(), /请先选择方位/);
    assert.equal(await toggle.isDisabled(), true);
    await direction.selectOption('0');
    assert.equal(await toggle.getAttribute('aria-expanded'), 'false');
    await toggle.press('Enter');
    assert.equal(await toggle.getAttribute('aria-expanded'), 'true');
    assert.equal(await table.getByRole('button').count(), 12);
    assert.equal(await table.locator('button[tabindex="0"]').count(), 1);
    const midnight = table.getByRole('button', { name: /子时/ });
    assert.equal(await midnight.getAttribute('aria-pressed'), 'true');
    assert.match(await midnight.getAttribute('aria-label') ?? '', /契合\s*\+5/);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 320);

    await direction.selectOption('4');
    const noon = table.getByRole('button', { name: /午时/ });
    assert.match(await noon.getAttribute('aria-label') ?? '', /契合\s*0/);
    await table.getByRole('button', { name: /巳时/ }).press('ArrowRight');
    await page.keyboard.press('Enter');
    assert.equal(await noon.getAttribute('aria-pressed'), 'true');
    assert.equal(await hour.inputValue(), '6');
    assert.match(await now.innerText(), /契合\s*0/);
    assert.match(await now.innerText(), /顺势而行/);
    await page.keyboard.press('Escape');
    assert.equal(await toggle.getAttribute('aria-expanded'), 'false');
    assert.ok(await toggle.evaluate(el => document.activeElement === el));
    await toggle.press('Enter');
    await page.keyboard.press('Tab');
    assert.ok(await noon.evaluate(el => document.activeElement === el));
    await page.keyboard.press('End');
    await page.keyboard.press('Shift+Tab');
    assert.ok(await toggle.evaluate(el => document.activeElement === el));
    await toggle.press('Enter');
    assert.match(await page.locator('#verse-title').innerText(), /天时地利/);
    assert.equal(page.url(), original);
    assert.equal(requests, 0);

    await panel.getByRole('button', { name: '换签', exact: true }).click();
    await page.locator('#verse-title').filter({ hasText: '顺势而行' }).waitFor();
    assert.equal(requests, 1);
    const params = new URL(page.url()).searchParams;
    assert.equal(params.get('direction'), '4');
    assert.equal(params.get('hour'), '6');
    await page.getByRole('button', { name: '五行解签' }).click();
    assert.match(await page.getByRole('dialog').innerText(), /本次契合\s*·\s*0/);
});

test('低契合的签可按推荐一键换签，日分与七十连不变，后退回到原签', async t => {
    const page = await start(t, 390);
    await page.goto('/report?uid=000123456&date=2026-12-11&scene=jinzhou&direction=3&hour=3&v=2');
    await page.locator('#verse-title').filter({ hasText: '留白待鹤' }).waitFor();
    const score = await page.locator('.score-sun strong').innerText();
    const pulls = async () => {
        await page.getByRole('button', { name: '全部 70 抽' }).click();
        return page.locator('.pull-draws li').evaluateAll(items => items.map(item => item.getAttribute('aria-label')));
    };
    const initial = await pulls();
    assert.equal(initial.length, 70);
    await page.getByRole('button', { name: '按推荐换签' }).click();
    await page.locator('#verse-title').filter({ hasText: '天时地利' }).waitFor();
    const params = new URL(page.url()).searchParams;
    assert.equal(params.get('direction'), '0');
    assert.equal(params.get('hour'), '1');
    assert.equal(await page.locator('.score-sun strong').innerText(), score);
    assert.deepEqual(await pulls(), initial);
    assert.match(await page.locator('.alignment').first().innerText(), /已取吉时吉方/);
    assert.equal(await page.getByRole('button', { name: '按推荐换签' }).count(), 0);
    await page.goBack();
    await page.locator('#verse-title').filter({ hasText: '留白待鹤' }).waitFor();
});

test('旧版响应没有五行明细时隐藏时辰表，仍能手动选择时辰', async t => {
    const page = await start(t, 768);
    await page.route('**/api/fortune', async route => {
        const response = await route.fetch();
        const body = await response.json();
        delete body.explanation;
        await route.fulfill({ response, json: body });
    });
    await page.goto(link);
    const panel = page.locator('#recast');
    await panel.getByLabel('选择时辰').selectOption('6');
    assert.equal(await panel.getByRole('button', { name: '十二时辰表' }).count(), 0);
    assert.equal(await panel.getByRole('button', { name: '换签', exact: true }).isEnabled(), true);
});
