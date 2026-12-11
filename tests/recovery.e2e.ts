import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { start } from './browser';

const personal = '/report?uid=000123456&date=2024-02-29&scene=ragunna&direction=0&hour=0&v=2';

test('损坏的好友链接等待主动修复，只向接口发送原个人签的信息', async t => {
    const page = await start(t, 320);
    const bodies: unknown[] = [];
    page.on('request', req => {
        if (req.url().endsWith('/api/fortune')) bodies.push(req.postDataJSON());
    });
    await page.goto(personal + '&compare=1234&nickname=private');
    const alert = page.getByRole('main').getByRole('alert');
    assert.match(await alert.innerText(), /好友 UID/);
    assert.doesNotMatch(await alert.innerText(), /1234|private/);
    await page.goto(personal + '&compare=');
    assert.match(await alert.innerText(), /好友 UID/);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 320);
    assert.deepEqual(bodies, []);
    await page.getByRole('link', { name: '只看个人签' }).click();
    await page.locator('.score-sun').waitFor();
    assert.equal(page.url(), new URL(page.url()).origin + personal);
    assert.deepEqual(bodies, [{ uid: '000123456', date: '2024-02-29', scene: 'ragunna', direction: 0, hour: 0, v: 2 }]);
    await page.goto('/report?uid=12&scene=ragunna');
    await page.getByRole('link', { name: '回到拉古那问签' }).click();
    await page.locator('.home[data-scene="ragunna"]').waitFor();
    assert.equal(bodies.length, 1);
});

test('服务失败后按原输入重试，不改动好友、场景和时辰', async t => {
    const page = await start(t, 390);
    const url = personal + '&compare=654321';
    const bodies: unknown[] = [];
    await page.route('**/api/fortune', async route => {
        bodies.push(route.request().postDataJSON());
        if (bodies.length === 1) await route.fulfill({status: 503, body: 'temporary'});
        else await route.continue();
    });
    await page.goto(url);
    await page.getByRole('main').getByRole('alert').filter({hasText: '服务暂时不可用'}).waitFor();
    await page.getByRole('button', {name:'再试一次'}).press('Enter');
    await page.locator('.duel').waitFor();
    assert.equal(bodies.length, 2);
    assert.deepEqual(bodies[0], bodies[1]);
    assert.equal(page.url(), new URL(page.url()).origin + url);
});

test('日期下限只允许查看已有日分，回看首个有效日期后返回仍选中该日', async t => {
    const page = await start(t, 320);
    await page.setViewportSize({width:320, height:568});
    await page.goto('/report?uid=123456&date=1900-01-02');
    const day = page.locator('.month-heat button[aria-pressed=true]');
    await day.press('ArrowLeft');
    await day.press('ArrowLeft');
    await page.getByText('1900 年以前仅显示日分').waitFor();
    const read = page.getByRole('button', {name:'查看此日签'});
    assert.ok(await read.isDisabled());
    await day.press('ArrowRight');
    await read.click();
    await page.locator('.week-anchor time[datetime="1900-01-01"]').waitFor();
    await page.goBack();
    await day.locator('time[datetime="1900-01-01"]').waitFor();
    assert.ok(await day.evaluate(el =>
        el === document.activeElement && el.getBoundingClientRect().bottom <= innerHeight));
});

test('同一张今日签多次出现时，后退和前进各自恢复原有位置', async t => {
    const page = await start(t, 375);
    await page.clock.setFixedTime(new Date('2024-02-29T08:00:00Z'));
    await page.goto(personal);
    await page.getByRole('button', {name:'运势历'}).click();
    const selected = page.locator('.month-heat button[aria-pressed=true]');
    await selected.press('ArrowLeft');
    await page.getByRole('button', {name:'查看此日签'}).click();
    await page.getByRole('button', {name:'回到今日'}).click();
    await page.locator('#reading:focus').waitFor();
    assert.equal(new URL(page.url()).searchParams.get('date'), '2024-02-29');
    await page.goBack();
    await page.locator('.week-anchor time[datetime="2024-02-28"]').waitFor();
    await page.goBack();
    await page.locator('.month-heat button[aria-pressed=true]:focus time[datetime="2024-02-28"]').waitFor();
    await page.goForward();
    await page.locator('.week-anchor time[datetime="2024-02-28"]').waitFor();
    await page.goForward();
    await page.locator('#reading:focus').waitFor();
    assert.equal(new URL(page.url()).searchParams.get('date'), '2024-02-29');
});
