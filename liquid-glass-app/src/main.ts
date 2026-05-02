import {
  isGlassSupported,
  setLiquidGlassEffect,
  GlassMaterialVariant,
} from "tauri-plugin-liquid-glass-api";
import { getCurrentWindow, LogicalSize } from "@tauri-apps/api/window";

// ============================================================
// Constants
// ============================================================

const VARIANT_LABELS: Record<string, string> = {
  Regular: "常规", Clear: "透明", Dock: "程序坞", AppIcons: "应用图标",
  Widgets: "小组件", Text: "文本", Avplayer: "播放器", Facetime: "FaceTime",
  ControlCenter: "控制中心", NotificationCenter: "通知中心",
  Monogram: "名字徽章", Bubbles: "气泡", Identity: "身份",
  FocusBorder: "专注边框", FocusPlatter: "专注托盘", Keyboard: "键盘",
  Sidebar: "侧边栏", AbuttedSidebar: "邻接侧边栏", Inspector: "检查器",
  Control: "控件", Loupe: "放大镜", Slider: "滑块", Camera: "相机",
  CartouchePopover: "卡式弹出层",
};

type Preset = {
  variant: GlassMaterialVariant;
  cornerRadius: number;
  tintColor?: string;
};

const PRESETS: Record<string, Preset> = {
  regular:  { variant: GlassMaterialVariant.Regular, cornerRadius: 24 },
  sidebar:  { variant: GlassMaterialVariant.Sidebar, cornerRadius: 18 },
  hud:      { variant: GlassMaterialVariant.ControlCenter, cornerRadius: 32, tintColor: "#000000aa" },
  ocean:    { variant: GlassMaterialVariant.Regular, cornerRadius: 24, tintColor: "#0066ff44" },
  rose:     { variant: GlassMaterialVariant.Regular, cornerRadius: 24, tintColor: "#ff66aa44" },
  emerald:  { variant: GlassMaterialVariant.Regular, cornerRadius: 24, tintColor: "#22cc7744" },
  mono:     { variant: GlassMaterialVariant.Regular, cornerRadius: 12, tintColor: "#00000099" },
  aurora:   { variant: GlassMaterialVariant.Widgets, cornerRadius: 36, tintColor: "#66ffcc44" },
  sunset:   { variant: GlassMaterialVariant.Bubbles, cornerRadius: 28, tintColor: "#ff995544" },
};

// ============================================================
// State
// ============================================================

type TintAnim = "off" | "rainbow" | "pulse" | "mouse";

type State = {
  enabled: boolean;
  cornerRadius: number;
  tintColor?: string;
  variant: GlassMaterialVariant;
  alwaysOnTop: boolean;
  shadow: boolean;
  preset?: string;
};

const DEFAULT_STATE: State = {
  enabled: true,
  cornerRadius: 24,
  tintColor: undefined,
  variant: GlassMaterialVariant.Regular,
  alwaysOnTop: false,
  shadow: false,
  preset: "regular",
};

const state: State = { ...DEFAULT_STATE };

const animState = {
  cycle: { active: false, intervalMs: 1500, lastSwitch: 0 },
  tint: "off" as TintAnim,
  rainbowMs: 5000,
  pulseMs: 2000,
};

const mouse = { x: 0.5, y: 0.5 };
const appWindow = getCurrentWindow();

// ============================================================
// Utilities
// ============================================================

function variantList(): GlassMaterialVariant[] {
  return Object.values(GlassMaterialVariant).filter(
    (v) => typeof v === "number"
  ) as GlassMaterialVariant[];
}

function variantEntries(): [string, GlassMaterialVariant][] {
  return Object.entries(GlassMaterialVariant)
    .filter(([, v]) => typeof v === "number")
    .map(([k, v]) => [k, v as GlassMaterialVariant]);
}

function isInteractive(el: EventTarget | null): boolean {
  if (!(el instanceof HTMLElement)) return false;
  return !!el.closest(
    "button, input, select, textarea, a, [contenteditable], label.switch, label.tint-picker, pre, code"
  );
}

function hslToHex(h: number, s: number, l: number): string {
  s /= 100; l /= 100;
  const k = (n: number) => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n: number) =>
    l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  const toHex = (x: number) =>
    Math.round(x * 255).toString(16).padStart(2, "0");
  return `#${toHex(f(0))}${toHex(f(8))}${toHex(f(4))}`;
}

function alphaToHex(pct: number): string {
  return Math.round((pct / 100) * 255).toString(16).padStart(2, "0");
}

// ============================================================
// Apply
// ============================================================

let applyPending = false;
async function applyGlass() {
  if (applyPending) return;
  applyPending = true;
  try {
    await setLiquidGlassEffect({
      enabled: state.enabled,
      cornerRadius: state.cornerRadius,
      tintColor: state.tintColor,
      variant: state.variant,
    });
  } finally {
    applyPending = false;
  }
}

function updateExportJson() {
  const el = document.getElementById("export-json");
  if (!el) return;
  const variantName =
    variantEntries().find(([, v]) => v === state.variant)?.[0] ??
    String(state.variant);
  el.textContent = JSON.stringify(
    {
      enabled: state.enabled,
      cornerRadius: state.cornerRadius,
      tintColor: state.tintColor ?? null,
      variant: variantName,
    },
    null,
    2
  );
}

// ============================================================
// Animation engine (一个 ticker 跑所有动画)
// ============================================================

let animTimer: number | null = null;

function startAnimEngine() {
  if (animTimer !== null) return;
  animTimer = window.setInterval(tick, 80);
}

function stopAnimEngineIfIdle() {
  if (animState.cycle.active || animState.tint !== "off") return;
  if (animTimer !== null) {
    clearInterval(animTimer);
    animTimer = null;
  }
}

function tick() {
  const now = performance.now();
  let dirty = false;

  if (animState.cycle.active && now - animState.cycle.lastSwitch >= animState.cycle.intervalMs) {
    const all = variantList();
    const idx = all.indexOf(state.variant);
    state.variant = all[(idx + 1) % all.length];
    animState.cycle.lastSwitch = now;
    state.preset = undefined;
    (document.getElementById("variant") as HTMLSelectElement).value = String(state.variant);
    dirty = true;
  }

  if (animState.tint === "rainbow") {
    const t = (now / animState.rainbowMs) % 1;
    state.tintColor = hslToHex(t * 360, 80, 60) + "55";
    state.preset = undefined;
    dirty = true;
  } else if (animState.tint === "pulse") {
    const t = (now / animState.pulseMs) % 1;
    const a = 0.1 + Math.abs(Math.sin(t * Math.PI * 2)) * 0.4;
    state.tintColor = "#88ccff" + Math.round(a * 255).toString(16).padStart(2, "0");
    state.preset = undefined;
    dirty = true;
  } else if (animState.tint === "mouse") {
    const hue = mouse.x * 360;
    const a = 0.15 + mouse.y * 0.4;
    state.tintColor = hslToHex(hue, 75, 60) + Math.round(a * 255).toString(16).padStart(2, "0");
    state.preset = undefined;
    dirty = true;
  }

  if (dirty) {
    document.getElementById("tint-display")!.textContent = state.tintColor ?? "none";
    updateExportJson();
    applyGlass();
  }
}

// ============================================================
// UI sync
// ============================================================

function syncUiFromState() {
  (document.getElementById("variant") as HTMLSelectElement).value = String(state.variant);
  (document.getElementById("radius") as HTMLInputElement).value = String(state.cornerRadius);
  document.getElementById("radius-val")!.textContent = String(state.cornerRadius);
  (document.getElementById("toggle") as HTMLInputElement).checked = state.enabled;
  (document.getElementById("always-top") as HTMLInputElement).checked = state.alwaysOnTop;
  (document.getElementById("shadow-toggle") as HTMLInputElement).checked = state.shadow;
  document.getElementById("tint-display")!.textContent = state.tintColor ?? "none";

  document.querySelectorAll<HTMLButtonElement>(".preset").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.preset === state.preset);
  });

  updateExportJson();
}

// ============================================================
// DOM bindings
// ============================================================

window.addEventListener("DOMContentLoaded", async () => {
  const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

  // ----- Status -----
  $("status").textContent = (await isGlassSupported())
    ? "✓ NSGlassEffectView 可用"
    : "⚠ 已降级 NSVisualEffectView";

  // ----- Variant select -----
  const select = $<HTMLSelectElement>("variant");
  for (const [name, value] of variantEntries()) {
    const opt = document.createElement("option");
    opt.value = String(value);
    const cn = VARIANT_LABELS[name] ?? "";
    opt.textContent = cn ? `${name} - ${cn}` : name;
    select.appendChild(opt);
  }

  // ----- Tabs -----
  document.querySelectorAll<HTMLButtonElement>(".tab-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const tab = btn.dataset.tab!;
      document.querySelectorAll(".tab-btn").forEach((b) => b.classList.toggle("active", b === btn));
      document.querySelectorAll<HTMLElement>(".tab-pane").forEach((p) => {
        p.classList.toggle("active", p.dataset.pane === tab);
      });
    });
  });

  // ----- Glass tab -----
  select.addEventListener("change", () => {
    state.variant = Number(select.value) as GlassMaterialVariant;
    state.preset = undefined;
    syncUiFromState();
    applyGlass();
  });

  const radius = $<HTMLInputElement>("radius");
  radius.addEventListener("input", () => {
    state.cornerRadius = Number(radius.value);
    $("radius-val").textContent = String(state.cornerRadius);
    state.preset = undefined;
    syncUiFromState();
    applyGlass();
  });

  document.querySelectorAll<HTMLButtonElement>(".tint").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.tintColor = btn.dataset.tint || undefined;
      $("tint-display").textContent = state.tintColor ?? "none";
      state.preset = undefined;
      updateExportJson();
      applyGlass();
    });
  });

  const customColor = $<HTMLInputElement>("custom-color");
  const customAlpha = $<HTMLInputElement>("custom-alpha");
  function applyCustomTint() {
    const pct = Number(customAlpha.value);
    $("alpha-val").textContent = `${pct}%`;
    state.tintColor = `${customColor.value}${alphaToHex(pct)}`;
    $("tint-display").textContent = state.tintColor;
    state.preset = undefined;
    updateExportJson();
    applyGlass();
  }
  customColor.addEventListener("input", applyCustomTint);
  customAlpha.addEventListener("input", applyCustomTint);

  $<HTMLInputElement>("toggle").addEventListener("change", (e) => {
    state.enabled = (e.target as HTMLInputElement).checked;
    updateExportJson();
    applyGlass();
  });

  // ----- Presets -----
  document.querySelectorAll<HTMLButtonElement>(".preset").forEach((btn) => {
    btn.addEventListener("click", () => {
      const key = btn.dataset.preset!;
      const p = PRESETS[key];
      if (!p) return;
      state.variant = p.variant;
      state.cornerRadius = p.cornerRadius;
      state.tintColor = p.tintColor;
      state.enabled = true;
      state.preset = key;
      syncUiFromState();
      applyGlass();
    });
  });

  // ----- Window tab -----
  document.querySelectorAll<HTMLButtonElement>(".size-btn").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const w = Number(btn.dataset.w);
      const h = Number(btn.dataset.h);
      document.querySelectorAll(".size-btn").forEach((b) => b.classList.toggle("active", b === btn));
      $<HTMLInputElement>("w-slider").value = String(w);
      $<HTMLInputElement>("h-slider").value = String(h);
      $("w-val").textContent = String(w);
      $("h-val").textContent = String(h);
      $("size-display").textContent = `${w} × ${h}`;
      await appWindow.setSize(new LogicalSize(w, h));
    });
  });

  const wSlider = $<HTMLInputElement>("w-slider");
  const hSlider = $<HTMLInputElement>("h-slider");
  let resizeTimer: number | null = null;
  function scheduleResize() {
    const w = Number(wSlider.value);
    const h = Number(hSlider.value);
    $("w-val").textContent = String(w);
    $("h-val").textContent = String(h);
    $("size-display").textContent = `${w} × ${h}`;
    if (resizeTimer !== null) clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(() => appWindow.setSize(new LogicalSize(w, h)), 50);
  }
  wSlider.addEventListener("input", scheduleResize);
  hSlider.addEventListener("input", scheduleResize);

  $<HTMLInputElement>("always-top").addEventListener("change", async (e) => {
    state.alwaysOnTop = (e.target as HTMLInputElement).checked;
    await appWindow.setAlwaysOnTop(state.alwaysOnTop);
  });

  $<HTMLInputElement>("shadow-toggle").addEventListener("change", async (e) => {
    state.shadow = (e.target as HTMLInputElement).checked;
    await appWindow.setShadow(state.shadow);
  });

  $<HTMLButtonElement>("center").addEventListener("click", async () => {
    await appWindow.center();
  });

  $<HTMLButtonElement>("click-through").addEventListener("click", async () => {
    const btn = $<HTMLButtonElement>("click-through");
    const hint = $("click-through-hint");
    btn.disabled = true;
    await appWindow.setIgnoreCursorEvents(true);
    let secs = 5;
    hint.textContent = `穿透中… ${secs}s 后恢复`;
    const id = window.setInterval(async () => {
      secs -= 1;
      if (secs <= 0) {
        clearInterval(id);
        await appWindow.setIgnoreCursorEvents(false);
        hint.textContent = "开启 5 秒后自动恢复";
        btn.disabled = false;
      } else {
        hint.textContent = `穿透中… ${secs}s 后恢复`;
      }
    }, 1000);
  });

  // ----- Effects tab -----
  $<HTMLInputElement>("anim-cycle").addEventListener("change", (e) => {
    animState.cycle.active = (e.target as HTMLInputElement).checked;
    animState.cycle.lastSwitch = performance.now();
    if (animState.cycle.active) startAnimEngine();
    else stopAnimEngineIfIdle();
  });
  $<HTMLInputElement>("cycle-speed").addEventListener("input", (e) => {
    const v = Number((e.target as HTMLInputElement).value);
    animState.cycle.intervalMs = v;
    $("cycle-speed-val").textContent = `${(v / 1000).toFixed(1)}s`;
  });

  function setTintAnim(mode: TintAnim) {
    animState.tint = mode;
    // 互斥：把另外两个 toggle 关掉
    const map: Record<TintAnim, string> = { off: "", rainbow: "anim-rainbow", pulse: "anim-pulse", mouse: "anim-mouse" };
    ["anim-rainbow", "anim-pulse", "anim-mouse"].forEach((id) => {
      const cb = $<HTMLInputElement>(id);
      cb.checked = id === map[mode];
    });
    if (mode !== "off") startAnimEngine();
    else stopAnimEngineIfIdle();
  }

  $<HTMLInputElement>("anim-rainbow").addEventListener("change", (e) => {
    setTintAnim((e.target as HTMLInputElement).checked ? "rainbow" : "off");
  });
  $<HTMLInputElement>("rainbow-speed").addEventListener("input", (e) => {
    const v = Number((e.target as HTMLInputElement).value);
    animState.rainbowMs = v;
    $("rainbow-speed-val").textContent = `${(v / 1000).toFixed(1)}s`;
  });

  $<HTMLInputElement>("anim-pulse").addEventListener("change", (e) => {
    setTintAnim((e.target as HTMLInputElement).checked ? "pulse" : "off");
  });
  $<HTMLInputElement>("pulse-speed").addEventListener("input", (e) => {
    const v = Number((e.target as HTMLInputElement).value);
    animState.pulseMs = v;
    $("pulse-speed-val").textContent = `${(v / 1000).toFixed(1)}s`;
  });

  $<HTMLInputElement>("anim-mouse").addEventListener("change", (e) => {
    setTintAnim((e.target as HTMLInputElement).checked ? "mouse" : "off");
  });

  $<HTMLButtonElement>("random").addEventListener("click", () => {
    const all = variantList();
    state.variant = all[Math.floor(Math.random() * all.length)];
    state.cornerRadius = Math.floor(Math.random() * 120);
    const h = Math.random() * 360;
    const a = 0.15 + Math.random() * 0.3;
    state.tintColor = hslToHex(h, 70, 60) + Math.round(a * 255).toString(16).padStart(2, "0");
    state.preset = undefined;
    syncUiFromState();
    applyGlass();
  });

  $<HTMLButtonElement>("reset").addEventListener("click", async () => {
    Object.assign(state, DEFAULT_STATE);
    customColor.value = "#88ccff";
    customAlpha.value = "20";
    $("alpha-val").textContent = "20%";
    // 关掉所有动画
    animState.cycle.active = false;
    animState.tint = "off";
    ["anim-cycle", "anim-rainbow", "anim-pulse", "anim-mouse"].forEach((id) => {
      $<HTMLInputElement>(id).checked = false;
    });
    stopAnimEngineIfIdle();
    await appWindow.setAlwaysOnTop(false);
    await appWindow.setShadow(false);
    syncUiFromState();
    applyGlass();
  });

  $<HTMLButtonElement>("copy-config").addEventListener("click", async () => {
    const text = $("export-json").textContent ?? "";
    try {
      await navigator.clipboard.writeText(text);
      const btn = $<HTMLButtonElement>("copy-config");
      const orig = btn.textContent;
      btn.textContent = "✓ Copied";
      setTimeout(() => (btn.textContent = orig), 1200);
    } catch (err) {
      console.error("clipboard", err);
    }
  });

  // ----- Traffic lights -----
  document.querySelectorAll<HTMLButtonElement>(".t-btn").forEach((btn) => {
    btn.addEventListener("click", async (e) => {
      e.stopPropagation();
      const action = btn.dataset.action;
      if (action === "close") await appWindow.close();
      else if (action === "minimize") await appWindow.minimize();
      else if (action === "zoom") {
        const m = await appWindow.isMaximized();
        if (m) await appWindow.unmaximize();
        else await appWindow.maximize();
      }
    });
  });

  // ----- Drag / dblclick -----
  document.addEventListener("mousedown", async (e) => {
    if (e.buttons !== 1) return;
    if (isInteractive(e.target)) return;
    if (e.detail === 2) {
      const m = await appWindow.isMaximized();
      if (m) await appWindow.unmaximize();
      else await appWindow.maximize();
      return;
    }
    await appWindow.startDragging();
  });

  // ----- Mouse follow tracker -----
  document.addEventListener("mousemove", (e) => {
    mouse.x = e.clientX / window.innerWidth;
    mouse.y = e.clientY / window.innerHeight;
  });

  // ----- Refocus repaint workaround -----
  await appWindow.onFocusChanged(() => applyGlass());

  // ----- Initial -----
  syncUiFromState();
  await applyGlass();
});
