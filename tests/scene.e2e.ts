import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { start } from './browser';
import { sceneIds, scenes } from '../lib/scenes';

test('旧地区链接冷开时直接加载七丘，旧对比链接保留所有查询参数', async t => {
    const page = await start(t, 375);
    const images: string[] = [];
    page.on('request', req => {
        const path = new URL(req.url()).pathname;
        if (path.startsWith('/scenes/') && !/-(small\.webp|card\.avif)$/.test(path)) images.push(path);
    });
    await page.goto('/?scene=septimont');
    await page.locator('.home[data-scene="septimont"] .scenic-loaded').waitFor();
    assert.deepEqual([...new Set(images)], ['/scenes/septimont-mobile.avif']);
    await page.goto('/?uid=000123456&compare=000987654&scene=lahai&date=2024-02-29&hour=0&direction=0');
    await page.locator('.report[data-scene="lahai"] .duel').waitFor();
    const target = new URL(page.url());
    assert.equal(target.pathname, '/report');
    assert.deepEqual(Object.fromEntries(target.searchParams), {
        uid:'000123456', compare:'000987654', scene:'lahai', date:'2024-02-29', hour:'0', direction:'0',
    });
    await page.getByRole('link', {name:'重新问签'}).click();
    await page.locator('.home[data-scene="lahai"]').waitFor();
});

test('切换只替换地点路径，保留输入和焦点，刷新与报告后退都可复现', async t => {
    const page = await start(t, 390);
    await page.goto('/?scene=septimont&nickname=test&compare=123456');
    await page.locator('.home[data-scene="septimont"] .scenic-loaded').waitFor();
    const origin = new URL(page.url()).origin;
    const uid = page.getByLabel('游戏 UID');
    const direction = page.getByLabel('选择方位');
    const hour = page.getByLabel('选择时辰');
    await uid.fill('000123456');
    await direction.selectOption('0');
    await hour.selectOption('11');
    const switchTo = async (scene: keyof typeof scenes) => {
        const depth = await page.evaluate(() => history.length);
        const button = page.getByRole('button', { name: new RegExp(scenes[scene].name) });
        await button.press('Enter');
        await page.locator(`.home[data-scene="${scene}"] .scenic-loaded`).waitFor();
        assert.equal(page.url(), origin + (scene === 'jinzhou' ? '/' : '/scene/' + scene));
        assert.equal(await button.evaluate(el => document.activeElement === el), true);
        assert.equal(await page.evaluate(() => history.length), depth);
    };
    await switchTo('jinzhou');
    await switchTo('xuanfang');
    await switchTo('ragunna');
    assert.equal(await uid.inputValue(), '000123456');
    assert.equal(await direction.inputValue(), '0');
    assert.equal(await hour.inputValue(), '11');

    // 原始页面来自七丘，后退时以替换后的拉古那路径为准。
    await page.getByRole('button', {name:'起盘求签'}).click();
    await page.locator('.report[data-scene="ragunna"] .score-sun').waitFor();
    await page.goBack();
    await page.locator('.home[data-scene="ragunna"] .scenic-loaded').waitFor();
    assert.equal(page.url(), origin + '/scene/ragunna');
    await page.reload();
    await page.locator('.home[data-scene="ragunna"] .scenic-loaded').waitFor();

    // 从非默认静态页切回今州时，后退也不能错误地恢复原静态场景。
    await switchTo('jinzhou');
    await uid.fill('000123456');
    await uid.press('Enter');
    await page.locator('.report[data-scene="jinzhou"] .score-sun').waitFor();
    await page.goBack();
    await page.locator('.home[data-scene="jinzhou"] .scenic-loaded').waitFor();
    assert.equal(page.url(), origin + '/');
});

for (const width of [390, 1440]) {
    test(`${width}px 五地切换只加载匹配的大图，求签沿用同一幅背景`, async t => {
        const page = await start(t, width);
        const mobile = width === 390;
        const images: string[] = [];
        const asset = (id: string) => '/scenes/' + id + (mobile ? '-mobile' : '') + '.avif';
        page.on('request', req => {
            const path = new URL(req.url()).pathname;
            if (path.startsWith('/scenes/') && !/-(small\.webp|card\.avif)$/.test(path)) images.push(path);
        });
        await page.goto('/');
        await page.locator('.day-mark').filter({hasText: '时'}).waitFor();
        for (const scene of sceneIds) {
            await page.getByRole('button', { name: new RegExp(scenes[scene].name) }).click();
            const img = page.locator(`.experience[data-scene="${scene}"] .scenic-bg img`);
            await img.waitFor({state: 'attached'});
            const path = await img.evaluate(async (el: HTMLImageElement) => {
                await el.decode();
                return new URL(el.currentSrc).pathname;
            });
            assert.equal(path, asset(scene));
        }
        assert.deepEqual([...new Set(images)].sort(), sceneIds.map(asset).sort());
        images.length = 0;
        await page.getByLabel('游戏 UID').fill('123456789');
        await page.getByRole('button', {name:'一键摇签'}).click();
        await page.locator('.score-sun').waitFor();
        assert.equal(new URL(page.url()).searchParams.get('scene'), 'septimont');
        assert.ok(images.every(src => src === asset('septimont')), '结果页不应再加载其它尺寸');
        assert.ok(await page.locator('.score-sheet').evaluate(el =>
            getComputedStyle(el, '::before').backgroundImage.includes(
                document.querySelector<HTMLImageElement>('.scenic-bg img')!.currentSrc
            )));
    });
}
