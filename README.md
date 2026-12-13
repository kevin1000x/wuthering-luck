# 听潮问签 · WutherLuck 2.0

《鸣潮》非官方同人娱乐工具。输入 6–12 位数字 UID，选一个场景，点罗盘或拖动指针定向，再选时辰。也可以直接摇签。无需注册。

[English](#english) · [项目网站](https://wuthering-luck.vercel.app)

![听潮问签：今州夜景、八卦罗盘与五处问签地](app/opengraph-image.jpg)

## 五地问签

| 地区 | 站内五行 | 仪式 | 背景与人物资料 |
| --- | --- | --- | --- |
| 瑝珑 · 今州 | 木 | 惊蛰启签 | [边庭](https://www.bilibili.com/opus/945803505720885337) · [今汐](https://www.bilibili.com/opus/932359506698960902) |
| 瑝珑 · 玄方城 | 金 | 活字落印 | [机关与园林设计访谈](https://www.guancha.cn/economy/2026_08_07_826469.shtml) · [秧秧·玄翎](https://www.taptap.cn/moment/815896824706502386) |
| 拉海洛 · 星炬学院 | 火 | 点亮星炬 | [拉海洛](https://bilibili.com/opus/1150147651539304472) · [琳奈](https://taptap.cn/moment/743058845038807639) |
| 黎那汐塔 · 拉古那 | 水 | 水镜揭面 | [拉古那城](https://www.taptap.cn/moment/621751856925769819) · [洛可可](https://www.bilibili.com/opus/1023275447176134664) |
| 黎那汐塔 · 七丘 | 土 | 桂冠加冕 | [七丘](https://taptap.cn/moment/681995671795926940) · [奥古斯塔](https://taptap.cn/moment/699210252721062581) |

每地 24 支原创签，按三档契合度各收录 8 支。每签包含签名、签诗、解读、游戏内地点和趣味动作。地区配属、权重和仪式是本站的创作，不代表官方设定，也不能预测或改变真实唤取概率。

桌面端首页底部的五地条会展开当前地区，悬停或用键盘聚焦可预览其他地区，点选即切换。

在首页点选八方、拖动指针或用方向键定向。点盘心或按求签按钮即可揭晓。报告将实选和推荐并列，推荐组合更契合时可直接点「按推荐换签」，点「五行解签」可查看日分修正与五项契合明细。日分按等级分为四色：0–24 分（大凶、小凶）为赤，25–39 分（平）为琥珀，40–74 分（小吉、中吉）为薄荷，75–100 分（大吉、超吉）为金。通过章节栏可以直接到达换签面板、模拟七十连、运势历和好友对比。

「择境换签」在已选方位下提供十二时辰表。金色时辰标记该方位下的最高契合，「此地最佳」表示当前组合已达到当前场景 96 种搭配中的最高值。用方向键移动，回车选定，Esc 收起。预览复用服务端契合算法，在浏览器本地计算，直到点「换签」或切换场景才重新请求签文。

运势历从周一开始排列。点选日期或用方向键移格，Home 和 End 可跳到首尾。选中历史日期并点击「查看此日签」，即可沿用当前地点、方位、时辰与好友回看该日。历史分数和模拟抽取都根据所选日期重新计算。点「回到今日」可返回设备所在地的今天。

浏览器后退时，运势历会选中上一次回看的日期并恢复键盘焦点。每次访问同一张签的位置单独保存，不需要云端记录。

模拟七十连的声谱每段对应十抽。短、中、长刻度分别表示三星、四星、五星。点选任一组查看连续十抽，也可只看四星以上或全部抽次。重播只会重放当前筛选结果的揭晓动画。

## 计算规则

- 客户端按当地午夜换日。日干和节气由服务端按提交的公历日期使用 [tyme4ts](https://github.com/6tail/tyme4ts) 推算，按立春、立夏、立秋、立冬交节日换季，四立之前各十八日为土旺用事、时节属土（取《素问·太阴阳明论》「各十八日寄治」之说）。五行时节各占全年约五分之一，五种个人五行的全年季节修正均值都接近 0。子时跨 23 时至次日 1 时，日分仍在零点更新。
- UID 单独派生个人五行。相对目标，生我、同我、我生、我克、克我分别计 2、1、0、−1、−2。
- 日分为 15 加原始分数的 70%，加日干对个人的关系值乘 5，再加季节对个人的关系值乘 3，四舍五入并限定在 0–100。趋势、热力图和好友使用同一算法。V2 会重新推算旧日期的日分。
- 契合值合计方位对个人、时辰对个人、方位对场景、时辰对场景和时辰对日干五项。4 分以上含 4 分为天时地利，0 到 3 分为顺势而行，其余为静候潮生。推荐从同一地区的 96 种组合中取最高者，并列时按固定种子选择。
- 模拟七十连在浏览器本地复用原版随机序列。V2 选签独立计算，换场景、调时辰或重播都不改变该签日的逐抽结果。

文化参考包括[四川博物院的罗盘展](https://artsandculture.google.com/story/NwUh8_iOJNTQLw?hl=zh-CN)、[《易传·说卦》](https://zh.wikisource.org/zh-hans/易傳/說卦)、[五行生克](https://zyj.beijing.gov.cn/dwjlxxw/whcb/202203/t20220329_2642280.html)及香港天文台的[干支时辰](https://www.hko.gov.hk/sc/gts/time/stemsandbranches.htm)和[二十四节气](https://www.hko.gov.hk/sc/gts/time/24solarterms.htm)。

## 开发与验证

使用 Node.js 22 或 24 与 npm。应用采用 Next.js 15 App Router、React 19、TypeScript、Tailwind CSS、SVG 和按需加载的 html2canvas。部署需要支持 Next.js 服务端路由的环境。

```sh
npm ci
npm run dev
```

本地访问 http://localhost:3000 。无需环境变量或数据库。部署到自有域名时，可在构建前把 `NEXT_PUBLIC_SITE_URL` 设为站点地址（如 `https://example.com`），分享预览图会使用该域名；部署在 Vercel 上可以不设。停止开发服务器后进行完整验证。

```sh
npm run lint
npm run typecheck
npm test
npm run build
npm start
```

启动生产服务后，另开终端执行 `npx playwright install chromium` 和 `npm run test:e2e`，检查罗盘手势、跨场景换签、输入校验、日历回看、会话昵称、弹窗焦点与分享。已有 Chromium 时直接指定 `CHROMIUM_PATH` 即可。默认使用本机 3000 端口，可通过 `WL_ORIGIN` 修改。

换了今州场景图或首页版式后，在生产服务运行时执行 `npx tsx scripts/og-image.ts`（同样读取 `WL_ORIGIN` 和 `CHROMIUM_PATH`），重新生成分享预览图 `app/opengraph-image.jpg`。

## 接口与数据

`POST /api/fortune` 接收 JSON。示例包含可选的好友、方位、时辰参数，方向从正北开始顺时针编号 0–7，时辰从子时开始编号 0–11。省略其中一项或两项时自动补齐。日期范围为 1900–2100 年。

```json
{"uid":"000123456","date":"2026-12-11","scene":"jinzhou","direction":0,"hour":0,"compare":"000654321","v":2}
```

场景键按上表顺序为 `jinzhou`、`xuanfang`、`lahai`、`ragunna`、`septimont`。响应类型见 [FortuneReport](lib/contract.ts)，含签日前 29 天至后 4 天的 34 个日分。非法输入（包括好友 UID 与本人相同）返回 400，计算异常返回 500。接口禁用缓存，应用不记录请求正文、不将结果写入数据库。

- 旧版 `/?uid=…` 和 `/report?uid=…&compare=…` 继续可用。未指定日期时采用访问者当地日期。分享按钮会生成带版本、固定日期、地区、方位与时辰的链接。
- 五地静态入口为 `/scene/<场景键>`，同时兼容原来的 `/?scene=<场景键>`。每地都有横屏、竖屏两张主图和一张场景卡缩略图，优先提供 AVIF、以 WebP 兜底，浏览器按屏幕比例和格式支持选择。新增场景时同步更新 `next.config.js` 中兼容旧链接的场景键。
- 首页换景会更新地址，今州使用 `/`。复制场景地址不会带上未提交的 UID 和昵称。报告链接若仅有好友、日期或择向择时一类信息有误，页面会说明问题，玩家主动选择修复后才重新求签。连接失败可按原参数重试。
- 响应的 `explanation` 提供签日五行、时节五行、基础分、两项日分修正、五项契合与地区最高契合值。展示端收到缺少明细的旧版响应时，仅隐藏「五行解签」入口。
- UID 随请求发送到本站，并显示在报告 URL 中，可能出现在浏览历史和托管平台的访问日志里。「复制链接」仅附带本人 UID。「复制对比链接」和对比页地址包含双方 UID。文字战绩和 PNG 不主动附带 UID，昵称会显示在两者中。手机生成图片后可直接长按保存，支持文件分享的浏览器可调用系统分享面板。链接贴到社交平台时，预览统一显示首页截图，预览信息不含 UID。
- 本机保留最近 6 个 UID。「最近查询」可以单条移除本机列表记录，保留本标签页的会话昵称。清除站点数据可全部移除。
- 所有页面都带 CSP 等安全响应头。生产环境只加载本站资源，图片和字体另允许 `data:`，图片还允许签笺预览用的 `blob:`。新增外部字体、统计或接口时须同步修改 `next.config.js`，否则会被浏览器拦截。Vercel 预览部署会额外放行工具栏与评论所需的 vercel.live。
- `GET` 与 `POST /api/fortune/history` 均返回 404。云端签簿关闭。旧版收藏入口默认隐藏。后续仅在核实 Supabase 可用、收藏表及行级权限完备后，按 `.env.local.example` 显式启用独立的云收藏功能。

## 素材与许可

五地场景图（横屏、竖屏与场景卡）由 gpt-image-2.6 生成，均为原创环境插画，建筑皆为虚构。站点图标、罗盘与地区印记使用 SVG。标题使用 [Ma Shan Zheng](https://github.com/googlefonts/mashanzheng) 字体子集，附 [SIL OFL 许可](public/fonts/MaShanZheng-OFL.txt)。角色资料仅用于研究。立绘未获得适用授权时使用角色首字印章，参见[素材清单](public/characters/README.txt)和[库洛同人创作指引](https://www.kurobbs.com/mc/post/1197601312119353344)。

项目代码采用 [MIT](LICENSE) 许可。游戏相关商标与素材权利属于原权利人。

## English

WutherLuck is an unofficial Wuthering Waves fan site. Choose a scene, direction and two-hour period, or let the compass choose. A stateless Next.js endpoint calculates a daily score and a reading. All five scenes share that score and the same deterministic 70 simulated pulls per UID and date. The results are for entertainment only.

Use Node.js 22 or 24 and run `npm ci` followed by `npm run dev`. The app works without a database. Reports send UIDs to the site for processing. Links include UIDs, while text and PNG exports omit them by default. The browser remembers six recent UIDs, and nicknames stay in session storage. When self-hosting on your own domain, set `NEXT_PUBLIC_SITE_URL` before building so link previews use it. Pages send a same-origin Content-Security-Policy, so any new external resource must be allowed in `next.config.js`.
