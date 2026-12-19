# AGENTS.md

WutherLuck · 听潮问签：《鸣潮》非官方同人娱乐网站。玩家输入 6–12 位数字 UID，在今州、玄方城、星炬学院、拉古那、七丘五地择向择时（或一键摇签），得到当日日分、签文、五行契合与确定性的模拟七十连。线上部署于 Vercel（wuthering-luck.vercel.app）。本文件 2026-12-12 按 V2 重写；V1（单页检测器）的说明已失效，需要时看 git 历史。

## 技术栈与命令

Next.js 15.5 App Router + React 19 + TypeScript + Tailwind CSS 3.4。历法用 tyme4ts，图标用 lucide-react，签笺截图用按需加载的 html2canvas，无图表库（曲线和热力图是手写 SVG/CSS）。Node.js 22 或 24。

```bash
npm run dev        # 开发服务器 localhost:3000
npm run lint       # ESLint：app components lib tests
npm run typecheck  # next typegen && tsc --noEmit
npm test           # 单元测试：tsx --test tests/*.test.ts（Node Test Runner）
npm run build      # 生产构建，构建期同样会跑 lint 和类型检查
npm start          # 生产服务；e2e 必须对它跑，不要对 dev
npm run test:e2e   # 浏览器测试：tsx --test tests/*.e2e.ts（Playwright）
```

- e2e 需要先 `npm run build && npm start`。没装 Playwright 自带的 Chromium 时，用 `CHROMIUM_PATH` 指向本机 Chrome/Chromium；服务不在 3000 端口时设 `WL_ORIGIN`。
- 改完代码的完整验证是 lint、typecheck、test、build、e2e 五项；构建通过不代表 e2e 通过。
- 环境变量都可选，都在构建时读取，改了要重新构建。`NEXT_PUBLIC_SITE_URL` 是分享图等绝对地址的域名，未设置时依次用 Vercel 生产域名（`VERCEL_PROJECT_PRODUCTION_URL`）和 wuthering-luck.vercel.app，预览部署由 Next 自动换成预览域名；`NEXT_PUBLIC_CLOUD_SYNC` 与 `NEXT_PUBLIC_SUPABASE_*` 控制旧版云收藏（见「架构」）。

## 关键契约（改动前必读）

1. **七十连的出货序列必须与 V1 生产基线 `6b563d6` 逐抽一致。** `lib/dailyLuck.ts` 的 `getDailyBase` 依次从种子流取日分原值、幸运属性、抽卡种子这三项，顺序不能动（V2 日分已不用原值，但仍须照常取出）；`SeededRNG`、`SeededGachaSimulator`、概率与保底常量也不能动。角色名由独立的辅助随机流按卡池长度取下标分配，改卡池内容或键顺序只改名字、不改序列。`tests/fortune-pulls.test.ts` 对 6 组共 420 抽各存两个摘要：去掉角色名的序列摘要取自 V1，永远不能变；含角色名的全量摘要跟随当前卡池，改卡池时会失败，确认是有意为之再更新。2026-12-19 起相里要从常驻五星池移到限定池末尾（原版误放），历史七十连里约一半五星的名字因此与 V1 不同。序列里仍冻结着一处原版遗留：四星和五星的 `pullNumber` 恒为 0（先清零保底再赋值，界面不读这个字段），要修正须先确认。
2. **签号与推演的确定性。** `lib/verses.ts` 每地固定 24 支签，按「天时地利、顺势而行、静候潮生」各 8 支排列，数组下标就是签号，已分享的链接依赖这个顺序。抽签下标是 `档位 × 8 + 散列 % 8`，只会落在 0–23：不能重排，末尾追加的签也永远抽不到，扩充签库需要另定带版本号的抽签规则。`affinityTable` 的下标是方位 × 12 + 时辰，自动摇签和并列推荐都依赖这个顺序。`lib/fortune.ts` 里的散列键（`v2:phase:`、`v2:<uid>:<date>:<scene>:best|auto|verse:…`）改一个字就会改变所有玩家的签。
3. **日分规则。** 日分 = 15 + 0.7 × 七十连手气分位 + 5 × 日干对本命 + 3 × 时节对本命，四舍五入后限制在 0–100。手气分位由 `lib/pullLuck.ts` 把当天七十连按「出金数 → UP 五星数 → 首金早晚 → 四星数 → UP 四星数」编成排序键，再查 `lib/pullLuckTable.ts` 得到，0–100 近似均匀，所以等级比例与改前基本相同，而日分与七十连同向：三金以上至少 68 分，没出金至多 42 分。分位表由 `npx tsx scripts/pull-luck-table.ts` 抽样 100 万个签日生成，改了排序键就必须重新生成，单测会核对边界。时节按四立交节日换季，四立前十八日为土旺用事、时节属土，这样五种本命的全年修正均值都接近 0。换场景、方位、时辰、好友都不改变日分、幸运属性和七十连，只改变签文、契合与仪式。
4. **日期只认客户端的当地公历日。** 前端统一用 `lib/identity.ts` 的 `getLocalDateStr()`，不要用 `toISOString()` 取日期（那是 UTC）。服务端只拿请求里的 `date` 推算干支和节气，从不使用服务器时钟。子时是 23:00–01:00，但日分在当地零点更新。日期范围是 1900–2100 年（`validFortuneDate`）。
5. **隐私边界。** 个人链接只带本人 UID；只有用户主动复制对比链接时才带好友 UID。文字战绩和 PNG 签笺不写 UID，只显示昵称。昵称存在 sessionStorage（`wl:name:<uid>`，最多 20 字），最近 6 个 UID 存在 localStorage（`ww-luck-recent-uids`）。本命只存图鉴 id，个人链接和对比链接都会带上；好友打开时以链接为准，不写进对方本机，直到对方自己保存。`POST /api/fortune` 是无状态计算，返回 `Cache-Control: private, no-store`，不记日志、不落库；`/api/fortune/history` 固定返回 404。
6. **链接兼容。** `next.config.js` 把 V1 的 `/?uid=…` 重定向到 `/report`，把 `/?scene=…` 改写到 `/scene/<场景键>`。`lib/readingLink.ts` 对坏链接不发请求、不猜意图：只有单项错误时给出修复按钮，并保留其余有效参数。新增场景时同步改 `lib/contract.ts` 的 `sceneElements`、`lib/scenes.ts`、`lib/verses.ts`、`public/scenes/` 的六个图片文件（见「约定」），以及 `next.config.js` 里的场景键正则。
7. **安全响应头。** `next.config.js` 对所有路径下发 CSP 和 `X-Frame-Options: DENY` 等安全头，外部来源默认一律不放行：脚本和样式只允许同源与内联，图片和字体另放行 `data:`，图片还放行签笺预览用的 `blob:`，连接只允许同源。开启云收藏时自动放行 Supabase 域名；Vercel 预览构建（`VERCEL_ENV=preview`）自动放行工具栏与评论所需的 vercel.live 等来源，生产环境不放行。静态页无法使用 nonce，脚本只能靠 `'unsafe-inline'`，不要删。新增任何外部资源（字体、统计、图床、接口）都必须同步放行，否则会被浏览器静默拦截。响应头在构建时就固定了，改相关环境变量后要重新构建。
8. **命定共鸣者与本命。** `lib/destiny.ts` 用 `hashToSeed("v2:destiny:<uid>:<date>") % 总权重` 在 `lib/resonators.ts` 的图鉴里选人：基础权重 1，与当日幸运属性相同加 3，第一、二、三本命再加 6、4、3。它不读种子流，不改变日分、七十连和签文；场景只影响「同乡」这条缘由。改权重、散列键，或者增删、重排图鉴，都会改变所有人的命定共鸣者，`tests/destiny.test.ts` 锁了几组结果。图鉴 id 写进了分享链接（`bond=id.id.id`，最多三位，未知和重复的丢弃）和 localStorage `wl-bonds`（按 UID 分开，最多 12 个 UID），发布后不能改名。`hashToSeed` 的最高位恒为 0（取值 0…2^31−1），当 [0, 1) 小数用必须除以 2^31，除以 2^32 只会落在前一半：最初的实现因此让图鉴后半永远选不中，有单测守着。

## 架构

```
app/page.tsx                今州首页（静态）
app/scene/[scene]/page.tsx  另外四地首页（SSG，dynamicParams = false）
app/report/page.tsx         签笺报告：静态外壳，客户端用 POST 取数
app/api/fortune/route.ts    无状态求签；history/route.ts 固定 404
lib/contract.ts             请求与响应类型、方位和时辰常量、日期与下标校验
lib/fortune.ts              服务端计算：本命、日分、30+4 日窗口、契合择优、抽签
lib/affinity.ts             五行生克与 96 种组合的契合表（前端预览和服务端共用）
lib/dailyLuck.ts            种子哈希、LCG、保底抽卡模拟器、卡池
lib/pullLuck.ts             七十连手气：统计、排序键、查分位（日分基础项）；分位表 lib/pullLuckTable.ts 由脚本生成，勿手改
lib/readingLink.ts          分享链接的解析与修复；lib/record.ts：链接生成、最近 UID
lib/scenes.ts               五地名称、主色、时辰工具、会话昵称
lib/verses.ts               120 支签；lib/scoreTone.ts：四档运势色
lib/resonators.ts           共鸣者图鉴：模拟卡池的 29 位加池外 6 位，属性、武器、地区与原创签语
lib/destiny.ts              命定共鸣者与本命相逢；lib/bond.ts：本命的链接参数与本机存储
components/                 15 个客户端组件：Home、Compass、Choices、Scenery、ReportView、Reading、HourTable、PullResults、Destiny、BondPicker、TrendChart、HistoryHeatmap、ShareCard、Navbar、CloudSync；ReadingState 不含 'use client'，服务端的 Suspense 兜底和客户端都会用到
tests/                      *.test.ts 单元测试，*.e2e.ts 浏览器测试（tests/browser.ts 是启动器）
```

- 报告页的历史回看完全靠纯计算（`days` 窗口），不需要存储；任何「历史规律」类需求都先考虑纯计算实现。
- 报告页之间的导航用原生 History API 加 `wlPosition` 记录章节位置，`ReportView` 以查询串作为 `key` 整体重挂载，避免旧响应覆盖新签。
- 旧版云收藏（Supabase 魔法链接 + watchlist，`lib/supabase.ts`、`lib/account.ts`、`components/CloudSync.tsx`、`supabase/schema.sql`）默认关闭：只有同时设置 `NEXT_PUBLIC_CLOUD_SYNC=true` 和 `NEXT_PUBLIC_SUPABASE_URL`/`NEXT_PUBLIC_SUPABASE_ANON_KEY` 才会加载。新增云端功能必须保留「未配置即隐藏、行为与纯客户端一致」的降级方式。
- 路径别名 `@/*` 指向仓库根目录。

## 约定

- 文档、UI 文案和代码注释以简体中文为主。文案克制、不用 emoji，必须写明非官方、仅供娱乐，不能暗示问签能预测或改变游戏的实际概率。
- 视觉：深色国风，背景是场景插画，金色以细线出现（罗盘、分隔线、边框），不做大面积金色。改配色或布局前先读 `.impeccable.md`。样式按区域放在 `app/globals.css`（令牌与首页）、`app/report.css`、`components/details.css`、`components/share.css`、`components/destiny.css`；Tailwind 主要用于 `ww-*` 语义色。`hud-panel` 等 V1 的 HUD 类只剩旧版 CloudSync 在用，不要扩散。
- 运势色只用 `ww-danger`（0–24，凶）、`ww-amber`（25–39，平）、`ww-mint`（40–74，小吉与中吉）、`ww-gold`（75–100，大吉与超吉）四档，边界与 `lib/fortune.ts` 的等级一致；唯一来源是 `lib/scoreTone.ts`。
- 二进制素材必须先压缩再入库。场景图每地六个文件：横屏 `{id}.avif`/`{id}.webp`（1672×941，约 50–85KB/170–200KB），竖屏 `{id}-mobile.avif`/`.webp`（752×941，从横屏母图右侧裁出，约 30–57KB/100KB），场景卡 `{id}-card.avif`（416×234，约 6KB），占位图兼旧浏览器场景卡 `{id}-small.webp`（260×146，约 6KB）。浏览器优先取 AVIF、WebP 兜底：`components/Scenery.tsx` 的 `<picture>`、`--wide-set`/`--portrait-set`/`--card-set` 这几处 `image-set()`，以及 `components/ShareCard.tsx` 复用已加载横图的判断要一起改，否则同一页会把大图下载两遍。构图约束：主体只放在画面最右约 15%，横向 55%–88% 留给罗盘。`public/bg.webp` 是 V1 的背景，已无引用。
- 分享预览图是 `app/opengraph-image.jpg`（首页 1200×630 截图），换了今州场景图或首页版式后，先 `npm run build && npm start`，再运行 `npx tsx scripts/og-image.ts` 重新生成。
- 角色立绘只加载 `lib/portraits.ts` 里登记过来源和授权的文件，未登记的显示角色首字印章；流程见 `public/characters/README.txt`。
- 不往生产代码里加 `console.*`；`.next/` 等构建产物不入库。

## 参考

- `README.md`：面向玩家的介绍、玩法、隐私说明、文化与素材出处。`docs/DEVELOPMENT.md`：计算规则、交互细节、接口、验证与部署。
- `docs/WutherLuck-Handoff.md`、`docs/WutherLuck-Review-Prompt.md`：V2 合并前的审查交接，固定比较 `6b563d6` 与 `8c7a2fd`，属于历史记录。
- 后续方向：真机验证 iOS Safari、Android 分享面板和读屏器；英文界面；补充玄方城、拉古那的子地点签文；评估升级 Next 16。
