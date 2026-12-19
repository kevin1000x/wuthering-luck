# WutherLuck V2 独立审查交接

2026-12-12（UTC） · [kevin1000x/wuthering-luck](https://github.com/kevin1000x/wuthering-luck)

## 给审查代理的任务

请按 [全面独立审查任务](./WutherLuck-Review-Prompt.md) 执行审查并交付报告。本文提供版本基线、产品约束、代码入口和复现样例。

请独立审查本次 V2 合并候选版本，先读产品约束，再比较生产基线与候选版本。直接给出能否合并的建议、按严重程度排序的问题、复现证据和建议补测。此次任务仅做审查，不修改产品代码、不推送、不合并、不发布，也不启用数据库。使用下方示例 UID 做本地测试即可。

## 版本与访问

本次审查固定比较 `6b563d6` 与 `8c7a2fd`。交接文档在候选代码之后单独提交，拉取开发分支即可阅读。下方的差异与测试结果均以这两个代码版本为准。

| 用途 | 分支与提交 | 网站 |
| --- | --- | --- |
| 生产基线 | [main · 6b563d6](https://github.com/kevin1000x/wuthering-luck/commit/6b563d619f98ac6d3bb253cb648d868cc4dc5c5d) | [原正式域名](https://wuthering-luck.vercel.app) |
| 合并候选 | [feat/wutherluck-v2 · 8c7a2fd](https://github.com/kevin1000x/wuthering-luck/commit/8c7a2fd9adf4be77f3eb3fb7274ffbba32201fe6) | [本次提交的预览](https://wuthering-luck-36cgr27f7-chenzhuo-liaos-projects.vercel.app) · [跟随分支的预览](https://wuthering-luck-git-feat-wutherluck-v2-chenzhuo-liaos-projects.vercel.app) |

- [完整差异，共 7 个提交、82 个文件](https://github.com/kevin1000x/wuthering-luck/compare/6b563d619f98ac6d3bb253cb648d868cc4dc5c5d...8c7a2fd9adf4be77f3eb3fb7274ffbba32201fe6)。请覆盖最初的 V2 重构。[后续五轮优化](https://github.com/kevin1000x/wuthering-luck/compare/f288da85fc65c18a4f7ca230d2a3eb4707f30f0a...8c7a2fd9adf4be77f3eb3fb7274ffbba32201fe6)只是其中一部分。
- 交接时两个部署均为 READY。生产仍在 main。分支链接以后会变化，请以完整提交号锁定审查对象。如果预览要求 Vercel 登录，直接本地构建。
- 直接使用仓库即可完成审查。另行提供的离线交接包包含两个源码快照、差异文件与设计报告，未随本文档提交。若参考报告，注意其中「原页面」截图摄于初版 V2。

## 已确认的产品边界

1. 玩家用 6–12 位数字 UID 求签，保留前导零。可定向、择时或摇签。今州默认，另有玄方城、星炬学院、拉古那、七丘。每地有独立美术、五行配属、24 支原创签和仪式。规则只作同人娱乐。
2. V2 允许重算每日分数，旧版日分并非验收基准。同一 UID 和当地公历日的日分、幸运属性与模拟七十连固定。换地点、方位、时辰或好友不会重抽。签文、契合与仪式可以变化，吉时吉方在当前地区的 96 种组合中择优。时辰表只预览，点「换签」或切换地区才提交。
3. **七十连必须与 main 完全一致。** 对照原版核验种子、随机数调用顺序、概率、保底、UP、星级、角色名和逐抽顺序。分组回看、筛选和重播只能改变展示。
4. `POST /api/fortune` 无状态计算，结果不写库、不共享缓存。云端求签历史 `GET/POST /api/fortune/history` 保持 404。独立的旧版云收藏默认关闭。无需 Supabase 配置。
5. 报告 URL 含 UID，浏览历史和托管访问日志可能保留。个人链接仅带本人 UID，明确复制对比链接时才带好友 UID。PNG 和文本不主动写入 UID，昵称按用户输入显示。最近 6 个 UID 保存在本机，昵称只在当前标签页使用。

## 代码阅读顺序与重点

| 优先核对 | 入口 | 重点 |
| --- | --- | --- |
| 抽卡与评分 | `lib/dailyLuck.ts`、`lib/fortune.ts`、`lib/affinity.ts`、`tests/fortune-pulls.test.ts` | 独立对照 main 的抽卡序列。校验并列推荐、单选自动补齐、五项契合的正负方向、节气边界与当地午夜。 |
| 接口与数据 | `app/api/fortune/`、`lib/contract.ts`、`lib/readingLink.ts`、`lib/record.ts` | 缺失、重复、非法参数，正北和子时的 0，日期范围 1900–2100，失败重试和请求取消。确认关闭状态下无数据库访问。 |
| 导航与状态 | `next.config.js`、`components/Home.tsx`、`components/ReportView.tsx`、`components/HistoryHeatmap.tsx` | 旧链接跳转、换景刷新、同一张签多次前进后退、跨月选日、修改好友与当天换日。核对快速切换时旧响应不会覆盖新签。 |
| 交互与分享 | `components/Compass.tsx`、`components/HourTable.tsx`、`components/Reading.tsx`、`components/PullResults.tsx`、`components/ShareCard.tsx` | 拖动取消、键盘焦点、预览与提交一致、无额外请求、十连索引、剪贴板拒绝、弱网导出与个人/好友信息隔离。 |
| 视觉与素材 | `app/globals.css`、`app/report.css`、`components/*.css`、`public/scenes/`、`lib/verses.ts` | 五地风格一致性、标题和罗盘遮挡、手机旋转、长昵称、弹窗关闭、低动效与读屏。角色缺图使用文字印章，背景为原创生成插画。 |

仓库 `AGENTS.md` 部分描述早于 V2，如 Next 14、纯前端、三十连、无测试框架。审查时请交叉核对 `package.json`、`next.config.js`、`README.md` 和真实代码。当前使用 Next.js 15、React 19、TypeScript、Tailwind、Node Test Runner 和 Playwright。可把文档漂移单列为维护问题。

## 复现方式

在新目录克隆开发分支。已有完整仓库的审查者可在仓库根目录直接运行最后两行，核对文档提交之后是否还出现了代码变更。

```bash
git clone --branch feat/wutherluck-v2 https://github.com/kevin1000x/wuthering-luck.git wutherluck-review
cd wutherluck-review
git diff --name-status 8c7a2fd9adf4be77f3eb3fb7274ffbba32201fe6 HEAD
git diff --stat 6b563d619f98ac6d3bb253cb648d868cc4dc5c5d...8c7a2fd9adf4be77f3eb3fb7274ffbba32201fe6
```

如果第一条差异命令只涉及本文与 `docs/WutherLuck-Review-Prompt.md`，可直接在当前目录测试。若还包含产品改动，请单独审查这些变更，并用以下命令在独立目录复现原候选版本，保留当前分支和交接文档。

```bash
git worktree add --detach ../wutherluck-8c7a2fd 8c7a2fd9adf4be77f3eb3fb7274ffbba32201fe6
cd ../wutherluck-8c7a2fd
```

使用 Node.js 22 或 24，在候选源码目录执行以下命令。

```bash
npm ci
npm run lint
npm run typecheck
npm test
npm run build
npm start
```

另开终端进入同一目录，运行浏览器测试。

```bash
npx playwright install chromium
npm run test:e2e
```

如果系统已安装 Chromium，可直接用 `CHROMIUM_PATH=/usr/bin/chromium npm run test:e2e`。默认使用 http://localhost:3000 ，自定义本地端口时设置 `WL_ORIGIN`。安装依赖需要网络或已有的 npm 缓存。

### 最小复现样例

- [固定日个人签](http://localhost:3000/report?uid=000123456&date=2026-12-11&scene=jinzhou&direction=3&hour=3&v=2)。东南、卯时，今州应得 59 分、「留白待鹤」、契合 −2。另四地保持 59 分，玄方城 −6、星炬学院 0、拉古那 −4、七丘 −8。逐抽结果应相同。
- [旧版对比入口](http://localhost:3000/?uid=000123456&compare=000987654&scene=lahai&date=2024-02-29&hour=0&direction=0)。检查闰日、前导零、正北、子时。比较两种复制链接的参数，移除好友后再后退。
- [损坏的好友链接](http://localhost:3000/report?uid=000123456&date=2024-02-29&scene=ragunna&direction=0&hour=0&v=2&compare=)。主动选择「只看个人签」前应无求签 POST，修复后保留有效参数。

## 已有证据与缺口

上一轮候选构建已通过 ESLint、类型检查、生产构建、23 项单元测试和 28 项 Chromium 端到端测试。另做了 14,625 份契合算法抽取前后的 V2 报告比对。该比对不能代替对 main 七十连的独立验证。仓库冻结的 6 组原版抽卡样本覆盖 420 抽。

尚缺真实 iOS Safari、Android 分享面板和真实读屏器验证。性能数据来自本地模拟限速。请把实测、静态推断和无法验证的项目分开写。

## 需要返回

请按 P0 至 P3 排序，先列阻塞合并的问题，再列其他风险。每条附严重度、候选版本文件与行号、复现步骤、预期与实际、影响和最小修正建议。最后列出实际运行的检查、未覆盖项和合并建议。若没有阻塞问题，请明确写出，并说明仍有何风险。
