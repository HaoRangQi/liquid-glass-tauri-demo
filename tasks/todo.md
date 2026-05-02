# 液态玻璃实现原理研究 · TODO

> 目标：吃透 `liquid-glass/` 项目的两份源码（圆角矩形 2D 版 + 3D 金字塔晶体版），形成 1 份**自包含**研究文档，未来仅看文档即可复刻同等效果。

## 任务清单

- [x] 通读 `liquid-glass.js`（292 行），理解 2D 版核心机制
- [x] 通读 `liquid-diamond.js`（1268 行），理解 3D 光追版进阶机制
- [x] 提炼两版共同核心（SVG 滤镜链 + backdrop-filter + 位移图编码）
- [x] 提炼 3D 版的进阶部分（光追、Snell 折射、内反射、凸包、装饰层）
- [x] 设计文档结构：原理 → 数学 → 源码逐段 → 模板 → 路线图 → 调参 → 坑
- [x] 写 `docs/liquid-glass-research.md`
- [x] 文档自检：未来 Claude 只看这份能否复刻？补齐缺口
- [x] 写 `tasks/lessons.md`（捕获本次会话的可复用教训）

## Review

### 实际改动
- 新增 `docs/liquid-glass-research.md`：~700 行的自包含研究文档，覆盖原理 → 数学 → 源码定位 → 复用模板 → 4 阶段路线图 → 调参表 → 坑列表
- 新增 `tasks/todo.md`（本文件）和 `tasks/lessons.md`

### 关键洞察
1. **核心"骗术"**：液态玻璃不是 WebGL，整个折射效果仅靠 **SVG `feDisplacementMap` + `backdrop-filter: url(#filter)`** 实现。CSS 把背景拍下来，SVG 滤镜根据一张「位移图」把每个像素的取样位置偏移 `(R-0.5)*scale, (G-0.5)*scale`。
2. **位移图是 JS 实时生成的 canvas**：fragment shader 写在 JS 里，对每个像素算一次，写 R=dx、G=dy 到 ImageData。
3. **2D 版用 SDF**：`roundedRectSDF` + `smoothStep` 让边缘附近像素被挤压向中心，模拟玻璃边缘的会聚折射。
4. **3D 版换成真光追**：相机 → 三角面相交（Möller–Trumbore） → Snell 折射进入 → 最多 8 次内反弹 → 折射出射 → 投影到背景平面 → 反算 UV 偏移。
5. **复用秘诀**：替换 fragment 函数即可改变形状；2D 版替换 SDF，3D 版替换 `PYRAMID_VERTICES/FACES`。

### 未做
- 没有写运行示例 demo（用户未要求；如需可在 `index.html` 中引入两个脚本验证）

---

# 第二轮：Tauri 透明窗口 + 液态玻璃 桌面折射 可行性研究

> 目标：评估"Tauri 窗口空白透明，玻璃要扭曲桌面壁纸"的工程可行性，调研社区已有方案，落地为文档。

## 任务清单

- [x] 与用户对齐目标：B 路径 = 透明窗口 + 真折射桌面（不要 demo 实现，只要研究）
- [x] 并行 4 路 Web 搜索（Tauri/Electron/macOS Sequoia/window-vibrancy）
- [x] 提炼出 Web 引擎的硬限制（backdrop-filter 不能扭曲 OS 像素）
- [x] 整理 5 条可行路线（A 私有 API / B 官方 vibrancy 7 / C 经典 vibrancy / D Metal 着色器 / E 抓屏推流）
- [x] 写 `docs/tauri-liquid-glass-feasibility.md`
- [x] 更新 `tasks/lessons.md` 追加 Tauri/桌面合成相关教训
- [x] 更新记忆系统（reference 类目记一条 Tauri 决策树）

## Review

### 实际改动
- 新增 `docs/tauri-liquid-glass-feasibility.md`：可行性研究文档，含核心限制说明、5 条路线对比表、开源项目清单、推荐决策树、与上一轮研究的复用关系
- 追加更新 `tasks/lessons.md`
- 追加记忆 `reference_tauri_liquid_glass.md`

### 关键洞察
1. **硬限制（被 Electron 官方多次确认）**：Web 引擎只能采样自己 WebView 内部的像素，**`backdrop-filter` 永远扭曲不了 OS 桌面**。这条限制对 Tauri 同样成立（同一引擎模型）。
2. **真折射的两条出路**：
   - **私有 `NSGlassEffectView`**（macOS 26+）—— 半天上手，App Store 不友好
   - **自写 Metal/GPU shader**（如 LiquidGlassKit）—— 工程量大，但合规且效果天花板高
3. **现成轮子**：`tauri-plugin-liquid-glass`（hkandala）、官方 `window-vibrancy` v0.7+、`electron-liquid-glass`（Meridius Labs）、`LiquidGlassKit`（DnV1eX）、`terraphim-liquid-glass-terminal`
4. **与第一轮研究的关联**：`liquid-diamond.js` 那套数学（光追+Snell+Fresnel+内反射）正是 LiquidGlassKit Metal shader 实现路径——上一份文档没白写

### 未做
- 没有实际跑 `tauri-plugin-liquid-glass` 验证（用户明确说不要实现）
- 没有提供完整 Tauri 项目脚手架（按需再加附录）

---

# 第三轮：Tauri 应用 Liquid Glass Studio 落地实施

> 目标：在 `liquid-glass-app/` 下用 Tauri v2 + tauri-plugin-liquid-glass 构建一个可交互、参数丰富的液态玻璃实验室。

## 任务清单

- [x] `pnpm create tauri-app` 初始化 vanilla-ts 项目（命名 `liquid-glass-app`）
- [x] 添加 `tauri-plugin-liquid-glass` Rust crate + `tauri-plugin-liquid-glass-api` npm 包
- [x] 改 `tauri.conf.json`：`macOSPrivateApi`、`transparent`、`decorations:false`、`shadow:false`
- [x] 改 `capabilities/default.json`：补 `liquid-glass:default` + 全套 `core:window:*` 权限
- [x] 改 `Cargo.toml`：`tauri` 加 `macos-private-api` feature
- [x] 改 `lib.rs`：注册 `tauri_plugin_liquid_glass::init()`
- [x] V1 UI：基础控件（Variant / Radius / Tint / Toggle）
- [x] 修拖拽（根因：Tauri v2 `startDragging` 需要显式权限）
- [x] 改 variant 文案为「英文-中文」双语
- [x] 加调色盘 + Alpha 滑块
- [x] 修失焦变白（`onFocusChanged` → 重新 apply）
- [x] V2 UI：Basic / Advanced 双 Tab + 6 主题预设 + 卡片化设计
- [x] V3 UI：3 Tab（Glass / Window / Effects）+ 9 预设 + 25+ 可调点 + 4 动画引擎 + 配置导出
- [x] 写根目录 `README.md`（项目背景 / 目录结构 / 各部分详解 / 快速开始 / 技术栈 / 已知限制 / 参考链接）
- [x] 加根目录 `.gitignore`（macOS / Node / Rust target / Tauri gen / Claude 工作目录）

## Review

### 实际改动
- 新建 `liquid-glass-app/` Tauri 项目，包含完整前后端代码
- 新建根目录 `README.md`（约 200 行的项目总览，覆盖研究 + 落地两块产物）
- 新建根目录 `.gitignore`

### 关键技术点（已沉淀到 lessons.md）
1. **Tauri v2 权限模型**：`startDragging` / `setSize` / `setShadow` / `center` 等都需要在 `capabilities/*.json` 显式授权，否则**静默失败**
2. **`macOSPrivateApi: true`** 必须在 `tauri.conf.json` 配置且 Cargo 加 `macos-private-api` feature
3. **NSGlassEffectView 截获 mousedown**：`data-tauri-drag-region` init script 失效，需改用 JS 显式 `appWindow.startDragging()`
4. **失焦变白**：`onFocusChanged` 重新 `applyGlass()`
5. **统一动画引擎**：单 `setInterval` 80ms tick 驱动 cycle / rainbow / pulse / mouse-follow，避免多 timer 冲突
6. **applyGlass 防重入**：`applyPending` 锁，避免 IPC 堆积

### 应用最终形态
- **三 Tab**：🎨 Glass · 🪟 Window · ✨ Effects
- **9 主题预设**：Regular / Sidebar / HUD / Ocean / Rose / Emerald / Mono / Aurora / Sunset
- **24 系统材质**：英文-中文双语下拉
- **4 动画引擎**：Auto Cycle / Rainbow / Pulse / Mouse Follow
- **25+ 可调参数**：Variant / Radius / Tint × N / Window Size / Always Top / Shadow / Click Through / 各动画速度
- **配置导出**：实时 JSON + Copy 按钮

### 准备 git 推送
- 已就位：根目录 README.md + .gitignore
- 用户需自己执行 `git init && git add . && git commit && git remote add origin ... && git push`
- **未做**：未自动 git，因 git push 是高 blast radius 操作，需用户明确授权
