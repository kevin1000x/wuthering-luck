# AGENTS.md

鸣潮运势检测器（Wuthering Waves Fortune Detector）— 纯前端趣味应用：输入游戏 UID，生成确定性的每日运势、模拟三十连抽卡与趋势图。线上部署于 Vercel（wuthering-luck.vercel.app）。

## 技术栈与命令

Next.js 14（App Router）+ React 18 + TypeScript + Tailwind CSS 3.4。图表用 Recharts，图标用 lucide-react。分享海报用 Canvas 2D 直接绘制。

```bash
npm run dev      # 开发服务器 localhost:3000
npm run build    # 生产构建
npm run lint     # ESLint（extends next/core-web-vitals + next/typescript）
npx tsc --noEmit # 类型检查（没有独立的 typecheck script）
npm test         # node:test，经 tsx 跑 tests/。只覆盖偏好、命定和运势种子契约
```

不要虚构别的测试命令。

## ⚠️ 关键坑点（务必先读）

1. **`next.config.js` 同时忽略了构建期的 TypeScript 错误和 ESLint 错误**。因此 `npm run build` 通过不代表代码正确——改完代码必须手动跑 `npx tsc --noEmit` 和 `npm run lint`。
2. **确定性 RNG 契约**：`lib/dailyLuck.ts` 用 djb2 变体哈希把 `${userId}_${date}_${salt}` 转为种子，再经 LCG 驱动运势分数与抽卡模拟。改哈希函数、salt 字符串、LCG 参数或抽卡常量（保底/概率）都会改变所有老 UID 的历史结果，需确认是否有意为之。`data/banners.json` 的成员和顺序只影响辅助随机流点到的角色名，不改变种子、运势分数或稀有度序列；非必要不要重排。
3. **日期统一用本地时区**：全站经 `lib/dailyLuck.ts` 的 `getLocalDateStr()` 生成 YYYY-MM-DD；不要再直接用 `toISOString()` 取日期（那是 UTC，东八区要到早上 8 点才换日）。2026-08-27 由 UTC 改为本地时区，此后种子才按当地日期翻转。
4. **背景图是 `public/bg.webp`（约 120KB）**。原始 7.3MB PNG 已移除（git 历史可寻）；今后新增任何二进制素材必须先压缩再入库。
5. `.next/` 曾被误提交过，现已在 `.gitignore` 中——不要再把构建产物加回版本库。

## 架构边界

```
app/page.tsx         首页，整块 'use client'：UID 输入
app/report/page.tsx 结果页。useSearchParams 包在 Suspense 里
app/layout.tsx      根布局、字体（Inter/Rajdhani）、SEO metadata
app/globals.css     全局样式：鸣潮深色主题、玻璃拟态、金色光效动画、body 背景（bg.webp）
components/         展示组件，全部 'use client'
lib/dailyLuck.ts    运势种子、LCG、保底抽卡。只从 gachaRoster 取点名，个性化代码不得 import 它来改随机流
lib/gachaRoster.ts  抽卡点名与立绘 slug。不带图鉴标签，也不跑校验器
lib/characterCatalog.ts 按需读 data/characters.json 的标签。不把校验器打进浏览器包
lib/preference.ts   本命 localStorage。读回先做结构校验，标签在读回时重算
lib/preferenceModel.ts 成对选择的岭回归最大后验、期望信息增益选题。不碰运势 RNG
lib/compat.ts       分享码、JSON、共同本命和双人运势。不建账号
lib/destiny.ts      命定共鸣者、心愿对照、签文。独立盐，不推进运势 RNG
lib/posters.ts      每日运势签、本命角色海报、双人运势海报。年度报告预留 annual-resonator
data/               角色图鉴、立绘 slug、版本与可抽取卡池（与概率/保底分离）
```

- 所有计算都在浏览器端完成；**默认零后端、不上传数据**。可选的 Supabase 云端同步（魔法链接登录 + watchlist 收藏表，`lib/supabase.ts`/`lib/account.ts`/`components/CloudSync.tsx`，建表脚本 `supabase/schema.sql`）仅在配置了 `NEXT_PUBLIC_SUPABASE_*` 环境变量后启用，未配置时 UI 自动隐藏、行为与纯客户端一致——新增云端功能必须保持这一降级约定。
- 历史运势不落库：`getFortuneForDate` 可按日期确定性推演，任何"历史规律"类需求优先纯计算实现（见 `components/HistoryHeatmap.tsx`）。
- 引入新组件时沿用现有模式：顶部 `'use client'`。运势类型从 `@/lib/dailyLuck` 取；本命类型从 `@/lib/preference` 取。
- 路径别名 `@/*` 映射到仓库根目录。

## 约定

- 文档、UI 文案、代码注释均以简体中文为主；组件文案带游戏化风格和 emoji（如 🌟 大吉）。
- 视觉规范：深色主题、玻璃拟态卡片、金色发光强调色；全局样式集中在 `globals.css`，Tailwind 类内联使用。改配色/布局前先读 `.impeccable.md`（设计上下文与五条设计原则）；运势语义色只用 `ww-gold/ww-mint/ww-amber/ww-danger` 四档，不要引入裸 emerald/orange/red。2026-09-06 重设计后新增 HUD 设计层（`globals.css` 底部）：`hud-panel/corner-brackets/panel/section-head/reveal-in/scanline`——卡内子面板用平色 `.panel` 而非玻璃，玻璃只做顶层容器；金色以"线"而非"面"出现。
- 音频/敏感日志约定不存在；不要往生产代码里加 console.log。
- **角色名与立绘**：模拟抽卡每日 `DAILY_PULL_COUNT = 70` 抽；浏览器只读 `data/banners.json`、`data/characterNames.json` 和 `data/characterImages.json`（`lib/gachaRoster.ts`）。图鉴标签留在 `data/characters.json`，按需从 `lib/characterCatalog.ts` 读取。完整校验只在 `npm run validate:characters`。辅助 RNG 独立于保底主随机流——调整卡池内容不会改变出货序列，只会改变展示名称。每个角色的 `availability` 必须和所在卡池一致。头像按 `public/characters/{slug}.png` 加载，缺图时 UI 自动用稀有度渐变占位。漂泊者等不可抽取角色可以进图鉴，不能进卡池。

## 下一步方向（2026-08-27 更新）

上一轮工程清理已完成：bg.webp 替代 7MB PNG、构建期 TS/ESLint 把关恢复、日期切本地时区、参考文件与过时文档已删（git 历史可查）、补齐 LICENSE。

产品向待办：
- ~~社交传播最小闭环~~ ✅ 2026-09-07 已完成：URL 分享链接（`?uid=`自动检测、`?compare=`对比）、文字战绩复制、最近 UID 本地记忆（`lib/record.ts`）。
- ~~历史运势日历热力图~~ ✅ 已在结果页，按日期推演，不落库。
- 英文界面 i18n（鸣潮有全球服受众）。

## 参考资料

抽卡参数（概率/保底/抽数）集中在 `lib/dailyLuck.ts` 常量区；角色图鉴、立绘 slug 与可抽取卡池在 `data/`，改完跑 `npm run validate:characters`。项目背景见 `README.md`。旧版多卡池完整参考实现已于 2026-08-27 删除，需要时从 git 历史（`75fd4f7~1` 之前）找回 `lib/WutheringWavesGacha.reference.ts`。
