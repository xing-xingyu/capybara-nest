/*
 * 🦫 水豚游池大作战（Slither.io 温泉版）
 * 完全独立的前端小游戏模块：Canvas 2D + Web Audio + localStorage
 * 玩法参考 knagaitsev/slither.io-clone：圆形大地图、360° 平滑转向、加速冲刺、
 * 撞身淘汰、整条身体化作高亮能量球、AI 围堵、实时排行榜与称霸游池胜场。
 *
 * 仅依赖 window.CapybaraGames 注册契约；不修改项目其他文件。
 */
"use strict";

(function initSlitherGameModule(global) {
  if (!global || !global.document) return;

  /* ==================== 插件注册 ==================== */
  global.CapybaraGames = global.CapybaraGames || {};
  const registry = global.CapybaraGames;
  if (!Array.isArray(registry._list)) registry._list = [];
  if (typeof registry.register !== "function") {
    registry.register = function register(def) {
      this._list = this._list.filter((x) => x.id !== def.id);
      this._list.push(def);
    };
  }
  if (typeof registry.getAll !== "function") {
    registry.getAll = function getAll() {
      return this._list;
    };
  }
  if (typeof registry.get !== "function") {
    registry.get = function get(id) {
      return this._list.find((x) => x.id === id);
    };
  }

  /* ==================== 常量与数据 ==================== */
  const STORAGE_WINS = "capybara_slither_wins_v1";
  const STORAGE_SKIN = "capybara_slither_skin_v1";
  const STORAGE_MUTED = "capybara_slither_muted_v1";
  const TAU = Math.PI * 2;
  const WORLD_RADIUS = 1400;
  const FOOD_TARGET = 210;
  const AI_COUNT = 9;
  const STEP = 1 / 60;
  const BOOST_MIN_LENGTH = 30;
  const BOOST_DRAIN = 2.35;
  const WIN_HOLD_SECONDS = 8;
  const WIN_LENGTH = 600;
  const MAX_PATH_POINTS = 620;
  const SEG_SPACING = 6.7;

  const SKINS = [
    {
      id: "classic",
      name: "暖橙温泉条纹",
      icon: "🍊",
      unlock: 0,
      desc: "暖橙 × 奶油白 · 经典丝滑条纹",
      body: ["#FF6B0B", "#FF8C1F", "#FFC46B", "#FFF2DA"],
      head: "#FFA12C",
      headDark: "#D95F05",
      outline: "#7C3304",
      cream: "#FFF8EA",
      accent: "#FFB54A",
      glow: "#FF9A2F",
      stripe: "#FFF6E6",
      sphereColors: ["#FF8A1F", "#FFD9A3", "#FFB04A", "#FFEFD2"],
      band: 2,
      pattern: "stripe",
      trail: "ember",
      halo: false,
      crown: false,
      stars: false,
      rainbow: false,
    },
    {
      id: "gold",
      name: "炫彩彩虹流光",
      icon: "🌈",
      unlock: 1,
      desc: "红橙黄绿青蓝紫 · 渐变虹光",
      body: ["#FF4D5E", "#FF9F1C", "#FFE066", "#5BE37D", "#45C9FF", "#9B6BFF"],
      head: "#FF8A6B",
      headDark: "#A24BFF",
      outline: "#4A2B7A",
      cream: "#FFFFFF",
      accent: "#FF7FD0",
      glow: "#B07BFF",
      stripe: "#FFFFFF",
      sphereColors: ["#FF4D5E", "#FF9F1C", "#FFE066", "#5BE37D", "#45C9FF", "#9B6BFF"],
      band: 1,
      pattern: "rainbow",
      trail: "rainbow",
      halo: true,
      crown: false,
      stars: false,
      rainbow: true,
    },
    {
      id: "sakura",
      name: "樱粉糖果马卡龙",
      icon: "🌸",
      unlock: 2,
      desc: "柔粉 × 淡紫 × 珍珠白渐变",
      body: ["#FF8FB8", "#FFC2D9", "#E3C7FF", "#FFF3F8"],
      head: "#FFB3CF",
      headDark: "#C468A2",
      outline: "#7E3B62",
      cream: "#FFF9FC",
      accent: "#FFA8D0",
      glow: "#FF9BD0",
      stripe: "#FFF7FC",
      sphereColors: ["#FF9CC2", "#E9C8FF", "#FFF0F7", "#FFC7DD"],
      band: 3,
      pattern: "stripe",
      trail: "petal",
      halo: true,
      crown: false,
      stars: false,
      rainbow: false,
    },
    {
      id: "latte",
      name: "赛博霓虹青蓝",
      icon: "⚡",
      unlock: 4,
      desc: "电光青 × 极光蓝 · 发光节段",
      body: ["#00E5FF", "#22B8FF", "#5B8CFF", "#B6FBFF"],
      head: "#35E7FF",
      headDark: "#0B67D8",
      outline: "#063D78",
      cream: "#E8FFFF",
      accent: "#55F7FF",
      glow: "#34D9FF",
      stripe: "#D6FFFF",
      sphereColors: ["#12E7FF", "#8DEFFF", "#2E8BFF", "#D9FFFF"],
      band: 2,
      pattern: "cyber",
      trail: "neon",
      halo: true,
      crown: false,
      stars: false,
      rainbow: false,
    },
    {
      id: "night",
      name: "暗夜星河紫金",
      icon: "🌌",
      unlock: 6,
      desc: "深邃星紫 × 闪耀金星点缀",
      body: ["#2A1B5E", "#4B2C8F", "#7B5BD6", "#D9C6FF"],
      head: "#6C4ACB",
      headDark: "#25144F",
      outline: "#160A33",
      cream: "#FFE9B8",
      accent: "#FFD86B",
      glow: "#9B7BFF",
      stripe: "#FFE7A8",
      sphereColors: ["#37206F", "#5B39A8", "#3D257E", "#8765E0"],
      band: 2,
      pattern: "galaxy",
      trail: "stardust",
      halo: true,
      crown: false,
      stars: true,
      rainbow: false,
    },
    {
      id: "divine",
      name: "鎏金传说皇冠",
      icon: "👑",
      unlock: 10,
      desc: "耀眼黄金流光 + 精致小皇冠",
      body: ["#B97A05", "#E8A915", "#FFD75A", "#FFF6C9"],
      head: "#FFD75A",
      headDark: "#A96B02",
      outline: "#6C4102",
      cream: "#FFFBEA",
      accent: "#FFE27A",
      glow: "#FFD54A",
      stripe: "#FFF6C9",
      sphereColors: ["#F2B51E", "#FFE989", "#D8940B", "#FFF3B8"],
      band: 2,
      pattern: "royal",
      trail: "gold",
      halo: true,
      crown: true,
      stars: true,
      rainbow: false,
    },
  ];

  SKINS.forEach((skin) => {
    skin.ramp = buildColorRamp(skin.body, 36);
    skin.css = `linear-gradient(135deg, ${skin.body[1]}, ${skin.body[Math.min(3, skin.body.length - 1)]})`;
  });

  const ORB_COLORS = ["#FFB03C", "#6FE9FF", "#FF9AD5", "#B98CFF", "#A8ED5C", "#FFDC62"];

  const AI_NAMES = [    "橘座",
    "汤圆",
    "泡芙",
    "小满",
    "团子",
    "阿柑",
    "泡泡",
    "桃桃",
    "年糕",
    "柚子",
    "奶盖",
    "星仔",
    "岩岩",
    "豆乳",
    "雪顶",
    "蜜瓜",
  ];

  const THEME_PRESETS = {
    onsen: {
      label: "温泉",
      waterTop: "#0A3C46",
      waterMid: "#082F3A",
      waterDeep: "#061C28",
      abyss: "#030E17",
      caustic: "rgba(94,255,231,0.10)",
      foam: "#BFFFF2",
      deck: "#0A2B32",
      deckLight: "#155561",
      fence: "#04191F",
      lantern: "#63FFE2",
      steam: "rgba(124,255,236,0.10)",
      dot: "#7DFFEA",
    },
    milk: {
      label: "奶咖",
      waterTop: "#2A1D16",
      waterMid: "#1E1511",
      waterDeep: "#120D0B",
      abyss: "#080605",
      caustic: "rgba(255,220,170,0.08)",
      foam: "#FFE9CC",
      deck: "#241812",
      deckLight: "#4A3325",
      fence: "#110B08",
      lantern: "#FFD08A",
      steam: "rgba(255,220,180,0.08)",
      dot: "#FFD6A0",
    },
    sakura: {
      label: "樱粉",
      waterTop: "#2A1026",
      waterMid: "#200C1F",
      waterDeep: "#140713",
      abyss: "#0A040A",
      caustic: "rgba(255,170,220,0.09)",
      foam: "#FFD9EC",
      deck: "#2B1426",
      deckLight: "#56304A",
      fence: "#180A16",
      lantern: "#FFA9D3",
      steam: "rgba(255,180,220,0.08)",
      dot: "#FFC0E0",
    },
    night: {
      label: "汤池夜",
      waterTop: "#081A38",
      waterMid: "#06132B",
      waterDeep: "#040C1C",
      abyss: "#02060F",
      caustic: "rgba(120,200,255,0.09)",
      foam: "#CFE9FF",
      deck: "#0B1B33",
      deckLight: "#1A3A60",
      fence: "#06101F",
      lantern: "#8FD4FF",
      steam: "rgba(150,220,255,0.08)",
      dot: "#A8E4FF",
    },
  };

  const FONT_STACK =
    '"PingFang SC","Hiragino Sans GB","Microsoft YaHei","Noto Sans SC",system-ui,-apple-system,sans-serif';

  /* ==================== 工具函数 ==================== */
  function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function rand(min, max) {
    return min + Math.random() * (max - min);
  }

  function dist2(ax, ay, bx, by) {
    const dx = ax - bx;
    const dy = ay - by;
    return dx * dx + dy * dy;
  }

  function normalizeAngle(angle) {
    let a = angle;
    while (a > Math.PI) a -= TAU;
    while (a < -Math.PI) a += TAU;
    return a;
  }

  function angleTowards(current, target, maxStep) {
    const diff = normalizeAngle(target - current);
    return current + clamp(diff, -maxStep, maxStep);
  }

  function easeOutCubic(t) {
    return 1 - Math.pow(1 - clamp(t, 0, 1), 3);
  }

  function escapeHtml(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function hexToRgb(hex) {
    let h = String(hex || "").replace("#", "").trim();
    if (h.length === 3) h = h.split("").map((c) => c + c).join("");
    if (!/^[0-9a-fA-F]{6}$/.test(h)) return { r: 255, g: 158, b: 80 };
    return {
      r: parseInt(h.slice(0, 2), 16),
      g: parseInt(h.slice(2, 4), 16),
      b: parseInt(h.slice(4, 6), 16),
    };
  }

  function rgba(hex, alpha) {
    const c = hexToRgb(hex);
    return `rgba(${c.r},${c.g},${c.b},${alpha})`;
  }

  function mixHex(a, b, t) {
    const ca = hexToRgb(a);
    const cb = hexToRgb(b);
    const k = clamp(t, 0, 1);
    return (
      "#" +
      [ca.r, ca.g, ca.b]
        .map((v, i) => {
          const target = [cb.r, cb.g, cb.b][i];
          return Math.round(lerp(v, target, k))
            .toString(16)
            .padStart(2, "0");
        })
        .join("")
    );
  }

  function buildColorRamp(colors, count) {
    const list = Array.isArray(colors) && colors.length ? colors : ["#9A6744", "#E1B98B"];
    const out = [];
    for (let i = 0; i < count; i += 1) {
      const t = i / Math.max(1, count - 1);
      const scaled = t * (list.length - 1);
      const idx = Math.floor(scaled);
      const frac = scaled - idx;
      out.push(mixHex(list[idx], list[Math.min(list.length - 1, idx + 1)], frac));
    }
    return out;
  }

  function loadNumber(key, fallback) {
    try {
      const raw = global.localStorage.getItem(key);
      if (raw == null) return fallback;
      const n = Number(raw);
      return Number.isFinite(n) ? n : fallback;
    } catch (_err) {
      return fallback;
    }
  }

  function saveValue(key, value) {
    try {
      global.localStorage.setItem(key, String(value));
    } catch (_err) {
      /* localStorage 不可用时静默降级 */
    }
  }

  function readThemeName() {
    try {
      const bodyTheme = global.document.body && global.document.body.getAttribute("data-theme");
      if (bodyTheme) return bodyTheme.toLowerCase();
      const htmlTheme = global.document.documentElement.getAttribute("data-theme");
      if (htmlTheme) return htmlTheme.toLowerCase();
    } catch (_err) {
      /* noop */
    }
    return "onsen";
  }

  function readCssVar(name, fallback) {
    try {
      const target = global.document.body || global.document.documentElement;
      const value = global.getComputedStyle(target).getPropertyValue(name).trim();
      return value || fallback;
    } catch (_err) {
      return fallback;
    }
  }

  function requestFrame(callback) {
    if (typeof global.requestAnimationFrame === "function") return global.requestAnimationFrame(callback);
    return global.setTimeout(() => callback(Date.now()), 16);
  }

  function cancelFrame(id) {
    if (typeof global.cancelAnimationFrame === "function") global.cancelAnimationFrame(id);
    else global.clearTimeout(id);
  }

  function nowMs() {
    return typeof global.performance !== "undefined" && global.performance.now
      ? global.performance.now()
      : Date.now();
  }

  /* ==================== 样式 ==================== */
  const STYLES = `
.cs-root {
  --cs-accent: var(--accent, #E87A35);
  --cs-accent-deep: var(--accent-deep, #C95B1C);
  --cs-accent-soft: var(--accent-soft, #FFE6C8);
  --cs-text: var(--text, #462A19);
  --cs-muted: var(--text-muted, #866045);
  --cs-border: var(--border, #E7C9A5);
  --cs-panel: var(--surface-strong, rgba(255,252,247,.96));
  --cs-panel-soft: var(--surface-soft, rgba(255,244,226,.8));
  --cs-font: ${FONT_STACK};
  position: relative;
  width: 100%;
  height: min(84vh, 940px);
  min-height: 560px;
  border-radius: 26px;
  overflow: hidden;
  isolation: isolate;
  font-family: var(--cs-font);
  color: var(--cs-text);
  background: #123a3d;
  box-shadow: 0 24px 70px rgba(28, 18, 12, .22), inset 0 0 0 1px rgba(255,255,255,.18);
  -webkit-tap-highlight-color: transparent;
}
.cs-root, .cs-root * { box-sizing: border-box; }
.cs-root [hidden] { display: none !important; }
.cs-root button { font-family: inherit; }
.cs-shell { position: absolute; inset: 0; overflow: hidden; border-radius: inherit; background: radial-gradient(circle at 50% 35%, #d9f1e5, #184e51 90%); }
.cs-canvas { position: absolute; inset: 0; width: 100%; height: 100%; display: block; touch-action: none; cursor: crosshair; }
.cs-vignette { position: absolute; inset: 0; pointer-events: none; z-index: 2; background: radial-gradient(ellipse at center, transparent 48%, rgba(14, 34, 36, .18) 76%, rgba(9, 21, 23, .5) 100%); transition: box-shadow .35s ease; }
.cs-root.is-danger .cs-vignette { box-shadow: inset 0 0 70px 16px rgba(255, 86, 55, .38); }
.cs-root.is-boosting .cs-vignette { box-shadow: inset 0 0 90px 8px rgba(255, 176, 72, .12); }

.cs-hud { position: absolute; inset: 0; z-index: 5; pointer-events: none; opacity: 1; transition: opacity .35s ease; }
.cs-root[data-phase="menu"] .cs-hud { opacity: 0; }
.cs-root[data-phase="gameover"] .cs-hud { opacity: .55; }
.cs-hud button, .cs-hud .cs-board { pointer-events: auto; }

.cs-hud-tl { position: absolute; top: 14px; left: 14px; display: flex; flex-direction: column; gap: 8px; width: min(330px, calc(100vw - 320px)); min-width: 238px; }
.cs-player-card { display: flex; align-items: center; gap: 10px; padding: 10px 12px; border-radius: 18px; color: #fff8ec; background: linear-gradient(135deg, rgba(54, 31, 20, .82), rgba(52, 47, 34, .68)); border: 1px solid rgba(255, 239, 214, .24); box-shadow: 0 12px 28px rgba(19, 12, 8, .22), inset 0 1px rgba(255,255,255,.12); backdrop-filter: blur(12px); -webkit-backdrop-filter: blur(12px); }
.cs-avatar { flex: 0 0 auto; width: 42px; height: 42px; border-radius: 14px; display: grid; place-items: center; font-size: 25px; background: radial-gradient(circle at 35% 30%, #ffe6b5, #e28c45 58%, #a85020); box-shadow: inset 0 0 0 2px rgba(255,255,255,.38), 0 6px 14px rgba(0,0,0,.2); }
.cs-pinfo { min-width: 0; flex: 1; }
.cs-pname { display: flex; align-items: baseline; gap: 7px; white-space: nowrap; overflow: hidden; }
.cs-pname b { font-size: 13.5px; letter-spacing: .3px; }
.cs-pname span { font-size: 10.5px; color: #ffd8a1; overflow: hidden; text-overflow: ellipsis; }
.cs-pstats { display: flex; flex-wrap: wrap; gap: 4px 12px; margin-top: 4px; font-size: 11px; color: rgba(255, 246, 231, .78); }
.cs-pstats strong { color: #fff; font-size: 12.5px; font-variant-numeric: tabular-nums; }
.cs-thinbar { height: 4px; border-radius: 99px; margin-top: 6px; background: rgba(255,255,255,.14); overflow: hidden; }
.cs-thinbar i { display: block; height: 100%; width: 0%; border-radius: inherit; background: linear-gradient(90deg, #ffd06b, var(--cs-accent)); transition: width .16s linear; }

.cs-objective { padding: 9px 12px 10px; border-radius: 15px; background: rgba(27, 41, 39, .58); border: 1px solid rgba(255, 244, 224, .16); backdrop-filter: blur(10px); -webkit-backdrop-filter: blur(10px); color: #fff5e7; box-shadow: 0 8px 20px rgba(0,0,0,.14); }
.cs-obj-row { display: flex; align-items: center; justify-content: space-between; gap: 8px; font-size: 11.5px; }
.cs-obj-row b { color: #ffd274; font-variant-numeric: tabular-nums; }
.cs-obj-sub { margin-top: 3px; font-size: 10px; color: rgba(255,245,230,.64); line-height: 1.45; }
.cs-obj-bar { height: 5px; margin-top: 6px; border-radius: 99px; background: rgba(255,255,255,.13); overflow: hidden; }
.cs-obj-bar i { display: block; width: 0%; height: 100%; border-radius: inherit; background: linear-gradient(90deg, #ffb347, #ffe89a); transition: width .2s linear; }

.cs-hud-topcenter { position: absolute; top: 12px; left: 50%; transform: translateX(-50%); width: min(390px, 38vw); display: flex; flex-direction: column; align-items: center; gap: 6px; z-index: 3; }
.cs-win-ribbon { display: inline-flex; align-items: center; gap: 8px; padding: 7px 14px; border-radius: 999px; font-size: 12px; font-weight: 800; color: #5a2c09; background: linear-gradient(135deg, #fff3b0, #ffc147); border: 1px solid #fff3c8; box-shadow: 0 8px 24px rgba(201, 120, 16, .38), inset 0 1px rgba(255,255,255,.7); animation: cs-pulse 1.1s ease-in-out infinite; }
.cs-win-ribbon b { font-variant-numeric: tabular-nums; }
.cs-feed { display: flex; flex-direction: column; align-items: center; gap: 5px; width: 100%; }
.cs-feed-item { max-width: 100%; padding: 5px 11px; border-radius: 999px; color: #fff9ec; background: rgba(31, 24, 18, .68); border: 1px solid rgba(255,240,215,.18); font-size: 10.5px; line-height: 1.4; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; backdrop-filter: blur(8px); -webkit-backdrop-filter: blur(8px); animation: cs-feed-in .24s ease both; }
.cs-feed-item.is-kill { color: #ffdc9e; border-color: rgba(255, 191, 85, .35); }
.cs-feed-item.is-me { background: rgba(224, 117, 42, .85); border-color: rgba(255, 232, 192, .6); }

.cs-board { position: absolute; top: 14px; right: 14px; width: 236px; padding: 9px 11px 8px; border-radius: 18px; color: #fff7e9; background: linear-gradient(160deg, rgba(47, 30, 20, .8), rgba(42, 46, 35, .68)); border: 1px solid rgba(255, 239, 214, .22); box-shadow: 0 14px 32px rgba(19, 12, 8, .24), inset 0 1px rgba(255,255,255,.1); backdrop-filter: blur(13px); -webkit-backdrop-filter: blur(13px); }
.cs-board-head { display: flex; align-items: center; justify-content: space-between; padding-bottom: 6px; font-size: 11.5px; font-weight: 800; letter-spacing: .4px; color: #ffdf9d; border-bottom: 1px solid rgba(255, 244, 224, .14); }
.cs-board-head span:last-child { font-size: 9.5px; color: rgba(255,246,232,.55); font-weight: 600; }
.cs-board ol { list-style: none; margin: 5px 0 0; padding: 0; display: flex; flex-direction: column; gap: 3px; }
.cs-board li { display: grid; grid-template-columns: 18px 8px minmax(0, 1fr) auto; align-items: center; gap: 5px; padding: 4px 5px; border-radius: 8px; font-size: 10.5px; color: rgba(255, 249, 238, .86); }
.cs-board li .cs-rank { font-size: 10px; color: rgba(255,248,236,.6); text-align: center; font-variant-numeric: tabular-nums; }
.cs-board li .cs-rank.is-crown { font-size: 11px; }
.cs-board li .cs-dot { width: 7px; height: 7px; border-radius: 50%; box-shadow: 0 0 0 2px rgba(255,255,255,.08); }
.cs-board li .cs-lname { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.cs-board li b { font-size: 10.5px; color: #fff; font-variant-numeric: tabular-nums; }
.cs-board li.is-me { background: linear-gradient(90deg, rgba(255, 164, 62, .34), rgba(255, 164, 62, .08)); color: #fff; box-shadow: inset 0 0 0 1px rgba(255, 192, 106, .38); }
.cs-board li.is-me .cs-lname { font-weight: 800; }
.cs-board-foot { margin-top: 5px; padding-top: 5px; border-top: 1px solid rgba(255,244,224,.1); font-size: 9.5px; color: rgba(255,246,232,.5); display: flex; justify-content: space-between; }
.cs-board-out { margin-top: 4px; padding: 4px 6px; border-radius: 8px; font-size: 10px; color: #ffdca5; background: rgba(255, 160, 64, .15); display: none; }
.cs-board-out.is-visible { display: block; }

.cs-minimap-wrap { position: absolute; right: 16px; bottom: 16px; width: 138px; height: 138px; border-radius: 50%; padding: 5px; background: rgba(30, 24, 19, .52); border: 1px solid rgba(255, 239, 213, .24); box-shadow: 0 12px 30px rgba(8, 20, 22, .28), inset 0 1px rgba(255,255,255,.12); backdrop-filter: blur(9px); -webkit-backdrop-filter: blur(9px); pointer-events: none; }
.cs-minimap-wrap canvas { display: block; width: 100%; height: 100%; border-radius: 50%; }
.cs-minimap-wrap span { position: absolute; left: 50%; bottom: -15px; transform: translateX(-50%); font-size: 8.5px; letter-spacing: 1.2px; color: rgba(255,247,234,.66); white-space: nowrap; }

.cs-bottom { position: absolute; left: 16px; right: 168px; bottom: 16px; display: flex; align-items: flex-end; justify-content: space-between; gap: 12px; }
.cs-hints { display: flex; flex-wrap: wrap; gap: 5px 10px; max-width: 330px; padding: 7px 10px; border-radius: 13px; color: rgba(255, 249, 239, .74); background: rgba(26, 36, 34, .48); border: 1px solid rgba(255, 244, 224, .12); backdrop-filter: blur(8px); -webkit-backdrop-filter: blur(8px); font-size: 9.5px; line-height: 1.35; }
.cs-hints kbd { display: inline-block; min-width: 17px; padding: 1px 4px; border-radius: 4px; text-align: center; color: #fff7e9; background: rgba(255,255,255,.12); box-shadow: inset 0 -1px rgba(0,0,0,.18); font-family: inherit; font-size: 9px; }
.cs-actions { display: flex; gap: 6px; pointer-events: auto; }
.cs-hud-btn { display: inline-flex; align-items: center; gap: 5px; min-height: 34px; padding: 6px 10px; border: 1px solid rgba(255, 240, 218, .26); border-radius: 11px; color: #fff8ec; background: rgba(43, 29, 20, .68); box-shadow: 0 6px 16px rgba(0,0,0,.16); backdrop-filter: blur(9px); -webkit-backdrop-filter: blur(9px); cursor: pointer; font-size: 11px; font-weight: 700; transition: transform .14s ease, background .14s ease, border-color .14s ease; }
.cs-hud-btn:hover { transform: translateY(-1px); background: rgba(69, 45, 27, .82); border-color: rgba(255, 201, 123, .6); }
.cs-hud-btn:active { transform: scale(.96); }
.cs-hud-btn.is-on { color: #4f2908; background: linear-gradient(135deg, #ffe4a4, #ffbd57); border-color: #fff1c6; }

.cs-boost-pill { position: absolute; left: 50%; bottom: 16px; transform: translateX(-50%); width: 226px; padding: 7px 10px 8px; border-radius: 13px; color: rgba(255, 249, 239, .78); background: rgba(31, 25, 20, .56); border: 1px solid rgba(255, 240, 216, .15); backdrop-filter: blur(9px); -webkit-backdrop-filter: blur(9px); text-align: center; }
.cs-boost-pill .cs-boost-label { display: flex; justify-content: space-between; font-size: 9px; line-height: 1.2; }
.cs-boost-pill .cs-boost-label b { color: #ffd88a; font-weight: 800; }
.cs-boost-pill .cs-boost-track { height: 5px; margin-top: 4px; border-radius: 99px; background: rgba(255,255,255,.13); overflow: hidden; }
.cs-boost-pill .cs-boost-track i { display: block; height: 100%; width: 0%; border-radius: inherit; background: linear-gradient(90deg, #ffad4a, #ffeaa0); transition: width .12s linear; }
.cs-boost-pill.is-active { border-color: rgba(255, 206, 119, .55); box-shadow: 0 0 24px rgba(255, 166, 65, .22); }

.cs-touch-boost { display: none; position: absolute; left: 50%; bottom: 66px; transform: translateX(-50%); width: 70px; height: 70px; border: 0; border-radius: 50%; color: #542c08; background: radial-gradient(circle at 34% 28%, #fff3bd, #ffc44f 57%, #dc8623); box-shadow: 0 8px 20px rgba(90, 45, 6, .36), inset 0 0 0 3px rgba(255,255,255,.35); font-size: 22px; font-weight: 900; line-height: 1; touch-action: none; pointer-events: auto; cursor: pointer; }
.cs-touch-boost span { display: block; font-size: 9px; margin-top: 2px; letter-spacing: 1px; }
.cs-touch-boost.is-active { transform: translateX(-50%) scale(.93); filter: brightness(1.1); }

.cs-overlay { position: absolute; inset: 0; z-index: 30; display: flex; align-items: center; justify-content: center; padding: 18px; background: radial-gradient(circle at 50% 28%, rgba(255, 236, 200, .18), rgba(6, 24, 26, .6)); backdrop-filter: blur(4px); -webkit-backdrop-filter: blur(4px); overflow: auto; }
.cs-start { z-index: 35; padding: clamp(12px, 3vw, 28px); background: linear-gradient(180deg, rgba(10, 30, 31, .34), rgba(9, 19, 19, .7)); }
.cs-start-panel { width: min(870px, 100%); max-height: 100%; overflow: auto; padding: clamp(16px, 2.4vw, 26px); border-radius: 26px; color: var(--cs-text); background: var(--cs-panel); background: linear-gradient(155deg, var(--cs-panel), color-mix(in srgb, var(--cs-panel) 82%, var(--cs-accent-soft))); border: 1px solid rgba(255,255,255,.46); box-shadow: 0 28px 80px rgba(5, 16, 17, .46), inset 0 1px rgba(255,255,255,.6); scrollbar-width: thin; }
.cs-start-panel::-webkit-scrollbar { width: 7px; }
.cs-start-panel::-webkit-scrollbar-thumb { border-radius: 99px; background: var(--cs-border); }
.cs-start-hero { display: flex; align-items: center; gap: 14px; }
.cs-logo { flex: 0 0 auto; width: 64px; height: 64px; display: grid; place-items: center; border-radius: 21px; font-size: 38px; background: radial-gradient(circle at 34% 25%, #fff2c4, #ffb24a 55%, #cd6b1d); box-shadow: 0 10px 24px rgba(180, 96, 20, .3), inset 0 2px rgba(255,255,255,.5); animation: cs-logo-float 4s ease-in-out infinite; }
.cs-title-wrap { min-width: 0; }
.cs-kicker { display: flex; align-items: center; gap: 6px; margin-bottom: 3px; color: var(--cs-accent-deep); font-size: 10px; font-weight: 800; letter-spacing: 2.2px; text-transform: uppercase; }
.cs-kicker::before { content: ""; width: 18px; height: 1px; background: var(--cs-accent); opacity: .6; }
.cs-start h1 { margin: 0; font-size: clamp(23px, 3.1vw, 34px); line-height: 1.12; letter-spacing: -.6px; color: var(--cs-text); }
.cs-start h1 em { color: var(--cs-accent-deep); font-style: normal; }
.cs-subtitle { margin: 4px 0 0; font-size: 11.5px; line-height: 1.5; color: var(--cs-muted); }
.cs-start-meta { display: flex; flex-wrap: wrap; align-items: center; gap: 7px; margin: 14px 0 12px; }
.cs-wins-pill { display: inline-flex; align-items: baseline; gap: 5px; padding: 6px 11px; border-radius: 999px; color: var(--cs-accent-deep); background: var(--cs-accent-soft); border: 1px solid var(--cs-border); font-size: 10.5px; font-weight: 800; }
.cs-wins-pill b { font-size: 16px; color: var(--cs-accent-deep); font-variant-numeric: tabular-nums; }
.cs-mini-chip { display: inline-flex; align-items: center; gap: 4px; padding: 5px 9px; border-radius: 999px; color: var(--cs-muted); background: var(--cs-panel-soft); border: 1px solid var(--cs-border); font-size: 10px; }
.cs-section-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin: 2px 0 7px; }
.cs-section-head strong { font-size: 12px; letter-spacing: .3px; }
.cs-section-head span { font-size: 9.5px; color: var(--cs-muted); }
.cs-skin-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; }
.cs-skin-card { position: relative; display: flex; flex-direction: column; gap: 2px; min-width: 0; padding: 7px; border: 1.5px solid var(--cs-border); border-radius: 15px; background: linear-gradient(150deg, var(--cs-panel), var(--cs-panel-soft)); color: var(--cs-text); text-align: left; cursor: pointer; overflow: hidden; transition: transform .16s ease, border-color .16s ease, box-shadow .16s ease, filter .16s ease; }
.cs-skin-card:hover { transform: translateY(-2px); border-color: var(--cs-accent); box-shadow: 0 9px 20px rgba(76, 45, 24, .12); }
.cs-skin-card.is-selected { border-color: var(--cs-accent); box-shadow: 0 0 0 2px var(--cs-accent-soft), 0 8px 20px rgba(201, 120, 40, .16); }
.cs-skin-card.is-locked { filter: saturate(.55); cursor: not-allowed; }
.cs-skin-card.is-locked:hover { transform: none; border-color: var(--cs-border); box-shadow: none; }
.cs-skin-preview { display: block; width: 100%; height: auto; aspect-ratio: 240 / 124; border-radius: 10px; background: linear-gradient(150deg, rgba(116, 176, 167, .18), rgba(255, 176, 91, .14)); }
.cs-skin-name { display: flex; align-items: center; gap: 4px; margin-top: 3px; font-size: 11px; font-weight: 800; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.cs-skin-desc { font-size: 8.7px; line-height: 1.3; color: var(--cs-muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.cs-skin-state { margin-top: 1px; font-size: 8.5px; font-weight: 700; color: var(--cs-accent-deep); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.cs-skin-card.is-locked .cs-skin-state { color: var(--cs-muted); }
.cs-skin-check { position: absolute; top: 11px; right: 11px; display: none; width: 18px; height: 18px; place-items: center; border-radius: 50%; color: #fff; background: var(--cs-accent); box-shadow: 0 3px 8px rgba(0,0,0,.18); font-size: 10px; font-weight: 900; }
.cs-skin-card.is-selected .cs-skin-check { display: grid; }
.cs-skin-lock { position: absolute; top: 11px; right: 11px; padding: 3px 6px; border-radius: 999px; color: #fff; background: rgba(42, 30, 22, .7); font-size: 8px; font-weight: 800; letter-spacing: .3px; }
.cs-start-actions { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin-top: 14px; }
.cs-primary { display: inline-flex; align-items: center; justify-content: center; gap: 7px; min-height: 44px; padding: 10px 24px; border: 0; border-radius: 14px; color: #fffaf0; background: linear-gradient(135deg, var(--cs-accent), var(--cs-accent-deep)); box-shadow: 0 9px 22px rgba(176, 96, 26, .3), inset 0 1px rgba(255,255,255,.32); font-size: 13px; font-weight: 900; letter-spacing: .5px; cursor: pointer; transition: transform .15s ease, filter .15s ease; }
.cs-primary:hover { transform: translateY(-1px); filter: brightness(1.05); }
.cs-primary:active { transform: scale(.98); }
.cs-secondary { display: inline-flex; align-items: center; justify-content: center; gap: 5px; min-height: 38px; padding: 8px 14px; border: 1px solid var(--cs-border); border-radius: 12px; color: var(--cs-text); background: var(--cs-panel-soft); font-size: 11px; font-weight: 700; cursor: pointer; }
.cs-secondary:hover { border-color: var(--cs-accent); }
.cs-start-tips { display: flex; flex-wrap: wrap; gap: 4px 12px; margin-top: 11px; padding-top: 9px; border-top: 1px dashed var(--cs-border); color: var(--cs-muted); font-size: 9.3px; line-height: 1.5; }
.cs-rules { margin-top: 10px; padding: 11px 13px; border-radius: 14px; background: var(--cs-panel-soft); border: 1px solid var(--cs-border); color: var(--cs-muted); font-size: 10px; line-height: 1.7; }
.cs-rules b { color: var(--cs-text); }
.cs-rules ul { margin: 4px 0 0; padding-left: 17px; }

.cs-drawer { position: absolute; inset: 0; z-index: 42; display: flex; justify-content: flex-end; background: rgba(8, 17, 18, .5); backdrop-filter: blur(3px); -webkit-backdrop-filter: blur(3px); }
.cs-drawer-panel { width: min(440px, 94%); height: 100%; padding: 18px 16px; overflow: auto; color: var(--cs-text); background: linear-gradient(160deg, var(--cs-panel), var(--cs-panel-soft)); border-left: 1px solid var(--cs-border); box-shadow: -22px 0 60px rgba(0,0,0,.28); animation: cs-slide-in .25s ease both; scrollbar-width: thin; }
.cs-drawer-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 10px; padding-bottom: 10px; border-bottom: 1px solid var(--cs-border); }
.cs-drawer-head h2 { margin: 0; font-size: 18px; letter-spacing: -.3px; }
.cs-drawer-head p { margin: 4px 0 0; font-size: 10.5px; color: var(--cs-muted); line-height: 1.5; }
.cs-close { display: grid; place-items: center; width: 34px; height: 34px; border: 1px solid var(--cs-border); border-radius: 11px; color: var(--cs-text); background: var(--cs-panel-soft); cursor: pointer; font-size: 16px; flex: 0 0 auto; }
.cs-close:hover { border-color: var(--cs-accent); color: var(--cs-accent-deep); }
.cs-drawer .cs-skin-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); margin-top: 12px; }
.cs-drawer .cs-skin-preview { height: auto; }
.cs-drawer-foot { margin-top: 12px; padding: 10px 12px; border-radius: 13px; color: var(--cs-muted); background: var(--cs-accent-soft); border: 1px solid var(--cs-border); font-size: 10px; line-height: 1.6; }
.cs-drawer-foot b { color: var(--cs-accent-deep); }

.cs-modal { width: min(390px, 94%); padding: 22px; border-radius: 22px; color: var(--cs-text); background: linear-gradient(155deg, var(--cs-panel), var(--cs-panel-soft)); border: 1px solid rgba(255,255,255,.4); box-shadow: 0 24px 70px rgba(6, 18, 19, .42); text-align: center; animation: cs-pop .25s ease both; }
.cs-modal h2 { margin: 0; font-size: 21px; letter-spacing: -.3px; }
.cs-modal p { margin: 7px 0 0; font-size: 11.5px; line-height: 1.65; color: var(--cs-muted); }
.cs-modal-actions { display: flex; flex-wrap: wrap; justify-content: center; gap: 8px; margin-top: 17px; }
.cs-modal .cs-primary, .cs-modal .cs-secondary { flex: 1; min-width: 120px; }
.cs-pause { z-index: 41; }
.cs-pause-card { padding-top: 26px; }
.cs-pause-icon { font-size: 42px; line-height: 1; margin-bottom: 8px; }

.cs-win-card { width: min(500px, 95%); padding: 26px 24px 22px; border-radius: 26px; text-align: center; color: var(--cs-text); background: linear-gradient(155deg, var(--cs-panel), var(--cs-accent-soft)); border: 2px solid var(--cs-accent); box-shadow: 0 28px 80px rgba(78, 42, 10, .32), 0 0 0 7px rgba(255, 203, 112, .14); animation: cs-win-pop .5s cubic-bezier(.2,.9,.25,1.3) both; position: relative; }
.cs-win-card::before, .cs-win-card::after { content: "✨"; position: absolute; font-size: 24px; animation: cs-twinkle 1.6s ease-in-out infinite; }
.cs-win-card::before { top: 17px; left: 20px; }
.cs-win-card::after { top: 24px; right: 24px; animation-delay: .5s; }
.cs-win-badge { display: inline-flex; align-items: center; gap: 6px; padding: 5px 12px; border-radius: 999px; color: #5c3007; background: linear-gradient(135deg, #fff2ae, #ffc146); border: 1px solid #fff3c1; font-size: 10px; font-weight: 900; letter-spacing: 1px; }
.cs-win-card h2 { margin: 10px 0 0; font-size: clamp(26px, 4vw, 38px); color: var(--cs-accent-deep); letter-spacing: -1px; }
.cs-win-card .cs-win-sub { margin: 7px auto 0; max-width: 360px; color: var(--cs-muted); font-size: 11.5px; line-height: 1.65; }
.cs-win-stats { display: grid; grid-template-columns: repeat(3, 1fr); gap: 7px; margin: 16px 0 0; }
.cs-win-stat { padding: 8px 4px; border-radius: 13px; background: var(--cs-panel-soft); border: 1px solid var(--cs-border); }
.cs-win-stat span { display: block; font-size: 8.5px; color: var(--cs-muted); letter-spacing: .5px; }
.cs-win-stat b { display: block; margin-top: 2px; font-size: 18px; color: var(--cs-accent-deep); font-variant-numeric: tabular-nums; }
.cs-new-unlock { margin-top: 12px; padding: 9px 11px; border-radius: 12px; color: var(--cs-accent-deep); background: var(--cs-accent-soft); border: 1px dashed var(--cs-accent); font-size: 10.5px; line-height: 1.5; }
.cs-new-unlock:empty { display: none; }
.cs-win-actions { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 16px; }
.cs-win-actions .cs-primary, .cs-win-actions .cs-secondary { flex: 1; min-width: 150px; }
.cs-gameover-card { width: min(430px, 94%); }
.cs-result-kicker { font-size: 9.5px; font-weight: 800; letter-spacing: 2px; color: var(--cs-accent-deep); }
.cs-result-stats { display: grid; grid-template-columns: repeat(2, 1fr); gap: 7px; margin: 14px 0 2px; }
.cs-result-stats .cs-win-stat { text-align: center; }
.cs-result-foot { margin-top: 11px; font-size: 9.5px; color: var(--cs-muted); line-height: 1.5; }

.cs-toast-stack { position: absolute; top: 72px; left: 50%; transform: translateX(-50%); z-index: 55; display: flex; flex-direction: column; align-items: center; gap: 6px; width: min(380px, 86%); pointer-events: none; }
.cs-toast { max-width: 100%; padding: 7px 13px; border-radius: 999px; color: #fff9ed; background: rgba(33, 26, 20, .85); border: 1px solid rgba(255, 237, 207, .25); box-shadow: 0 10px 28px rgba(0,0,0,.2); font-size: 10.5px; line-height: 1.4; text-align: center; animation: cs-toast-in .22s ease both; backdrop-filter: blur(9px); -webkit-backdrop-filter: blur(9px); }
.cs-toast.is-gold { color: #5d3307; background: linear-gradient(135deg, #fff2b4, #ffc44d); border-color: #fff6cf; font-weight: 800; }

@keyframes cs-logo-float { 0%,100% { transform: translateY(0) rotate(-2deg); } 50% { transform: translateY(-5px) rotate(2deg); } }
@keyframes cs-feed-in { from { opacity: 0; transform: translateY(-5px) scale(.96); } to { opacity: 1; transform: translateY(0) scale(1); } }
@keyframes cs-pulse { 0%,100% { transform: scale(1); box-shadow: 0 8px 24px rgba(201,120,16,.38); } 50% { transform: scale(1.025); box-shadow: 0 10px 30px rgba(255,177,55,.55); } }
@keyframes cs-slide-in { from { opacity: 0; transform: translateX(30px); } to { opacity: 1; transform: translateX(0); } }
@keyframes cs-pop { from { opacity: 0; transform: scale(.94) translateY(8px); } to { opacity: 1; transform: scale(1) translateY(0); } }
@keyframes cs-win-pop { 0% { opacity: 0; transform: scale(.7) rotate(-3deg); } 70% { opacity: 1; transform: scale(1.03) rotate(.4deg); } 100% { transform: scale(1) rotate(0); } }
@keyframes cs-twinkle { 0%,100% { opacity: .35; transform: scale(.75) rotate(0); } 50% { opacity: 1; transform: scale(1.1) rotate(12deg); } }
@keyframes cs-toast-in { from { opacity: 0; transform: translateY(-6px); } to { opacity: 1; transform: translateY(0); } }

@media (max-width: 880px) {
  .cs-hud-tl { width: min(280px, calc(100vw - 235px)); min-width: 210px; }
  .cs-board { width: 198px; }
  .cs-skin-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .cs-start-panel { max-width: 720px; }
  .cs-minimap-wrap { width: 116px; height: 116px; }
  .cs-bottom { right: 144px; }
}
@media (max-width: 680px) {
  .cs-root { height: min(86vh, 780px); min-height: 540px; border-radius: 18px; }
  .cs-hud-tl { top: 9px; left: 9px; width: 194px; min-width: 0; gap: 5px; }
  .cs-player-card { padding: 7px 8px; gap: 7px; border-radius: 14px; }
  .cs-avatar { width: 34px; height: 34px; border-radius: 11px; font-size: 20px; }
  .cs-pname b { font-size: 11.5px; }
  .cs-pname span { display: none; }
  .cs-pstats { gap: 3px 8px; font-size: 9px; margin-top: 2px; }
  .cs-pstats strong { font-size: 10.5px; }
  .cs-objective { padding: 6px 8px 7px; border-radius: 12px; }
  .cs-obj-row { font-size: 9.5px; }
  .cs-obj-sub { display: none; }
  .cs-board { top: 9px; right: 9px; width: 156px; padding: 6px 7px 5px; border-radius: 14px; }
  .cs-board-head { font-size: 9.5px; padding-bottom: 4px; }
  .cs-board-head span:last-child { display: none; }
  .cs-board li { grid-template-columns: 14px 6px minmax(0,1fr) auto; gap: 3px; padding: 2px 3px; font-size: 8.5px; }
  .cs-board li .cs-dot { width: 5px; height: 5px; }
  .cs-board li b { font-size: 8.5px; }
  .cs-board-foot { display: none; }
  .cs-board-out { font-size: 8.5px; }
  .cs-hud-topcenter { top: 7px; width: 42vw; }
  .cs-feed { display: none; }
  .cs-win-ribbon { font-size: 9.5px; padding: 5px 9px; white-space: nowrap; }
  .cs-minimap-wrap { width: 96px; height: 96px; right: 10px; bottom: 10px; padding: 4px; }
  .cs-minimap-wrap span { display: none; }
  .cs-bottom { left: 9px; right: 112px; bottom: 10px; }
  .cs-hints { display: none; }
  .cs-actions { margin-left: auto; }
  .cs-hud-btn { min-height: 30px; padding: 5px 8px; font-size: 9.5px; border-radius: 9px; }
  .cs-boost-pill { display: none; }
  .cs-start { padding: 9px; }
  .cs-start-panel { border-radius: 19px; padding: 14px; }
  .cs-logo { width: 50px; height: 50px; border-radius: 16px; font-size: 30px; }
  .cs-start h1 { font-size: 22px; }
  .cs-subtitle { font-size: 10px; }
  .cs-start-meta { margin: 10px 0 9px; }
  .cs-skin-grid { gap: 6px; }
  .cs-skin-preview { height: auto; }
  .cs-skin-name { font-size: 9.6px; }
  .cs-skin-desc { font-size: 8px; }
  .cs-skin-state { font-size: 8px; }
  .cs-start-actions { margin-top: 10px; }
  .cs-primary { min-height: 39px; font-size: 11.5px; padding: 8px 18px; }
  .cs-start-tips { font-size: 8.4px; }
  .cs-drawer .cs-skin-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .cs-win-stats { gap: 5px; }
  .cs-win-card { padding: 22px 16px 17px; }
  .cs-toast-stack { top: 58px; }
}
@media (max-width: 430px) {
  .cs-hud-tl { width: 174px; }
  .cs-board { width: 142px; }
  .cs-board li { font-size: 8px; }
  .cs-objective .cs-obj-row span { max-width: 130px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .cs-skin-card { padding: 6px; }
  .cs-skin-preview { height: auto; }
  .cs-win-actions .cs-primary, .cs-win-actions .cs-secondary { min-width: 100%; }
}
@media (pointer: coarse) {
  .cs-touch-boost { display: block; }
  .cs-canvas { cursor: default; }
}
@media (prefers-reduced-motion: reduce) {
  .cs-logo, .cs-win-ribbon, .cs-win-card::before, .cs-win-card::after { animation: none !important; }
}

/* ==================== 霓虹噜噜 · 视觉升级覆盖层 ==================== */
.cs-root { background: #020a10; }
.cs-vignette { background: radial-gradient(ellipse at center, transparent 40%, rgba(2, 10, 16, .32) 72%, rgba(1, 5, 9, .72) 100%); }
.cs-root.is-boosting .cs-vignette { box-shadow: inset 0 0 120px 10px rgba(89, 255, 231, .10); }
.cs-root.is-danger .cs-vignette { box-shadow: inset 0 0 80px 18px rgba(255, 74, 98, .34); }

.cs-player-card, .cs-board {
  color: #f2fffb;
  background: linear-gradient(150deg, rgba(7, 26, 32, .88), rgba(4, 14, 21, .74));
  border-color: rgba(116, 255, 234, .20);
  box-shadow: 0 14px 36px rgba(0, 0, 0, .36), inset 0 1px rgba(255, 255, 255, .10), 0 0 34px rgba(46, 255, 220, .05);
}
.cs-avatar { overflow: hidden; padding: 0; background: radial-gradient(circle at 35% 30%, #e8fff9, #5fe6d3 48%, #146b72); }
.cs-avatar img { width: 100%; height: 100%; object-fit: cover; display: block; }
.cs-pname span { color: #80ffe8; }
.cs-pstats { color: rgba(222, 250, 247, .74); }
.cs-thinbar i { background: linear-gradient(90deg, #65ffe6, #ffd86b 62%, #ff9b4d); }
.cs-objective { background: rgba(4, 18, 24, .62); border-color: rgba(116, 255, 234, .16); color: #e7fffb; }
.cs-obj-row b { color: #ffd86b; }
.cs-obj-sub { color: rgba(217, 246, 244, .6); }
.cs-obj-bar i { background: linear-gradient(90deg, #4ff6dd, #ffd86b); }
.cs-board-head { color: #7dffe6; border-color: rgba(126, 255, 235, .16); }
.cs-board li.is-me { background: linear-gradient(90deg, rgba(72, 255, 225, .22), rgba(72, 255, 225, .04)); box-shadow: inset 0 0 0 1px rgba(92, 255, 229, .34); }
.cs-board-out { color: #8dffe9; background: rgba(62, 255, 226, .12); }
.cs-hints { background: rgba(4, 18, 23, .56); border-color: rgba(126, 255, 235, .12); color: rgba(226, 250, 247, .7); }
.cs-hud-btn { background: rgba(6, 23, 29, .72); border-color: rgba(126, 255, 235, .18); }
.cs-hud-btn:hover { background: rgba(13, 47, 53, .9); border-color: rgba(126, 255, 235, .5); }
.cs-hud-btn.is-on { color: #251600; background: linear-gradient(135deg, #fff0a9, #ffc247); border-color: #fff4c9; }
.cs-boost-pill { background: rgba(4, 17, 22, .64); border-color: rgba(126, 255, 235, .16); }
.cs-boost-pill .cs-boost-label b { color: #7dffe6; }
.cs-boost-pill .cs-boost-track i { background: linear-gradient(90deg, #48f5da, #ffd86b, #ff9b4d); }
.cs-boost-pill.is-active { border-color: rgba(93, 255, 230, .5); box-shadow: 0 0 30px rgba(64, 255, 224, .22); }
.cs-touch-boost { color: #201300; background: radial-gradient(circle at 34% 28%, #fff7c4, #ffd05a 55%, #f28a1d); box-shadow: 0 8px 26px rgba(0, 0, 0, .42), inset 0 0 0 3px rgba(255, 255, 255, .4), 0 0 34px rgba(255, 186, 64, .35); }
.cs-minimap-wrap { background: rgba(3, 16, 21, .66); border-color: rgba(126, 255, 235, .2); }
.cs-minimap-wrap span { color: rgba(192, 245, 238, .62); }

.cs-overlay { background: radial-gradient(circle at 50% 20%, rgba(34, 116, 120, .16), rgba(1, 7, 11, .72)); }
.cs-start {
  background:
    radial-gradient(ellipse at 18% 10%, rgba(73, 255, 226, .16), transparent 48%),
    radial-gradient(ellipse at 86% 82%, rgba(255, 104, 190, .13), transparent 52%),
    radial-gradient(ellipse at 72% 8%, rgba(255, 196, 84, .10), transparent 40%),
    linear-gradient(180deg, rgba(2, 12, 17, .42), rgba(1, 6, 10, .86));
}
.cs-start-panel {
  --cs-text: #fff8ee;
  --cs-muted: #a8c6cb;
  --cs-panel: rgba(7, 23, 29, .95);
  --cs-panel-soft: rgba(17, 43, 50, .66);
  --cs-border: rgba(112, 238, 226, .22);
  --cs-accent: #7dffe6;
  --cs-accent-deep: #ffd86b;
  --cs-accent-soft: rgba(255, 216, 107, .14);
  width: min(980px, 100%);
  background: linear-gradient(158deg, rgba(9, 32, 38, .97), rgba(5, 16, 23, .98) 52%, rgba(15, 22, 31, .97));
  border: 1px solid rgba(110, 255, 235, .24);
  box-shadow: 0 34px 110px rgba(0, 0, 0, .68), inset 0 1px rgba(255, 255, 255, .08), 0 0 0 7px rgba(74, 255, 222, .025), 0 0 70px rgba(45, 255, 220, .06);
}
.cs-start-panel::-webkit-scrollbar-thumb { background: rgba(109, 255, 231, .3); }
.cs-start-hero { display: grid; grid-template-columns: minmax(0, 1fr) 202px; gap: 20px; align-items: center; }
.cs-hero-copy { min-width: 0; }
.cs-kicker { color: #74ffe8; letter-spacing: 2.6px; }
.cs-kicker::before { background: linear-gradient(90deg, #ffd86b, #6dffe5); opacity: .9; width: 24px; }
.cs-start h1 { color: #fffaf2; text-shadow: 0 2px 26px rgba(84, 255, 228, .18); }
.cs-start h1 em {
  background: linear-gradient(100deg, #ffe796 0%, #ffb04a 34%, #ff74c8 66%, #79ffe6 100%);
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
  filter: drop-shadow(0 2px 12px rgba(255, 160, 90, .24));
}
.cs-subtitle { color: #a9c8ce; font-size: 12px; }
.cs-mascot { position: relative; margin: 0; text-align: center; flex: 0 0 auto; }
.cs-mascot-frame {
  position: relative;
  width: 100%;
  aspect-ratio: 1 / 1;
  padding: 4px;
  border-radius: 26px;
  background: conic-gradient(from 210deg, #6dffe5, #ffd86b, #ff85cf, #9b8cff, #6dffe5);
  box-shadow: 0 18px 44px rgba(0, 0, 0, .46), 0 0 42px rgba(92, 255, 229, .18);
}
.cs-mascot-frame::after {
  content: "";
  position: absolute;
  inset: -16px;
  border-radius: 38px;
  background: radial-gradient(circle, rgba(103, 255, 231, .22), transparent 68%);
  z-index: -1;
  filter: blur(6px);
}
.cs-mascot-frame img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
  border-radius: 22px;
  background: #0c2b30;
}
.cs-mascot-spark { position: absolute; right: -7px; top: -12px; font-size: 24px; filter: drop-shadow(0 0 10px rgba(255, 226, 120, .8)); animation: cs-twinkle 2.4s ease-in-out infinite; }
.cs-mascot figcaption { margin-top: 9px; display: flex; flex-direction: column; gap: 2px; line-height: 1.3; }
.cs-mascot figcaption b { font-size: 12.5px; color: #ffe6a1; letter-spacing: .6px; }
.cs-mascot figcaption span { font-size: 9.5px; color: #93b9bf; letter-spacing: .4px; }
.cs-mascot.is-missing .cs-mascot-frame { display: grid; place-items: center; font-size: 64px; }
.cs-mascot.is-missing .cs-mascot-frame::before { content: "🦫"; }

.cs-start-meta { margin: 15px 0 13px; }
.cs-wins-pill { color: #ffe9a6; background: rgba(255, 206, 90, .12); border-color: rgba(255, 216, 107, .34); box-shadow: inset 0 1px rgba(255, 255, 255, .08); }
.cs-wins-pill b { color: #ffd86b; }
.cs-mini-chip { color: #a9cbd0; background: rgba(14, 36, 42, .6); border-color: rgba(111, 236, 224, .16); }
.cs-section-head strong { color: #fff6e9; font-size: 13px; }
.cs-section-head span { color: #8fb5bb; }
.cs-skin-grid { gap: 9px; }
.cs-skin-card {
  border: 1.5px solid rgba(112, 236, 224, .16);
  background: linear-gradient(158deg, rgba(18, 42, 49, .9), rgba(7, 20, 27, .96));
  color: #fff8ed;
  box-shadow: inset 0 1px rgba(255, 255, 255, .06), 0 8px 18px rgba(0, 0, 0, .18);
}
.cs-skin-card:hover { border-color: rgba(125, 255, 230, .55); box-shadow: 0 12px 26px rgba(0, 0, 0, .36), 0 0 22px rgba(78, 255, 226, .1); }
.cs-skin-card.is-selected { border-color: #ffd86b; box-shadow: 0 0 0 2px rgba(255, 216, 107, .28), 0 12px 28px rgba(0, 0, 0, .38), 0 0 28px rgba(255, 197, 74, .14); }
.cs-skin-card.is-locked { filter: saturate(.62) brightness(.82); }
.cs-skin-preview { background: radial-gradient(circle at 50% 45%, rgba(38, 86, 88, .72), rgba(4, 15, 21, .94)); box-shadow: inset 0 0 0 1px rgba(128, 255, 235, .08); }
.cs-skin-name { color: #fff7eb; }
.cs-skin-desc { color: #9fbec4; }
.cs-skin-state { color: #ffd86b; }
.cs-skin-card.is-locked .cs-skin-state { color: #87a4aa; }
.cs-skin-check { color: #2b1a00; background: #ffd86b; box-shadow: 0 0 16px rgba(255, 205, 80, .5); }
.cs-skin-lock { color: #ffe9b0; background: rgba(2, 12, 16, .78); border: 1px solid rgba(255, 224, 150, .2); }
.cs-rules { color: #a9c6cb; background: rgba(5, 22, 28, .62); border-color: rgba(112, 236, 224, .18); }
.cs-rules b { color: #ffe9ac; }
.cs-start-tips { color: #8fb4ba; border-color: rgba(112, 236, 224, .2); }

.cs-primary {
  color: #241400;
  background: linear-gradient(135deg, #fff7c8 0%, #ffdf74 32%, #ffbd3e 66%, #ff941f 100%);
  border: 2px solid #fff6cf;
  box-shadow: 0 12px 30px rgba(255, 158, 30, .34), inset 0 1px rgba(255, 255, 255, .92), inset 0 -3px 0 rgba(143, 68, 0, .16);
  text-shadow: none;
  letter-spacing: .7px;
  font-weight: 900;
}
.cs-primary:hover { filter: brightness(1.06) saturate(1.02); box-shadow: 0 14px 36px rgba(255, 164, 38, .46), inset 0 1px rgba(255, 255, 255, .95), inset 0 -3px 0 rgba(143, 68, 0, .16); }
.cs-btn-ico {
  display: inline-grid;
  place-items: center;
  width: 26px;
  height: 26px;
  border-radius: 9px;
  color: #ffe69a;
  background: linear-gradient(150deg, #3b2200, #1d1000);
  box-shadow: inset 0 1px rgba(255, 255, 255, .16), 0 2px 6px rgba(31, 15, 0, .3);
  font-size: 14px;
  line-height: 1;
  flex: 0 0 auto;
}
.cs-primary .cs-btn-label { color: #241400; }
.cs-secondary {
  color: #dcf8f4;
  background: rgba(11, 34, 40, .72);
  border-color: rgba(112, 236, 224, .25);
}
.cs-secondary:hover { border-color: rgba(112, 255, 232, .6); background: rgba(17, 49, 56, .85); }

.cs-drawer { background: rgba(1, 8, 12, .66); }
.cs-drawer-panel {
  --cs-text: #fff8ee;
  --cs-muted: #a4c3c8;
  --cs-panel: rgba(7, 23, 29, .97);
  --cs-panel-soft: rgba(17, 43, 50, .7);
  --cs-border: rgba(112, 238, 226, .22);
  --cs-accent: #7dffe6;
  --cs-accent-deep: #ffd86b;
  --cs-accent-soft: rgba(255, 216, 107, .12);
  background: linear-gradient(160deg, rgba(9, 31, 37, .98), rgba(5, 16, 23, .99));
  border-color: rgba(112, 238, 226, .2);
  box-shadow: -26px 0 80px rgba(0, 0, 0, .5);
}
.cs-drawer-head { border-color: rgba(112, 238, 226, .18); }
.cs-drawer-head h2 { color: #fff8ee; }
.cs-close { color: #e8fffb; background: rgba(13, 38, 44, .78); border-color: rgba(112, 238, 226, .24); }
.cs-close:hover { color: #ffd86b; border-color: #ffd86b; }
.cs-drawer-foot { color: #a5c2c7; background: rgba(255, 216, 107, .08); border-color: rgba(255, 216, 107, .2); }
.cs-drawer-foot b { color: #ffd86b; }

.cs-modal, .cs-win-card {
  --cs-text: #fff8ee;
  --cs-muted: #a9c6cb;
  --cs-panel: rgba(8, 24, 30, .97);
  --cs-panel-soft: rgba(18, 43, 50, .74);
  --cs-border: rgba(112, 238, 226, .2);
  --cs-accent: #7dffe6;
  --cs-accent-deep: #ffd86b;
  --cs-accent-soft: rgba(255, 216, 107, .12);
  background: linear-gradient(158deg, rgba(10, 32, 38, .98), rgba(4, 14, 20, .99));
  border: 1px solid rgba(112, 238, 226, .26);
  box-shadow: 0 32px 92px rgba(0, 0, 0, .62), inset 0 1px rgba(255, 255, 255, .07), 0 0 60px rgba(54, 255, 223, .06);
}
.cs-modal h2 { color: #fff8ee; }
.cs-modal p { color: #a9c6cb; }
.cs-pause-icon { filter: drop-shadow(0 0 16px rgba(94, 255, 230, .35)); }
.cs-win-card { border: 2px solid rgba(255, 216, 107, .58); box-shadow: 0 34px 100px rgba(0, 0, 0, .64), 0 0 0 7px rgba(255, 206, 92, .08), 0 0 70px rgba(255, 188, 64, .12); }
.cs-win-badge { color: #2a1800; background: linear-gradient(135deg, #fff8c9, #ffd35c); border-color: #fff5c4; box-shadow: 0 0 24px rgba(255, 208, 90, .3); }
.cs-win-card h2 { color: #ffe28c; text-shadow: 0 2px 20px rgba(255, 194, 66, .2); }
.cs-win-card .cs-win-sub { color: #b2cdd1; }
.cs-win-stat { background: rgba(20, 46, 53, .64); border-color: rgba(112, 238, 226, .16); }
.cs-win-stat span { color: #91b5bb; }
.cs-win-stat b { color: #ffda7b; }
.cs-new-unlock { color: #ffe399; background: rgba(255, 210, 92, .1); border-color: rgba(255, 216, 107, .5); }
.cs-result-kicker { color: #79ffe6; }
.cs-result-foot { color: #90b4ba; }
.cs-modal-mascot {
  width: 102px;
  height: 102px;
  padding: 4px;
  margin: -2px auto 12px;
  border-radius: 50%;
  background: conic-gradient(from 220deg, #6dffe5, #ffd86b, #ff85cf, #9b8cff, #6dffe5);
  box-shadow: 0 12px 30px rgba(0, 0, 0, .42), 0 0 34px rgba(93, 255, 229, .16);
}
.cs-modal-mascot img { width: 100%; height: 100%; border-radius: 50%; object-fit: cover; display: block; background: #0c2b30; }
.cs-gameover-card .cs-modal-mascot { width: 88px; height: 88px; margin-top: 0; }
.cs-toast { background: rgba(4, 18, 23, .9); border-color: rgba(112, 238, 226, .22); }
.cs-toast.is-gold { color: #2a1900; background: linear-gradient(135deg, #fff5ba, #ffce5c); border-color: #fff8d2; }

@media (max-width: 880px) {
  .cs-start-hero { grid-template-columns: minmax(0, 1fr) 150px; gap: 14px; }
  .cs-mascot figcaption b { font-size: 11px; }
}
@media (max-width: 680px) {
  .cs-start-hero { grid-template-columns: minmax(0, 1fr) 104px; gap: 10px; }
  .cs-mascot-frame { border-radius: 19px; }
  .cs-mascot-frame img { border-radius: 16px; }
  .cs-mascot figcaption span { display: none; }
  .cs-mascot-spark { font-size: 17px; right: -4px; top: -9px; }
  .cs-start-panel { background: linear-gradient(158deg, rgba(9, 32, 38, .98), rgba(4, 14, 20, .99)); }
  .cs-modal-mascot { width: 84px; height: 84px; }
}
@media (max-width: 430px) {
  .cs-start-hero { grid-template-columns: minmax(0, 1fr) 88px; }
  .cs-mascot figcaption b { font-size: 9.5px; }
  .cs-btn-ico { width: 23px; height: 23px; font-size: 12px; }
}
`;

  /* ==================== DOM 结构 ==================== */
  const MARKUP = `
<div class="cs-shell" data-phase="menu">
  <canvas class="cs-canvas" aria-label="水豚游池大作战游戏画面" role="img"></canvas>
  <div class="cs-vignette" aria-hidden="true"></div>

  <div class="cs-hud">
    <div class="cs-hud-tl">
      <div class="cs-player-card">
        <span class="cs-avatar" data-hud-avatar><img src="/static/img/lulu/lulu3d_03_laugh.jpg" alt="噜噜水豚头像" loading="lazy" onerror="this.style.display='none'"></span>
        <div class="cs-pinfo">
          <div class="cs-pname"><b>你 · 水豚</b><span data-hud-skin>暖橙温泉条纹</span></div>
          <div class="cs-pstats">
            <span>长度 <strong data-hud-length>0</strong></span>
            <span>淘汰 <strong data-hud-kills>0</strong></span>
            <span>得分 <strong data-hud-score>0</strong></span>
            <span>胜场 <strong data-hud-wins>0</strong></span>
          </div>
          <div class="cs-thinbar"><i data-hud-length-bar></i></div>
        </div>
      </div>
      <div class="cs-objective">
        <div class="cs-obj-row"><span data-obj-title>🎯 抢下第 1 名，守满 8 秒</span><b data-obj-time></b></div>
        <div class="cs-obj-sub">或长度 600 / 淘汰 3 名 AI 且进入前 2 名</div>
        <div class="cs-obj-bar"><i data-obj-bar></i></div>
      </div>
    </div>

    <div class="cs-hud-topcenter">
      <div class="cs-win-ribbon" data-win-ribbon hidden>👑 守擂 <b data-win-hold>0.0s</b> / 8s</div>
      <div class="cs-feed" data-feed></div>
    </div>

    <aside class="cs-board" aria-label="实时排行榜">
      <div class="cs-board-head"><span>🏆 霓虹游池榜</span><span data-board-count>AI 热身中</span></div>
      <ol data-board-list></ol>
      <div class="cs-board-foot"><span>实时长度 · Top 5</span><span>✨ 抢能量球</span></div>
      <div class="cs-board-out" data-board-out></div>
    </aside>

    <div class="cs-minimap-wrap"><canvas data-minimap aria-label="小地图雷达"></canvas><span>小地图 · 噜噜雷达</span></div>

    <div class="cs-bottom">
      <div class="cs-hints">
        <span>🖱️ 移动鼠标 360° 转向</span>
        <span><kbd>空格</kbd> / 左键 冲刺</span>
        <span><kbd>P</kbd> 暂停</span>
      </div>
      <div class="cs-actions">
        <button class="cs-hud-btn" type="button" data-action="skins" title="打开皮肤抽屉">🎨 皮肤</button>
        <button class="cs-hud-btn" type="button" data-action="mute" title="静音 / 开启音效">🔊 音效</button>
        <button class="cs-hud-btn" type="button" data-action="pause" title="暂停游戏">⏸ 暂停</button>
      </div>
    </div>

    <div class="cs-boost-pill" data-boost-pill>
      <div class="cs-boost-label"><span data-boost-label>按住左键 / 空格冲刺</span><b data-boost-value>可冲刺</b></div>
      <div class="cs-boost-track"><i data-boost-track></i></div>
    </div>

    <button class="cs-touch-boost" type="button" data-action="touch-boost" aria-label="按住冲刺">🚀<span>冲刺</span></button>
  </div>

  <div class="cs-overlay cs-start" data-overlay="start">
    <div class="cs-start-panel">
      <div class="cs-start-hero">
        <div class="cs-hero-copy">
          <div class="cs-kicker">LULU NEON ONSEN ARENA</div>
          <h1>水豚<em>游池</em>大作战</h1>
          <p class="cs-subtitle">正统 Slither 霓虹竞技场 · 6 套流光皮肤 · 360° 丝滑转向 · 3D 噜噜裁判坐镇</p>
        </div>
        <figure class="cs-mascot">
          <div class="cs-mascot-frame">
            <img src="/static/img/lulu/lulu3d_03_laugh.jpg" alt="3D 可爱噜噜水豚裁判" loading="eager" onerror="this.closest('.cs-mascot').classList.add('is-missing')">
            <span class="cs-mascot-spark" aria-hidden="true">✨</span>
          </div>
          <figcaption><b>噜噜裁判</b><span>3D 水豚 · 游池主理人</span></figcaption>
        </figure>
      </div>

      <div class="cs-start-meta">
        <span class="cs-wins-pill">🏅 当前胜场 <b data-wins-count>0</b> 胜</span>
        <span class="cs-mini-chip">🌈 炫彩彩虹：1 胜解锁</span>
        <span class="cs-mini-chip" data-next-unlock>下一套皮肤：还差 1 胜</span>
        <span class="cs-mini-chip">🫧 9 位 AI 同池竞技</span>
      </div>

      <div class="cs-section-head"><strong>选择你的流光蛇皮</strong><span>胜场解锁 · 自动保存在本地</span></div>
      <div class="cs-skin-grid" data-skin-grid="start"></div>

      <div class="cs-rules" data-rules hidden>
        <b>♨️ 霓虹游池生存法则</b>
        <ul>
          <li>移动鼠标 / 触屏拖动控制蛇身 360° 转向；按住鼠标左键或空格加速冲刺，冲刺会缓慢消耗长度。</li>
          <li>吞下呼吸发光的能量珠成长；撞上其他蛇身或冲出霓虹边界会淘汰，整条身体会化作高亮大光球。</li>
          <li>登上第 1 名并守满 8 秒、长度达到 600，或淘汰 3 名 AI 且进入前 2 名，即可称霸游池并累积胜场。</li>
          <li>胜场越多，越能解锁彩虹流光、樱粉马卡龙、赛博霓虹、暗夜星河与鎏金传说皇冠皮肤。</li>
        </ul>
      </div>

      <div class="cs-start-actions">
        <button class="cs-primary" type="button" data-action="start"><span class="cs-btn-ico" aria-hidden="true">♨</span><span class="cs-btn-label">入池开战</span></button>
        <button class="cs-secondary" type="button" data-action="rules">📖 玩法</button>
      </div>
      <div class="cs-start-tips">
        <span>🫧 小提示：贴着高亮大光球堆冲刺，可以在混战中快速暴涨长度</span>
        <span>💫 被淘汰的蛇会掉落整串高亮能量球</span>
      </div>
    </div>
  </div>

  <div class="cs-drawer" data-drawer hidden>
    <div class="cs-drawer-panel">
      <div class="cs-drawer-head">
        <div>
          <h2>🎨 流光皮肤收藏</h2>
          <p>当前胜场 <b data-drawer-wins>0</b> · 每套皮肤都有专属节段、头像与尾迹粒子</p>
        </div>
        <button class="cs-close" type="button" data-action="drawer-close" aria-label="关闭皮肤抽屉">✕</button>
      </div>
      <div class="cs-skin-grid" data-skin-grid="drawer"></div>
      <div class="cs-drawer-foot">🏅 称霸霓虹游池即可累积胜场。皮肤解锁与选择会永久保存在此浏览器的 localStorage 中，下次来时仍会记得你。</div>
    </div>
  </div>

  <div class="cs-overlay cs-pause" data-overlay="pause" hidden>
    <div class="cs-modal cs-pause-card">
      <div class="cs-pause-icon">♨️</div>
      <h2>游池暂停中</h2>
      <p>噜噜裁判正在等你回来。调整一下泳姿，继续守住榜首吧。</p>
      <div class="cs-modal-actions">
        <button class="cs-primary" type="button" data-action="resume">▶ 继续游</button>
        <button class="cs-secondary" type="button" data-action="pause-skins">🎨 换皮肤</button>
        <button class="cs-secondary" type="button" data-action="quit">↩ 结束本局</button>
      </div>
    </div>
  </div>

  <div class="cs-overlay" data-overlay="win" hidden>
    <div class="cs-win-card">
      <div class="cs-modal-mascot"><img src="/static/img/lulu/lulu3d_03_laugh.jpg" alt="噜噜裁判为你欢呼" loading="lazy" onerror="this.style.display='none'"></div>
      <div class="cs-win-badge">🏅 称霸霓虹游池 · 胜场 +1</div>
      <h2>游池之王诞生！</h2>
      <p class="cs-win-sub" data-win-reason>你守住了榜首，整池水豚都在为你欢呼。</p>
      <div class="cs-win-stats">
        <div class="cs-win-stat"><span>最终长度</span><b data-win-length>0</b></div>
        <div class="cs-win-stat"><span>淘汰 AI</span><b data-win-kills>0</b></div>
        <div class="cs-win-stat"><span>累计胜场</span><b data-win-wins>0</b></div>
      </div>
      <div class="cs-new-unlock" data-new-unlock></div>
      <div class="cs-win-actions">
        <button class="cs-primary" type="button" data-action="endless"><span class="cs-btn-ico" aria-hidden="true">🚀</span><span class="cs-btn-label">继续无尽冲分</span></button>
        <button class="cs-secondary" type="button" data-action="finish-win">🏅 收下胜场</button>
      </div>
    </div>
  </div>

  <div class="cs-overlay" data-overlay="gameover" hidden>
    <div class="cs-modal cs-gameover-card">
      <div class="cs-modal-mascot"><img src="/static/img/lulu/lulu3d_03_laugh.jpg" alt="3D 噜噜裁判" loading="lazy" onerror="this.style.display='none'"></div>
      <div class="cs-result-kicker" data-result-kicker>NEON ONSEN RUN COMPLETE</div>
      <h2 data-result-title>🫧 被挤出了游池...</h2>
      <p data-result-sub>没关系，噜噜裁判说：泡完再来一次就好。</p>
      <div class="cs-result-stats">
        <div class="cs-win-stat"><span>本局得分</span><b data-result-score>0</b></div>
        <div class="cs-win-stat"><span>最大长度</span><b data-result-length>0</b></div>
        <div class="cs-win-stat"><span>淘汰 AI</span><b data-result-kills>0</b></div>
        <div class="cs-win-stat"><span>累计胜场</span><b data-result-wins>0</b></div>
      </div>
      <div class="cs-result-foot" data-result-foot>已保存本局成绩 · 继续挑战可解锁更多限定皮肤</div>
      <div class="cs-modal-actions">
        <button class="cs-primary" type="button" data-action="replay"><span class="cs-btn-ico" aria-hidden="true">🔄</span><span class="cs-btn-label">再泡一局</span></button>
        <button class="cs-secondary" type="button" data-action="back-menu">🎨 选皮肤 / 返回</button>
      </div>
    </div>
  </div>

  <div class="cs-toast-stack" data-toasts></div>
</div>
`;

  /* ==================== 音效引擎 ==================== */
  class SoundEngine {
    constructor(muted) {
      this.muted = !!muted;
      this.ctx = null;
      this.master = null;
      this.lastEat = 0;
      this.lastBoost = 0;
      this.unsubscribeSfx = global.CapybaraArcadeAudio?.subscribe?.(() => this.syncGain());
    }

    ensure() {
      try {
        if (!this.ctx || this.ctx.state === "closed") {
          const AudioCtor = global.AudioContext || global.webkitAudioContext;
          if (!AudioCtor) return false;
          this.ctx = new AudioCtor();
          this.master = this.ctx.createGain();
          this.syncGain();
          const compressor = this.ctx.createDynamicsCompressor();
          compressor.threshold.value = -10;
          compressor.knee.value = 12;
          compressor.ratio.value = 12;
          compressor.attack.value = 0.003;
          compressor.release.value = 0.09;
          this.master.connect(compressor);
          const peakGuard = this.ctx.createWaveShaper();
          peakGuard.curve = Float32Array.from({ length: 257 }, (_, i) =>
            0.72 * Math.tanh((i / 128 - 1) / 0.72)
          );
          compressor.connect(peakGuard);
          peakGuard.connect(this.ctx.destination);
        }
        if (this.ctx.state === "suspended" || this.ctx.state === "interrupted") {
          this.ctx.resume().catch(() => {});
        }
        return true;
      } catch {
        this.ctx = null;
        this.master = null;
        return false;
      }
    }

    unlockFromGesture() {
      global.CapybaraArcadeAudio?.unlock?.();
      this.ensure();
    }

    isSfxEnabled() {
      return !this.muted && global.CapybaraArcadeAudio?.isSfxEnabled?.() !== false;
    }

    syncGain() {
      if (this.master) this.master.gain.value = this.isSfxEnabled() ? 0.88 : 0;
    }

    setMuted(muted) {
      this.muted = Boolean(muted);
      this.syncGain();
    }

    tone(freq, duration, type, volume, when, slideTo) {
      if (!this.isSfxEnabled() || !this.ensure()) return;
      try {
        const t0 = this.ctx.currentTime + (when || 0);
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = type || "sine";
        osc.frequency.setValueAtTime(Math.max(30, freq), t0);
        if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + duration);
        gain.gain.setValueAtTime(0.0001, t0);
        gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, volume ? Math.min(0.42, volume * 3.4) : 0.28), t0 + 0.012);
        gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
        osc.connect(gain);
        gain.connect(this.master);
        osc.start(t0);
        osc.stop(t0 + duration + 0.03);
      } catch (_err) {
        /* noop */
      }
    }

    eat(value) {
      if (this.muted) return;
      const now = nowMs();
      if (now - this.lastEat < 35) return;
      this.lastEat = now;
      const base = 560 + Math.random() * 220;
      this.tone(base, 0.085, "sine", 0.06, 0, base * 1.35);
      this.tone(base * 1.5, 0.05, "triangle", 0.018, 0.008, base * 1.2);
      if (value > 6) this.tone(base * 1.8, 0.12, "sine", 0.035, 0.02, base * 2.1);
    }

    boostTick() {
      if (this.muted) return;
      const now = nowMs();
      if (now - this.lastBoost < 115) return;
      this.lastBoost = now;
      const f = 260 + Math.random() * 210;
      this.tone(f, 0.09, "sine", 0.028, 0, f * 1.7);
    }

    kill() {
      if (this.muted) return;
      [523, 659, 784, 1047].forEach((freq, i) => {
        this.tone(freq, 0.17, i === 3 ? "sine" : "triangle", 0.06 - i * 0.008, i * 0.055, freq * 1.03);
      });
    }

    death() {
      if (this.muted) return;
      this.tone(330, 0.35, "sine", 0.06, 0, 110);
      this.tone(220, 0.45, "triangle", 0.035, 0.08, 82);
      this.tone(147, 0.55, "sine", 0.025, 0.19, 60);
    }

    win() {
      if (this.muted) return;
      const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98];
      notes.forEach((freq, i) => {
        this.tone(freq, 0.65, "sine", 0.055, i * 0.085, freq * 1.005);
        this.tone(freq / 2, 0.5, "triangle", 0.02, i * 0.085, freq / 2);
      });
      this.tone(2093, 0.8, "sine", 0.022, 0.5, 2093);
    }

    unlock() {
      if (this.muted) return;
      [659.25, 830.61, 987.77, 1318.51].forEach((freq, i) => {
        this.tone(freq, 0.28, "triangle", 0.045, i * 0.06, freq * 1.01);
      });
    }

    close() {
      this.unsubscribeSfx?.();
      if (this.ctx) {
        try {
          this.ctx.close().catch(() => {});
        } catch (_err) {
          /* noop */
        }
      }
      this.ctx = null;
      this.master = null;
    }
  }

  /* ==================== 游戏主体 ==================== */
  class SlitherGame {
    constructor(containerEl, hostApi) {
      this.container = containerEl;
      this.hostApi = hostApi || {};
      this.root = null;
      this.ui = {};
      this.phase = "menu";
      this.destroyed = false;
      this.rafId = null;
      this.lastFrameMs = 0;
      this.accumulator = 0;
      this.visualTime = 0;
      this.simTime = 0;
      this.width = 960;
      this.height = 640;
      this.dpr = 1;
      this.ctx = null;
      this.animFrameNo = 0;
      this.hudTick = 0;
      this.boardTick = 0;
      this.miniTick = 0;
      this.themeName = "onsen";
      this.theme = THEME_PRESETS.onsen;
      this.abort = null;
      this.resizeObserver = null;
      this.themeObserver = null;
      this.timers = new Set();
      this.audio = new SoundEngine(this._loadMuted());
      this.wins = Math.max(0, Math.floor(loadNumber(STORAGE_WINS, 0) || 0));
      this.selectedSkinId = this._loadSkin();
      this.snakes = [];
      this.foods = [];
      this.drops = [];
      this.particles = [];
      this.bigDrops = [];
      this.decor = { lily: [], bubbles: [], petals: [], posts: [], lights: [] };
      this.player = null;
      this.camera = { x: 0, y: 0, zoom: 0.9, targetZoom: 0.9, shake: 0 };
      this.motionPreference = global.matchMedia?.("(prefers-reduced-motion: reduce)");
      this.pointer = { x: 0, y: 0, active: false };
      this.aimAngle = -Math.PI / 2;
      this.mouseBoost = false;
      this.keyBoost = false;
      this.touchBoost = false;
      this.score = 0;
      this.maxLength = 0;
      this.rankOneHold = 0;
      this.winAwarded = false;
      this.reported = false;
      this.deathTimer = 0;
      this.deathReason = "";
      this.drawerOpen = false;
      this.drawerWasRunning = false;
      this.pauseVisible = false;
      this.hostPaused = false;
      this.sprites = null;
      this.glossCache = new Map();
      this.orbSprites = null;
      this.feedTimers = [];
      this.flash = 0;
      this._boundLoop = this._loop.bind(this);
      this._onResize = this._resize.bind(this);
    }

    /* ---------- 初始化 ---------- */
    init() {
      const doc = global.document;
      const root = doc.createElement("div");
      root.className = "cs-root";
      root.innerHTML = `<style>${STYLES}</style>${MARKUP}`;
      this.container.appendChild(root);
      this.root = root;
      root.dataset.phase = "menu";
      this.ui.shell = root.querySelector(".cs-shell");
      this.ui.canvas = root.querySelector(".cs-canvas");
      this.ui.mini = root.querySelector("[data-minimap]");
      this.ui.boardList = root.querySelector("[data-board-list]");
      this.ui.boardCount = root.querySelector("[data-board-count]");
      this.ui.boardOut = root.querySelector("[data-board-out]");
      this.ui.feed = root.querySelector("[data-feed]");
      this.ui.winRibbon = root.querySelector("[data-win-ribbon]");
      this.ui.winHold = root.querySelector("[data-win-hold]");
      this.ui.objTitle = root.querySelector("[data-obj-title]");
      this.ui.objTime = root.querySelector("[data-obj-time]");
      this.ui.objBar = root.querySelector("[data-obj-bar]");
      this.ui.hudLength = root.querySelector("[data-hud-length]");
      this.ui.hudKills = root.querySelector("[data-hud-kills]");
      this.ui.hudScore = root.querySelector("[data-hud-score]");
      this.ui.hudWins = root.querySelector("[data-hud-wins]");
      this.ui.hudSkin = root.querySelector("[data-hud-skin]");
      this.ui.hudLengthBar = root.querySelector("[data-hud-length-bar]");
      this.ui.boostPill = root.querySelector("[data-boost-pill]");
      this.ui.boostLabel = root.querySelector("[data-boost-label]");
      this.ui.boostValue = root.querySelector("[data-boost-value]");
      this.ui.boostTrack = root.querySelector("[data-boost-track]");
      this.ui.startGrid = root.querySelector('[data-skin-grid="start"]');
      this.ui.drawerGrid = root.querySelector('[data-skin-grid="drawer"]');
      this.ui.drawer = root.querySelector("[data-drawer]");
      this.ui.drawerWins = root.querySelector("[data-drawer-wins]");
      this.ui.toasts = root.querySelector("[data-toasts]");
      this.ui.touchBtn = root.querySelector('[data-action="touch-boost"]');
      this.ui.overlays = {
        start: root.querySelector('[data-overlay="start"]'),
        pause: root.querySelector('[data-overlay="pause"]'),
        win: root.querySelector('[data-overlay="win"]'),
        gameover: root.querySelector('[data-overlay="gameover"]'),
      };
      this.ctx = this.ui.canvas ? this.ui.canvas.getContext("2d") : null;

      this._applyTheme();
      this._bindEvents();
      this._observeTheme();
      this._buildSprites();
      this._buildDecor();
      this._initMenuWorld();
      this._renderSkinCards();
      this._syncWinsUI();
      this._resize();
      this.audio.setMuted(this.audio.muted);
      this._syncMuteButton();

      if (typeof global.ResizeObserver === "function") {
        this.resizeObserver = new global.ResizeObserver(() => this._resize());
        this.resizeObserver.observe(root);
      } else {
        global.addEventListener("resize", this._onResize, { signal: this.abort.signal });
      }

      this.lastFrameMs = nowMs();
      this.rafId = requestFrame(this._boundLoop);
    }

    _bindEvents() {
      this.abort = new AbortController();
      const opts = { signal: this.abort.signal };
      const root = this.root;
      for (const type of ["pointerdown", "pointerup", "click", "contextmenu"]) {
        root.addEventListener(type, () => this.audio.unlockFromGesture(), { ...opts, capture: true });
      }

      root.addEventListener("click", (event) => this._onClick(event), opts);
      root.addEventListener("pointermove", (event) => this._onPointerMove(event), opts);
      root.addEventListener("pointerdown", (event) => this._onPointerDown(event), opts);
      root.addEventListener("contextmenu", (event) => {
        if (this.phase === "running") event.preventDefault();
      }, opts);
      global.addEventListener("pointerup", () => this._releasePointer(), opts);
      global.addEventListener("pointercancel", () => this._releasePointer(), opts);
      if (this.ui.touchBtn) {
        this.ui.touchBtn.addEventListener("pointerdown", (event) => {
          if (this.phase !== "running") return;
          event.preventDefault();
          event.stopPropagation();
          this.touchBoost = true;
          this.ui.touchBtn.classList.add("is-active");
        }, opts);
      }
      global.addEventListener("blur", () => this._clearInputs(), opts);
      global.addEventListener("keydown", (event) => this._onKeyDown(event), opts);
      global.addEventListener("keyup", (event) => this._onKeyUp(event), opts);
      global.document.addEventListener("visibilitychange", () => {
        if (global.document.hidden && this.phase === "running") this.pause();
      }, opts);
      global.addEventListener("capybara:themechange", () => this._applyTheme(), opts);
    }

    _observeTheme() {
      if (typeof global.MutationObserver !== "function") return;
      this.themeObserver = new global.MutationObserver(() => this._applyTheme());
      const cfg = { attributes: true, attributeFilter: ["data-theme", "class", "style"] };
      this.themeObserver.observe(global.document.documentElement, cfg);
      if (global.document.body) this.themeObserver.observe(global.document.body, cfg);
    }

    _resize() {
      if (this.destroyed || !this.root) return;
      const rect = this.root.getBoundingClientRect();
      const width = Math.max(280, Math.round(rect.width || this.root.clientWidth || 960));
      const height = Math.max(420, Math.round(rect.height || this.root.clientHeight || 640));
      this.width = width;
      this.height = height;
      this.dpr = clamp(global.devicePixelRatio || 1, 1, 2);
      if (this.ui.canvas) {
        this.ui.canvas.width = Math.round(width * this.dpr);
        this.ui.canvas.height = Math.round(height * this.dpr);
        this.ui.canvas.style.width = `${width}px`;
        this.ui.canvas.style.height = `${height}px`;
      }
      if (this.ui.mini) {
        const miniRect = this.ui.mini.getBoundingClientRect();
        const size = Math.max(70, Math.round(miniRect.width || 130));
        this.ui.mini.width = Math.round(size * this.dpr);
        this.ui.mini.height = Math.round(size * this.dpr);
        this.miniSize = size;
      }
      if (this.ctx) this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    }

    /* ---------- 主题 ---------- */
    _applyTheme() {
      if (this.destroyed || !this.root) return;
      const name = readThemeName();
      const preset = THEME_PRESETS[name] || THEME_PRESETS.onsen;
      const accent = readCssVar("--accent", "#E87A35");
      const accentDeep = readCssVar("--accent-deep", "#C95B1C");
      const accentSoft = readCssVar("--accent-soft", "#FFE6C8");
      this.themeName = name;
      this.theme = Object.assign({}, preset, {
        accent,
        accentDeep,
        accentSoft,
      });
      this.root.style.setProperty("--cs-accent", accent);
      this.root.style.setProperty("--cs-accent-deep", accentDeep);
      this.root.style.setProperty("--cs-accent-soft", accentSoft);
      this.root.setAttribute("data-theme-name", name);
    }

    _loadMuted() {
      return loadNumber(STORAGE_MUTED, 0) === 1;
    }

    _loadSkin() {
      let id = "classic";
      try {
        id = global.localStorage.getItem(STORAGE_SKIN) || "classic";
      } catch (_err) {
        id = "classic";
      }
      const skin = SKINS.find((item) => item.id === id);
      if (!skin || this.wins < skin.unlock) return "classic";
      return id;
    }

    _selectedSkin() {
      return SKINS.find((item) => item.id === this.selectedSkinId) || SKINS[0];
    }

    /* ---------- 精灵与装饰 ---------- */
    _buildSprites() {
      const make = (size, painter) => {
        const canvas = global.document.createElement("canvas");
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext("2d");
        if (ctx) {
          ctx.translate(size / 2, size / 2);
          painter(ctx, size);
        }
        return canvas;
      };

      const orangeSprite = make(128, (ctx) => {
        const glow = ctx.createRadialGradient(0, 0, 7, 0, 0, 58);
        glow.addColorStop(0, "rgba(255,226,128,.56)");
        glow.addColorStop(0.46, "rgba(255,163,48,.19)");
        glow.addColorStop(1, "rgba(255,163,48,0)");
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(0, 0, 58, 0, TAU);
        ctx.fill();
        const grad = ctx.createRadialGradient(-9, -11, 3, 0, 0, 34);
        grad.addColorStop(0, "#FFF5B0");
        grad.addColorStop(0.35, "#FFC341");
        grad.addColorStop(0.76, "#F08A17");
        grad.addColorStop(1, "#B84E07");
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(0, 0, 33, 0, TAU);
        ctx.fill();
        ctx.strokeStyle = "rgba(154,72,9,.52)";
        ctx.lineWidth = 2.2;
        ctx.stroke();
        ctx.fillStyle = "rgba(255,248,195,.8)";
        ctx.beginPath();
        ctx.ellipse(-10, -12, 8, 5, -0.6, 0, TAU);
        ctx.fill();
        ctx.strokeStyle = "#5B8B37";
        ctx.lineWidth = 3.5;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(2, -31);
        ctx.quadraticCurveTo(4, -41, 10, -45);
        ctx.stroke();
        ctx.fillStyle = "#63AA45";
        ctx.beginPath();
        ctx.ellipse(19, -42, 14, 7, -0.46, 0, TAU);
        ctx.fill();
        ctx.strokeStyle = "rgba(52,116,42,.7)";
        ctx.lineWidth = 1.4;
        ctx.stroke();
        ctx.strokeStyle = "rgba(225,128,21,.45)";
        ctx.lineWidth = 1.2;
        for (let i = 0; i < 5; i += 1) {
          const a = (i / 5) * TAU;
          ctx.beginPath();
          ctx.arc(Math.cos(a) * 15, Math.sin(a) * 15, 1.3, 0, TAU);
          ctx.stroke();
        }
      });

      const petalSprite = make(128, (ctx) => {
        const glow = ctx.createRadialGradient(0, 0, 4, 0, 0, 54);
        glow.addColorStop(0, "rgba(255,238,247,.52)");
        glow.addColorStop(0.55, "rgba(255,170,203,.15)");
        glow.addColorStop(1, "rgba(255,170,203,0)");
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(0, 0, 54, 0, TAU);
        ctx.fill();
        ctx.fillStyle = "#FFD5E3";
        for (let i = 0; i < 5; i += 1) {
          const a = (i / 5) * TAU - Math.PI / 2;
          ctx.save();
          ctx.rotate(a);
          ctx.beginPath();
          ctx.ellipse(0, -18, 11, 20, 0, 0, TAU);
          ctx.fill();
          ctx.restore();
        }
        ctx.fillStyle = "#FFF3B2";
        ctx.beginPath();
        ctx.arc(0, 0, 10, 0, TAU);
        ctx.fill();
        ctx.fillStyle = "rgba(255,170,196,.8)";
        ctx.beginPath();
        ctx.arc(0, 0, 5, 0, TAU);
        ctx.fill();
      });

      const pearlSprite = make(96, (ctx) => {
        const glow = ctx.createRadialGradient(0, 0, 3, 0, 0, 42);
        glow.addColorStop(0, "rgba(205,255,244,.65)");
        glow.addColorStop(0.55, "rgba(146,238,220,.18)");
        glow.addColorStop(1, "rgba(146,238,220,0)");
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(0, 0, 42, 0, TAU);
        ctx.fill();
        const grad = ctx.createRadialGradient(-6, -7, 2, 0, 0, 22);
        grad.addColorStop(0, "#FFFFFF");
        grad.addColorStop(0.5, "#D7FFF8");
        grad.addColorStop(1, "#7EDFD4");
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(0, 0, 20, 0, TAU);
        ctx.fill();
        ctx.strokeStyle = "rgba(255,255,255,.85)";
        ctx.lineWidth = 1.6;
        ctx.stroke();
        ctx.fillStyle = "rgba(255,255,255,.75)";
        ctx.beginPath();
        ctx.arc(-6, -7, 3.4, 0, TAU);
        ctx.fill();
      });

      const orbPalettes = [
        { light: "#FFF8CC", mid: "#FFB03C", deep: "#E85B08", glow: "255,158,45" },
        { light: "#F2FFFF", mid: "#5BE9FF", deep: "#0C88E8", glow: "80,225,255" },
        { light: "#FFF2FA", mid: "#FF9AD5", deep: "#C4429C", glow: "255,120,200" },
        { light: "#F8F0FF", mid: "#B98CFF", deep: "#6D3BE8", glow: "170,120,255" },
        { light: "#F6FFE4", mid: "#A8ED5C", deep: "#3C9E23", glow: "150,255,90" },
        { light: "#FFFCEB", mid: "#FFDC62", deep: "#E09305", glow: "255,215,85" },
      ];
      this.orbSprites = orbPalettes.map((palette) =>
        make(128, (ctx) => {
          const glow = ctx.createRadialGradient(0, 0, 5, 0, 0, 61);
          glow.addColorStop(0, `rgba(${palette.glow},.58)`);
          glow.addColorStop(0.36, `rgba(${palette.glow},.24)`);
          glow.addColorStop(0.72, `rgba(${palette.glow},.07)`);
          glow.addColorStop(1, `rgba(${palette.glow},0)`);
          ctx.fillStyle = glow;
          ctx.beginPath();
          ctx.arc(0, 0, 61, 0, TAU);
          ctx.fill();
          const sphere = ctx.createRadialGradient(-8, -10, 2, 0, 0, 29);
          sphere.addColorStop(0, "#FFFFFF");
          sphere.addColorStop(0.24, palette.light);
          sphere.addColorStop(0.52, palette.mid);
          sphere.addColorStop(0.84, palette.deep);
          sphere.addColorStop(1, mixHex(palette.deep, "#170A02", 0.42));
          ctx.fillStyle = sphere;
          ctx.beginPath();
          ctx.arc(0, 0, 27, 0, TAU);
          ctx.fill();
          ctx.strokeStyle = `rgba(${palette.glow},.82)`;
          ctx.lineWidth = 1.6;
          ctx.stroke();
          ctx.save();
          ctx.globalAlpha = 0.55;
          ctx.strokeStyle = "rgba(255,255,255,.92)";
          ctx.lineWidth = 2.2;
          ctx.lineCap = "round";
          ctx.beginPath();
          ctx.arc(0, 0, 20.5, -2.72, -1.68);
          ctx.stroke();
          ctx.restore();
          const spec = ctx.createRadialGradient(-10, -12, 1, -10, -12, 11);
          spec.addColorStop(0, "rgba(255,255,255,.94)");
          spec.addColorStop(0.55, "rgba(255,255,255,.34)");
          spec.addColorStop(1, "rgba(255,255,255,0)");
          ctx.fillStyle = spec;
          ctx.beginPath();
          ctx.ellipse(-9, -11, 9, 6, -0.65, 0, TAU);
          ctx.fill();
          ctx.fillStyle = "rgba(255,255,255,.92)";
          ctx.beginPath();
          ctx.arc(8, 9, 1.7, 0, TAU);
          ctx.fill();
        })
      );

      const dropSprite = make(192, (ctx) => {
        const glow = ctx.createRadialGradient(0, 0, 8, 0, 0, 94);
        glow.addColorStop(0, "rgba(255,235,148,.78)");
        glow.addColorStop(0.36, "rgba(255,183,56,.34)");
        glow.addColorStop(0.72, "rgba(255,145,21,.09)");
        glow.addColorStop(1, "rgba(255,145,21,0)");
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(0, 0, 94, 0, TAU);
        ctx.fill();
        const grad = ctx.createRadialGradient(-12, -14, 3, 0, 0, 48);
        grad.addColorStop(0, "#FFFFFF");
        grad.addColorStop(0.22, "#FFF8C8");
        grad.addColorStop(0.54, "#FFD65E");
        grad.addColorStop(0.84, "#F39A0C");
        grad.addColorStop(1, "#8E4302");
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(0, 0, 44, 0, TAU);
        ctx.fill();
        ctx.strokeStyle = "rgba(255,244,190,.9)";
        ctx.lineWidth = 2.4;
        ctx.stroke();
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        ctx.strokeStyle = "rgba(255,255,240,.8)";
        ctx.lineWidth = 3;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.arc(0, 0, 32, -2.7, -1.5);
        ctx.stroke();
        ctx.restore();
        const spec = ctx.createRadialGradient(-16, -20, 2, -16, -20, 18);
        spec.addColorStop(0, "rgba(255,255,255,.96)");
        spec.addColorStop(1, "rgba(255,255,255,0)");
        ctx.fillStyle = spec;
        ctx.beginPath();
        ctx.ellipse(-14, -17, 15, 10, -0.6, 0, TAU);
        ctx.fill();
        ctx.fillStyle = "rgba(255,255,255,.94)";
        this._star(ctx, 22, -20, 10, 4);
      });

      this.sprites = {
        orange: orangeSprite,
        petal: petalSprite,
        pearl: pearlSprite,
        drop: dropSprite,
      };
    }

    _glossSpritesFor(skin) {
      if (!this.glossCache) this.glossCache = new Map();
      const cached = this.glossCache.get(skin.id);
      if (cached) return cached;
      const SHEET = 128;
      const INNER = 34;
      const colors = skin.rainbow ? buildColorRamp(skin.sphereColors || skin.body, 24) : (skin.sphereColors || skin.body).slice();
      const glowHex = skin.glow || skin.accent || "#FFB35C";
      const sprites = colors.map((color, variant) => {
        const canvas = global.document.createElement("canvas");
        canvas.width = SHEET;
        canvas.height = SHEET;
        const ctx = canvas.getContext("2d");
        if (!ctx) return canvas;
        ctx.translate(SHEET / 2, SHEET / 2);
        const glow = ctx.createRadialGradient(0, 0, INNER * 0.62, 0, 0, 62);
        glow.addColorStop(0, rgba(glowHex, 0.3));
        glow.addColorStop(0.46, rgba(glowHex, 0.11));
        glow.addColorStop(1, rgba(glowHex, 0));
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(0, 0, 62, 0, TAU);
        ctx.fill();

        const sphere = ctx.createRadialGradient(-12, -14, 2, 0, 0, INNER);
        sphere.addColorStop(0, mixHex(color, "#FFFFFF", 0.82));
        sphere.addColorStop(0.24, mixHex(color, "#FFFFFF", 0.4));
        sphere.addColorStop(0.58, color);
        sphere.addColorStop(0.84, mixHex(color, skin.outline || "#1A0B02", 0.36));
        sphere.addColorStop(1, mixHex(color, skin.outline || "#1A0B02", 0.64));
        ctx.fillStyle = sphere;
        ctx.beginPath();
        ctx.arc(0, 0, INNER, 0, TAU);
        ctx.fill();

        ctx.save();
        ctx.beginPath();
        ctx.arc(0, 0, INNER - 0.4, 0, TAU);
        ctx.clip();
        const shade = ctx.createRadialGradient(8, 13, 2, 8, 13, INNER * 1.08);
        shade.addColorStop(0, "rgba(2,4,8,.34)");
        shade.addColorStop(0.55, "rgba(2,4,8,.12)");
        shade.addColorStop(1, "rgba(2,4,8,0)");
        ctx.fillStyle = shade;
        ctx.beginPath();
        ctx.arc(8, 13, INNER * 1.08, 0, TAU);
        ctx.fill();
        if (skin.pattern === "galaxy") {
          ctx.fillStyle = rgba(skin.cream, 0.88);
          const sx = -8 + ((variant * 13) % 18);
          const sy = -4 + ((variant * 7) % 16);
          this._star(ctx, sx, sy, 3.4, 4);
          ctx.globalAlpha = 0.6;
          ctx.beginPath();
          ctx.arc(9 - (variant % 5) * 2, -9 + (variant % 4) * 3, 1.15, 0, TAU);
          ctx.fill();
          ctx.beginPath();
          ctx.arc(-3 + (variant % 3) * 4, 12 - (variant % 5) * 2, 0.9, 0, TAU);
          ctx.fill();
          ctx.globalAlpha = 1;
        } else if (skin.pattern === "royal") {
          ctx.fillStyle = rgba(skin.cream, 0.95);
          this._star(ctx, 11, -12, 4.6, 4);
          ctx.fillStyle = "rgba(255,255,255,.6)";
          ctx.beginPath();
          ctx.arc(-14, 9, 1.4, 0, TAU);
          ctx.fill();
        } else if (skin.pattern === "cyber") {
          ctx.strokeStyle = rgba(skin.cream, 0.55);
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(0, 0, INNER - 5, -2.45, -1.15);
          ctx.stroke();
          ctx.fillStyle = rgba(skin.cream, 0.55);
          ctx.beginPath();
          ctx.arc(15, 6, 1.3, 0, TAU);
          ctx.fill();
        }
        ctx.restore();

        ctx.strokeStyle = rgba(skin.outline || "#1A0B02", 0.5);
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(0, 0, INNER - 0.5, 0, TAU);
        ctx.stroke();

        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        ctx.strokeStyle = "rgba(255,255,255,.42)";
        ctx.lineWidth = 1.8;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.arc(0, 0, INNER - 3.4, -2.65, -1.62);
        ctx.stroke();
        ctx.restore();

        const spec = ctx.createRadialGradient(-14, -16, 1, -14, -16, 15);
        spec.addColorStop(0, "rgba(255,255,255,.96)");
        spec.addColorStop(0.42, "rgba(255,255,255,.46)");
        spec.addColorStop(1, "rgba(255,255,255,0)");
        ctx.fillStyle = spec;
        ctx.beginPath();
        ctx.ellipse(-11, -13, 10.5, 7, -0.68, 0, TAU);
        ctx.fill();
        ctx.fillStyle = "rgba(255,255,255,.9)";
        ctx.beginPath();
        ctx.arc(7, 9, 1.55, 0, TAU);
        ctx.fill();
        return canvas;
      });
      this.glossCache.set(skin.id, sprites);
      return sprites;
    }

    _buildDecor() {
      let seed = 9127;
      const random = () => {
        seed = (seed * 1664525 + 1013904223) % 4294967296;
        return seed / 4294967296;
      };
      this.decor.lily = [];
      for (let i = 0; i < 19; i += 1) {
        const a = random() * TAU;
        const r = Math.sqrt(random()) * (WORLD_RADIUS - 130) * 0.92;
        this.decor.lily.push({
          x: Math.cos(a) * r,
          y: Math.sin(a) * r,
          size: 18 + random() * 28,
          rot: random() * TAU,
          flower: random() > 0.45,
          tint: random(),
        });
      }
      this.decor.petals = [];
      for (let i = 0; i < 34; i += 1) {
        this.decor.petals.push({
          x: (random() * 2 - 1) * WORLD_RADIUS * 0.94,
          y: (random() * 2 - 1) * WORLD_RADIUS * 0.94,
          size: 2 + random() * 4,
          phase: random() * TAU,
          speed: 0.1 + random() * 0.25,
          hue: random() > 0.45 ? "#FFC7D8" : "#FFF0C2",
        });
      }
      this.decor.bubbles = [];
      for (let i = 0; i < 42; i += 1) {
        this.decor.bubbles.push({
          x: (random() * 2 - 1) * WORLD_RADIUS * 0.9,
          y: (random() * 2 - 1) * WORLD_RADIUS * 0.9,
          size: 1.5 + random() * 4,
          phase: random() * TAU,
          speed: 4 + random() * 13,
        });
      }
      this.decor.posts = [];
      const postCount = 76;
      for (let i = 0; i < postCount; i += 1) {
        const a = (i / postCount) * TAU;
        this.decor.posts.push({
          x: Math.cos(a) * (WORLD_RADIUS + 34),
          y: Math.sin(a) * (WORLD_RADIUS + 34),
          angle: a,
          big: i % 6 === 0,
          lantern: i % 9 === 0,
        });
      }
      this.decor.lights = this.decor.posts.filter((post) => post.lantern);
    }

    /* ---------- 初始世界 / 新局 ---------- */
    _startGame() {
      if (this.destroyed) return;
      this._hideOverlays();
      this._closeDrawer(true);
      this._clearInputs();
      this.audio.ensure();
      this._resetRun();
      this._syncWinsUI();
      this._renderSkinCards();
      this._toast("✨ 入池成功！移动鼠标转向，吞噬能量珠长大吧");
      this._feed("🫧 霓虹游池开启，9 位 AI 水豚已就位", "is-me");
      this.lastFrameMs = nowMs();
    }

    _initMenuWorld() {
      this.snakes = [];
      this.foods = [];
      this.drops = [];
      this.particles = [];
      this.bigDrops = [];
      this.player = null;
      this.score = 0;
      this.maxLength = 0;
      this.rankOneHold = 0;
      this.winAwarded = false;
      this.reported = false;
      this._spawnFood(FOOD_TARGET);
      for (let i = 0; i < AI_COUNT; i += 1) {
        this._spawnAI(i, true);
      }
      this.camera.x = 0;
      this.camera.y = 0;
      this.camera.zoom = this._baseZoom() * 0.88;
      this.camera.targetZoom = this.camera.zoom;
    }

    _resetRun() {
      this.snakes = [];
      this.foods = [];
      this.drops = [];
      this.particles = [];
      this.bigDrops = [];
      this.foodSpawnCarry = 0;
      this.score = 0;
      this.rankOneHold = 0;
      this.winAwarded = false;
      this.reported = false;
      this.deathTimer = 0;
      this.deathReason = "";
      this.hostPaused = false;
      this.simTime = 0;
      this.accumulator = 0;
      const skin = this._selectedSkin();
      this.player = this._createSnake({
        isPlayer: true,
        name: "你 · 水豚",
        skin,
        x: 0,
        y: 0,
        angle: this.aimAngle,
        length: 34,
      });
      this.snakes.push(this.player);
      this.maxLength = this.player.length;
      for (let i = 0; i < AI_COUNT; i += 1) {
        this._spawnAI(i, false);
      }
      this._spawnFood(FOOD_TARGET);
      this._updateCamera(0.016, true);
      this._updateHUD(true);
      this._renderBoard();
      this._clearInputs();
      this.deathReason = "";
      this.phase = "running";
      this.ui.shell.dataset.phase = "running";
      this.root.dataset.phase = "running";
    }

    _createSnake(config) {
      const skin = config.skin || SKINS[0];
      const snake = {
        id: config.id || `s${Math.random().toString(36).slice(2, 8)}`,
        isPlayer: !!config.isPlayer,
        name: config.name || "水豚",
        skin,
        x: config.x || 0,
        y: config.y || 0,
        angle: config.angle || 0,
        targetAngle: config.angle || 0,
        length: config.length || 34,
        baseSpeed: config.isPlayer ? 158 : rand(142, 158),
        speed: 0,
        boost: false,
        alive: true,
        kills: 0,
        path: [],
        segments: [],
        headR: 20,
        bodyR: 14,
        blinkTimer: rand(1.2, 5),
        blinkT: 0,
        invulnT: config.isPlayer ? 1.2 : 0,
        respawnAt: 0,
        trailTimer: 0,
        ai: {
          personality: config.personality || (Math.random() < 0.34 ? "aggressive" : Math.random() < 0.5 ? "greedy" : "cautious"),
          think: 0,
          target: null,
          wantBoost: false,
          boostCooldown: rand(1, 4),
          wanderAngle: rand(0, TAU),
          wanderTimer: rand(2, 6),
          avoidX: 0,
          avoidY: 0,
        },
      };
      this._buildInitialPath(snake);
      this._computeSegments(snake);
      return snake;
    }

    _buildInitialPath(snake) {
      snake.path = [{ x: snake.x, y: snake.y }];
      const back = -Math.cos(snake.angle);
      const backY = -Math.sin(snake.angle);
      for (let d = 2.2; d <= 1000; d += 2.2) {
        snake.path.push({ x: snake.x + back * d, y: snake.y + backY * d });
      }
    }

    _randomSpawn(avoidDistance) {
      const minAvoid = avoidDistance || 420;
      let best = { x: 0, y: 0, score: -Infinity };
      for (let attempt = 0; attempt < 34; attempt += 1) {
        const angle = Math.random() * TAU;
        const radius = Math.sqrt(Math.random()) * (WORLD_RADIUS - 280);
        const x = Math.cos(angle) * radius;
        const y = Math.sin(angle) * radius;
        let nearest = Infinity;
        for (let i = 0; i < this.snakes.length; i += 1) {
          const other = this.snakes[i];
          if (!other.alive) continue;
          nearest = Math.min(nearest, Math.hypot(x - other.x, y - other.y));
        }
        const edge = WORLD_RADIUS - Math.hypot(x, y);
        const score = Math.min(nearest, 1000) + edge * 0.35;
        if (nearest >= minAvoid) return { x, y };
        if (score > best.score) best = { x, y, score };
      }
      return { x: best.x, y: best.y };
    }

    _spawnAI(index, menuMode) {
      const spawn = this._randomSpawn(menuMode ? 280 : 470);
      const skins = SKINS;
      const skin = skins[(index + Math.floor(Math.random() * skins.length)) % skins.length];
      const name = AI_NAMES[(index + Math.floor(Math.random() * AI_NAMES.length)) % AI_NAMES.length];
      const snake = this._createSnake({
        isPlayer: false,
        name,
        skin,
        x: spawn.x,
        y: spawn.y,
        angle: Math.random() * TAU,
        length: rand(29, 42) + (menuMode ? rand(0, 20) : 0),
      });
      snake.isAI = true;
      this.snakes.push(snake);
      return snake;
    }

    _spawnFood(count) {
      for (let i = 0; i < count; i += 1) {
        this.foods.push(this._makeFood());
      }
    }

    _makeFood() {
      const angle = Math.random() * TAU;
      const radius = Math.sqrt(Math.random()) * (WORLD_RADIUS - 50);
      const roll = Math.random();
      let type = "orange";
      let value = rand(1.6, 3.1);
      let r = rand(5.4, 8.2);
      if (roll > 0.88) {
        type = "pearl";
        value = rand(2.1, 3.6);
        r = rand(4.4, 6.2);
      } else if (roll > 0.64) {
        type = "petal";
        value = rand(1.9, 3.3);
        r = rand(4.8, 7.1);
      }
      return {
        x: Math.cos(angle) * radius,
        y: Math.sin(angle) * radius,
        type,
        value,
        r,
        hue: Math.floor(Math.random() * 6),
        phase: Math.random() * TAU,
        spin: rand(-1.2, 1.2),
        rot: Math.random() * TAU,
        dead: false,
      };
    }

    _makeDrop(x, y, value, size, index) {
      return {
        x,
        y,
        value,
        r: size,
        phase: Math.random() * TAU,
        spin: rand(-0.6, 0.6),
        rot: Math.random() * TAU,
        life: rand(42, 66),
        maxLife: 60,
        dead: false,
        big: size > 12,
        hue: index % 6,
        index: index || 0,
        vx: rand(-12, 12),
        vy: rand(-12, 12),
      };
    }

    /* ---------- 输入 ---------- */
    _onClick(event) {
      const skinTarget = event.target && event.target.closest ? event.target.closest("[data-skin-id]") : null;
      if (skinTarget && this.root.contains(skinTarget)) {
        this._selectSkin(skinTarget.getAttribute("data-skin-id"));
        return;
      }
      const target = event.target && event.target.closest ? event.target.closest("[data-action]") : null;
      if (!target || !this.root.contains(target)) return;
      const action = target.getAttribute("data-action");
      switch (action) {
        case "start":
          this._startGame();
          break;
        case "rules": {
          const rules = this.root.querySelector("[data-rules]");
          if (rules) rules.hidden = !rules.hidden;
          break;
        }
        case "mute":
          this._toggleMute();
          break;
        case "pause":
          this._togglePause();
          break;
        case "resume":
          this.resume();
          break;
        case "pause-skins":
          this._openDrawer();
          break;
        case "quit":
          this._settleAndMenu();
          break;
        case "skins":
          this._openDrawer();
          break;
        case "drawer-close":
          this._closeDrawer();
          break;
        case "endless":
          this._continueEndless();
          break;
        case "finish-win":
          this._finishRun(true);
          break;
        case "replay":
          this._hideOverlays();
          this._startGame();
          break;
        case "back-menu":
          this._enterMenu();
          break;
        default:
          break;
      }
    }

    _onPointerMove(event) {
      if (this.phase !== "running" && this.phase !== "menu") return;
      if (!this.ui.canvas) return;
      const rect = this.ui.canvas.getBoundingClientRect();
      const x = event.clientX - rect.left;
      const y = event.clientY - rect.top;
      this.pointer.x = x;
      this.pointer.y = y;
      this.pointer.active = true;
      this._aimFromPointer(rect);
    }

    _aimFromPointer(rectOrNull) {
      const rect = rectOrNull || (this.ui.canvas ? this.ui.canvas.getBoundingClientRect() : null);
      if (!rect) return;
      const cx = rect.width / 2;
      const cy = rect.height / 2;
      const dx = this.pointer.x - cx;
      const dy = this.pointer.y - cy;
      if (dx * dx + dy * dy > 130) {
        this.aimAngle = Math.atan2(dy, dx);
      }
    }

    _onPointerDown(event) {
      if (this.phase !== "running") return;
      const target = event.target && event.target.closest ? event.target.closest("button, .cs-overlay, .cs-drawer") : null;
      if (target) return;
      if (event.pointerType === "mouse") {
        if (event.button !== 0) return;
        this.mouseBoost = true;
      } else {
        this.pointer.active = true;
        if (this.ui.canvas) {
          const rect = this.ui.canvas.getBoundingClientRect();
          this.pointer.x = event.clientX - rect.left;
          this.pointer.y = event.clientY - rect.top;
          this._aimFromPointer(rect);
        }
      }
      this.audio.ensure();
    }

    _releasePointer() {
      this.mouseBoost = false;
      this.touchBoost = false;
      if (this.ui.touchBtn) this.ui.touchBtn.classList.remove("is-active");
    }

    _clearInputs() {
      this.mouseBoost = false;
      this.keyBoost = false;
      this.touchBoost = false;
      if (this.ui.touchBtn) this.ui.touchBtn.classList.remove("is-active");
    }

    _onKeyDown(event) {
      const tag = event.target && event.target.tagName ? event.target.tagName.toUpperCase() : "";
      if (tag === "INPUT" || tag === "TEXTAREA" || event.target.isContentEditable) return;
      if (!event.repeat) this.audio.unlockFromGesture();
      if (event.code === "Space" && this.phase === "running") {
        if (tag === "BUTTON") return;
        event.preventDefault();
        this.keyBoost = true;
        this.audio.ensure();
        return;
      }
      if (event.key === "p" || event.key === "P") {
        if (this.phase === "running" || this.phase === "paused") {
          event.preventDefault();
          this._togglePause();
        }
        return;
      }
      if (event.key === "Escape") {
        if (this.drawerOpen) {
          this._closeDrawer();
          event.preventDefault();
        } else if (this.phase === "paused") {
          this.resume();
          event.preventDefault();
        } else if (this.phase === "running") {
          this.pause();
          event.preventDefault();
        }
      }
    }

    _onKeyUp(event) {
      if (event.code === "Space") this.keyBoost = false;
    }

    /* ---------- 主循环 ---------- */
    _loop(timestamp) {
      if (this.destroyed) return;
      this.rafId = requestFrame(this._boundLoop);
      const now = typeof timestamp === "number" ? timestamp : nowMs();
      if (!this.lastFrameMs) this.lastFrameMs = now;
      let dt = (now - this.lastFrameMs) / 1000;
      this.lastFrameMs = now;
      if (!Number.isFinite(dt)) dt = 0;
      dt = clamp(dt, 0, 0.05);
      this.visualTime += dt;

      const simulated = this.phase === "running" || this.phase === "menu";
      if (simulated) {
        this.accumulator += dt;
        let steps = 0;
        while (this.accumulator >= STEP && steps < 4) {
          this._fixedUpdate(STEP);
          this.accumulator -= STEP;
          steps += 1;
        }
      } else if (this.phase === "dead" || this.phase === "won") {
        this._updateParticles(dt);
        this.deathTimer = Math.max(0, this.deathTimer - dt);
        if (this.phase === "dead" && this.deathTimer <= 0) {
          this._showGameOver();
        }
      }

      this._updateCamera(dt, false);
      this._updateHUD(false);
      this._render();
      this._updateMinimap();

      if (this.phase === "dead" && this.deathTimer <= 0) {
        this._showGameOver();
      }
    }

    _fixedUpdate(dt) {
      this.simTime += dt;
      if (this.phase === "menu") {
        this._updateFood(dt);
        this._updateDrops(dt);
        this._updateSnakes(dt);
        this._checkCollisions();
        this._updateRespawns();
        this._updateParticles(dt);
        this._ensureFood();
        return;
      }
      if (this.phase !== "running") return;
      this._updateFood(dt);
      this._updateDrops(dt);
      this._updateSnakes(dt);
      this._checkCollisions();
      if (this.phase !== "running") return;
      this._updateRespawns();
      this._ensureFood();
      this._updateParticles(dt);
      this._updateWin(dt);
      if (this.player && this.player.alive) {
        this.maxLength = Math.max(this.maxLength, this.player.length);
      }
    }

    /* ---------- 蛇的更新 ---------- */
    _updateSnakes(dt) {
      for (let i = 0; i < this.snakes.length; i += 1) {
        const snake = this.snakes[i];
        if (!snake.alive) continue;
        snake.invulnT = Math.max(0, snake.invulnT - dt);
        snake.blinkTimer -= dt;
        if (snake.blinkTimer <= 0) {
          snake.blinkT = 0.14;
          snake.blinkTimer = rand(1.8, 5.2);
        }
        snake.blinkT = Math.max(0, snake.blinkT - dt);

        if (snake.isPlayer) {
          this._updatePlayerSteering(snake, dt);
        } else {
          this._updateAI(snake, dt);
        }

        const boostAllowed = snake.length > BOOST_MIN_LENGTH + 0.01;
        if (snake.boost && !boostAllowed) snake.boost = false;

        const sizeSlow = clamp((snake.length - 30) / 1400, 0, 0.16);
        const normalSpeed = snake.baseSpeed * (1 - sizeSlow);
        const targetSpeed = snake.boost ? normalSpeed * 1.96 : normalSpeed;
        snake.speed = targetSpeed;
        // 玩家转向保持高灵敏度，冲刺时也不牺牲灵活度；AI 维持原有转向手感。
        const turnRate = snake.isPlayer
          ? (snake.boost ? 7.5 : 9.0)
          : (snake.boost ? 1.95 : 2.85);
        snake.angle = angleTowards(snake.angle, snake.targetAngle, turnRate * dt);
        const oldX = snake.x;
        const oldY = snake.y;
        snake.x += Math.cos(snake.angle) * snake.speed * dt;
        snake.y += Math.sin(snake.angle) * snake.speed * dt;

        if (snake.boost) {
          snake.length = Math.max(BOOST_MIN_LENGTH, snake.length - BOOST_DRAIN * dt);
          this._emitTrail(snake, dt, true);
          if (snake.isPlayer) this.audio.boostTick();
        } else {
          this._emitTrail(snake, dt, false);
        }

        const moved = Math.hypot(snake.x - oldX, snake.y - oldY);
        if (moved > 0.05) {
          snake.path.unshift({ x: snake.x, y: snake.y });
          if (snake.path.length > MAX_PATH_POINTS) snake.path.length = MAX_PATH_POINTS;
        }
        this._computeSegments(snake);
      }
    }

    _updatePlayerSteering(snake, dt) {
      snake.targetAngle = this.aimAngle;
      const wantsBoost =
        (this.mouseBoost || this.keyBoost || this.touchBoost) &&
        this.phase === "running" &&
        snake.length > BOOST_MIN_LENGTH;
      snake.boost = wantsBoost;
      if (this.root) this.root.classList.toggle("is-boosting", wantsBoost);
      if (this.ui.touchBtn) this.ui.touchBtn.classList.toggle("is-active", this.touchBoost);
    }

    _updateAI(snake, dt) {
      const ai = snake.ai;
      ai.think -= dt;
      ai.boostCooldown -= dt;
      if (ai.think <= 0) {
        ai.think = rand(0.18, 0.36);
        ai.target = this._pickAITarget(snake);
        let wants = false;
        if (ai.boostCooldown <= 0 && snake.length > BOOST_MIN_LENGTH + 9) {
          const target = ai.target;
          const d = target ? Math.hypot(target.x - snake.x, target.y - snake.y) : 9999;
          const boundary = Math.hypot(snake.x, snake.y);
          if (boundary < WORLD_RADIUS - 240) {
            if (target && target.kind === "drop" && d < 360 && Math.random() < 0.52) wants = true;
            if (target && target.kind === "hunt" && d < 300 && Math.random() < 0.55) wants = true;
            if (ai.personality === "aggressive" && d < 340 && Math.random() < 0.34) wants = true;
          }
          if (wants) ai.boostCooldown = rand(2.4, 5.2);
        }
        ai.wantBoost = wants;
      }

      const steer = this._aiSteer(snake, dt);
      snake.targetAngle = steer.angle;
      snake.boost = ai.wantBoost && snake.length > BOOST_MIN_LENGTH && Math.hypot(snake.x, snake.y) < WORLD_RADIUS - 180;
      if (snake.boost && Math.random() < 0.04) ai.wantBoost = false;
    }

    _pickAITarget(snake) {
      const ai = snake.ai;
      let best = null;
      let bestScore = -Infinity;

      for (let i = 0; i < this.drops.length; i += 1) {
        const drop = this.drops[i];
        if (drop.dead) continue;
        const d = Math.hypot(drop.x - snake.x, drop.y - snake.y);
        if (d > 560) continue;
        const score = drop.value * 105 - d * 0.55 + (drop.big ? 80 : 0);
        if (score > bestScore) {
          bestScore = score;
          best = { x: drop.x, y: drop.y, kind: "drop", value: drop.value };
        }
      }

      for (let i = 0; i < this.foods.length; i += 1) {
        const food = this.foods[i];
        if (food.dead) continue;
        const d = Math.hypot(food.x - snake.x, food.y - snake.y);
        if (d > 340) continue;
        const score = food.value * 42 - d * 0.7 + (ai.personality === "greedy" ? 41 : 0);
        if (score > bestScore) {
          bestScore = score;
          best = { x: food.x, y: food.y, kind: "food", value: food.value };
        }
      }

      const huntChance = ai.personality === "aggressive" ? 0.62 : ai.personality === "greedy" ? 0.17 : 0.08;
      if (this.player && this.player.alive && Math.random() < huntChance) {
        const d = Math.hypot(this.player.x - snake.x, this.player.y - snake.y);
        if (d < 520 && snake.length > 32) {
          const lead = 150;
          const tx = this.player.x + Math.cos(this.player.angle) * lead;
          const ty = this.player.y + Math.sin(this.player.angle) * lead;
          const huntScore = 400 - d * 0.35 + (ai.personality === "aggressive" ? 190 : 0);
          if (huntScore > bestScore) {
            bestScore = huntScore;
            best = { x: tx, y: ty, kind: "hunt", value: 0 };
          }
        }
      }

      if (!best) {
        ai.wanderTimer -= 0.3;
        if (ai.wanderTimer <= 0 || !ai.wanderPoint) {
          ai.wanderTimer = rand(2.4, 6);
          const a = Math.random() * TAU;
          const r = Math.sqrt(Math.random()) * WORLD_RADIUS * 0.72;
          ai.wanderPoint = { x: Math.cos(a) * r, y: Math.sin(a) * r };
        }
        best = { x: ai.wanderPoint.x, y: ai.wanderPoint.y, kind: "wander", value: 0 };
      }
      return best;
    }

    _aiSteer(snake, dt) {
      const ai = snake.ai;
      const target = ai.target;
      let vx = Math.cos(snake.angle);
      let vy = Math.sin(snake.angle);
      if (target) {
        const dx = target.x - snake.x;
        const dy = target.y - snake.y;
        const len = Math.hypot(dx, dy) || 1;
        vx = dx / len;
        vy = dy / len;
      }

      ai.wanderAngle += rand(-0.8, 0.8) * dt;
      vx += Math.cos(ai.wanderAngle) * 0.06;
      vy += Math.sin(ai.wanderAngle) * 0.06;

      const radius = Math.hypot(snake.x, snake.y);
      const danger = WORLD_RADIUS - 260;
      if (radius > danger) {
        const weight = clamp((radius - danger) / 260, 0, 1);
        vx += (-snake.x / radius) * weight * 3.5;
        vy += (-snake.y / radius) * weight * 3.5;
      }

      let avoidX = 0;
      let avoidY = 0;
      const headX = snake.x;
      const headY = snake.y;
      const dirX = Math.cos(snake.angle);
      const dirY = Math.sin(snake.angle);

      for (let i = 0; i < this.snakes.length; i += 1) {
        const other = this.snakes[i];
        if (!other.alive || other === snake) continue;
        const hx = other.x - headX;
        const hy = other.y - headY;
        const hd = Math.hypot(hx, hy);
        if (hd < 230 && hd > 0.1) {
          const ahead = (hx * dirX + hy * dirY) / hd;
          const weight = Math.pow(1 - hd / 230, 2) * (ahead > -0.15 ? 2.4 : 1.15);
          avoidX += (headX - other.x) / hd * weight;
          avoidY += (headY - other.y) / hd * weight;
        }
        const segs = other.segments;
        for (let k = 3; k < segs.length; k += 2) {
          const seg = segs[k];
          const dx = headX - seg.x;
          const dy = headY - seg.y;
          const dd = Math.hypot(dx, dy);
          if (dd > 175 || dd < 0.1) continue;
          const ahead = (seg.x - headX) * dirX + (seg.y - headY) * dirY;
          const weight = Math.pow(1 - dd / 175, 2) * (ahead > 0 ? 3.4 : 1.1);
          avoidX += (dx / dd) * weight;
          avoidY += (dy / dd) * weight;
        }
      }

      vx += avoidX * 1.55;
      vy += avoidY * 1.55;

      const nearestSnake = this._nearestThreat(snake);
      if (nearestSnake && nearestSnake.d < 95) {
        vx += nearestSnake.nx * 2.2;
        vy += nearestSnake.ny * 2.2;
      }

      if (vx * vx + vy * vy < 0.01) {
        vx = Math.cos(snake.angle + 0.8);
        vy = Math.sin(snake.angle + 0.8);
      }
      return { angle: Math.atan2(vy, vx), avoid: Math.hypot(avoidX, avoidY) };
    }

    _nearestThreat(snake) {
      let best = null;
      for (let i = 0; i < this.snakes.length; i += 1) {
        const other = this.snakes[i];
        if (!other.alive || other === snake) continue;
        const dx = snake.x - other.x;
        const dy = snake.y - other.y;
        const d = Math.hypot(dx, dy);
        if (d < 130 && (!best || d < best.d)) {
          best = { d, nx: dx / (d || 1), ny: dy / (d || 1) };
        }
        if (other.segments.length > 5) {
          const headSeg = other.segments[4];
          const ddx = snake.x - headSeg.x;
          const ddy = snake.y - headSeg.y;
          const dd = Math.hypot(ddx, ddy);
          if (dd < 120 && (!best || dd < best.d)) {
            best = { d: dd, nx: ddx / (dd || 1), ny: ddy / (dd || 1) };
          }
        }
      }
      return best;
    }

    _computeSegments(snake) {
      const count = clamp(Math.round(12 + snake.length * 0.58), 18, 108);
      const bodyR = 14.3 + Math.min(6.4, Math.max(0, (snake.length - 30) / 92));
      snake.bodyR = bodyR;
      snake.headR = bodyR * 1.3;
      const path = snake.path;
      const segs = [];
      if (!path.length) {
        path.push({ x: snake.x, y: snake.y });
      }
      const first = path[0];
      segs.push({ x: first.x, y: first.y, r: bodyR, angle: snake.angle });
      let targetDist = SEG_SPACING;
      let walked = 0;
      let index = 0;
      let guard = 0;
      while (segs.length < count && index < path.length - 1 && guard < 900) {
        guard += 1;
        const a = path[index];
        const b = path[index + 1];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const segmentLength = Math.hypot(dx, dy);
        if (segmentLength <= 0.0001) {
          index += 1;
          continue;
        }
        if (walked + segmentLength >= targetDist) {
          const t = (targetDist - walked) / segmentLength;
          const px = a.x + dx * t;
          const py = a.y + dy * t;
          segs.push({
            x: px,
            y: py,
            r: bodyR,
            angle: Math.atan2(-dy, -dx),
          });
          targetDist += SEG_SPACING;
        } else {
          walked += segmentLength;
          index += 1;
        }
      }
      while (segs.length < count && segs.length > 0) {
        const last = segs[segs.length - 1];
        const backAngle = last.angle + Math.PI;
        segs.push({
          x: last.x + Math.cos(backAngle) * SEG_SPACING,
          y: last.y + Math.sin(backAngle) * SEG_SPACING,
          r: bodyR,
          angle: last.angle,
        });
      }
      snake.segments = segs;
      snake.segCount = segs.length;
    }

    /* ---------- 食物 / 掉落 ---------- */
    _ensureFood() {
      if (this.foods.length < FOOD_TARGET) {
        const deficit = Math.min(4, FOOD_TARGET - this.foods.length);
        for (let i = 0; i < deficit; i += 1) this.foods.push(this._makeFood());
      }
      if (this.drops.length > 220) {
        this.drops.splice(0, this.drops.length - 220);
      }
      this.bigDrops = this.drops
        .filter((drop) => !drop.dead)
        .sort((a, b) => b.value - a.value)
        .slice(0, 16);
    }

    _updateFood(dt) {
      const alive = this.snakes.filter((snake) => snake.alive);
      for (let i = 0; i < this.foods.length; i += 1) {
        const food = this.foods[i];
        if (food.dead) continue;
        food.phase += dt * 2.1;
        food.rot += food.spin * dt;
        let nearest = null;
        let nearestD = Infinity;
        for (let j = 0; j < alive.length; j += 1) {
          const snake = alive[j];
          const d = Math.hypot(food.x - snake.x, food.y - snake.y);
          if (d < 104 && d < nearestD) {
            nearestD = d;
            nearest = snake;
          }
        }
        if (nearest) {
          const dx = nearest.x - food.x;
          const dy = nearest.y - food.y;
          const d = Math.hypot(dx, dy) || 1;
          const pull = 55 + (1 - clamp(d / 104, 0, 1)) * 245;
          food.x += (dx / d) * pull * dt;
          food.y += (dy / d) * pull * dt;
          if (d < nearest.headR + food.r * 0.65) {
            this._eatFood(nearest, food);
          }
        }
      }
      this.foods = this.foods.filter((food) => !food.dead);
    }

    _eatFood(snake, food) {
      if (food.dead) return;
      food.dead = true;
      const gain = food.value;
      snake.length = Math.min(1800, snake.length + gain);
      const color = food.type === "petal" ? "#FFB7CC" : food.type === "pearl" ? "#BFFFF6" : "#FFB23D";
      this._emitFoodBurst(food.x, food.y, color, food.type === "petal" ? 4 : 3);
      if (snake.isPlayer) {
        this.score += Math.round(gain * 12);
        this.audio.eat(gain);
        this._floatText(food.x, food.y, `+${Math.round(gain * 10)}`, color);
        if (gain > 3.4) this._toast("🍊 好甜的一口！长度 +" + Math.round(gain));
      }
    }

    _updateDrops(dt) {
      const alive = this.snakes.filter((snake) => snake.alive);
      for (let i = 0; i < this.drops.length; i += 1) {
        const drop = this.drops[i];
        if (drop.dead) continue;
        drop.phase += dt * 2.6;
        drop.rot += drop.spin * dt;
        drop.life -= dt;
        drop.vx *= Math.pow(0.1, dt);
        drop.vy *= Math.pow(0.1, dt);
        drop.x += drop.vx * dt;
        drop.y += drop.vy * dt;
        if (drop.life <= 0) {
          drop.dead = true;
          continue;
        }
        let nearest = null;
        let nearestD = Infinity;
        for (let j = 0; j < alive.length; j += 1) {
          const snake = alive[j];
          const d = Math.hypot(drop.x - snake.x, drop.y - snake.y);
          if (d < 78 && d < nearestD) {
            nearestD = d;
            nearest = snake;
          }
        }
        if (nearest) {
          const dx = nearest.x - drop.x;
          const dy = nearest.y - drop.y;
          const d = Math.hypot(dx, dy) || 1;
          drop.x += (dx / d) * 160 * dt;
          drop.y += (dy / d) * 160 * dt;
          if (d < nearest.headR + drop.r * 0.7) {
            drop.dead = true;
            nearest.length = Math.min(1800, nearest.length + drop.value);
            this._emitFoodBurst(drop.x, drop.y, "#FFD35E", 7);
            if (nearest.isPlayer) {
              this.score += Math.round(drop.value * 18);
              this.audio.eat(drop.value + 4);
              this._floatText(drop.x, drop.y, `+${Math.round(drop.value * 12)}`, "#FFE177");
              if (drop.value > 8) this._toast("💫 抢到一大串高亮能量球！长度 +" + Math.round(drop.value));
            }
          }
        }
      }
      this.drops = this.drops.filter((drop) => !drop.dead);
    }

    _spawnDropsFromSnake(snake) {
      const segs = snake.segments.length ? snake.segments : [{ x: snake.x, y: snake.y }];
      const step = Math.max(1, Math.ceil(segs.length / 34));
      const positions = [];
      for (let i = 0; i < segs.length; i += step) positions.push(segs[i]);
      const count = Math.max(1, positions.length);
      const totalValue = clamp(snake.length * 0.92, 12, 180);
      let value = totalValue / count;
      for (let i = 0; i < count; i += 1) {
        const p = positions[i];
        const size = clamp(7.5 + (value / 9) * 3 + Math.random() * 2, 8, 16.5);
        this.drops.push(
          this._makeDrop(
            p.x + rand(-4, 4),
            p.y + rand(-4, 4),
            Math.max(2.4, value * rand(0.82, 1.14)),
            size,
            i
          )
        );
      }
      this.bigDrops = this.drops.filter((drop) => !drop.dead).sort((a, b) => b.value - a.value).slice(0, 16);
    }

    /* ---------- 碰撞与淘汰 ---------- */
    _checkCollisions() {
      const alive = this.snakes.filter((snake) => snake.alive);
      const deaths = [];

      for (let i = 0; i < alive.length; i += 1) {
        const snake = alive[i];
        const radius = Math.hypot(snake.x, snake.y);
        if (radius > WORLD_RADIUS - snake.headR * 0.16) {
          deaths.push({ victim: snake, killer: null, reason: "boundary" });
          continue;
        }
        let hit = null;
        for (let j = 0; j < alive.length && !hit; j += 1) {
          const other = alive[j];
          if (other === snake || !other.alive) continue;
          const segs = other.segments;
          const headR = snake.headR * 0.68;
          for (let k = 2; k < segs.length; k += 1) {
            const seg = segs[k];
            const rr = headR + seg.r * 0.72;
            if (dist2(snake.x, snake.y, seg.x, seg.y) < rr * rr) {
              hit = other;
              break;
            }
          }
          const headRR = headR + other.headR * 0.68;
          if (!hit && dist2(snake.x, snake.y, other.x, other.y) < headRR * headRR) {
            hit = other;
          }
        }
        if (hit) deaths.push({ victim: snake, killer: hit, reason: "body" });
      }

      for (let i = 0; i < deaths.length; i += 1) {
        const item = deaths[i];
        if (!item.victim.alive) continue;
        if (item.victim.isPlayer && item.victim.invulnT > 0 && item.reason === "body") continue;
        this._killSnake(item.victim, item.killer, item.reason);
      }
    }

    _killSnake(snake, killer, reason) {
      if (!snake.alive) return;
      snake.alive = false;
      snake.boost = false;
      snake.deathAt = this.simTime;
      this._spawnDropsFromSnake(snake);
      this._emitDeathBurst(snake);
      if (killer && killer !== snake && killer.alive) {
        killer.kills += 1;
        if (killer.isPlayer) {
          this.score += 320 + Math.round(snake.length * 3);
          this.audio.kill();
          this._feed(`🍊 你撞晕了「${snake.name}」！+${320 + Math.round(snake.length * 3)} 分`, "kill is-me");
          this._toast(`💥 淘汰「${snake.name}」！整条身体化作高亮能量球`, "gold");
        }
      }
      if (snake.isPlayer) {
        this._onPlayerDeath(reason);
        return;
      }
      snake.respawnAt = this.simTime + rand(2.4, 5.2);
      if (this.phase === "running" && this.simTime - (this.lastAIFeed || 0) > 5.5) {
        this.lastAIFeed = this.simTime;
        const text =
          reason === "boundary"
            ? `🌊 ${snake.name} 冲出了霓虹边界，化作了一串能量球`
            : killer
              ? `💥 ${killer.name} 把 ${snake.name} 挤成了能量球串`
              : `💥 ${snake.name} 被淘汰，能量球散落游池`;
        this._feed(text, "");
      }
    }

    _onPlayerDeath(reason) {
      this.mouseBoost = false;
      this.keyBoost = false;
      this.touchBoost = false;
      this.deathTimer = 0.8;
      this.deathReason = reason;
      this.phase = "dead";
      this.ui.shell.dataset.phase = "dead";
      this.root.dataset.phase = "dead";
      this.camera.shake = 2.4;
      this._clearInputs();
      this.audio.death();
      this._feed(reason === "boundary" ? "🌊 你冲出了霓虹边界，被抬去休息啦" : "💥 你撞上了其他水豚，暂时出局", "");
      if (this.root) this.root.classList.remove("is-boosting");
    }

    _updateRespawns() {
      if (this.phase !== "menu" && this.phase !== "running") return;
      for (let i = 0; i < this.snakes.length; i += 1) {
        const snake = this.snakes[i];
        if (snake.isPlayer || snake.alive || !snake.respawnAt) continue;
        if (this.simTime < snake.respawnAt) continue;
        const spawn = this._randomSpawn(this.phase === "running" ? 620 : 350);
        snake.x = spawn.x;
        snake.y = spawn.y;
        snake.angle = Math.random() * TAU;
        snake.targetAngle = snake.angle;
        snake.length = rand(27, 38);
        snake.alive = true;
        snake.boost = false;
        snake.kills = 0;
        snake.invulnT = 1.1;
        snake.respawnAt = 0;
        snake.blinkTimer = rand(1, 4);
        snake.ai.think = 0;
        snake.ai.boostCooldown = rand(1, 4);
        snake.ai.target = null;
        snake.ai.wanderPoint = null;
        snake.skin = SKINS[Math.floor(Math.random() * SKINS.length)];
        this._buildInitialPath(snake);
        this._computeSegments(snake);
        this._emitSpawnBurst(snake.x, snake.y);
      }
    }

    /* ---------- 胜场 ---------- */
    _updateWin(dt) {
      if (this.phase !== "running" || !this.player || !this.player.alive || this.winAwarded) return;
      const sorted = this._sortedAlive();
      const rank = sorted.indexOf(this.player) + 1;
      if (rank === 1) this.rankOneHold += dt;
      else this.rankOneHold = 0;

      const holdWin = rank === 1 && this.rankOneHold >= WIN_HOLD_SECONDS;
      const lengthWin = this.player.length >= WIN_LENGTH;
      const killWin = this.player.kills >= 3 && rank > 0 && rank <= 2;
      if (holdWin || lengthWin || killWin) {
        let reason = "你守住了榜首整整 8 秒，整池水豚都为你欢呼。";
        if (lengthWin) reason = "你的长度突破 600，化作霓虹游池里最长的水豚传奇。";
        else if (killWin) reason = "你淘汰了 3 名 AI 并冲进前 2 名，强势称霸霓虹游池。";
        this._awardWin(reason, lengthWin ? "length" : killWin ? "kills" : "hold");
      }
    }

    _awardWin(reason, kind) {
      if (this.winAwarded) return;
      this.winAwarded = true;
      const previousWins = this.wins;
      this.wins += 1;
      saveValue(STORAGE_WINS, this.wins);
      const newUnlocks = SKINS.filter((skin) => skin.unlock > previousWins && skin.unlock <= this.wins);
      this.phase = "won";
      this.ui.shell.dataset.phase = "won";
      this.root.dataset.phase = "won";
      this.maxLength = Math.max(this.maxLength, this.player.length);
      this._clearInputs();
      this.rankOneHold = WIN_HOLD_SECONDS;
      this.camera.shake = 4;
      this.audio.win();
      if (newUnlocks.length) {
        this._later(() => this.audio.unlock(), 430);
      }
      this._syncWinsUI();
      this._renderSkinCards();

      const ui = this.ui;
      const reasonEl = this.root.querySelector("[data-win-reason]");
      if (reasonEl) reasonEl.textContent = reason;
      this.root.querySelector("[data-win-length]").textContent = Math.round(this.player.length);
      this.root.querySelector("[data-win-kills]").textContent = this.player.kills;
      this.root.querySelector("[data-win-wins]").textContent = this.wins;
      const unlockEl = this.root.querySelector("[data-new-unlock]");
      if (unlockEl) {
        if (newUnlocks.length) {
          unlockEl.innerHTML = `🎉 新皮肤解锁：${newUnlocks
            .map((skin) => `${skin.icon} <b>${escapeHtml(skin.name)}</b>`)
            .join("、")}！可在皮肤抽屉中切换。`;
        } else {
          unlockEl.textContent = "";
        }
      }
      ui.overlays.win.hidden = false;
      this._emitWinBurst();
      this._feed("🏅 你称霸了霓虹游池！胜场 +1", "kill is-me");
      this._toast("🏅 称霸霓虹游池！胜场 +1，新皮肤进度已保存", "gold");
      this._updateHUD(true);
    }

    _continueEndless() {
      if (!this.winAwarded) return;
      this._hideOverlays();
      this.phase = "running";
      this.ui.shell.dataset.phase = "running";
      this.root.dataset.phase = "running";
      this.accumulator = 0;
      this.player.invulnT = Math.max(this.player.invulnT, 1.2);
      this._toast("🚀 无尽冲分开启！继续守住霓虹游池之王的宝座");
      this.audio.ensure();
    }

    _finishRun(win) {
      if (this.phase === "gameover") return;
      this.phase = "gameover";
      this.ui.shell.dataset.phase = "gameover";
      this.root.dataset.phase = "gameover";
      this.player && (this.player.alive = false);
      this._hideOverlays();
      this._clearInputs();
      this._reportScore();
      this._showGameOver(win);
      this.audio.ensure();
    }

    _showGameOver(fromWin) {
      if (!this.root) return;
      if (this.phase !== "dead" && this.phase !== "gameover" && this.phase !== "won") return;
      if (!this.reported) this._reportScore();
      this.phase = "gameover";
      this.ui.shell.dataset.phase = "gameover";
      this.root.dataset.phase = "gameover";
      const title = this.root.querySelector("[data-result-title]");
      const sub = this.root.querySelector("[data-result-sub]");
      const kicker = this.root.querySelector("[data-result-kicker]");
      if (fromWin || this.winAwarded) {
        if (kicker) kicker.textContent = "ONSEN CHAMPION · RUN COMPLETE";
        if (title) title.textContent = "🏅 称霸霓虹游池 · 本局收官";
        if (sub) sub.textContent = "胜场已经收入囊中，金色的水花会记住你的名字。";
      } else {
        if (kicker) kicker.textContent = "ONSEN RUN COMPLETE";
        if (title) title.textContent = this.deathReason === "boundary" ? "🌊 冲出了霓虹边界..." : "🫧 被挤出了游池...";
        if (sub) sub.textContent = "没关系，噜噜裁判说：抢一串能量球就能卷土重来。";
      }
      this.root.querySelector("[data-result-score]").textContent = Math.max(0, Math.round(this.score));
      this.root.querySelector("[data-result-length]").textContent = Math.round(this.maxLength || (this.player ? this.player.length : 0));
      this.root.querySelector("[data-result-kills]").textContent = this.player ? this.player.kills : 0;
      this.root.querySelector("[data-result-wins]").textContent = this.wins;
      const foot = this.root.querySelector("[data-result-foot]");
      if (foot) {
        foot.textContent = this.winAwarded
          ? `已记录本局成绩 · 累计胜场 ${this.wins} · 下一套皮肤按胜场自动解锁`
          : `已记录本局成绩 · 累计胜场 ${this.wins} · 再赢一局就能解锁更多限定皮肤`;
      }
      this.ui.overlays.gameover.hidden = false;
      this._syncWinsUI();
    }

    _reportScore() {
      if (this.reported) return;
      this.reported = true;
      const payload = {
        wins: this.wins,
        kills: this.player ? this.player.kills : 0,
        max_length: Math.round(this.maxLength || (this.player ? this.player.length : 0)),
      };
      const score = Math.max(0, Math.round(this.score));
      try {
        if (this.hostApi && typeof this.hostApi.reportScore === "function") {
          this.hostApi.reportScore("slither", score, payload);
        }
      } catch (_err) {
        /* 宿主上报失败不影响游戏 */
      }
    }

    _settleAndMenu() {
      if (this.phase === "running" || this.phase === "paused" || this.phase === "dead") {
        this._reportScore();
        this._toast("📊 本局成绩已记录，欢迎下次再来泡汤");
      }
      this._enterMenu();
    }

    _enterMenu() {
      this._hideOverlays();
      this._closeDrawer(true);
      this._clearInputs();
      this.phase = "menu";
      this.ui.shell.dataset.phase = "menu";
      this.root.dataset.phase = "menu";
      this.drawerOpen = false;
      this.pauseVisible = false;
      this._initMenuWorld();
      this._syncWinsUI();
      this._renderSkinCards();
      this._hideWinRibbon();
      this._renderBoard();
      this.accumulator = 0;
      if (this.ui.overlays.start) this.ui.overlays.start.hidden = false;
    }

    /* ---------- 暂停 / 皮肤抽屉 ---------- */
    _togglePause() {
      if (this.phase === "running") this.pause();
      else if (this.phase === "paused") this.resume();
    }

    _openDrawer() {
      if (this.drawerOpen || !this.root) return;
      this.drawerOpen = true;
      this.drawerWasRunning = this.phase === "running";
      if (this.drawerWasRunning) {
        this.phase = "paused";
        this.pauseVisible = false;
        this.ui.shell.dataset.phase = "paused";
        this.root.dataset.phase = "paused";
        this.ui.overlays.pause.hidden = true;
        this._clearInputs();
      }
      this.ui.drawer.hidden = false;
      this.ui.drawerWins.textContent = this.wins;
      this._renderSkinCards();
    }

    _closeDrawer(silent) {
      if (!this.drawerOpen) return;
      this.drawerOpen = false;
      this.ui.drawer.hidden = true;
      if (!silent && this.drawerWasRunning) {
        this.drawerWasRunning = false;
        this.phase = "running";
        this.pauseVisible = false;
        this.ui.shell.dataset.phase = "running";
        this.root.dataset.phase = "running";
        this.accumulator = 0;
        this.audio.ensure();
        return;
      }
      this.drawerWasRunning = false;
      if (!silent && this.phase === "paused" && this.pauseVisible) {
        this.ui.overlays.pause.hidden = false;
      }
    }

    _hideOverlays() {
      Object.keys(this.ui.overlays).forEach((key) => {
        const overlay = this.ui.overlays[key];
        if (overlay) overlay.hidden = true;
      });
    }

    /* ---------- 皮肤 UI ---------- */
    _renderSkinCards() {
      if (!this.root) return;
      this._renderSkinGrid(this.ui.startGrid);
      this._renderSkinGrid(this.ui.drawerGrid);
      this._syncWinsUI();
    }

    _renderSkinGrid(grid) {
      if (!grid) return;
      const selected = this.selectedSkinId;
      grid.innerHTML = SKINS.map((skin) => {
        const unlocked = this.wins >= skin.unlock;
        const active = unlocked && selected === skin.id;
        const need = Math.max(0, skin.unlock - this.wins);
        const state = unlocked ? (active ? "✓ 使用中" : "已解锁 · 点击选用") : `🔒 还差 ${need} 胜解锁`;
        return `
          <button class="cs-skin-card ${active ? "is-selected" : ""} ${unlocked ? "" : "is-locked"}"
            type="button" data-skin-id="${skin.id}" aria-pressed="${active ? "true" : "false"}"
            title="${escapeHtml(skin.name)} · ${escapeHtml(state)}">
            <canvas class="cs-skin-preview" width="240" height="124"></canvas>
            <span class="cs-skin-check">✓</span>
            ${unlocked ? "" : `<span class="cs-skin-lock">🔒 ${skin.unlock} 胜</span>`}
            <span class="cs-skin-name">${skin.icon} ${escapeHtml(skin.name)}</span>
            <span class="cs-skin-desc">${escapeHtml(skin.desc)}</span>
            <span class="cs-skin-state">${state}</span>
          </button>`;
      }).join("");
      const cards = grid.querySelectorAll("[data-skin-id]");
      cards.forEach((card) => {
        const skin = SKINS.find((item) => item.id === card.getAttribute("data-skin-id"));
        const canvas = card.querySelector("canvas");
        if (skin && canvas) this._drawSkinPreview(canvas, skin, this.wins >= skin.unlock);
      });
    }

    _drawSkinPreview(canvas, skin, unlocked) {
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);
      const bg = ctx.createLinearGradient(0, 0, w, h);
      bg.addColorStop(0, "#0B2730");
      bg.addColorStop(0.55, "#071820");
      bg.addColorStop(1, "#040E15");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      ctx.save();
      ctx.strokeStyle = "rgba(105,235,226,.12)";
      ctx.lineWidth = 1;
      const step = 25;
      for (let row = -1; row < 7; row += 1) {
        for (let col = -1; col < 12; col += 1) {
          const cx = col * step * 1.5 + (row % 2 ? step * 0.75 : 0);
          const cy = row * step * 0.86;
          ctx.beginPath();
          for (let k = 0; k < 6; k += 1) {
            const a = (k / 6) * TAU + Math.PI / 6;
            const px = cx + Math.cos(a) * step * 0.5;
            const py = cy + Math.sin(a) * step * 0.5;
            if (k === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.stroke();
        }
      }
      ctx.restore();

      const halo = ctx.createRadialGradient(w * 0.55, h * 0.56, 4, w * 0.55, h * 0.56, w * 0.52);
      halo.addColorStop(0, rgba(skin.glow || skin.accent, 0.24));
      halo.addColorStop(1, rgba(skin.glow || skin.accent, 0));
      ctx.fillStyle = halo;
      ctx.fillRect(0, 0, w, h);

      const p0 = { x: 18, y: h * 0.74 };
      const p1 = { x: 64, y: h * 0.94 };
      const p2 = { x: 154, y: h * 0.54 };
      const p3 = { x: w * 0.75, y: h * 0.4 };
      const sprites = this._glossSpritesFor(skin);
      const count = 14;
      for (let i = 0; i < count; i += 1) {
        const t = i / (count - 1);
        const mt = 1 - t;
        const x = mt * mt * mt * p0.x + 3 * mt * mt * t * p1.x + 3 * mt * t * t * p2.x + t * t * t * p3.x;
        const y = mt * mt * mt * p0.y + 3 * mt * mt * t * p1.y + 3 * mt * t * t * p2.y + t * t * t * p3.y;
        const dx = 3 * mt * mt * (p1.x - p0.x) + 6 * mt * t * (p2.x - p1.x) + 3 * t * t * (p3.x - p2.x);
        const dy = 3 * mt * mt * (p1.y - p0.y) + 6 * mt * t * (p2.y - p1.y) + 3 * t * t * (p3.y - p2.y);
        const angle = Math.atan2(dy, dx);
        const bodyR = 8.4 + Math.sin(t * Math.PI) * 4.6 + t * 1.8;
        const variant = skin.rainbow ? Math.floor(t * (sprites.length - 1)) : Math.floor(i / Math.max(1, skin.band || 2)) % sprites.length;
        const sprite = sprites[clamp(variant, 0, sprites.length - 1)];
        const size = (bodyR / 34) * 128;
        ctx.drawImage(sprite, x - size / 2, y - size / 2, size, size);
      }
      this._drawCapyHead(
        ctx,
        {
          x: p3.x,
          y: p3.y,
          angle: -0.5,
          targetAngle: -0.3,
          headR: 18,
          skin,
          blinkT: 0,
          boost: false,
          invulnT: 0,
          isPlayer: true,
          name: "",
        },
        this.visualTime,
        true
      );
      if (!unlocked) {
        const veil = ctx.createLinearGradient(0, 0, 0, h);
        veil.addColorStop(0, "rgba(2,8,12,.36)");
        veil.addColorStop(1, "rgba(2,8,12,.62)");
        ctx.fillStyle = veil;
        ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = "rgba(255,226,150,.92)";
        ctx.font = `800 13px ${FONT_STACK}`;
        ctx.textAlign = "right";
        ctx.fillText(`🔒 ${skin.unlock} 胜解锁`, w - 12, h - 13);
      }
    }

    _syncWinsUI() {
      if (!this.root) return;
      const wins = this.wins;
      this.root.querySelectorAll("[data-wins-count]").forEach((el) => {
        el.textContent = wins;
      });
      if (this.ui.drawerWins) this.ui.drawerWins.textContent = wins;
      if (this.ui.hudWins) this.ui.hudWins.textContent = wins;
      const next = SKINS.filter((skin) => skin.unlock > wins).sort((a, b) => a.unlock - b.unlock)[0];
      const nextEl = this.root.querySelector("[data-next-unlock]");
      if (nextEl) {
        nextEl.textContent = next ? `下一套皮肤：还差 ${next.unlock - wins} 胜` : "🎉 全部皮肤已解锁，霓虹游池传奇！";
      }
      if (this.ui.hudSkin) this.ui.hudSkin.textContent = this._selectedSkin().name;
    }

    _selectSkin(id) {
      const skin = SKINS.find((item) => item.id === id);
      if (!skin) return;
      if (this.wins < skin.unlock) {
        this._toast(`🔒 「${skin.name}」还需要 ${skin.unlock - this.wins} 胜解锁`, "gold");
        return;
      }
      this.selectedSkinId = skin.id;
      saveValue(STORAGE_SKIN, skin.id);
      this._renderSkinCards();
      if (this.player) this.player.skin = skin;
      this._toast(`🎨 已换上「${skin.name}」`);
    }

    /* ---------- 音效开关 ---------- */
    _toggleMute() {
      const muted = !this.audio.muted;
      this.audio.setMuted(muted);
      saveValue(STORAGE_MUTED, muted ? 1 : 0);
      this._syncMuteButton();
      if (!muted) {
        this.audio.ensure();
        this.audio.eat(2);
      }
      this._toast(muted ? "🔇 已静音，汤池安静下来了" : "🔊 已开启柔和音效");
    }

    _syncMuteButton() {
      if (!this.root) return;
      const btn = this.root.querySelector('[data-action="mute"]');
      if (!btn) return;
      btn.textContent = this.audio.muted ? "🔇 静音" : "🔊 音效";
      btn.classList.toggle("is-on", !this.audio.muted);
      btn.setAttribute("aria-pressed", String(!this.audio.muted));
    }

    /* ---------- 粒子 ---------- */
    _addParticle(particle) {
      if (this.particles.length > 520) this.particles.shift();
      this.particles.push(particle);
    }

    _emitFoodBurst(x, y, color, count) {
      for (let i = 0; i < count; i += 1) {
        const a = Math.random() * TAU;
        const speed = rand(22, 92);
        this._addParticle({
          type: "spark",
          x,
          y,
          vx: Math.cos(a) * speed,
          vy: Math.sin(a) * speed,
          life: rand(0.3, 0.7),
          maxLife: 0.7,
          size: rand(2, 4.6),
          color,
          rot: 0,
          spin: rand(-4, 4),
        });
      }
    }

    _emitDeathBurst(snake) {
      const x = snake.x;
      const y = snake.y;
      for (let i = 0; i < 38; i += 1) {
        const a = Math.random() * TAU;
        const speed = rand(40, 230);
        const hue = Math.random();
        this._addParticle({
          type: hue > 0.4 ? "orange" : "spark",
          x,
          y,
          vx: Math.cos(a) * speed,
          vy: Math.sin(a) * speed,
          life: rand(0.5, 1.2),
          maxLife: 1.2,
          size: rand(3, 8),
          color: hue > 0.4 ? "#FFC044" : "#FFF3C2",
          rot: Math.random() * TAU,
          spin: rand(-7, 7),
        });
      }
      for (let i = 0; i < 10; i += 1) {
        this._addParticle({
          type: "bubble",
          x: x + rand(-20, 20),
          y: y + rand(-20, 20),
          vx: rand(-30, 30),
          vy: rand(-55, -18),
          life: rand(0.6, 1.2),
          maxLife: 1.2,
          size: rand(3, 7),
          color: "rgba(255,255,255,.7)",
          rot: 0,
          spin: 0,
        });
      }
    }

    _emitSpawnBurst(x, y) {
      for (let i = 0; i < 14; i += 1) {
        const a = Math.random() * TAU;
        this._addParticle({
          type: "bubble",
          x,
          y,
          vx: Math.cos(a) * rand(20, 80),
          vy: Math.sin(a) * rand(20, 80) - 20,
          life: rand(0.35, 0.8),
          maxLife: 0.8,
          size: rand(2.5, 5.5),
          color: "rgba(255,255,255,.72)",
          rot: 0,
          spin: 0,
        });
      }
    }

    _emitWinBurst() {
      if (!this.player) return;
      const colors = ["#FFD95B", "#FF9A48", "#FFF1A8", "#FFC4D7", "#B9F3E8", "#D8C5FF"];
      for (let i = 0; i < 90; i += 1) {
        const a = -Math.PI / 2 + rand(-1.7, 1.7);
        const speed = rand(80, 380);
        this._addParticle({
          type: i % 3 === 0 ? "confetti" : "spark",
          x: this.player.x + rand(-20, 20),
          y: this.player.y + rand(-20, 20),
          vx: Math.cos(a) * speed,
          vy: Math.sin(a) * speed,
          life: rand(0.8, 1.8),
          maxLife: 1.8,
          size: rand(2.5, 6),
          color: colors[i % colors.length],
          rot: Math.random() * TAU,
          spin: rand(-8, 8),
        });
      }
    }

    _floatText(x, y, text, color) {
      this._addParticle({
        type: "text",
        x,
        y,
        vx: rand(-8, 8),
        vy: -34,
        life: 0.85,
        maxLife: 0.85,
        size: 13,
        color,
        text,
        rot: 0,
        spin: 0,
      });
    }

    _emitTrail(snake, dt, boosting) {
      const skin = snake.skin;
      const trailKind = skin.trail;
      const interval = boosting ? 0.05 : trailKind === "petal" ? 0.16 : 0.13;
      snake.trailTimer -= dt;
      if (snake.trailTimer > 0) return;
      snake.trailTimer = interval;
      const tail = snake.segments[Math.max(1, snake.segments.length - 1)] || { x: snake.x, y: snake.y };
      const base = {
        x: tail.x + rand(-4, 4),
        y: tail.y + rand(-4, 4),
        life: rand(0.45, 0.95),
        maxLife: 0.95,
        size: rand(2.2, 5.2),
        rot: Math.random() * TAU,
        spin: rand(-3, 3),
      };
      switch (trailKind) {
        case "petal":
          this._addParticle(
            Object.assign(base, {
              type: "petal",
              vx: rand(-26, 26) - Math.cos(snake.angle) * 20,
              vy: rand(-20, 18) - Math.sin(snake.angle) * 12,
              color: Math.random() > 0.5 ? "#FFC5D7" : "#FFF0F5",
              size: rand(3, 6.4),
              life: rand(0.8, 1.5),
              maxLife: 1.5,
            })
          );
          break;
        case "rainbow": {
          const hue = (this.visualTime * 110 + Math.random() * 160) % 360;
          this._addParticle(
            Object.assign(base, {
              type: "star",
              vx: rand(-18, 18),
              vy: rand(-32, 12),
              color: `hsl(${hue}, 96%, 72%)`,
              size: rand(2.6, 5.4),
              life: rand(0.6, 1.2),
              maxLife: 1.2,
            })
          );
          break;
        }
        case "neon":
          this._addParticle(
            Object.assign(base, {
              type: "bubble",
              vx: rand(-16, 16),
              vy: rand(-28, 8),
              color: skin.accent,
              size: rand(2.6, 6),
              life: rand(0.5, 1),
              maxLife: 1,
            })
          );
          break;
        case "stardust":
          this._addParticle(
            Object.assign(base, {
              type: "star",
              vx: rand(-16, 16),
              vy: rand(-26, 16),
              color: Math.random() > 0.4 ? skin.cream : "#FFFFFF",
              size: rand(2, 4.8),
            })
          );
          break;
        case "gold":
          this._addParticle(
            Object.assign(base, {
              type: Math.random() > 0.45 ? "star" : "spark",
              vx: rand(-18, 18),
              vy: rand(-30, 10),
              color: Math.random() > 0.35 ? "#FFE27A" : "#FFF6D0",
              size: rand(2, 4.6),
            })
          );
          break;
        case "ember":
          this._addParticle(
            Object.assign(base, {
              type: "spark",
              vx: rand(-22, 22) - Math.cos(snake.angle) * 10,
              vy: rand(-30, 16) - Math.sin(snake.angle) * 8,
              color: Math.random() > 0.4 ? skin.accent : skin.cream,
              size: rand(1.8, 4.2),
            })
          );
          break;
        default:
          this._addParticle(
            Object.assign(base, {
              type: "bubble",
              vx: rand(-12, 12),
              vy: rand(-26, -8),
              color: boosting ? rgba(skin.accent, 0.82) : "rgba(230,255,250,.66)",
              size: boosting ? rand(2.5, 5.5) : rand(1.8, 4),
            })
          );
          break;
      }
      if (boosting) {
        this._addParticle({
          type: "star",
          x: tail.x + rand(-8, 8),
          y: tail.y + rand(-8, 8),
          vx: Math.cos(snake.angle + Math.PI) * rand(24, 86) + rand(-30, 30),
          vy: Math.sin(snake.angle + Math.PI) * rand(24, 86) + rand(-30, 30),
          life: rand(0.4, 0.85),
          maxLife: 0.85,
          size: rand(1.6, 4.2),
          color: Math.random() > 0.5 ? skin.accent : skin.cream,
          rot: Math.random() * TAU,
          spin: rand(-5, 5),
        });
      }
    }

    _updateParticles(dt) {
      for (let i = this.particles.length - 1; i >= 0; i -= 1) {
        const p = this.particles[i];
        p.life -= dt;
        if (p.life <= 0) {
          this.particles.splice(i, 1);
          continue;
        }
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.rot += p.spin * dt;
        if (p.type === "bubble") p.vy -= 14 * dt;
        if (p.type === "petal") {
          p.vx += Math.sin(this.visualTime * 2 + p.y * 0.01) * 8 * dt;
          p.vy += 6 * dt;
        }
        if (p.type === "confetti") p.vy += 55 * dt;
        p.vx *= Math.pow(0.55, dt);
      }
    }

    /* ---------- 镜头 ---------- */
    _baseZoom() {
      const byWidth = this.width / 1040;
      const byHeight = this.height / 720;
      return clamp(Math.min(byWidth, byHeight) * 1.18, 0.58, 1.08);
    }

    _updateCamera(dt, snap) {
      const base = this._baseZoom();
      let targetX = this.camera.x;
      let targetY = this.camera.y;
      let targetZoom = base;
      if (this.phase === "menu" || !this.player) {
        targetX = Math.cos(this.visualTime * 0.13) * 280;
        targetY = Math.sin(this.visualTime * 0.1) * 210;
        targetZoom = base * 0.86;
      } else {
        targetX = this.player.x + Math.cos(this.player.angle) * 70;
        targetY = this.player.y + Math.sin(this.player.angle) * 70;
        const growth = clamp((this.player.length - 34) / 566, 0, 1);
        targetZoom = base * (1 - growth * 0.16);
      }
      if (snap) {
        this.camera.x = targetX;
        this.camera.y = targetY;
        this.camera.zoom = targetZoom;
        this.camera.shake = 0;
      } else {
        const k = 1 - Math.pow(0.0008, dt);
        this.camera.x = lerp(this.camera.x, targetX, k);
        this.camera.y = lerp(this.camera.y, targetY, k);
        this.camera.zoom = lerp(this.camera.zoom, targetZoom, 1 - Math.pow(0.01, dt));
      }
      this.camera.targetZoom = targetZoom;
      this.camera.shake = Math.max(0, this.camera.shake - dt * 16);
      if (this.player && this.player.alive) {
        const edge = WORLD_RADIUS - Math.hypot(this.player.x, this.player.y);
        this.root.classList.toggle("is-danger", edge < 190);
      } else {
        this.root.classList.remove("is-danger");
      }
    }

    /* ---------- 渲染 ---------- */
    _render() {
      const ctx = this.ctx;
      if (!ctx) return;
      const w = this.width;
      const h = this.height;
      const cam = this.camera;
      const zoom = Math.max(0.25, cam.zoom);
      const dpr = this.dpr;
      this.animFrameNo += 1;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);

      const bg = ctx.createLinearGradient(0, 0, 0, h);
      bg.addColorStop(0, this.theme.abyss);
      bg.addColorStop(0.55, this.theme.waterDeep);
      bg.addColorStop(1, "#081b1f");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      const shakeX = this.motionPreference?.matches ? 0 : Math.sin(this.visualTime * 32) * cam.shake;
      ctx.save();
      ctx.translate(w / 2 + shakeX, h / 2);
      ctx.scale(zoom, zoom);
      ctx.translate(-cam.x, -cam.y);

      const halfW = w / (2 * zoom);
      const halfH = h / (2 * zoom);
      const view = {
        minX: cam.x - halfW - 120,
        maxX: cam.x + halfW + 120,
        minY: cam.y - halfH - 120,
        maxY: cam.y + halfH + 120,
      };
      this._drawPool(ctx, view);
      this._drawFood(ctx, view);
      this._drawDrops(ctx, view);
      this._drawSnakes(ctx, view);
      this._drawParticles(ctx, view);
      this._drawFence(ctx, view);
      ctx.restore();

      this._drawScreenFX(ctx, w, h);
    }

    _drawPool(ctx, view) {
      const radius = WORLD_RADIUS;
      const time = this.visualTime;
      const zoom = Math.max(0.4, this.camera.zoom);
      ctx.save();
      ctx.beginPath();
      ctx.arc(0, 0, radius, 0, TAU);
      ctx.clip();

      const g = ctx.createRadialGradient(-radius * 0.18, -radius * 0.24, radius * 0.06, 0, 0, radius);
      g.addColorStop(0, this.theme.waterTop);
      g.addColorStop(0.44, this.theme.waterMid);
      g.addColorStop(0.84, this.theme.waterDeep);
      g.addColorStop(1, this.theme.abyss);
      ctx.fillStyle = g;
      ctx.fillRect(-radius, -radius, radius * 2, radius * 2);

      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      const auroraA = ctx.createRadialGradient(-radius * 0.24, -radius * 0.2, 8, -radius * 0.24, -radius * 0.2, radius * 0.72);
      auroraA.addColorStop(0, rgba(this.theme.lantern, 0.12));
      auroraA.addColorStop(0.5, rgba(this.theme.lantern, 0.035));
      auroraA.addColorStop(1, rgba(this.theme.lantern, 0));
      ctx.fillStyle = auroraA;
      ctx.fillRect(-radius, -radius, radius * 2, radius * 2);
      const auroraB = ctx.createRadialGradient(radius * 0.34, radius * 0.18, 8, radius * 0.34, radius * 0.18, radius * 0.62);
      auroraB.addColorStop(0, rgba("#FF7FD0", 0.075));
      auroraB.addColorStop(1, rgba("#FF7FD0", 0));
      ctx.fillStyle = auroraB;
      ctx.fillRect(-radius, -radius, radius * 2, radius * 2);
      ctx.restore();

      const hex = 62;
      const hStep = hex * Math.sqrt(3);
      const wStep = hex * 1.5;
      const minX = Math.max(-radius, view.minX);
      const maxX = Math.min(radius, view.maxX);
      const minY = Math.max(-radius, view.minY);
      const maxY = Math.min(radius, view.maxY);
      const startRow = Math.floor(minY / hStep) - 1;
      const endRow = Math.ceil(maxY / hStep) + 1;
      const startCol = Math.floor(minX / wStep) - 1;
      const endCol = Math.ceil(maxX / wStep) + 1;
      ctx.lineWidth = 0.9 / zoom;
      for (let row = startRow; row <= endRow; row += 1) {
        const cy = row * hStep;
        const offset = row % 2 ? wStep / 2 : 0;
        for (let col = startCol; col <= endCol; col += 1) {
          const cx = col * wStep + offset;
          if (cx < minX - hex || cx > maxX + hex) continue;
          const hash = ((row * 73856093) ^ (col * 19349663)) >>> 0;
          ctx.beginPath();
          for (let i = 0; i < 6; i += 1) {
            const a = (i / 6) * TAU + Math.PI / 6;
            const px = cx + Math.cos(a) * hex;
            const py = cy + Math.sin(a) * hex;
            if (i === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.closePath();
          if (hash % 5 === 0) {
            ctx.fillStyle = rgba(this.theme.foam, 0.022);
            ctx.fill();
          }
          ctx.strokeStyle = hash % 17 === 0 ? rgba(this.theme.dot, 0.13) : this.theme.caustic;
          ctx.stroke();
          if (hash % 13 === 0) {
            ctx.save();
            ctx.globalCompositeOperation = "lighter";
            const pulse = 0.55 + Math.sin(time * 1.4 + (hash % 20)) * 0.35;
            ctx.globalAlpha = 0.16 * pulse;
            ctx.fillStyle = this.theme.dot;
            ctx.beginPath();
            ctx.arc(cx, cy, 7, 0, TAU);
            ctx.fill();
            ctx.globalAlpha = 0.36 * pulse;
            ctx.beginPath();
            ctx.arc(cx, cy, 1.7, 0, TAU);
            ctx.fill();
            ctx.restore();
          }
        }
      }

      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      const sweep = (time * 0.1) % 1;
      for (let i = 0; i < 3; i += 1) {
        const t = (sweep + i / 3) % 1;
        const rr = 120 + t * radius;
        ctx.globalAlpha = 0.16 * (1 - t) * (1 - t);
        ctx.strokeStyle = i === 0 ? this.theme.dot : rgba(this.theme.foam, 0.7);
        ctx.lineWidth = 34 / zoom;
        ctx.beginPath();
        ctx.arc(0, 0, rr, 0, TAU);
        ctx.stroke();
      }
      ctx.restore();

      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      ctx.globalAlpha = 0.12;
      ctx.strokeStyle = this.theme.foam;
      ctx.lineWidth = 2.5 / zoom;
      for (let i = 0; i < 6; i += 1) {
        const rr = 150 + i * 196 + Math.sin(time * 0.32 + i) * 24;
        ctx.beginPath();
        ctx.arc(0, 0, rr, 0, TAU);
        ctx.stroke();
      }
      ctx.restore();

      ctx.save();
      ctx.globalAlpha = 0.07;
      ctx.strokeStyle = this.theme.foam;
      ctx.lineWidth = 2.4 / zoom;
      for (let i = 0; i < 5; i += 1) {
        const phase = time * 0.2 + i * 1.3;
        ctx.beginPath();
        for (let x = -WORLD_RADIUS; x <= WORLD_RADIUS; x += 56) {
          const y = Math.sin(x * 0.006 + phase) * 92 + i * 336 - 470;
          if (x === -WORLD_RADIUS) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
      ctx.restore();

      for (let i = 0; i < this.decor.lily.length; i += 1) {
        const lily = this.decor.lily[i];
        if (lily.x < view.minX - 80 || lily.x > view.maxX + 80 || lily.y < view.minY - 80 || lily.y > view.maxY + 80) continue;
        this._drawLily(ctx, lily);
      }
      for (let i = 0; i < this.decor.petals.length; i += 1) {
        const petal = this.decor.petals[i];
        if (petal.x < view.minX || petal.x > view.maxX || petal.y < view.minY || petal.y > view.maxY) continue;
        const drift = Math.sin(time * petal.speed + petal.phase) * 18;
        ctx.save();
        ctx.translate(petal.x + drift, petal.y + Math.cos(time * petal.speed * 0.7 + petal.phase) * 12);
        ctx.rotate(time * 0.25 + petal.phase);
        ctx.globalAlpha = 0.24;
        ctx.fillStyle = petal.hue;
        ctx.beginPath();
        ctx.ellipse(0, 0, petal.size, petal.size * 0.45, 0, 0, TAU);
        ctx.fill();
        ctx.restore();
      }
      for (let i = 0; i < this.decor.bubbles.length; i += 1) {
        const b = this.decor.bubbles[i];
        if (b.x < view.minX || b.x > view.maxX || b.y < view.minY || b.y > view.maxY) continue;
        const yy = b.y - ((time * b.speed + b.phase * 30) % 70);
        ctx.globalAlpha = 0.18;
        ctx.strokeStyle = this.theme.foam;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(b.x + Math.sin(time + b.phase) * 4, yy, b.size, 0, TAU);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;

      const edge = ctx.createRadialGradient(0, 0, radius * 0.6, 0, 0, radius);
      edge.addColorStop(0, "rgba(0,0,0,0)");
      edge.addColorStop(0.82, "rgba(1,6,10,.24)");
      edge.addColorStop(1, "rgba(1,4,7,.68)");
      ctx.fillStyle = edge;
      ctx.fillRect(-radius, -radius, radius * 2, radius * 2);
      ctx.restore();
    }

    _drawLily(ctx, lily) {
      ctx.save();
      ctx.translate(lily.x, lily.y);
      ctx.rotate(lily.rot + Math.sin(this.visualTime * 0.2 + lily.phase) * 0.05);
      ctx.globalAlpha = 0.62;
      const leaf = ctx.createRadialGradient(-lily.size * 0.2, -lily.size * 0.2, 1, 0, 0, lily.size);
      leaf.addColorStop(0, lily.tint > 0.5 ? "#2F8E79" : "#2A7B78");
      leaf.addColorStop(0.72, lily.tint > 0.5 ? "#175B53" : "#154B52");
      leaf.addColorStop(1, "rgba(6,29,34,.7)");
      ctx.fillStyle = leaf;
      ctx.beginPath();
      ctx.ellipse(0, 0, lily.size, lily.size * 0.72, 0, 0.2, TAU - 0.2);
      ctx.lineTo(2, 2);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = "rgba(126,255,226,.28)";
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.globalAlpha = 0.26;
      ctx.strokeStyle = "#CFFFF1";
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(lily.size * 0.8, 0);
      ctx.moveTo(0, 0);
      ctx.lineTo(0, lily.size * 0.55);
      ctx.stroke();
      if (lily.flower) {
        ctx.globalAlpha = 0.82;
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        const bloom = ctx.createRadialGradient(0, 0, 1, 0, 0, lily.size * 0.8);
        bloom.addColorStop(0, "rgba(255,160,215,.28)");
        bloom.addColorStop(1, "rgba(255,160,215,0)");
        ctx.fillStyle = bloom;
        ctx.beginPath();
        ctx.arc(0, 0, lily.size * 0.8, 0, TAU);
        ctx.fill();
        ctx.restore();
        for (let i = 0; i < 5; i += 1) {
          ctx.save();
          ctx.rotate((i / 5) * TAU);
          ctx.fillStyle = i % 2 ? "#FFB7D8" : "#FFE6F3";
          ctx.beginPath();
          ctx.ellipse(0, -lily.size * 0.24, lily.size * 0.18, lily.size * 0.3, 0, 0, TAU);
          ctx.fill();
          ctx.restore();
        }
        ctx.fillStyle = "#FFE38A";
        ctx.beginPath();
        ctx.arc(0, 0, lily.size * 0.14, 0, TAU);
        ctx.fill();
      }
      ctx.restore();
    }

    _drawFence(ctx, view) {
      const R = WORLD_RADIUS;
      const time = this.visualTime;
      const visibleOuter = view.maxX > -R - 80 || view.minX < R + 80 || view.maxY > -R - 80 || view.minY < R + 80;
      if (!visibleOuter) return;
      ctx.save();
      ctx.beginPath();
      ctx.arc(0, 0, R + 64, 0, TAU);
      ctx.arc(0, 0, R, 0, TAU, true);
      const deckGrad = ctx.createRadialGradient(0, 0, R, 0, 0, R + 64);
      deckGrad.addColorStop(0, this.theme.deckLight);
      deckGrad.addColorStop(0.48, this.theme.deck);
      deckGrad.addColorStop(1, this.theme.fence);
      ctx.fillStyle = deckGrad;
      ctx.fill("evenodd");

      ctx.strokeStyle = rgba(this.theme.foam, 0.1);
      ctx.lineWidth = 1.1;
      for (let i = 0; i < 144; i += 1) {
        const a = (i / 144) * TAU;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * (R + 3), Math.sin(a) * (R + 3));
        ctx.lineTo(Math.cos(a) * (R + 64), Math.sin(a) * (R + 64));
        ctx.stroke();
      }
      ctx.strokeStyle = "rgba(0,0,0,.45)";
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(0, 0, R + 62, 0, TAU);
      ctx.stroke();

      for (let i = 0; i < this.decor.posts.length; i += 1) {
        const post = this.decor.posts[i];
        const x = post.x;
        const y = post.y;
        if (x < view.minX - 40 || x > view.maxX + 40 || y < view.minY - 40 || y > view.maxY + 40) continue;
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(post.angle);
        ctx.fillStyle = "rgba(3,12,16,.95)";
        ctx.beginPath();
        if (typeof ctx.roundRect === "function") ctx.roundRect(-5, -10, 10, 22, 5);
        else ctx.rect(-5, -10, 10, 22);
        ctx.fill();
        ctx.strokeStyle = rgba(this.theme.dot, 0.3);
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.fillStyle = post.big ? this.theme.lantern : rgba(this.theme.dot, 0.8);
        ctx.beginPath();
        ctx.arc(0, -10, post.big ? 3.4 : 2.2, 0, TAU);
        ctx.fill();
        if (post.lantern) {
          ctx.globalCompositeOperation = "lighter";
          const glow = ctx.createRadialGradient(0, -10, 2, 0, -10, 44);
          glow.addColorStop(0, rgba(this.theme.lantern, 0.5));
          glow.addColorStop(0.45, rgba(this.theme.lantern, 0.13));
          glow.addColorStop(1, rgba(this.theme.lantern, 0));
          ctx.fillStyle = glow;
          ctx.beginPath();
          ctx.arc(0, -10, 44, 0, TAU);
          ctx.fill();
          ctx.globalCompositeOperation = "source-over";
          ctx.fillStyle = "#FFF3CB";
          ctx.beginPath();
          ctx.arc(0, -10, 4.4, 0, TAU);
          ctx.fill();
        }
        ctx.restore();
      }

      const pulse = 0.55 + Math.sin(time * 2.1) * 0.22;
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      ctx.strokeStyle = rgba(this.theme.lantern, 0.14 * pulse);
      ctx.lineWidth = 22;
      ctx.beginPath();
      ctx.arc(0, 0, R + 2, 0, TAU);
      ctx.stroke();
      ctx.strokeStyle = rgba(this.theme.lantern, 0.82);
      ctx.lineWidth = 3.4;
      ctx.setLineDash([22, 15]);
      ctx.lineDashOffset = -time * 34;
      ctx.beginPath();
      ctx.arc(0, 0, R + 4, 0, TAU);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.strokeStyle = rgba(this.theme.foam, 0.6);
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(0, 0, R - 1, 0, TAU);
      ctx.stroke();
      ctx.restore();

      const label = "♨ 噜噜霓虹游池 · 越界即出局 ♨";
      const font = Math.max(11, 15 / this.camera.zoom);
      ctx.font = `800 ${font}px ${FONT_STACK}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      const tw = ctx.measureText(label).width;
      const bw = tw + font * 2.2;
      const bh = font * 1.9;
      ctx.fillStyle = "rgba(2,10,14,.72)";
      ctx.beginPath();
      if (typeof ctx.roundRect === "function") ctx.roundRect(-bw / 2, -R - 82 - bh / 2, bw, bh, 999);
      else ctx.rect(-bw / 2, -R - 82 - bh / 2, bw, bh);
      ctx.fill();
      ctx.strokeStyle = rgba(this.theme.lantern, 0.3);
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = rgba(this.theme.foam, 0.86);
      ctx.fillText(label, 0, -R - 82);
      ctx.restore();
    }

    _drawFood(ctx, view) {
      const orbs = this.orbSprites && this.orbSprites.length ? this.orbSprites : [this.sprites.orange];
      const time = this.visualTime;
      for (let i = 0; i < this.foods.length; i += 1) {
        const food = this.foods[i];
        if (food.dead) continue;
        if (food.x < view.minX || food.x > view.maxX || food.y < view.minY || food.y > view.maxY) continue;
        const hue = ((food.hue | 0) % orbs.length + orbs.length) % orbs.length;
        const sprite = orbs[hue];
        const bob = Math.sin(food.phase + time * 1.9) * 2.2;
        const breathe = 1 + Math.sin(food.phase * 1.3 + time * 1.8) * 0.1;
        const drawSize = food.r * 5.9 * breathe;
        ctx.save();
        ctx.translate(food.x, food.y + bob);
        ctx.globalCompositeOperation = "lighter";
        ctx.globalAlpha = 0.34 + Math.sin(food.phase + time * 2.2) * 0.1;
        ctx.drawImage(sprite, -drawSize * 0.68, -drawSize * 0.68, drawSize * 1.36, drawSize * 1.36);
        ctx.globalCompositeOperation = "source-over";
        ctx.globalAlpha = 0.97;
        ctx.drawImage(sprite, -drawSize / 2, -drawSize / 2, drawSize, drawSize);
        ctx.globalCompositeOperation = "lighter";
        ctx.globalAlpha = 0.2 + Math.sin(food.phase * 1.7 + time * 2.4) * 0.08;
        ctx.strokeStyle = rgba(ORB_COLORS[hue], 0.9);
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.arc(0, 0, food.r * (1.55 + Math.sin(food.phase + time * 2) * 0.16), 0, TAU);
        ctx.stroke();
        ctx.restore();
      }
    }

    _drawDrops(ctx, view) {
      const time = this.visualTime;
      for (let i = 0; i < this.drops.length; i += 1) {
        const drop = this.drops[i];
        if (drop.dead) continue;
        if (drop.x < view.minX || drop.x > view.maxX || drop.y < view.minY || drop.y > view.maxY) continue;
        const fade = drop.life < 5 ? clamp(drop.life / 5, 0, 1) : 1;
        const bob = Math.sin(drop.phase + time * 2.1) * 2.8;
        const breathe = 1 + Math.sin(drop.phase * 1.5 + time * 2.6) * 0.08;
        const drawSize = drop.r * 5.7 * breathe;
        ctx.save();
        ctx.translate(drop.x, drop.y + bob);
        ctx.globalAlpha = fade;
        ctx.globalCompositeOperation = "lighter";
        ctx.globalAlpha = (0.45 + Math.sin(drop.phase + time * 3) * 0.1) * fade;
        ctx.drawImage(this.sprites.drop, -drawSize * 0.72, -drawSize * 0.72, drawSize * 1.44, drawSize * 1.44);
        ctx.globalCompositeOperation = "source-over";
        ctx.globalAlpha = fade;
        ctx.drawImage(this.sprites.drop, -drawSize / 2, -drawSize / 2, drawSize, drawSize);
        ctx.globalCompositeOperation = "lighter";
        ctx.globalAlpha = (0.24 + Math.sin(drop.phase * 1.8 + time * 2.4) * 0.1) * fade;
        ctx.strokeStyle = "#FFEFAF";
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(0, 0, drawSize * 0.2 + Math.sin(time * 2 + drop.phase) * 2, 0, TAU);
        ctx.stroke();
        if (drop.big) {
          ctx.save();
          ctx.rotate(drop.rot * 0.6 + time * 0.35);
          ctx.globalAlpha = (0.2 + Math.sin(time * 3 + drop.phase) * 0.1) * fade;
          ctx.strokeStyle = "#FFE37D";
          ctx.lineWidth = 1.5;
          for (let k = 0; k < 6; k += 1) {
            const a = (k / 6) * TAU;
            ctx.beginPath();
            ctx.moveTo(Math.cos(a) * drawSize * 0.26, Math.sin(a) * drawSize * 0.26);
            ctx.lineTo(Math.cos(a) * drawSize * 0.44, Math.sin(a) * drawSize * 0.44);
            ctx.stroke();
          }
          ctx.restore();
        }
        ctx.restore();
      }
    }

    _drawSnakes(ctx, view) {
      for (let i = 0; i < this.snakes.length; i += 1) {
        const snake = this.snakes[i];
        if (!snake.alive) continue;
        const far = snake.x < view.minX - 160 || snake.x > view.maxX + 160 || snake.y < view.minY - 160 || snake.y > view.maxY + 160;
        if (far) continue;
        this._drawSnake(ctx, snake);
      }
      this._drawNames(ctx, view);
    }

    _drawSnake(ctx, snake) {
      const segs = snake.segments;
      if (!segs.length) return;
      const skin = snake.skin;
      const boost = snake.boost;
      const time = this.visualTime;
      const sprites = this._glossSpritesFor(skin);
      const last = sprites.length;
      const pulse = 0.5 + Math.sin(time * 9) * 0.5;

      if (boost) {
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        ctx.globalAlpha = 0.14 + pulse * 0.08;
        for (let i = 1; i < segs.length; i += 2) {
          const seg = segs[i];
          const variant = skin.rainbow ? (i * 3) % last : Math.floor(i / Math.max(1, skin.band || 2)) % last;
          const sprite = sprites[variant];
          const size = (seg.r / 34) * 128 * 1.85;
          ctx.drawImage(sprite, seg.x - size / 2, seg.y - size / 2, size, size);
        }
        ctx.restore();

        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        for (let i = 2; i < segs.length; i += 6) {
          const seg = segs[i];
          ctx.globalAlpha = 0.18 + pulse * 0.18;
          ctx.strokeStyle = skin.accent;
          ctx.lineWidth = Math.max(1, seg.r * 0.12);
          ctx.beginPath();
          ctx.arc(seg.x, seg.y, seg.r * (1.28 + pulse * 0.1), 0, TAU);
          ctx.stroke();
        }
        ctx.restore();
      }

      for (let i = segs.length - 1; i >= 1; i -= 1) {
        const seg = segs[i];
        let variant;
        if (skin.rainbow) {
          variant = Math.floor((i * 1.35 + time * 9) % last);
        } else {
          variant = Math.floor(i / Math.max(1, skin.band || 2)) % last;
        }
        const sprite = sprites[clamp(variant, 0, last - 1)];
        const size = (seg.r / 34) * 128;
        ctx.drawImage(sprite, seg.x - size / 2, seg.y - size / 2, size, size);

        if (skin.stars && i % 9 === 0) {
          ctx.save();
          ctx.globalCompositeOperation = "lighter";
          ctx.globalAlpha = 0.55 + pulse * 0.3;
          ctx.fillStyle = skin.cream;
          const sx = seg.x + Math.cos(i * 1.7 + time) * seg.r * 0.52;
          const sy = seg.y + Math.sin(i * 1.3 + time * 0.8) * seg.r * 0.52;
          this._star(ctx, sx, sy, Math.max(1.4, seg.r * 0.24), 4);
          ctx.restore();
        }
      }

      this._drawCapyHead(ctx, snake, time, false);

      if (snake.invulnT > 0) {
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        ctx.globalAlpha = 0.3 + Math.sin(time * 10) * 0.12;
        ctx.strokeStyle = "#8FFFF1";
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(snake.x, snake.y, snake.headR * 1.46, 0, TAU);
        ctx.stroke();
        ctx.restore();
      }
      if (snake.isPlayer && this.phase === "running" && !snake.boost) {
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        ctx.globalAlpha = 0.34;
        ctx.strokeStyle = skin.accent;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(snake.x, snake.y, snake.headR * 1.72, time * 1.6, time * 1.6 + 1.15);
        ctx.stroke();
        ctx.restore();
      }
    }

    _drawPetal(ctx, x, y, size, phase) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(phase * 0.7);
      ctx.fillStyle = "rgba(255,215,230,.9)";
      for (let i = 0; i < 5; i += 1) {
        ctx.save();
        ctx.rotate((i / 5) * TAU);
        ctx.beginPath();
        ctx.ellipse(0, -size, size * 0.5, size, 0, 0, TAU);
        ctx.fill();
        ctx.restore();
      }
      ctx.fillStyle = "#FFF0A5";
      ctx.beginPath();
      ctx.arc(0, 0, size * 0.36, 0, TAU);
      ctx.fill();
      ctx.restore();
    }

    _star(ctx, x, y, r, points) {
      ctx.beginPath();
      for (let i = 0; i < points * 2; i += 1) {
        const radius = i % 2 ? r * 0.38 : r;
        const a = (i / (points * 2)) * TAU - Math.PI / 2;
        if (i === 0) ctx.moveTo(x + Math.cos(a) * radius, y + Math.sin(a) * radius);
        else ctx.lineTo(x + Math.cos(a) * radius, y + Math.sin(a) * radius);
      }
      ctx.closePath();
      ctx.fill();
    }

    _drawCapyHeadLegacy(ctx, snake, time, preview) {
      const skin = snake.skin;
      const r = snake.headR || 20;
      const blink = snake.blinkT > 0;
      const boost = snake.boost;
      ctx.save();
      ctx.translate(snake.x, snake.y);

      if ((skin.halo || boost) && !preview) {
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        const aura = ctx.createRadialGradient(0, 0, r * 0.5, 0, 0, r * (boost ? 2.6 : 2));
        aura.addColorStop(0, rgba(skin.accent, boost ? 0.4 : 0.24));
        aura.addColorStop(1, rgba(skin.accent, 0));
        ctx.fillStyle = aura;
        ctx.beginPath();
        ctx.arc(0, 0, r * (boost ? 2.6 : 2), 0, TAU);
        ctx.fill();
        ctx.restore();
      }
      if (skin.halo) {
        ctx.save();
        ctx.translate(-r * 0.1, 0);
        ctx.rotate(time * 0.5);
        ctx.strokeStyle = rgba(skin.accent, 0.72);
        ctx.lineWidth = Math.max(1.2, r * 0.065);
        ctx.setLineDash([r * 0.42, r * 0.28]);
        ctx.beginPath();
        ctx.ellipse(0, 0, r * 1.34, r * 1.02, 0, 0, TAU);
        ctx.stroke();
        ctx.restore();
      }

      ctx.rotate(snake.angle);
      const bodyGrad = ctx.createLinearGradient(-r, -r, r, r);
      bodyGrad.addColorStop(0, skin.head);
      bodyGrad.addColorStop(0.6, mixHex(skin.head, skin.headDark, 0.18));
      bodyGrad.addColorStop(1, skin.headDark);

      ctx.fillStyle = skin.ear;
      ctx.beginPath();
      ctx.ellipse(-r * 0.52, -r * 0.22, r * 0.3, r * 0.24, -0.4, 0, TAU);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(-r * 0.52, r * 0.22, r * 0.3, r * 0.24, 0.4, 0, TAU);
      ctx.fill();
      if (!preview) {
        ctx.fillStyle = "rgba(255,180,184,.32)";
        ctx.beginPath();
        ctx.ellipse(-r * 0.52, -r * 0.22, r * 0.14, r * 0.12, 0, 0, TAU);
        ctx.fill();
        ctx.beginPath();
        ctx.ellipse(-r * 0.52, r * 0.22, r * 0.14, r * 0.12, 0, 0, TAU);
        ctx.fill();
      }

      ctx.fillStyle = bodyGrad;
      ctx.strokeStyle = rgba(skin.outline, 0.66);
      ctx.lineWidth = Math.max(1.1, r * 0.055);
      ctx.beginPath();
      ctx.ellipse(0, -r * 0.06, r * 0.78, r * 0.95, 0, 0, TAU);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = skin.muzzle;
      ctx.beginPath();
      ctx.ellipse(r * 0.5, -r * 0.02, r * 0.58, r * 0.68, 0, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = rgba(skin.outline, 0.24);
      ctx.lineWidth = Math.max(0.8, r * 0.035);
      ctx.stroke();

      ctx.fillStyle = rgba(skin.headDark, 0.18);
      ctx.beginPath();
      ctx.ellipse(r * 0.6, r * 0.42, r * 0.3, r * 0.2, 0.2, 0, TAU);
      ctx.fill();

      ctx.fillStyle = "rgba(255,255,255,.56)";
      ctx.beginPath();
      ctx.ellipse(-r * 0.1, -r * 0.54, r * 0.26, r * 0.15, -0.5, 0, TAU);
      ctx.fill();

      const eyeY = r * 0.52;
      const eyeX = r * 0.18;
      ctx.fillStyle = "#2D211A";
      ctx.beginPath();
      ctx.ellipse(eyeX, -eyeY, r * 0.15, blink ? r * 0.025 : r * 0.16, 0, 0, TAU);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(eyeX, eyeY, r * 0.15, blink ? r * 0.025 : r * 0.16, 0, 0, TAU);
      ctx.fill();
      if (!blink) {
        ctx.fillStyle = "rgba(255,255,255,.92)";
        ctx.beginPath();
        ctx.arc(eyeX + r * 0.05, -eyeY - r * 0.055, r * 0.045, 0, TAU);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(eyeX + r * 0.05, eyeY - r * 0.055, r * 0.045, 0, TAU);
        ctx.fill();
      }

      ctx.fillStyle = "rgba(255,148,135,.35)";
      ctx.beginPath();
      ctx.ellipse(-r * 0.23, -r * 0.65, r * 0.15, r * 0.09, -0.2, 0, TAU);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(-r * 0.23, r * 0.65, r * 0.15, r * 0.09, 0.2, 0, TAU);
      ctx.fill();

      ctx.fillStyle = "#533427";
      ctx.beginPath();
      ctx.ellipse(r * 0.93, -r * 0.04, r * 0.16, r * 0.12, 0, 0, TAU);
      ctx.fill();
      ctx.fillStyle = "rgba(255,255,255,.32)";
      ctx.beginPath();
      ctx.arc(r * 0.98, -r * 0.08, r * 0.035, 0, TAU);
      ctx.fill();

      ctx.strokeStyle = rgba(skin.outline, 0.55);
      ctx.lineWidth = Math.max(0.9, r * 0.038);
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.arc(r * 0.64, r * 0.02, r * 0.13, 0.2, Math.PI - 0.2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(r * 0.64, -r * 0.02, r * 0.13, Math.PI + 0.2, TAU - 0.2);
      ctx.stroke();

      ctx.strokeStyle = "rgba(255,255,255,.38)";
      ctx.lineWidth = Math.max(0.7, r * 0.026);
      for (let i = 0; i < 3; i += 1) {
        const yy = -r * 0.1 + i * r * 0.1;
        ctx.beginPath();
        ctx.moveTo(r * 1.04, yy);
        ctx.lineTo(r * 1.38, yy - r * 0.12);
        ctx.stroke();
      }

      // 头顶小橘子
      const orangeX = -r * 0.18;
      const orangeY = -r * 0.92;
      const orangeGrad = ctx.createRadialGradient(orangeX - r * 0.08, orangeY - r * 0.08, r * 0.02, orangeX, orangeY, r * 0.3);
      orangeGrad.addColorStop(0, "#FFF3A8");
      orangeGrad.addColorStop(0.5, "#FFB12C");
      orangeGrad.addColorStop(1, "#DC6D0D");
      ctx.fillStyle = orangeGrad;
      ctx.beginPath();
      ctx.arc(orangeX, orangeY, r * 0.3, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = "rgba(145,68,7,.55)";
      ctx.lineWidth = Math.max(0.8, r * 0.034);
      ctx.stroke();
      ctx.fillStyle = "rgba(255,255,200,.66)";
      ctx.beginPath();
      ctx.arc(orangeX - r * 0.09, orangeY - r * 0.1, r * 0.07, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = "#5D913C";
      ctx.lineWidth = Math.max(0.8, r * 0.035);
      ctx.beginPath();
      ctx.moveTo(orangeX + r * 0.02, orangeY - r * 0.3);
      ctx.quadraticCurveTo(orangeX + r * 0.08, orangeY - r * 0.42, orangeX + r * 0.17, orangeY - r * 0.44);
      ctx.stroke();
      ctx.fillStyle = "#69AE4A";
      ctx.beginPath();
      ctx.ellipse(orangeX + r * 0.23, orangeY - r * 0.43, r * 0.15, r * 0.075, -0.35, 0, TAU);
      ctx.fill();

      if (skin.clip) {
        ctx.save();
        ctx.translate(-r * 0.55, -r * 0.78);
        ctx.rotate(-0.4);
        for (let i = 0; i < 5; i += 1) {
          ctx.save();
          ctx.rotate((i / 5) * TAU);
          ctx.fillStyle = i % 2 ? "#FFB5CA" : "#FFD6E2";
          ctx.beginPath();
          ctx.ellipse(0, -r * 0.17, r * 0.08, r * 0.14, 0, 0, TAU);
          ctx.fill();
          ctx.restore();
        }
        ctx.fillStyle = "#FFE587";
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.06, 0, TAU);
        ctx.fill();
        ctx.restore();
      }
      if (skin.stars) {
        ctx.save();
        ctx.globalAlpha = 0.8;
        ctx.fillStyle = "#FFFFFF";
        this._star(ctx, -r * 0.32, r * 0.08, r * 0.07, 4);
        this._star(ctx, r * 0.05, -r * 0.24, r * 0.045, 4);
        ctx.restore();
      }
      if (skin.crown) {
        ctx.save();
        ctx.translate(-r * 0.02, -r * 1.08);
        ctx.fillStyle = "#FFE47A";
        ctx.strokeStyle = "#B77A08";
        ctx.lineWidth = Math.max(0.8, r * 0.03);
        ctx.beginPath();
        ctx.moveTo(-r * 0.34, r * 0.05);
        ctx.lineTo(-r * 0.4, -r * 0.28);
        ctx.lineTo(-r * 0.12, -r * 0.12);
        ctx.lineTo(0, -r * 0.4);
        ctx.lineTo(r * 0.12, -r * 0.12);
        ctx.lineTo(r * 0.4, -r * 0.28);
        ctx.lineTo(r * 0.34, r * 0.05);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#FFB82E";
        ctx.beginPath();
        ctx.arc(0, -r * 0.02, r * 0.055, 0, TAU);
        ctx.fill();
        ctx.restore();
      }
      ctx.restore();
    }

    _drawCapyHead(ctx, snake, time, preview) {
      const skin = snake.skin;
      const r = Math.max(12, snake.headR || 20);
      const blink = snake.blinkT > 0;
      const boost = !!snake.boost;
      const turn = clamp(normalizeAngle((snake.targetAngle == null ? snake.angle : snake.targetAngle) - snake.angle), -1, 1);
      ctx.save();
      ctx.translate(snake.x, snake.y);

      if ((skin.halo || boost) && !preview) {
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        const auraR = r * (boost ? 2.7 : 2);
        const aura = ctx.createRadialGradient(0, 0, r * 0.4, 0, 0, auraR);
        aura.addColorStop(0, rgba(skin.glow || skin.accent, boost ? 0.34 : 0.18));
        aura.addColorStop(0.6, rgba(skin.glow || skin.accent, boost ? 0.1 : 0.05));
        aura.addColorStop(1, rgba(skin.glow || skin.accent, 0));
        ctx.fillStyle = aura;
        ctx.beginPath();
        ctx.arc(0, 0, auraR, 0, TAU);
        ctx.fill();
        ctx.restore();
      }
      if (skin.halo && !preview) {
        ctx.save();
        ctx.rotate(time * 0.55);
        ctx.globalCompositeOperation = "lighter";
        ctx.strokeStyle = rgba(skin.accent, 0.5);
        ctx.lineWidth = Math.max(1, r * 0.055);
        ctx.setLineDash([r * 0.44, r * 0.34]);
        ctx.beginPath();
        ctx.ellipse(0, 0, r * 1.32, r * 1.06, 0, 0, TAU);
        ctx.stroke();
        ctx.restore();
      }

      const headGrad = ctx.createRadialGradient(-r * 0.34, -r * 0.36, r * 0.08, 0, 0, r * 1.04);
      if (skin.rainbow) {
        const stops = skin.body;
        for (let i = 0; i < stops.length; i += 1) {
          headGrad.addColorStop(Math.min(1, i / Math.max(1, stops.length - 1)), mixHex(stops[i], "#FFFFFF", i < 2 ? 0.32 : 0.12));
        }
      } else {
        headGrad.addColorStop(0, mixHex(skin.head, "#FFFFFF", 0.72));
        headGrad.addColorStop(0.3, mixHex(skin.head, "#FFFFFF", 0.28));
        headGrad.addColorStop(0.72, skin.head);
        headGrad.addColorStop(1, skin.headDark);
      }
      ctx.fillStyle = headGrad;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, TAU);
      ctx.fill();

      ctx.save();
      ctx.beginPath();
      ctx.arc(0, 0, r - 0.4, 0, TAU);
      ctx.clip();
      const shade = ctx.createRadialGradient(r * 0.34, r * 0.42, r * 0.08, r * 0.2, r * 0.3, r * 1.08);
      shade.addColorStop(0, "rgba(3,5,10,.3)");
      shade.addColorStop(0.55, "rgba(3,5,10,.1)");
      shade.addColorStop(1, "rgba(3,5,10,0)");
      ctx.fillStyle = shade;
      ctx.beginPath();
      ctx.arc(r * 0.2, r * 0.3, r * 1.08, 0, TAU);
      ctx.fill();
      ctx.restore();

      ctx.strokeStyle = rgba(skin.outline || "#1B0A02", 0.58);
      ctx.lineWidth = Math.max(1, r * 0.045);
      ctx.beginPath();
      ctx.arc(0, 0, r - 0.5, 0, TAU);
      ctx.stroke();

      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      ctx.strokeStyle = "rgba(255,255,255,.38)";
      ctx.lineWidth = Math.max(1, r * 0.05);
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.arc(0, 0, r - r * 0.1, -2.7, -1.55);
      ctx.stroke();
      ctx.restore();

      const spec = ctx.createRadialGradient(-r * 0.42, -r * 0.46, r * 0.02, -r * 0.42, -r * 0.46, r * 0.48);
      spec.addColorStop(0, "rgba(255,255,255,.95)");
      spec.addColorStop(0.44, "rgba(255,255,255,.48)");
      spec.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = spec;
      ctx.beginPath();
      ctx.ellipse(-r * 0.36, -r * 0.4, r * 0.42, r * 0.27, -0.6, 0, TAU);
      ctx.fill();

      ctx.save();
      ctx.rotate(snake.angle + turn * 0.1);
      const lookX = r * 0.055 + Math.abs(turn) * r * 0.03;
      const lookY = turn * r * 0.11;
      const eyeX = r * 0.37;
      const eyeSpan = r * 0.45;
      const eyeW = r * 0.27;
      const eyeH = r * 0.32;
      for (let side = -1; side <= 1; side += 2) {
        const ey = side * eyeSpan;
        const whiteGrad = ctx.createRadialGradient(eyeX - eyeW * 0.3, ey - eyeH * 0.4, 1, eyeX, ey, eyeH * 1.2);
        whiteGrad.addColorStop(0, "#FFFFFF");
        whiteGrad.addColorStop(0.68, "#F2FFFF");
        whiteGrad.addColorStop(1, "#BFD9E0");
        ctx.fillStyle = whiteGrad;
        ctx.beginPath();
        ctx.ellipse(eyeX, ey, eyeW, blink ? eyeH * 0.1 : eyeH, 0, 0, TAU);
        ctx.fill();
        ctx.strokeStyle = "rgba(20,14,24,.34)";
        ctx.lineWidth = Math.max(0.7, r * 0.025);
        ctx.stroke();
        if (!blink) {
          const px = eyeX + lookX;
          const py = ey + lookY * 0.55;
          const pupilGrad = ctx.createRadialGradient(px - eyeW * 0.12, py - eyeH * 0.18, 0.5, px, py, eyeH * 0.62);
          pupilGrad.addColorStop(0, "#4A3A5E");
          pupilGrad.addColorStop(0.45, "#20172C");
          pupilGrad.addColorStop(1, "#08050C");
          ctx.fillStyle = pupilGrad;
          ctx.beginPath();
          ctx.ellipse(px, py, eyeW * 0.5, eyeH * 0.56, 0, 0, TAU);
          ctx.fill();
          ctx.fillStyle = "rgba(255,255,255,.96)";
          ctx.beginPath();
          ctx.arc(px - eyeW * 0.14, py - eyeH * 0.2, Math.max(0.9, r * 0.045), 0, TAU);
          ctx.fill();
          ctx.fillStyle = "rgba(255,255,255,.6)";
          ctx.beginPath();
          ctx.arc(px + eyeW * 0.13, py + eyeH * 0.15, Math.max(0.6, r * 0.022), 0, TAU);
          ctx.fill();
        }
        ctx.fillStyle = rgba(skin.accent, 0.2);
        ctx.beginPath();
        ctx.ellipse(-r * 0.16, ey * 0.86, r * 0.18, r * 0.1, 0.18 * side, 0, TAU);
        ctx.fill();
      }

      ctx.fillStyle = "rgba(24,12,20,.7)";
      ctx.beginPath();
      ctx.ellipse(r * 0.72, r * 0.03, r * 0.075, r * 0.055, 0, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = rgba(skin.outline || "#1B0A02", 0.65);
      ctx.lineWidth = Math.max(0.9, r * 0.035);
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.arc(r * 0.56, r * 0.08, r * 0.16, 0.32, Math.PI - 0.32);
      ctx.stroke();
      ctx.restore();

      if (skin.crown) {
        const cy = -r * 1.02;
        ctx.save();
        ctx.translate(0, cy);
        ctx.rotate(Math.sin(time * 1.6) * 0.06);
        const cg = ctx.createLinearGradient(0, -r * 0.42, 0, r * 0.08);
        cg.addColorStop(0, "#FFF8C4");
        cg.addColorStop(0.45, "#FFD75A");
        cg.addColorStop(1, "#D88F06");
        ctx.fillStyle = cg;
        ctx.strokeStyle = "rgba(118,70,2,.75)";
        ctx.lineWidth = Math.max(0.8, r * 0.035);
        ctx.beginPath();
        ctx.moveTo(-r * 0.34, r * 0.02);
        ctx.lineTo(-r * 0.41, -r * 0.28);
        ctx.lineTo(-r * 0.15, -r * 0.13);
        ctx.lineTo(0, -r * 0.44);
        ctx.lineTo(r * 0.15, -r * 0.13);
        ctx.lineTo(r * 0.41, -r * 0.28);
        ctx.lineTo(r * 0.34, r * 0.02);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#FF6E8E";
        ctx.beginPath();
        ctx.arc(0, -r * 0.07, Math.max(1.2, r * 0.055), 0, TAU);
        ctx.fill();
        ctx.fillStyle = "rgba(255,255,255,.9)";
        ctx.beginPath();
        ctx.arc(-r * 0.045, -r * 0.095, Math.max(0.5, r * 0.02), 0, TAU);
        ctx.fill();
        ctx.restore();
      }

      if (skin.stars && !preview) {
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        ctx.fillStyle = rgba(skin.cream, 0.75 + Math.sin(time * 3) * 0.2);
        this._star(ctx, -r * 0.5, r * 0.24, Math.max(1.2, r * 0.11), 4);
        this._star(ctx, r * 0.12, -r * 0.62, Math.max(0.9, r * 0.08), 4);
        ctx.restore();
      }

      if (boost && !preview) {
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        ctx.globalAlpha = 0.35;
        ctx.strokeStyle = skin.accent;
        ctx.lineWidth = Math.max(1.2, r * 0.06);
        ctx.beginPath();
        ctx.arc(0, 0, r * 1.22, time * 5, time * 5 + 1.1);
        ctx.stroke();
        ctx.restore();
      }
      ctx.restore();
    }

    _drawNames(ctx, view) {
      const zoom = this.camera.zoom || 1;
      const font = Math.max(11, 12 / zoom);
      for (let i = 0; i < this.snakes.length; i += 1) {
        const snake = this.snakes[i];
        if (!snake.alive) continue;
        if (snake.x < view.minX || snake.x > view.maxX || snake.y < view.minY || snake.y > view.maxY) continue;
        const y = snake.y - snake.headR - 16 / zoom;
        const text = `${snake.isPlayer ? "👑 " : ""}${snake.name}`;
        ctx.font = `700 ${font}px ${FONT_STACK}`;
        const metrics = ctx.measureText(text);
        const padX = font * 0.5;
        const bw = metrics.width + padX * 2;
        const bh = font + 7;
        ctx.save();
        ctx.globalAlpha = snake.isPlayer ? 0.94 : 0.6;
        ctx.fillStyle = snake.isPlayer ? "rgba(5,35,35,.88)" : "rgba(3,12,16,.62)";
        ctx.beginPath();
        if (typeof ctx.roundRect === "function") ctx.roundRect(snake.x - bw / 2, y - bh, bw, bh, 999);
        else ctx.rect(snake.x - bw / 2, y - bh, bw, bh);
        ctx.fill();
        if (snake.isPlayer) {
          ctx.strokeStyle = "rgba(255,216,107,.5)";
          ctx.lineWidth = 1;
          ctx.stroke();
        }
        ctx.fillStyle = snake.isPlayer ? "#FFE49A" : "rgba(226,250,246,.8)";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(text, snake.x, y - bh / 2 + 0.5);
        ctx.restore();
      }
    }

    _drawParticles(ctx, view) {
      for (let i = 0; i < this.particles.length; i += 1) {
        const p = this.particles[i];
        if (p.x < view.minX - 50 || p.x > view.maxX + 50 || p.y < view.minY - 50 || p.y > view.maxY + 50) continue;
        const alpha = clamp(p.life / p.maxLife, 0, 1);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(p.x, p.y);
        if (p.rot) ctx.rotate(p.rot);
        switch (p.type) {
          case "text":
            ctx.globalAlpha = alpha;
            ctx.fillStyle = p.color;
            ctx.font = `800 ${p.size}px ${FONT_STACK}`;
            ctx.textAlign = "center";
            ctx.fillText(p.text, 0, 0);
            break;
          case "bubble":
            ctx.strokeStyle = p.color || "rgba(255,255,255,.7)";
            ctx.lineWidth = 1.2;
            ctx.beginPath();
            ctx.arc(0, 0, p.size, 0, TAU);
            ctx.stroke();
            ctx.fillStyle = "rgba(255,255,255,.2)";
            ctx.beginPath();
            ctx.arc(-p.size * 0.3, -p.size * 0.3, p.size * 0.28, 0, TAU);
            ctx.fill();
            break;
          case "petal":
            ctx.fillStyle = p.color;
            ctx.beginPath();
            ctx.ellipse(0, 0, p.size, p.size * 0.46, 0, 0, TAU);
            ctx.fill();
            break;
          case "star":
            ctx.fillStyle = p.color;
            this._star(ctx, 0, 0, p.size, 4);
            break;
          case "confetti":
            ctx.fillStyle = p.color;
            ctx.fillRect(-p.size * 0.5, -p.size * 0.28, p.size, p.size * 0.56);
            break;
          case "orange":
            ctx.fillStyle = p.color;
            ctx.beginPath();
            ctx.arc(0, 0, p.size, 0, TAU);
            ctx.fill();
            ctx.strokeStyle = "rgba(255,248,196,.6)";
            ctx.lineWidth = 0.8;
            ctx.stroke();
            break;
          case "cream":
            ctx.fillStyle = p.color;
            ctx.beginPath();
            ctx.arc(0, 0, p.size, 0, TAU);
            ctx.fill();
            break;
          default:
            ctx.fillStyle = p.color;
            ctx.beginPath();
            ctx.arc(0, 0, p.size, 0, TAU);
            ctx.fill();
            break;
        }
        ctx.restore();
      }
    }

    _drawScreenFX(ctx, w, h) {
      const time = this.visualTime;
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      for (let i = 0; i < 6; i += 1) {
        const x = (w * (i + 1)) / 7 + Math.sin(time * 0.18 + i * 1.7) * 96;
        const drift = (time * (12 + i * 3) + i * 150) % (h + 240);
        const y = h + 90 - drift;
        const radius = 120 + i * 20;
        const grad = ctx.createRadialGradient(x, y, 8, x, y, radius);
        grad.addColorStop(0, this.theme.steam);
        grad.addColorStop(0.6, rgba(this.theme.foam, 0.025));
        grad.addColorStop(1, "rgba(255,255,255,0)");
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(x, y, radius, 0, TAU);
        ctx.fill();
      }
      const sweepX = ((time * 70) % (w + 320)) - 160;
      const sweep = ctx.createLinearGradient(sweepX - 90, 0, sweepX + 90, 0);
      sweep.addColorStop(0, "rgba(120,255,235,0)");
      sweep.addColorStop(0.5, "rgba(120,255,235,.035)");
      sweep.addColorStop(1, "rgba(120,255,235,0)");
      ctx.fillStyle = sweep;
      ctx.fillRect(0, 0, w, h);
      ctx.restore();

      const player = this.player && this.player.alive ? this.player : null;
      if (this.phase === "running" && player) {
        const skin = player.skin;
        if (player.boost) {
          ctx.save();
          ctx.globalCompositeOperation = "lighter";
          const pulse = 0.5 + Math.sin(time * 9) * 0.5;
          const edge = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.3, w / 2, h / 2, Math.max(w, h) * 0.72);
          edge.addColorStop(0, "rgba(0,0,0,0)");
          edge.addColorStop(0.72, rgba(skin.glow || skin.accent, 0.035 + pulse * 0.035));
          edge.addColorStop(1, rgba(skin.glow || skin.accent, 0.12 + pulse * 0.06));
          ctx.fillStyle = edge;
          ctx.fillRect(0, 0, w, h);
          ctx.strokeStyle = rgba(skin.accent, 0.16 + pulse * 0.12);
          ctx.lineWidth = 2;
          for (let i = 0; i < 7; i += 1) {
            const a = time * 2.2 + i * 0.9;
            const r0 = Math.min(w, h) * 0.44;
            ctx.beginPath();
            ctx.moveTo(w / 2 + Math.cos(a) * r0, h / 2 + Math.sin(a) * r0);
            ctx.lineTo(w / 2 + Math.cos(a) * r0 * 1.5, h / 2 + Math.sin(a) * r0 * 1.5);
            ctx.stroke();
          }
          ctx.restore();
        }
        const edgeDist = WORLD_RADIUS - Math.hypot(player.x, player.y);
        if (edgeDist < 250) {
          const alpha = clamp(1 - edgeDist / 250, 0, 0.6) * (0.55 + Math.sin(time * 4.5) * 0.22);
          ctx.save();
          const warn = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.3, w / 2, h / 2, Math.max(w, h) * 0.7);
          warn.addColorStop(0, "rgba(255,60,90,0)");
          warn.addColorStop(1, `rgba(255,60,90,${alpha})`);
          ctx.fillStyle = warn;
          ctx.fillRect(0, 0, w, h);
          ctx.strokeStyle = `rgba(255, 96, 120, ${alpha * 0.9})`;
          ctx.lineWidth = 8;
          ctx.strokeRect(4, 4, w - 8, h - 8);
          ctx.restore();
        }
      }
    }

    /* ---------- 小地图 ---------- */
    _updateMinimap() {
      if (!this.ui.mini || this.visualTime - this.miniTick < 0.08) return;
      this.miniTick = this.visualTime;
      const canvas = this.ui.mini;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      const dpr = this.dpr;
      const size = this.miniSize || 130;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, size, size);
      const cx = size / 2;
      const cy = size / 2;
      const radius = size * 0.44;
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, TAU);
      const grad = ctx.createRadialGradient(cx - radius * 0.25, cy - radius * 0.3, 2, cx, cy, radius);
      grad.addColorStop(0, this.theme.waterTop);
      grad.addColorStop(0.55, this.theme.waterMid);
      grad.addColorStop(1, this.theme.abyss);
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.clip();
      ctx.strokeStyle = "rgba(255,255,255,.13)";
      ctx.lineWidth = 1;
      for (let i = 1; i <= 3; i += 1) {
        ctx.beginPath();
        ctx.arc(cx, cy, (radius * i) / 4, 0, TAU);
        ctx.stroke();
      }
      const scale = radius / WORLD_RADIUS;
      const sorted = this._sortedAlive();
      const leader = sorted[0];
      for (let i = 0; i < this.drops.length; i += 1) {
        const drop = this.drops[i];
        const x = cx + drop.x * scale;
        const y = cy + drop.y * scale;
        ctx.fillStyle = "rgba(255,207,85,.78)";
        ctx.beginPath();
        ctx.arc(x, y, clamp(drop.value / 7, 1, 3.4), 0, TAU);
        ctx.fill();
      }
      for (let i = 0; i < this.snakes.length; i += 1) {
        const snake = this.snakes[i];
        if (!snake.alive) continue;
        const x = cx + snake.x * scale;
        const y = cy + snake.y * scale;
        if (snake.isPlayer) continue;
        if (snake === leader) {
          ctx.fillStyle = "#FFE47A";
          ctx.beginPath();
          ctx.arc(x, y, 3.8, 0, TAU);
          ctx.fill();
          ctx.strokeStyle = "rgba(255,255,255,.9)";
          ctx.lineWidth = 1;
          ctx.stroke();
        } else {
          ctx.fillStyle = rgba(snake.skin.accent, 0.6);
          ctx.beginPath();
          ctx.arc(x, y, 2.1, 0, TAU);
          ctx.fill();
        }
      }
      if (this.player && this.player.alive) {
        const x = cx + this.player.x * scale;
        const y = cy + this.player.y * scale;
        ctx.fillStyle = "#FFF3BE";
        ctx.beginPath();
        ctx.arc(x, y, 4.6, 0, TAU);
        ctx.fill();
        ctx.strokeStyle = "#63FFE2";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(x, y, 6.5 + Math.sin(this.visualTime * 5) * 1.2, 0, TAU);
        ctx.stroke();
      }
      ctx.restore();
      ctx.strokeStyle = "rgba(126,255,235,.55)";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, TAU);
      ctx.stroke();
      ctx.fillStyle = "rgba(198,255,246,.72)";
      ctx.font = `700 8px ${FONT_STACK}`;
      ctx.textAlign = "center";
      ctx.fillText("N", cx, 10);
    }

    /* ---------- HUD ---------- */
    _sortedAlive() {
      return this.snakes.filter((snake) => snake.alive).sort((a, b) => b.length - a.length);
    }

    _updateHUD(force) {
      if (!this.root || !this.ui.hudLength) return;
      if (!force) {
        this.hudTick += 0.016;
        if (this.hudTick < 0.11) return;
      }
      this.hudTick = 0;
      const player = this.player && this.player.alive ? this.player : null;
      const length = player ? player.length : this.maxLength;
      this.ui.hudLength.textContent = Math.round(length);
      this.ui.hudKills.textContent = player ? player.kills : 0;
      this.ui.hudScore.textContent = Math.max(0, Math.round(this.score));
      this.ui.hudWins.textContent = this.wins;
      this.ui.hudSkin.textContent = this._selectedSkin().name;
      this.ui.hudLengthBar.style.width = `${clamp((length - 30) / (WIN_LENGTH - 30), 0, 1) * 100}%`;
      this.ui.hudWins.textContent = this.wins;
      this.ui.boostValue.textContent = player && player.length > BOOST_MIN_LENGTH ? `${Math.round(player.length - BOOST_MIN_LENGTH)} 长度可烧` : "太短啦";
      const boostPct = player ? clamp((player.length - BOOST_MIN_LENGTH) / 34, 0, 1) : 0;
      this.ui.boostTrack.style.width = `${boostPct * 100}%`;
      this.ui.boostPill.classList.toggle("is-active", !!(player && player.boost));
      this.ui.boostLabel.textContent = player && player.boost ? "冲刺中 · 长度缓慢消耗" : "按住左键 / 空格冲刺";
      const sorted = this._sortedAlive();
      const rank = player ? sorted.indexOf(player) + 1 : 0;
      if (player && !this.winAwarded && rank === 1 && this.rankOneHold > 0.05) {
        this.ui.winRibbon.hidden = false;
        this.ui.winHold.textContent = `${Math.max(0, WIN_HOLD_SECONDS - this.rankOneHold).toFixed(1)}s`;
      } else {
        this._hideWinRibbon();
      }
      if (player && this.winAwarded) {
        this.ui.objTitle.textContent = "🏅 已称霸霓虹游池 · 无尽冲分中";
        this.ui.objTime.textContent = "👑";
        this.ui.objBar.style.width = "100%";
      } else if (player && rank > 0) {
        if (rank === 1) {
          this.ui.objTitle.textContent = "👑 守擂中，别让出第 1 名！";
          this.ui.objTime.textContent = `${Math.max(0, WIN_HOLD_SECONDS - this.rankOneHold).toFixed(1)}s`;
          this.ui.objBar.style.width = `${clamp(this.rankOneHold / WIN_HOLD_SECONDS, 0, 1) * 100}%`;
        } else {
          const pct = clamp((player.length - 30) / (WIN_LENGTH - 30), 0, 1);
          this.ui.objTitle.textContent = `🎯 第 ${rank} 名 · 抢下榜首或冲到 600`;
          this.ui.objTime.textContent = `${Math.round(player.length)} / 600`;
          this.ui.objBar.style.width = `${pct * 100}%`;
        }
      } else if (this.phase === "menu") {
        this.ui.objTitle.textContent = "🎯 入池后抢下第 1 名，守满 8 秒";
        this.ui.objTime.textContent = "";
        this.ui.objBar.style.width = "0%";
      } else {
        this.ui.objTitle.textContent = "🫧 本局已结束";
        this.ui.objTime.textContent = "";
        this.ui.objBar.style.width = "100%";
      }
      if (player) {
        this.root.classList.toggle("is-boosting", !!player.boost);
      } else {
        this.root.classList.remove("is-boosting");
      }
      this.boardTick += 0.11;
      if (force || this.boardTick > 0.28) {
        this.boardTick = 0;
        this._renderBoard(rank);
      }
      this._syncMuteButton();
    }

    _hideWinRibbon() {
      if (this.ui.winRibbon) this.ui.winRibbon.hidden = true;
    }

    _renderBoard(rankKnown) {
      if (!this.ui.boardList) return;
      const sorted = this._sortedAlive();
      const top = sorted.slice(0, 5);
      this.ui.boardList.innerHTML = top
        .map((snake, index) => {
          const isMe = snake === this.player;
          const dotColor = snake.skin.accent;
          return `<li class="${isMe ? "is-me" : ""}">
            <span class="cs-rank ${index === 0 ? "is-crown" : ""}">${index === 0 ? "👑" : index + 1}</span>
            <span class="cs-dot" style="background:${dotColor}"></span>
            <span class="cs-lname">${escapeHtml(snake.name)}${isMe ? " · 你" : ""}</span>
            <b>${Math.round(snake.length)}</b>
          </li>`;
        })
        .join("");
      if (!top.length) {
        this.ui.boardList.innerHTML = `<li><span></span><span></span><span class="cs-lname">等待水豚入池...</span><b>--</b></li>`;
      }
      const playerRank = this.player ? sorted.indexOf(this.player) + 1 : 0;
      if (this.ui.boardCount) {
        this.ui.boardCount.textContent = this.phase === "menu" ? "AI 热身中" : `${this.snakes.filter((s) => s.alive).length} 位竞技中`;
      }
      if (this.ui.boardOut) {
        if (this.player && this.player.alive && playerRank > 5) {
          this.ui.boardOut.classList.add("is-visible");
          this.ui.boardOut.textContent = `你 · 第 ${playerRank} 名 · 长度 ${Math.round(this.player.length)}`;
        } else {
          this.ui.boardOut.classList.remove("is-visible");
        }
      }
    }

    /* ---------- UI 辅助 ---------- */
    _feed(text, className) {
      if (!this.ui.feed || this.phase === "menu") return;
      const el = global.document.createElement("div");
      el.className = `cs-feed-item ${className || ""}`;
      el.textContent = text;
      this.ui.feed.prepend(el);
      while (this.ui.feed.children.length > 3) {
        this.ui.feed.removeChild(this.ui.feed.lastChild);
      }
      const timer = global.setTimeout(() => {
        if (el.parentNode) el.parentNode.removeChild(el);
        this.timers.delete(timer);
      }, 3800);
      this.timers.add(timer);
    }

    _toast(text, kind) {
      if (!this.ui.toasts) return;
      const el = global.document.createElement("div");
      el.className = `cs-toast ${kind || ""}`;
      el.textContent = text;
      this.ui.toasts.appendChild(el);
      while (this.ui.toasts.children.length > 3) {
        this.ui.toasts.removeChild(this.ui.toasts.firstChild);
      }
      const timer = global.setTimeout(() => {
        if (el.parentNode) el.parentNode.removeChild(el);
        this.timers.delete(timer);
      }, 2900);
      this.timers.add(timer);
    }

    _later(fn, delay) {
      const timer = global.setTimeout(() => {
        this.timers.delete(timer);
        if (!this.destroyed) fn();
      }, delay);
      this.timers.add(timer);
      return timer;
    }

    /* ---------- 生命周期 ---------- */
    pause() {
      if (this.destroyed) return;
      if (this.phase !== "running") return;
      this.phase = "paused";
      this.pauseVisible = true;
      this.ui.shell.dataset.phase = "paused";
      this.root.dataset.phase = "paused";
      this.ui.overlays.pause.hidden = false;
      this._clearInputs();
      this._hideWinRibbon();
    }

    resume() {
      if (this.destroyed) return;
      if (this.phase !== "paused" || this.drawerOpen) return;
      this.phase = "running";
      this.pauseVisible = false;
      this.ui.shell.dataset.phase = "running";
      this.root.dataset.phase = "running";
      this.ui.overlays.pause.hidden = true;
      this.accumulator = 0;
      this.audio.ensure();
    }

    onThemeChange() {
      this._applyTheme();
    }

    destroy() {
      if (this.destroyed) return;
      this.destroyed = true;
      if (this.rafId != null) cancelFrame(this.rafId);
      this.rafId = null;
      clearTimeout(this._loop);
      if (this.abort) {
        try {
          this.abort.abort();
        } catch (_err) {
          /* noop */
        }
        this.abort = null;
      }
      if (this.resizeObserver) {
        try {
          this.resizeObserver.disconnect();
        } catch (_err) {
          /* noop */
        }
        this.resizeObserver = null;
      }
      if (this.themeObserver) {
        try {
          this.themeObserver.disconnect();
        } catch (_err) {
          /* noop */
        }
        this.themeObserver = null;
      }
      this.timers.forEach((timer) => clearTimeout(timer));
      this.timers.clear();
      if (this.audio) this.audio.close();
      this.snakes = [];
      this.foods = [];
      this.drops = [];
      this.particles = [];
      if (this.root && this.root.parentNode) this.root.parentNode.removeChild(this.root);
      this.root = null;
      this.ctx = null;
    }
  }

  /* ==================== 挂载与注册 ==================== */
  function mount(containerEl, hostApi) {
    const noop = {
      destroy() {},
      pause() {},
      resume() {},
      onThemeChange() {},
    };
    if (!containerEl || !containerEl.ownerDocument) return noop;
    let game = null;
    try {
      game = new SlitherGame(containerEl, hostApi);
      game.init();
    } catch (err) {
      if (game && game.root && game.root.parentNode) game.root.parentNode.removeChild(game.root);
      if (typeof console !== "undefined" && console.error) console.error("[slither] mount failed", err);
      return noop;
    }
    return {
      destroy() {
        if (game) game.destroy();
      },
      pause() {
        if (game) game.pause();
      },
      resume() {
        if (game) game.resume();
      },
      onThemeChange() {
        if (game) game.onThemeChange();
      },
    };
  }

  registry.register({
    id: "slither",
    name: "水豚游池大作战",
    subtitle: "Slither 霓虹游池贪吃蛇",
    icon: "🦫",
    tagline: "鼠标360°丝滑游动 + 霓虹冲刺 + AI围堵吞噬能量珠 + 胜场解锁 6 套流光皮肤",
    controlsHint: "移动鼠标/触屏360°转向，按住左键或空格加速冲刺",
    mount,
  });
})(typeof window !== "undefined" ? window : null);
