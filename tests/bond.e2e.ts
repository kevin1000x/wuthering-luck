import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import type { Page } from 'playwright';
import { start } from './browser';

// 000003 在 2024-02-29 幸运属性冷凝；七十连第 9、38 抽灯灯，第 39 抽散华，第 70 抽长离。
const link = '/report?uid=000003&date=2024-02-29&scene=xuanfang&direction=0&hour=0&v=2';

async function open(page: Page, url: string) {
    await page.addInitScript({ content: `
        Object.defineProperty(navigator, 'clipboard', { value: {
            writeText: async (text) => { document.body.dataset.copied = text; },
        } });
    ` });
    await page.goto(url);
    const destiny = page.locator('#destiny');
    return {
        destiny,
        origin: new URL(page.url()).origin,
        copied: () => page.evaluate(() => document.body.dataset.copied ?? ''),
        name: destiny.locator('.destiny-name'),
        reasons: () => destiny.getByRole('list', { name: '命定缘由' }).getByRole('listitem').allTextContents(),
        status: () => destiny.locator('.bond-head small').textContent(),
        met: () => destiny.locator('.bond-list small').allTextContents(),
        stored: () => page.evaluate(() => JSON.parse(localStorage.getItem('wl-bonds') ?? '{}')['000003']?.ids),
        picker: async (button: string) => {
            await destiny.getByRole('button', { name: button }).click();
            const dialog = page.getByRole('dialog', { name: '本命共鸣者' });
            return {
                dialog,
                tile: (who: string) => dialog.getByRole('button', { name: new RegExp(`^${who}，`) }),
                note: () => dialog.getByRole('status').textContent(),
                save: async () => {
                    await dialog.locator('.bond-actions button').click();
                    await dialog.waitFor({ state: 'hidden' });
                },
            };
        },
    };
}

test('结缘本命后命定、七十连高亮、分享链接与战绩一起更新，刷新后仍在', async t => {
    const page = await start(t, 1440);
    const view = await open(page, link);
    await view.name.filter({ hasText: '今汐' }).waitFor();
    assert.deepEqual(await view.reasons(), ['同在瑝珑']);
    assert.equal(await view.status(), '尚未结缘');
    assert.equal(await page.locator('.pull-bond').count(), 0);

    const picker = await view.picker('结缘本命');
    assert.equal(await picker.dialog.locator('.bond-actions button').isDisabled(), true, '未改动时不能结缘');
    await picker.tile('散华').click();
    await picker.tile('长离').click();
    await picker.tile('今汐').click();
    assert.equal(await picker.note(), '今汐记为第三本命。');
    assert.equal(await picker.tile('守岸人').getAttribute('aria-disabled'), 'true');
    await picker.tile('守岸人').click({ force: true }); // 满员时仍可点，用提示说明原因
    assert.equal(await picker.note(), '本命已满三位，先移除一位再选。');
    assert.equal(await picker.tile('守岸人').getAttribute('aria-pressed'), 'false');
    await picker.dialog.getByRole('button', { name: '移除第三本命今汐' }).click();
    assert.equal(await picker.note(), '已移除今汐。');
    await picker.save();

    await view.destiny.getByRole('status').filter({ hasText: '已结缘：散华、长离。' }).waitFor();
    assert.equal(await view.name.textContent(), '珂莱塔');
    assert.deepEqual(await view.reasons(), ['幸运属性同为冷凝']);
    assert.equal(await view.status(), '已结缘 2 位');
    assert.deepEqual(await view.met(), ['七十连第 39 抽相逢', '七十连第 70 抽相逢']);
    assert.deepEqual(await view.stored(), ['sanhua', 'changli']);

    assert.equal(await page.locator('.pull-bond').textContent(), '本命相逢 · 第 39 抽 散华、第 70 抽 长离');
    await page.getByRole('button', { name: '全部 70 抽' }).click();
    assert.deepEqual(await page.locator('.pull-draws li[data-bond]').evaluateAll(items =>
        items.map(item => item.getAttribute('aria-label'))), ['第39抽 4星 散华  本命', '第70抽 5星 长离 UP 本命']);

    await page.getByRole('button', { name: '复制链接', exact: true }).click();
    assert.equal(await view.copied(), view.origin + link + '&bond=sanhua.changli');
    await page.getByRole('button', { name: '复制战绩' }).click();
    assert.match(await view.copied(), /命定共鸣者 珂莱塔 · 本命相逢 2 次/);
    assert.doesNotMatch(await view.copied(), /000003/);

    await page.reload();
    await view.name.filter({ hasText: '珂莱塔' }).waitFor();
    assert.equal(await view.status(), '已结缘 2 位');
    assert.equal(new URL(page.url()).searchParams.has('bond'), false, '本机记录不写回地址栏');
});

test('320 像素窄屏：链接里的本命优先于本机，重选后存进本机并从链接去掉', async t => {
    const page = await start(t, 320);
    const view = await open(page, link + '&bond=lumi.nobody.lumi');
    await view.name.filter({ hasText: '折枝' }).waitFor();
    assert.deepEqual(await view.reasons(), ['幸运属性同为冷凝', '同在瑝珑']);
    assert.equal(await view.status(), '随分享链接而来');
    assert.deepEqual(await view.met(), ['七十连第 9、38 抽相逢']);
    assert.equal(await view.stored(), undefined, '打开链接不写本机');
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), '窄屏不出现横向滚动');
    await page.getByRole('button', { name: '复制链接', exact: true }).click();
    assert.equal(await view.copied(), view.origin + link + '&bond=lumi', '复制时去掉未知与重复的本命');

    const picker = await view.picker('更换本命');
    assert.ok(await picker.dialog.evaluate(el => el.scrollWidth <= el.clientWidth), '选择面板不横向溢出');
    await picker.dialog.getByRole('button', { name: '移除第一本命灯灯' }).click();
    assert.equal(await picker.dialog.locator('.bond-actions button').textContent(), '清空本命');
    await picker.dialog.getByRole('button', { name: '冷凝', exact: true }).click();
    assert.equal(await picker.tile('今汐').count(), 0, '按属性筛选');
    await picker.dialog.getByRole('button', { name: '衍射', exact: true }).click();
    await picker.tile('今汐').click();
    await picker.save();

    await view.destiny.getByRole('status').filter({ hasText: '已结缘：今汐。' }).waitFor();
    assert.equal(new URL(page.url()).searchParams.has('bond'), false);
    assert.equal(await view.name.textContent(), '今汐');
    assert.deepEqual(await view.reasons(), ['第一本命', '同在瑝珑']);
    assert.equal(await view.status(), '已结缘 1 位');
    assert.deepEqual(await view.met(), ['当日七十连未遇']);
    assert.deepEqual(await view.stored(), ['jinhsi']);
});
