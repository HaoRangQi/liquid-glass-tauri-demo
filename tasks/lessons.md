# Lessons —— 本项目可复用教训

## 1. SVG 滤镜的 displacement map 是"脏话"级工具
- `feDisplacementMap` 把任意 backdrop 当作 texture 来 warp，**不需要 WebGL/Canvas 重绘背景**。
- 输入：一张 R/G 通道编码 (dx, dy) 的 PNG/dataURL；一个标量 scale。
- 公式：`P'(x,y) = P(x + scale*(R-0.5), y + scale*(G-0.5))`。
- 任何"折射/扭曲/液态"视效优先想 displacement map，再考虑 WebGL。

## 2. 位移图编码必须两遍扫描
- 第一遍求 `maxScale = max(|dx|, |dy|)`
- 第二遍把 `dx/dy` 线性映射到 `[0, 255]`（中性值 128）
- 否则要么爆掉、要么浪费精度

## 3. backdrop-filter 链最后那段不能省
- `blur(0.25px) contrast(1.x) brightness(1.x) saturate(1.x)` 是模拟玻璃光学衰减的关键
- 单纯 displacement map 视觉上"硬" —— 加这一段才像玻璃

## 4. 3D 凸多面体光追：每帧只需旋转 origin/direction，不要旋转所有顶点
- 几何在加载时一次预计算（`PYRAMID_FACES`）
- 旋转矩阵每帧只取 cos/sin 两次（缓存）
- 求交时把 `origin`/`direction` 反向旋转到本地坐标 → 用预计算几何求交 → 把结果正向旋转回世界

## 5. 全反射数值稳定性
- Snell 公式 `k = 1 - eta²(1-cos²θ)` 可能小于 0（全反射），`refractVector` 必须返回 null 让调用方走反射分支
- 自交防护：`t > SURFACE_OFFSET=0.008`，否则光从面 A 出来又被 A 立刻接住
- 接近平行于背景平面时强制补 z 分量 (`MIN_BACKGROUND_Z_COMPONENT`)

## 6. CLAUDE.md 流程坚持
- 非琐碎任务先写 `tasks/todo.md`
- 即使是"研究文档"任务，也要写计划 + Review
- lessons.md 持续追加，不重写

## 7. Web 引擎对 OS 像素的硬墙
- `backdrop-filter` 永远扭曲不了 WebView 之外的像素（OS 合成器层不可见）
- 这条对 Tauri / Electron / 任何嵌 Chromium/WebKit 的 shell 都成立
- 任何"透明窗口 + Web 内做桌面折射"的方案，必须改走原生层（Metal/Cocoa/DirectX）

## 8. Tauri 桌面液态玻璃的两条出路
- **私有 API**：macOS 26 的 `NSGlassEffectView` —— `tauri-plugin-liquid-glass` 已经包好，半天落地，但 App Store 不友好
- **自写 GPU shader**：参考 LiquidGlassKit 的 Metal 实现路径，2~4 周但能上架且效果天花板高

## 9. 调研先看"踩坑帖"再看官方文档
- 这次研究的最大价值发现来自 Electron issue tracker（多年累积的失败案例），不是官方文档
- 引擎硬限制这种"为什么不行"的真相，往往写在第三方 issue 里而不是规格说明
- 未来调研顺序：官方文档建立词汇 → issue tracker 找硬限制 → 第三方实现找绕路
