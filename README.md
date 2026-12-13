# RunBuddy · 跑步助手

面向个人自用的轻量级移动端 PWA 跑步助手，串联「跑前热身与步频校准 → Apple Watch 体能训练 → 跑后科学复盘与趋势洞察 → 跑后静态拉伸」完整闭环。

## 核心特性

- **零预算纯前端 PWA**：无后端服务器依赖，可添加到 iPhone 主屏幕像原生 App 一样离线全屏运行，支持**浅色 / 跟随系统 / 夜跑深色**三套主题。
- **全感官热身与拉伸训练舱**：
  - 支持**闪电 / 标准 / 深度**三档时长切换，内置 6 个跑前动态热身与 5 个跑后静态拉伸动作；
  - 集成**中文语音教练播报**（Web Speech API）、Web Audio 提示音、震动反馈与 Wake Lock 屏幕常亮，基于 `Date.now()` 时间戳防后台漂移；
  - 内置 **150–200 SPM 步频节拍校准器**，出门前听 15 秒即可找到小步快频脚感；
  - 自动联动上次复盘的「今日开跑锦囊」作为本次热身与起跑小目标。
- **多通道导入与 GPX / TCX 原生支持**：
  - 支持 iOS 快捷指令 + Bark 推送直达（`#/import?d=...`）、剪贴板一键读取/手动粘贴、**原生 `.gpx` / `.tcx` / `.json` 文件批量导入**、手动录入与内置示例数据；
  - 自动识别 `m/s`、`km/h`、`min/km`、`sec/km`（含 `5'30"` 格式）与单双脚步频，自动抽稀离线轨迹并基于时间/距离/时长生成确定性指纹去重。
- **运动科学引擎 v2 与周期趋势洞察**：
  - 自动识别训练类型（轻松有氧、稳态节奏、间歇、长距离、恢复跑，支持手动修正），计算 **综合执行评分（0–100）**、**有氧效率 EF（含 150 bpm 等效配速）**、**训练负荷 TRIMP**、**建议恢复时长** 与 **每公里分段配速**；
  - 复盘页提供 **本周目标进度环**、**近 4 周跑量柱状图（含 >30% 增幅防伤提醒）**、**EF 有氧进化曲线**、**80/20 极化分布**、**PR 个人最佳勋章榜** 与 **纯离线 SVG 运动轨迹轮廓图**；
  - 支持记录 **跑后主观体感 RPE 与随手记**，并可一键生成 **`1080×1440` 高清流光分享海报 PNG**。
- **双轨多场景 AI 教练**：
  - 提供「当次深度复盘 / 跑姿防伤诊断 / 下周课表规划」3 套提示词模板；
  - 一键复制 Prompt 到免费网页版 Gemini / Antigravity 深聊，或配置个人 Google AI Studio 免费 Key 页内直接生成 Markdown 教练点评。

## 技术栈

- Vite 8 + React 19 + TypeScript 5 + Tailwind CSS v4
- `vite-plugin-pwa` (Workbox 离线缓存与更新提示)
- `lucide-react` 图标库 + 原生交互式 SVG 图表 + 原生 Canvas 海报绘制
- Vitest 单元测试

## 本地开发与校验

```bash
npm install
npm run dev       # 启动本地开发服务器
npm run typecheck # TypeScript 类型检查
npm test          # 运行 Vitest 单元测试
npm run build     # 构建生产产物（含 PWA manifest 与 sw.js）
npm run check     # 一键执行 typecheck + test + build
```

## 自动部署与日常更新

本项目同时兼容 **GitHub Pages** 与 **Cloudflare Pages**，推送代码到 `main` 分支即自动构建更新：

### 方式一：GitHub Pages（已内置 Actions 工作流）

1. 打开仓库 `Settings → Pages`，在 **Build and deployment → Source** 中选择 **GitHub Actions**。
2. 每次 `git push` 到 `main` 后，[deploy-pages.yml](.github/workflows/deploy-pages.yml) 会自动运行 `npm run check` 并发布到 `https://lyarmor.github.io/run-buddy/`。

### 方式二：Cloudflare Pages（推荐国内访问速度更快）

1. 在 Cloudflare 控制台选择 **Workers & Pages → Create → Pages → Connect to Git**，绑定 `lyarmor/run-buddy` 仓库。
2. 构建参数配置：
   - **Production branch**：`main`
   - **Framework preset**：`Vite`
   - **Build command**：`npm run build`（或 `npm run check`）
   - **Build output directory**：`dist`
3. 仓库已内置 `.nvmrc`（指定 Node 22）与 `public/_headers`（优化 PWA `sw.js` 与静态资源缓存策略），绑定后每次 `git push` 约 20 秒完成自动部署。

### 日常迭代工作流

```bash
npm run check
git add .
git commit -m "feat: update feature"
git push
```

发布完成后，在手机主屏幕重新打开 RunBuddy，顶部会自动弹出「发现 RunBuddy 新版本 → 立即更新」，点击即可秒级热更新且不丢失任何本地跑步记录。

