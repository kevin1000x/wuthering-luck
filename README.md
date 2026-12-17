# 🌊 鸣潮运势检测器 | Wuthering Waves Fortune Detector

[English](#english) | [中文](#中文)

<div id="中文"></div>

## 📖 项目简介

鸣潮运势检测器是一个基于 Next.js 开发的趣味应用，为《鸣潮》游戏玩家提供每日运势预测、模拟抽卡和数据分析功能。通过输入游戏 UID，系统会生成确定性的每日运势报告，包括运势分数、幸运属性、模拟抽卡结果以及未来运势趋势预测。

🌐 **在线演示**: [https://wuthering-luck.vercel.app](https://wuthering-luck.vercel.app)

## ✨ 功能特性

### 🎯 核心功能
- **每日运势检测**: 基于 UID 和日期生成确定性运势分数（0-100）
- **幸运属性推荐**: 为每日推荐最幸运的元素属性（热熔、衍射、气动、冷凝、导电、湮灭）
- **模拟抽卡**: 70 连抽卡模拟，命中结果带角色名称与立绘展示（不消耗真实资源）
- **运势趋势图**: 显示过去 2 天、今天和未来 4 天的运势走势
- **ROI 分析**: 根据运势分数评估今日抽卡的投资回报率建议
- **可选本命**: 本地选择 3 位角色，并按期望信息增益做最多 10 组对比。亲和度是岭回归最大后验，不足 5 组不代表统计置信。不上传，不改变运势和七十连
- **好友兼容**: 分享码或 JSON 在本机导入导出，对照共同本命、两份今日运势和双人海报。没有账号

### 🎨 界面特色
- 深色主题配合游戏《鸣潮》风格
- 玻璃拟态设计 (Glassmorphism)
- 流畅的动画效果和金色发光特效
- 响应式设计，支持移动端和桌面端
- 可选本命角色（只存在本地）与 Canvas 海报分享

### 🔬 技术实现
- **确定性随机数生成**: 使用 LCG（线性同余生成器）算法确保同一 UID 同一天的结果完全一致
- **哈希种子**: 使用 djb2 变体哈希算法将 UID+日期转换为数字种子
- **精确抽卡模拟**: 完整模拟鸣潮抽卡机制，包括软保底、硬保底和大保底系统

## 🛠️ 技术栈

- **框架**: [Next.js 14](https://nextjs.org/) (App Router)
- **语言**: [TypeScript](https://www.typescriptlang.org/)
- **样式**: [Tailwind CSS](https://tailwindcss.com/)
- **图表**: [Recharts](https://recharts.org/)
- **图标**: [Lucide React](https://lucide.dev/)
- **海报**: Canvas 2D（每日运势签、本命角色海报、双人运势海报）
- **部署**: [Vercel](https://vercel.com/)

## 📦 本地开发

### 环境要求
- Node.js 18.17 或更高版本
- npm 或 yarn 包管理器

### 安装步骤

1. **克隆仓库**
   ```bash
   git clone https://github.com/kevin1000x/wuthering-luck.git
   cd wuthering-luck
   ```

2. **安装依赖**
   ```bash
   npm install
   # 或
   yarn install
   ```

3. **启动开发服务器**
   ```bash
   npm run dev
   # 或
   yarn dev
   ```

4. **打开浏览器**
   
   访问 [http://localhost:3000](http://localhost:3000) 查看应用

### 可用命令

```bash
npm run dev                  # 启动开发服务器
npm run build                # 构建生产版本
npm run start                # 启动生产服务器
npm run lint                 # 运行 ESLint 代码检查
npm run validate:characters  # 校验角色图鉴、立绘映射与卡池引用
npm test                     # 偏好、命定与运势种子契约
```

### 角色数据怎么更新

图鉴和可抽取卡池是分开的。图鉴里有的角色，不会自动进入模拟抽卡。

1. 档案写在 `data/characters.json`：属性、武器、星级、体型、性别、地区、实装版本、中英文名，以及归属 `availability`（`limited` 限定五星、`standard` 常驻五星、`four-star` 四星、`catalog` 只进图鉴）。
2. 新的实装版本先加进 `data/versions.json`。新的属性、武器、体型、性别、地区或归属要同时改 `data/schema.json` 和 `lib/characterTypes.ts`，两边必须逐项一致。
3. 立绘 slug 写在 `data/characterImages.json`。slug 由英文名生成：小写，空格换成连字符（`Xiangli Yao` → `xiangli-yao`）。文件放在 `public/characters/{slug}.png`；没有文件时界面用稀有度渐变，不要提交未压缩的大图。中文名按 id 写进 `data/characterNames.json`。抽卡页面只读这份名单、卡池顺序和立绘 slug。
4. 只有真正能从唤取获得的角色，才按顺序写进 `data/banners.json` 的限定五星、常驻五星或四星名单，并且必须和档案上的归属一致。三个名单互斥。漂泊者和其他不可抽取角色不能写进去。名单顺序就是辅助随机流的点名顺序，不需要时不要重排。
5. 运行 `npm run validate:characters`。概率、保底、每日 70 抽和种子算法不读这些档案字段。

## 📁 项目结构

```
wuthering-luck/
├── app/                      # Next.js App Router 页面
│   ├── globals.css          # 全局样式（鸣潮主题 + 动画，背景用 bg.webp）
│   ├── layout.tsx           # 根布局
│   ├── page.tsx             # 首页（UID 输入）
│   └── report/page.tsx      # 运势报告
├── components/              # React 组件（客户端）
│   ├── FavoriteOnboarding.tsx # 可选本命选择
│   ├── DestinyPanel.tsx     # 今日命定共鸣者
│   ├── PosterActions.tsx    # Canvas 海报预览与保存
│   ├── PullResults.tsx      # 抽卡结果（缺图用稀有度渐变）
│   └── TrendChart.tsx       # 七日趋势（Recharts）
├── data/                    # 角色图鉴、立绘 slug、版本与可抽取卡池
├── lib/
│   ├── dailyLuck.ts         # 种子 RNG + 保底模拟（不内嵌角色表）
│   ├── gachaRoster.ts       # 抽卡点名与立绘 slug（不带图鉴标签）
│   ├── characterCatalog.ts  # 按需读取图鉴标签，不打包校验器
│   ├── preference.ts        # 本命 localStorage，读回时重算标签
│   ├── preferenceModel.ts   # 岭回归最大后验与信息增益选题
│   ├── compat.ts            # 分享码、重叠和双人运势
│   ├── destiny.ts           # 命定共鸣者（独立盐，不改运势）
│   └── posters.ts           # 海报模板
├── tests/                   # node:test，经 tsx 执行
├── scripts/
│   └── validate-characters.mjs
├── public/
│   ├── bg.webp              # 压缩后的背景图
│   └── characters/          # 角色立绘槽位（按 slug 投放 PNG）
├── next.config.js
├── tailwind.config.ts
├── tsconfig.json
└── package.json
```

## 🎮 使用说明

1. **输入 UID**: 在首页输入您的鸣潮游戏 UID（9位数字）
2. **可选昵称**: 可以输入游戏昵称用于个性化显示
3. **查看运势**: 点击"开始检测"按钮生成今日运势报告
4. **查看分析**: 浏览运势分数、模拟抽卡结果、趋势图和 ROI 分析
5. **分享结果**: 在报告里打开「分享海报」，保存每日运势签或本命角色海报

## 🔐 隐私说明

运势计算完全在浏览器本地完成。默认不上传任何数据。最近查询的 UID，以及可选的本命画像，只写在这台设备的 localStorage，读回时会先做结构校验。

可选的云端同步功能（收藏 UID 跨设备）需用户主动通过邮箱魔法链接登录后才会启用，同步的数据仅有收藏的 UID 列表；未登录或未配置 Supabase 时，站点行为与纯本地应用完全一致。

## 📄 许可证

本项目采用 MIT 许可证 - 详见 [LICENSE](LICENSE) 文件

## 🙏 致谢

- 游戏《鸣潮》及其开发团队
- Next.js 和 React 社区
- 所有开源依赖库的贡献者

## 📞 联系方式

- GitHub: [@kevin1000x](https://github.com/kevin1000x)
- 项目主页: [https://github.com/kevin1000x/wuthering-luck](https://github.com/kevin1000x/wuthering-luck)
- 在线演示: [https://wuthering-luck.vercel.app](https://wuthering-luck.vercel.app)

---

<div id="english"></div>

## 📖 Project Overview

Wuthering Waves Fortune Detector is a fun web application built with Next.js that provides daily fortune predictions, gacha simulation, and data analysis for Wuthering Waves game players. By entering your game UID, the system generates deterministic daily fortune reports including luck scores, lucky elements, simulated pull results, and future trend predictions.

🌐 **Live Demo**: [https://wuthering-luck.vercel.app](https://wuthering-luck.vercel.app)

## ✨ Features

### 🎯 Core Features
- **Daily Fortune Detection**: Generate deterministic fortune scores (0-100) based on UID and date
- **Lucky Element Recommendation**: Daily lucky element recommendation (Fusion, Spectro, Aero, Glacio, Electro, Havoc)
- **Gacha Simulation**: 70-pull gacha simulation with character names and portraits (no real resources consumed)
- **Trend Chart**: Display fortune trends for past 2 days, today, and next 4 days
- **ROI Analysis**: Investment return recommendations based on daily fortune scores
- **Optional favorites**: Pick 3 characters locally, with an optional 5–10 comparisons. Nothing is uploaded, and luck and the 70 pulls stay the same

### 🎨 UI Highlights
- Dark theme matching Wuthering Waves game style
- Glassmorphism design
- Smooth animations with golden glow effects
- Responsive design for mobile and desktop
- Optional local favorite characters and Canvas poster export

### 🔬 Technical Implementation
- **Deterministic RNG**: Uses LCG (Linear Congruential Generator) algorithm ensuring consistent results for same UID on same day
- **Hash Seeding**: Uses djb2 variant hash algorithm to convert UID+date into numeric seed
- **Accurate Gacha Simulation**: Complete simulation of Wuthering Waves gacha mechanics including soft pity, hard pity, and guaranteed systems

## 🛠️ Tech Stack

- **Framework**: [Next.js 14](https://nextjs.org/) (App Router)
- **Language**: [TypeScript](https://www.typescriptlang.org/)
- **Styling**: [Tailwind CSS](https://tailwindcss.com/)
- **Charts**: [Recharts](https://recharts.org/)
- **Icons**: [Lucide React](https://lucide.dev/)
- **Posters**: Canvas 2D (daily fortune slip and favorite-character poster)
- **Deployment**: [Vercel](https://vercel.com/)

## 📦 Local Development

### Prerequisites
- Node.js 18.17 or higher
- npm or yarn package manager

### Installation Steps

1. **Clone the repository**
   ```bash
   git clone https://github.com/kevin1000x/wuthering-luck.git
   cd wuthering-luck
   ```

2. **Install dependencies**
   ```bash
   npm install
   # or
   yarn install
   ```

3. **Start development server**
   ```bash
   npm run dev
   # or
   yarn dev
   ```

4. **Open browser**
   
   Visit [http://localhost:3000](http://localhost:3000) to view the application

### Available Commands

```bash
npm run dev                  # Start development server
npm run build                # Build for production
npm run start                # Start production server
npm run lint                 # Run ESLint code check
npm run validate:characters  # Check character catalog, image slugs, and banner ids
npm test                     # Preference, destiny, and fortune-seed contract
```

### Updating character data

The encyclopedia and the pullable banners are separate files. A catalog entry is not pullable until it is listed in `data/banners.json`.

1. Add the profile to `data/characters.json` (element, weapon, rarity, body type, gender, region, release version, Chinese and English names, and `availability`: `limited`, `standard`, `four-star`, or `catalog`).
2. Register a new release version in `data/versions.json` first. New enum values must be added to both `data/schema.json` and `lib/characterTypes.ts`.
3. Map the portrait slug in `data/characterImages.json`. The slug is the English name in lowercase with spaces replaced by hyphens. Drop `public/characters/{slug}.png` if you have one; missing art falls back to the rarity gradient. Do not commit uncompressed binaries. Add the Chinese name to `data/characterNames.json` under the character id. The gacha page reads that name list, the banner order, and the slugs.
4. Add a resonator to `data/banners.json` only when it can actually be convened, and keep that list aligned with `availability`. Limited 5-stars, standard 5-stars, and 4-stars are mutually exclusive. Rover and other non-pullable characters stay out of these lists. Array order is the auxiliary RNG name order.
5. Run `npm run validate:characters`. Pity, rates, the daily 70 pulls, and the seed do not read these profile fields.

## 📁 Project Structure

```
wuthering-luck/
├── app/                      # Next.js App Router pages
│   ├── globals.css          # Global styles
│   ├── layout.tsx           # Root layout
│   ├── page.tsx             # Home (UID entry)
│   └── report/page.tsx      # Fortune report
├── components/              # Client components
│   ├── FavoriteOnboarding.tsx
│   ├── DestinyPanel.tsx
│   ├── PosterActions.tsx
│   ├── PullResults.tsx
│   └── TrendChart.tsx       # Seven-day trend (Recharts)
├── data/                    # Character catalog, portrait slugs, versions, pullable banners
├── lib/
│   ├── dailyLuck.ts         # Seeded RNG + pity simulation
│   ├── gachaRoster.ts       # Pull names and portrait slugs, without catalog tags
│   ├── characterCatalog.ts  # On-demand catalog tags, without the validator
│   ├── preference.ts        # Local favorite profile
│   ├── destiny.ts           # Destined resonator (separate salt)
│   └── posters.ts           # Poster templates
├── tests/                   # node:test via tsx
├── scripts/
│   └── validate-characters.mjs
├── public/
│   ├── bg.webp              # Compressed background image
│   └── characters/          # Character portrait slots (drop PNGs by slug)
├── next.config.js          # Next.js configuration
├── tailwind.config.ts      # Tailwind CSS configuration
├── tsconfig.json           # TypeScript configuration
└── package.json            # Project dependencies
```

## 🎮 How to Use

1. **Enter UID**: Input your Wuthering Waves game UID (9 digits) on the homepage
2. **Optional Nickname**: Optionally enter your game nickname for personalized display
3. **Check Fortune**: Click "Start Detection" button to generate today's fortune report
4. **View Analysis**: Browse fortune scores, simulated pull results, trend charts, and ROI analysis
5. **Share Results**: Open “分享海报” on the report and save a daily slip or favorite poster

## 🔐 Privacy Notice

Fortune calculation runs entirely in your browser. Nothing is uploaded by default. Recent UIDs and the optional favorite profile stay in this device's localStorage and are schema-checked before use.

The optional cloud sync (watchlist across devices) only activates after you explicitly sign in via an email magic link; the only synced data is your saved UID list. Without signing in (or without Supabase configured), the site behaves exactly like a fully local app.

## 📄 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details

## 🙏 Acknowledgments

- Wuthering Waves game and its development team
- Next.js and React community
- All open-source library contributors

## 📞 Contact

- GitHub: [@kevin1000x](https://github.com/kevin1000x)
- Project Homepage: [https://github.com/kevin1000x/wuthering-luck](https://github.com/kevin1000x/wuthering-luck)
- Live Demo: [https://wuthering-luck.vercel.app](https://wuthering-luck.vercel.app)

---

**Disclaimer**: This is a fan-made project and is not officially affiliated with Wuthering Waves or Kuro Games. All game-related content and trademarks belong to their respective owners.
