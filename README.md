# liquid-glass-tauri-demo · Liquid Glass 全景研究与落地

> 这是一个围绕 **Apple "Liquid Glass" 液态玻璃** 视觉语言的端到端研究项目：从 SVG 滤镜原理 → macOS 原生 API 选型 → Tauri 桌面应用落地。
>
> **三件事**：吃透 Web 端开源实现的算法、写清楚 Tauri 桌面端的工程方案、构建一个可交互的 macOS 26 真折射 Liquid Glass Studio。

---

## 项目动机

2025 年 Apple 在 WWDC 推出 Liquid Glass 设计语言（macOS 26 / iOS 26）。社区里出现了多个移植：

- [shuding/liquid-glass](https://github.com/shuding/liquid-glass) —— Web 端用 SVG 滤镜模拟，零依赖
- [hkandala/tauri-plugin-liquid-glass](https://github.com/hkandala/tauri-plugin-liquid-glass) —— Tauri 直通 macOS 私有 API
- [DnV1eX/LiquidGlassKit](https://github.com/DnV1eX/LiquidGlassKit) —— iOS Metal shader 高仿

本项目做的事：**把这些技术路径系统性地走一遍**，沉淀成"未来仅看仓库就能复刻"的研究文档 + 一个可交互演示应用。

---

## 总览

```
研究 (docs/)              ←—  原理 + 选型决策
 │
 ├─ Web 内液态玻璃实现            （liquid-glass/ 源码逐行拆解）
 └─ Tauri 桌面端可行性方案        （5 条路线对比 + 决策树）
                                     │
                                     ▼
落地 (liquid-glass-app/)   ←—  按推荐路线 A 实施
  Tauri v2 + tauri-plugin-liquid-glass
  + 25+ 可调参数 + 4 种动画引擎 + 9 主题预设
```

---

## 目录结构

```
liquid-glass-tauri-demo/
├── README.md                          ← 你正在看
├── CLAUDE.MD                          ← Claude Code 项目级配置（工作流 + 规范）
├── .gitignore
│
├── docs/                              ★ 研究文档（自包含、可独立阅读）
│   ├── liquid-glass-research.md       Web 内液态玻璃实现原理研究（SVG 滤镜 + 数学）
│   └── tauri-liquid-glass-feasibility.md   Tauri 桌面端可行性研究 & 5 路线决策树
│
├── liquid-glass/                      ★ 原作者源码（研究底本）
│   ├── liquid-glass.js                292 行  圆角矩形 2D 玻璃
│   ├── liquid-diamond.js              1268 行 3D 金字塔光追晶体
│   ├── README.md                      原作者说明
│   └── LICENSE
│
├── liquid-glass-app/                  ★ Tauri 桌面应用（macOS 26+ 真折射）
│   ├── index.html                     UI 骨架（titlebar + 3 tabs + cards）
│   ├── src/
│   │   ├── main.ts                    主逻辑（动画引擎 + 25+ 可调点）
│   │   ├── styles.css                 卡片化 + iOS 风格 toggle
│   │   └── assets/                    Vite/Tauri logo 等
│   ├── src-tauri/
│   │   ├── Cargo.toml                 + tauri-plugin-liquid-glass
│   │   ├── tauri.conf.json            macOSPrivateApi + transparent + decorations:false
│   │   ├── capabilities/default.json  权限：start-dragging / set-size / set-shadow / center …
│   │   └── src/lib.rs                 注册插件
│   ├── package.json                   + tauri-plugin-liquid-glass-api
│   ├── tsconfig.json
│   ├── vite.config.ts
│   └── README.md                      Tauri 模板默认 README
│
└── tasks/                             ★ CLAUDE.md 工作流产物
    ├── todo.md                        各轮研究/实施的计划与 Review
    └── lessons.md                     可复用工程教训（持续追加）
```

---

## 各部分详解

### 1. `docs/` 研究文档

两份**自包含**的中文研究文档，目标是"未来仅看文档就能复刻"。

#### `liquid-glass-research.md` · Web 内液态玻璃原理

围绕 [`liquid-glass/`](./liquid-glass/) 两份源码做逐模块拆解：

- **核心机制**：SVG `feDisplacementMap` + `backdrop-filter` 如何"骗"出折射
- **数学基础**：SDF 有符号距离场 / Möller–Trumbore 三角形求交 / Snell 折射 / 凸包 / 弱透视投影
- **`liquid-glass.js`（2D 圆角矩形）**：DOM/SVG 结构、两遍扫描位移图、SDF + smoothStep
- **`liquid-diamond.js`（3D 光追金字塔）**：光线追踪主流程、最多 8 次内反射、edge bulge、4 层装饰
- **Cookbook**：替换 SDF / 替换多面体顶点的复用模板
- **从零复刻路线图**：4 个递进台阶（纯 CSS → 静态 PNG → JS 圆角矩形 → 3D 光追）
- **调参手册 + 已知坑**

> 一句话总结：**液态玻璃 = SVG `feDisplacementMap` 用一张 JS 实时画的位移图扭曲 `backdrop-filter` 的背景采样**

#### `tauri-liquid-glass-feasibility.md` · Tauri 桌面端可行性

围绕"Tauri 透明窗口透出桌面壁纸 + 真折射"这一目标做工程选型：

- **核心硬限制**：Web 引擎永远扭曲不了 OS 桌面像素（被 Electron 5 个 issue 反复确认）
- **5 条可行路线对比表**：私有 API / 官方 vibrancy / 经典 vibrancy / Metal 自研 / 抓屏推流
- **现成开源项目速查**（含金量打分）
- **决策树**：按"演示/上架/跨平台/极端"分流
- **容易忽视的细节**：透明窗口跨平台坑、私有 API 合规边界、`window-vibrancy` 圆角 bug
- **与原理文档的关系**：Metal shader 路线复用 Web 端那套数学

### 2. `liquid-glass/` 原作者源码

来自 [shuding/liquid-glass](https://github.com/shuding/liquid-glass) 的两份零依赖 vanilla JS：

- `liquid-glass.js` —— 圆角矩形玻璃，可拖拽，~290 行
- `liquid-diamond.js` —— 3D 钻石晶体，全光追+内反射+装饰层，~1270 行

直接粘到任意网页 console 即可使用。这是研究文档的底本。

### 3. `liquid-glass-app/` Tauri 应用 ⭐

按可行性研究里推荐的 **路线 A** 落地：Tauri v2 + [`tauri-plugin-liquid-glass`](https://github.com/hkandala/tauri-plugin-liquid-glass) 调用 macOS 26 私有 `NSGlassEffectView` API。

应用名：**Liquid Glass Studio** —— 一个 25+ 可调参数的"液态玻璃实验室"。

#### 三 Tab 布局

| Tab | 内容 |
|---|---|
| 🎨 **Glass · 玻璃** | 9 主题预设、24 种 Variant、Corner Radius (0-200)、8 Tint 预设 + 自定义颜色 + Alpha、Glass on/off |
| 🪟 **Window · 窗口** | 5 尺寸预设、Width/Height 双滑块、Always On Top、Window Shadow、Click Through (5s 自恢复)、Center |
| ✨ **Effects · 特效** | 材质轮播、彩虹着色、呼吸脉冲、鼠标跟随、Random All、Reset、配置 JSON 导出 + Copy |

#### 9 个主题预设

`Regular 常规` · `Sidebar 侧边栏` · `HUD 悬浮` · `Ocean 深海蓝` · `Rose 玫瑰金` · `Emerald 翡翠` · `Mono 纯黑` · `Aurora 极光` · `Sunset 日落`

#### 24 种系统材质（Variant）

`Regular Clear Dock AppIcons Widgets Text Avplayer Facetime ControlCenter NotificationCenter Monogram Bubbles Identity FocusBorder FocusPlatter Keyboard Sidebar AbuttedSidebar Inspector Control Loupe Slider Camera CartouchePopover` — 全部以"英文-中文"双语显示。

#### 4 种动画引擎（统一 ~12fps tick）

| 动画 | 效果 | 速度区间 |
|---|---|---|
| Auto Cycle Variant | 24 个材质自动轮播 | 0.3 ~ 3s |
| Rainbow Tint | HSL 色相循环 | 1 ~ 10s 一周 |
| Tint Pulse | 透明度正弦呼吸 | 0.5 ~ 5s 周期 |
| Mouse Follow | 鼠标 X→色相 / Y→透明度 | 实时 |

> 后三者互斥（同时只能驱动一个 tint）；Cycle 与它们独立，可叠加。

#### 关键工程实现

- **失焦变白修复**：`onFocusChanged` 重新 `applyGlass()`
- **拖拽**：`document.mousedown` → `appWindow.startDragging()`（绕开 `data-tauri-drag-region` 被 NSGlassEffectView 截获的问题）
- **统一动画引擎**：单 `setInterval` 80ms tick，避免多 timer 冲突
- **applyGlass 防重入**：避免动画 + 用户操作时 IPC 堆积
- **窗口尺寸滑块节流**：50ms 防抖
- **Click Through 自动恢复**：5s 倒计时，避免穿透后无法操作

### 4. `tasks/` 工作流产物

按 [CLAUDE.MD](./CLAUDE.MD) 规定的流程产出：

- `todo.md` —— 每轮研究/实施的计划清单 + Review 总结（共 3 轮：原理研究 / Tauri 可行性 / 应用落地）
- `lessons.md` —— 9+ 条可复用工程教训（如"Web 引擎对 OS 像素的硬墙"、"Tauri v2 startDragging 需要显式权限"等）

### 5. `CLAUDE.MD` AI 助手配置

项目级的 Claude Code 工作流约束：计划节点优先、子代理策略、自我改进循环、完成前验证、要求优雅、自主修复、任务管理流程、核心原则。

---

## 快速开始

### 前置要求

| 工具 | 版本 |
|---|---|
| macOS | **26+ (Tahoe) 推荐**（提供完整 NSGlassEffectView） |
| | 10.10 ~ 25 自动降级到 NSVisualEffectView（仅模糊，无折射） |
| Node.js | 20+ |
| pnpm | 10+（或 corepack 自带） |
| Rust | 1.80+ |
| Xcode CLI | 已安装（`xcode-select --install`） |

### 运行 Liquid Glass Studio

```bash
cd liquid-glass-app
pnpm install            # 或 corepack pnpm install
pnpm tauri dev          # 首次会拉 Tauri 全套依赖（约 5~10 分钟）
```

之后增量编译 < 10 秒。

### 体验 Web 版（无需任何安装）

打开任意网页，F12 控制台粘贴 [`liquid-glass/liquid-glass.js`](./liquid-glass/liquid-glass.js) 全文回车 —— 立即出现一个可拖拽的圆角玻璃片。

---

## 技术栈

| 层 | 技术 |
|---|---|
| 应用外壳 | Tauri v2 |
| 前端 | Vanilla TypeScript + Vite |
| 玻璃效果 | `tauri-plugin-liquid-glass` (Rust) + `tauri-plugin-liquid-glass-api` (TS) |
| 底层 API | macOS 26 私有 `NSGlassEffectView`（自动降级 `NSVisualEffectView`） |
| Web 端原理 | SVG `feDisplacementMap` + `backdrop-filter` |
| 数学 | SDF / 光线追踪 / Snell / 凸包 |

---

## 已知限制 & 注意事项

### 平台
- **真 Liquid Glass 仅 macOS 26+**。低版本降级 NSVisualEffectView，仅模糊不折射
- **Windows / Linux**：插件层是安全 no-op，不会报错但也没效果。跨平台真折射目前没有干净方案

### 合规
- 使用 **Apple 私有 API** `NSGlassEffectView`，需在 `tauri.conf.json` 启用 `macOSPrivateApi: true`
- **App Store 审核大概率拒绝**（二进制扫描会发现私有符号）。仅适合自分发、企业内部、Homebrew Cask、直接下载

### 工程
- `data-tauri-drag-region` 在 NSGlassEffectView 上失效 —— 改用 JS 显式 `startDragging()`
- 失焦时玻璃会临时变白 —— 用 `onFocusChanged` 重新 apply 缓解
- Tauri v2 所有 window 操作需在 `capabilities/*.json` 显式授权（v1 默认开放，迁移时易踩坑）

详细的坑列表见 [`docs/tauri-liquid-glass-feasibility.md`](./docs/tauri-liquid-glass-feasibility.md) 第 5 章。

---

## 进一步阅读

### 想深入原理
→ [`docs/liquid-glass-research.md`](./docs/liquid-glass-research.md)

### 想做技术选型
→ [`docs/tauri-liquid-glass-feasibility.md`](./docs/tauri-liquid-glass-feasibility.md)

### 想看工程教训
→ [`tasks/lessons.md`](./tasks/lessons.md)

### 上游与参考项目

- [shuding/liquid-glass](https://github.com/shuding/liquid-glass) —— Web 端原型
- [hkandala/tauri-plugin-liquid-glass](https://github.com/hkandala/tauri-plugin-liquid-glass) —— Tauri 插件本体
- [tauri-apps/window-vibrancy](https://github.com/tauri-apps/window-vibrancy) —— 官方 vibrancy crate
- [DnV1eX/LiquidGlassKit](https://github.com/DnV1eX/LiquidGlassKit) —— iOS Metal shader 真折射参考
- [Meridius-Labs/electron-liquid-glass](https://www.npmjs.com/package/electron-liquid-glass) —— Electron 同思路实现
- [terraphim/terraphim-liquid-glass-terminal](https://github.com/terraphim/terraphim-liquid-glass-terminal) —— Tauri 真实落地案例
- [Apple Developer · Applying Liquid Glass](https://developer.apple.com/documentation/swiftui/applying-liquid-glass-to-custom-views) —— 官方 SwiftUI 文档

---

## License

- `liquid-glass/` 子目录：MIT（原作者 Shu Ding）
- 本仓库其余内容：MIT

