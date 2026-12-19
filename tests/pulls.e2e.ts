import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import type { Page } from 'playwright';
import { start } from './browser';

function labels(page: Page) {
    return page.locator('.pull-draws li').evaluateAll(items =>
        items.map(item => (item.getAttribute('aria-label') ?? '').trim()));
}

async function allDraws(page: Page) {
    await page.getByRole('button', { name: '全部 70 抽' }).click();
    const all = await labels(page);
    assert.equal(all.length, 70);
    all.forEach((label, index) => assert.match(label, new RegExp(`^第${index + 1}抽 [345]星 .+`)));
    return all;
}

async function selectGroup(page: Page, group: number) {
    const last = group * 10;
    const name = new RegExp(String.raw`第\s*${group}\s*组\s*[，,]\s*第\s*${last - 9}\s*至\s*${last}\s*抽`);
    const button = page.getByRole('button', { name });
    await button.click();
    assert.equal(await button.getAttribute('aria-pressed'), 'true');
}

test('320 像素窄屏逐组回看零金七十连，筛选保留原始抽次', async t => {
    const page = await start(t, 320);
    await page.goto('/report?uid=130005&date=2026-12-11');
    const all = await allDraws(page);
    assert.equal(all.filter(label => label.includes('抽 5星')).length, 0);
    assert.match(await page.locator('.pull-overview').innerText(), /未出五星/);
    assert.equal(await page.getByRole('button', { name: '重播' }).isVisible(), false);

    for (let group = 1; group <= 7; group++) {
        await selectGroup(page, group);
        assert.deepEqual(await labels(page), all.slice(group * 10 - 10, group * 10), `第 ${group} 组`);
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 320);
    }
    await page.getByRole('button', { name: '4★及以上' }).click();
    assert.deepEqual(await labels(page), all.filter(label => label.includes('抽 4星')));
    assert.deepEqual(await allDraws(page), all);
});

test('桌面重播仅回放选中的十抽，双金序号和筛选结果不变', async t => {
    const page = await start(t, 1440);
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.goto('/report?uid=123456789&date=2026-12-31');
    const all = await allDraws(page);
    assert.deepEqual(all.filter(label => label.includes('抽 5星')), [all[21], all[57]]);
    assert.match(await page.locator('.pull-overview').innerText(), /首金.*第\s*22\s*抽/);
    await selectGroup(page, 6);
    const sixth = all.slice(50, 60);
    assert.deepEqual(await labels(page), sixth);

    // 等切组动画结束后再监听，避免把首次揭晓误判为重播。
    await page.locator('.pull-draws').evaluate(async list => {
        await Promise.all(list.getAnimations({ subtree: true }).map(animation => animation.finished));
    });
    const replay = await page.evaluateHandle(() => {
        const state = { started: false };
        document.addEventListener('animationstart', event => {
            if (event.target instanceof Element && event.target.matches('.pull-draws li')) state.started = true;
        });
        return state;
    });
    await page.getByRole('button', { name: '重播' }).click();
    await page.waitForFunction(state => state.started, replay);
    assert.deepEqual(await labels(page), sixth);
    await page.getByRole('button', { name: '4★及以上' }).click();
    assert.deepEqual(await labels(page), all.filter(label => /抽 [45]星/.test(label)));
    assert.deepEqual(await allDraws(page), all);
});
