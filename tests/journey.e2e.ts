import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { start } from './browser';

test('旧版接口缺少解签明细时仍可看签和七十连', async t => {
    const page = await start(t, 768);
    await page.route('**/api/fortune', async route => {
        const response = await route.fetch();
        const body = await response.json();
        delete body.explanation;
        await route.fulfill({response, json: body});
    });
    await page.goto('/report?uid=123456');
    await page.locator('.verse-id').waitFor();
    await page.getByRole('status').filter({hasText: /解签完成，.+，\d+ 分/}).waitFor({state: 'attached'});
    assert.equal(await page.getByRole('button', {name:'五行解签'}).count(), 0);
    await page.getByRole('button', {name:'全部 70 抽'}).click();
    assert.equal(await page.locator('.pull-draws li').count(), 70);
});

test('长 UID 不截断，最近查询可以单独移除，好友输入也需完整校验', async t => {
    const page = await start(t, 375);
    await page.goto('/');
    await page.locator('.day-mark').filter({hasText:'时'}).waitFor();
    const uid = page.getByLabel('游戏 UID');
    const long = '0012345678901';
    await uid.fill(long);
    await uid.press('Enter');
    await page.getByRole('alert').filter({hasText:'数字 UID'}).waitFor();
    assert.equal(await uid.inputValue(), long);
    assert.equal(new URL(page.url()).pathname, '/');
    await uid.fill('000123456');
    await uid.press('Enter');
    const friend = page.getByLabel('好友 UID');
    await friend.fill(long);
    await friend.press('Enter');
    await page.getByRole('alert').filter({hasText:'数字 UID'}).waitFor();
    assert.equal(await friend.inputValue(), long);
    assert.equal(new URL(page.url()).searchParams.has('compare'), false);
    await page.getByRole('button', {name:'最近查询'}).click();
    await page.getByRole('button', {name:'移除 UID 000123456 的本机记录'}).click();
    await page.getByText('尚无查询记录').waitFor();
    assert.deepEqual(await page.evaluate(() => JSON.parse(localStorage.getItem('ww-luck-recent-uids')!)), []);
});

test('五行解签与选择一致，闰日回看并返回运势历，再回到当地今天', async t => {
    const page = await start(t, 390, 'America/Los_Angeles');
    await page.goto('/report?uid=123456&date=2024-03-01&scene=jinzhou&direction=3&hour=0&v=2');
    const click = (name: string) => page.getByRole('button', {name, exact:true}).click();
    await click('五行解签');
    const dialog = page.getByRole('dialog', {name: '五行解签'});
    assert.match(await dialog.innerText(), /东南属木，子时属水，今州属木/);
    assert.equal(await dialog.locator('.factors dt').count(), 5);
    await page.keyboard.press('Escape');
    await click('运势历');
    const last = page.locator('.month-heat button[aria-pressed=true]');
    await last.press('ArrowLeft');
    assert.match(await last.getAttribute('aria-label') ?? '', /2024-02-29/);
    const expectedScore = await last.locator('small').textContent();
    await click('查看此日签');
    await page.locator('.week-anchor time[datetime="2024-02-29"]').waitFor();
    assert.equal((await page.locator('.score-sun strong').textContent()) + '分', expectedScore);
    assert.equal(new URL(page.url()).searchParams.get('direction'), '3');
    await page.goBack();
    const restored = page.locator('.month-heat button[aria-pressed=true]:focus');
    await restored.waitFor();
    assert.match(await restored.getAttribute('aria-label') ?? '', /2024-02-29/);
    assert.ok(await restored.evaluate(el => {
        const rect = el.getBoundingClientRect();
        return rect.top >= document.querySelector('.sections')!.getBoundingClientRect().bottom && rect.bottom <= innerHeight;
    }));
    assert.equal(new URL(page.url()).searchParams.get('date'), '2024-03-01');
    await click('回到今日');
    const today = await page.evaluate(() => new Intl.DateTimeFormat('sv-SE').format(new Date()));
    await page.locator(`.week-anchor time[datetime="${today}"]`).waitFor();
    assert.equal(new URL(page.url()).searchParams.get('date'), today);
});

test('好友比较后聚焦双人结果，回退时保留章节，窄屏没有横向溢出', async t => {
    const page = await start(t, 320);
    await page.goto('/report?uid=123456789012&scene=septimont&date=2024-02-29');
    await page.getByRole('button', {name:'好友对比'}).click();
    await page.getByLabel('好友 UID').fill('000987654321');
    await page.getByRole('button', {name:'比一比'}).click();
    await page.locator('#compare:focus .duel').waitFor();
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 320);
    await page.goBack();
    await page.locator('#compare:focus').waitFor();
    assert.equal(await page.locator('.duel').count(), 0);
});
