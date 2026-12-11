import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { start } from './browser';
import { sceneIds, scenes } from '../lib/scenes';

test('旧地区链接冷开时直接加载七丘，旧对比链接保留所有查询参数', async t => {
    const page = await start(t, 375);
    const images: string[] = [];
    page.on('request', req => {
        const path = new URL(req.url()).pathname;
        if (path.startsWith('/scenes/') && !path.endsWith('-small.webp')) images.push(path);
    });
    await page.goto('/?scene=septimont');
    await page.locator('.home[data-scene="septimont"] .scenic-loaded').waitFor();
    assert.deepEqual([...new Set(images)], ['/scenes/septimont-mobile.webp']);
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

for (const width of [390, 1440]) {
    test(`${width}px 五地切换只加载匹配的大图，求签沿用同一幅背景`, async t => {
        const page = await start(t, width);
        const mobile = width === 390;
        const images: string[] = [];
        const asset = (id: string) => '/scenes/' + id + (mobile ? '-mobile' : '') + '.webp';
        page.on('request', req => {
            const path = new URL(req.url()).pathname;
            if (path.startsWith('/scenes/') && !path.endsWith('-small.webp')) images.push(path);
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
