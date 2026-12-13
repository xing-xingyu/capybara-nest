/*
 * ⛏️ 黄金矿工 · 水豚淘金大冒险
 * 完全独立的前端小游戏插件：Canvas 2D + Web Audio + 温泉补给商店。
 * 参考 4399 经典黄金矿工的摇摆抓钩、重量拉扯、炸药与过关商店手感，
 * 结合暖色吉卜力矿井光影和噜噜矿长陪伴反馈。
 *
 * 本文件只注册 window.CapybaraGames，不依赖项目中的其他业务全局，
 * 也不修改任何其他文件。
 */
"use strict";

(function initMinerGameModule(global) {
  if (!global || !global.document) return;

  const doc = global.document;

  /* ==================== 插件注册契约 ==================== */
  global.CapybaraGames = global.CapybaraGames || {
    _list: [],
    register(def) {
      this._list = this._list.filter((x) => x.id !== def.id);
      this._list.push(def);
    },
    getAll() {
      return this._list;
    },
    get(id) {
      return this._list.find((x) => x.id === id);
    },
  };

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
  const GAME_ID = "miner";
  const W = 960;
  const H = 660;
  const TAU = Math.PI * 2;
  const PIVOT_X = W * 0.5;
  const PIVOT_Y = 187;
  const MINE_TOP = 229;
  const REST_LEN = 47;
  const MAX_ANGLE = (75 * Math.PI) / 180;
  const SWING_SPEED = TAU / 3.45;
  const EXTEND_SPEED = 1080;
  const EMPTY_RETRACT_SPEED = 1350;
  const STEP = 1 / 120;
  const MAX_STEPS = 8;
  const LEVEL_TIME = 60;
  const MAX_PARTICLES = 240;
  const BG_SCALE = 2;
  const AVATAR_PRIMARY = "/static/img/lulu/lulu3d_09_phone.jpg";
  const AVATAR_FALLBACKS = [
    "/static/img/lulu/lulu3d_03_laugh.jpg",
    "/static/img/lulu/lulu3d_08_capbag.jpg",
  ];

  const THEMES = {
    onsen: {
      name: "onsen",
      skyTop: "#f9d9a5",
      skyMid: "#f6c58e",
      skyBottom: "#edb27d",
      sun: "#fff4c9",
      sunGlow: "rgba(255, 225, 145, .62)",
      cloud: "rgba(255, 249, 231, .78)",
      mountainFar: "#b98c69",
      mountainNear: "#8f674e",
      grass: "#8e9e58",
      grassDark: "#64743d",
      soilTop: "#6b4329",
      soilMid: "#4b2b1d",
      soilBottom: "#24130f",
      strata: "rgba(255, 194, 112, .11)",
      strataDark: "rgba(24, 11, 7, .22)",
      beam: "#7a4c2e",
      beamDark: "#4a2a18",
      beamLight: "#a97142",
      rope: "#c49a62",
      lantern: "#ffd486",
      glow: "rgba(255, 189, 90, .2)",
      dust: "rgba(255, 224, 158, .55)",
      accent: "#e89a35",
      accentDeep: "#a75e17",
      accentSoft: "#ffedc9",
      panelInk: "#432815",
      fog: "rgba(255, 196, 112, .08)",
    },
    milk: {
      name: "milk",
      skyTop: "#f9edd8",
      skyMid: "#f4dfc6",
      skyBottom: "#ecd0ae",
      sun: "#fff9dd",
      sunGlow: "rgba(255, 240, 184, .72)",
      cloud: "rgba(255, 253, 247, .9)",
      mountainFar: "#c5a989",
      mountainNear: "#9a8066",
      grass: "#9ba36a",
      grassDark: "#727a4b",
      soilTop: "#78543a",
      soilMid: "#583a28",
      soilBottom: "#2e1e16",
      strata: "rgba(255, 226, 173, .13)",
      strataDark: "rgba(42, 25, 16, .18)",
      beam: "#8d5f3f",
      beamDark: "#5a3824",
      beamLight: "#bd885c",
      rope: "#d3ae78",
      lantern: "#ffdf9b",
      glow: "rgba(255, 207, 120, .2)",
      dust: "rgba(255, 236, 189, .55)",
      accent: "#f08a38",
      accentDeep: "#b9611c",
      accentSoft: "#fff0d8",
      panelInk: "#4a301e",
      fog: "rgba(255, 221, 161, .08)",
    },
    sakura: {
      name: "sakura",
      skyTop: "#f8d9dd",
      skyMid: "#f1c9cf",
      skyBottom: "#e7b5bb",
      sun: "#fff0df",
      sunGlow: "rgba(255, 210, 188, .68)",
      cloud: "rgba(255, 247, 242, .84)",
      mountainFar: "#c39c9e",
      mountainNear: "#9c747b",
      grass: "#a19a74",
      grassDark: "#75704e",
      soilTop: "#714735",
      soilMid: "#4e2d25",
      soilBottom: "#281411",
      strata: "rgba(255, 198, 181, .12)",
      strataDark: "rgba(40, 16, 17, .19)",
      beam: "#825038",
      beamDark: "#4f2c20",
      beamLight: "#b47958",
      rope: "#d2a17d",
      lantern: "#ffd7a0",
      glow: "rgba(255, 171, 159, .2)",
      dust: "rgba(255, 219, 205, .6)",
      accent: "#e6698d",
      accentDeep: "#b83f66",
      accentSoft: "#ffe3eb",
      panelInk: "#4d2938",
      fog: "rgba(255, 202, 193, .08)",
    },
    night: {
      name: "night",
      skyTop: "#1e2942",
      skyMid: "#26334e",
      skyBottom: "#4b3d49",
      sun: "#ffe9b8",
      sunGlow: "rgba(255, 217, 144, .32)",
      cloud: "rgba(130, 149, 183, .24)",
      mountainFar: "#263247",
      mountainNear: "#1a2537",
      grass: "#435540",
      grassDark: "#29382c",
      soilTop: "#422f2d",
      soilMid: "#2c1f23",
      soilBottom: "#120d12",
      strata: "rgba(255, 186, 112, .1)",
      strataDark: "rgba(0, 0, 0, .32)",
      beam: "#5c3c2c",
      beamDark: "#332017",
      beamLight: "#8e6044",
      rope: "#b58a5b",
      lantern: "#ffd080",
      glow: "rgba(255, 172, 83, .22)",
      dust: "rgba(255, 223, 166, .6)",
      accent: "#ff9c54",
      accentDeep: "#cb6a2c",
      accentSoft: "rgba(255, 156, 84, .2)",
      panelInk: "#f7e7ce",
      fog: "rgba(255, 170, 84, .06)",
    },
  };

  const TYPES = {
    small: { name: "小金块", kind: "gold", value: 100, weight: 1.05, radius: 21 },
    medium: { name: "中金块", kind: "gold", value: 250, weight: 2.55, radius: 31 },
    large: { name: "超大金块", kind: "gold", value: 500, weight: 6.8, radius: 46 },
    diamond: { name: "闪耀蓝钻", kind: "diamond", value: 600, weight: 0.48, radius: 23 },
    bag: { name: "神秘布袋", kind: "bag", value: 0, weight: 1.65, radius: 27 },
    rock: { name: "灰石头", kind: "rock", value: 20, weight: 5.4, radius: 30 },
    tnt: { name: "炸药桶", kind: "tnt", value: 0, weight: 2.8, radius: 29 },
  };

  const SHOP_ITEMS = [
    {
      id: "dynamite",
      icon: "💣",
      name: "炸药",
      price: 260,
      desc: "抓到石头一键炸碎，立刻收钩",
      repeat: true,
    },
    {
      id: "strength",
      icon: "💪",
      name: "大力药水",
      price: 420,
      desc: "下关拉钩速度翻倍，大金块也不费劲",
      repeat: false,
    },
    {
      id: "clover",
      icon: "🍀",
      name: "幸运四叶草",
      price: 360,
      desc: "下关神秘布袋开出大奖的概率提升",
      repeat: false,
    },
    {
      id: "polish",
      icon: "💎",
      name: "钻石抛光剂",
      price: 500,
      desc: "下关每颗蓝钻加价 $200",
      repeat: false,
    },
  ];

  const CSS_TEXT = `
    .mg-root {
      --mg-accent: #e89a35;
      --mg-accent-deep: #a75e17;
      --mg-accent-soft: #ffedc9;
      --mg-ink: #422816;
      --mg-muted: #8d684b;
      --mg-line: rgba(116, 70, 32, .22);
      --mg-panel: #fff9ec;
      --mg-panel-2: #ffefd3;
      --mg-stage: #2a1710;
      position: relative;
      width: 100%;
      max-width: 1080px;
      margin: 0 auto;
      color: var(--mg-ink);
      font-family: inherit;
      -webkit-tap-highlight-color: transparent;
    }
    .mg-root [hidden] { display: none !important; }
    .mg-root *, .mg-root *::before, .mg-root *::after { box-sizing: border-box; }
    .mg-shell {
      position: relative;
      padding: clamp(8px, 1.2vw, 14px);
      border: 1px solid var(--mg-line);
      border-radius: clamp(20px, 2.6vw, 30px);
      background:
        radial-gradient(ellipse at 88% 0%, rgba(255, 224, 161, .38), transparent 42%),
        linear-gradient(145deg, #fffaf0, #fff1d9 58%, #f8e1ba);
      box-shadow:
        0 22px 46px rgba(94, 54, 20, .18),
        inset 0 1px 0 rgba(255, 255, 255, .86);
      overflow: hidden;
    }
    .mg-root.mg-theme-night .mg-shell {
      border-color: rgba(255, 190, 118, .24);
      background:
        radial-gradient(ellipse at 88% 0%, rgba(255, 164, 77, .17), transparent 42%),
        linear-gradient(145deg, #2b2524, #201b1b 58%, #171315);
      box-shadow: 0 24px 48px rgba(0, 0, 0, .46), inset 0 1px 0 rgba(255, 226, 189, .08);
      color: #f7e6ce;
    }
    .mg-topbar {
      display: grid;
      grid-template-columns: auto minmax(180px, 1fr) auto;
      align-items: center;
      gap: clamp(8px, 1.5vw, 16px);
      padding: 2px 3px clamp(9px, 1.2vw, 13px);
    }
    .mg-hud-left, .mg-hud-right { display: flex; align-items: center; gap: 8px; }
    .mg-level, .mg-timer, .mg-coinbox, .mg-diamondbox {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      min-height: 38px;
      padding: 6px 11px;
      border: 1px solid var(--mg-line);
      border-radius: 13px;
      background: rgba(255, 252, 245, .82);
      box-shadow: 0 3px 9px rgba(101, 60, 26, .07), inset 0 1px 0 #fff;
      white-space: nowrap;
    }
    .mg-theme-night .mg-level, .mg-theme-night .mg-timer,
    .mg-theme-night .mg-coinbox, .mg-theme-night .mg-diamondbox {
      border-color: rgba(255, 210, 158, .18);
      background: rgba(62, 48, 42, .72);
      box-shadow: inset 0 1px 0 rgba(255, 255, 255, .05);
    }
    .mg-level { font-weight: 850; color: var(--mg-accent-deep); letter-spacing: .02em; }
    .mg-theme-night .mg-level { color: #ffc076; }
    .mg-timer { font-variant-numeric: tabular-nums; font-weight: 800; }
    .mg-timer b { font-size: 1.12rem; line-height: 1; }
    .mg-timer small { color: var(--mg-muted); font-size: .72rem; }
    .mg-timer.is-urgent {
      color: #c73523;
      border-color: rgba(204, 63, 38, .36);
      background: #fff0e7;
      animation: mgTimerPulse .8s ease-in-out infinite;
    }
    .mg-theme-night .mg-timer.is-urgent { background: rgba(110, 35, 26, .74); color: #ffb09a; }
    .mg-progress { min-width: 0; }
    .mg-progress-head {
      display: flex;
      align-items: baseline;
      justify-content: space-between;
      gap: 10px;
      margin: 0 2px 5px;
      font-size: .75rem;
      font-weight: 750;
      color: var(--mg-muted);
    }
    .mg-theme-night .mg-progress-head { color: #cbae90; }
    .mg-progress-head b { color: var(--mg-ink); font-size: .86rem; font-variant-numeric: tabular-nums; }
    .mg-theme-night .mg-progress-head b { color: #ffe1b4; }
    .mg-progress-head .mg-target { color: var(--mg-muted); font-weight: 700; }
    .mg-progress-track {
      position: relative;
      height: 10px;
      overflow: hidden;
      border: 1px solid rgba(118, 75, 35, .18);
      border-radius: 999px;
      background: rgba(118, 74, 34, .14);
      box-shadow: inset 0 2px 4px rgba(82, 46, 17, .12);
    }
    .mg-theme-night .mg-progress-track { border-color: rgba(255, 211, 157, .12); background: rgba(0, 0, 0, .3); }
    .mg-progress-track > i {
      display: block;
      width: 0%;
      height: 100%;
      border-radius: inherit;
      background: linear-gradient(90deg, #f5be50, #e98d2d 54%, #b96219);
      box-shadow: 0 0 12px rgba(245, 177, 63, .48), inset 0 1px 0 rgba(255, 250, 213, .72);
      transition: width .18s ease-out;
    }
    .mg-progress.is-achieved .mg-progress-track > i {
      background: linear-gradient(90deg, #8fd675, #58b96c 55%, #2c8d5b);
      box-shadow: 0 0 14px rgba(97, 194, 119, .5), inset 0 1px 0 rgba(234, 255, 224, .8);
    }
    .mg-buffline {
      display: flex;
      flex-wrap: wrap;
      gap: 4px;
      min-height: 0;
      margin-top: 5px;
    }
    .mg-buffline:empty { display: none; }
    .mg-buff {
      display: inline-flex;
      align-items: center;
      gap: 3px;
      padding: 2px 6px;
      border: 1px solid rgba(180, 112, 35, .22);
      border-radius: 999px;
      background: rgba(255, 246, 221, .8);
      color: #7d4d18;
      font-size: .64rem;
      font-weight: 800;
      line-height: 1.4;
    }
    .mg-theme-night .mg-buff { border-color: rgba(255, 194, 126, .2); background: rgba(255, 183, 102, .1); color: #ffd18c; }
    .mg-hud-right { justify-content: flex-end; }
    .mg-coinbox, .mg-diamondbox { gap: 5px; min-height: 38px; padding: 5px 9px; }
    .mg-coinbox > span, .mg-diamondbox > span { font-size: 1.05rem; line-height: 1; }
    .mg-coinbox div { display: flex; flex-direction: column; line-height: 1.06; }
    .mg-coinbox small, .mg-diamondbox small { color: var(--mg-muted); font-size: .58rem; font-weight: 750; }
    .mg-theme-night .mg-coinbox small, .mg-theme-night .mg-diamondbox small { color: #bfa182; }
    .mg-coinbox b, .mg-diamondbox b { font-size: .9rem; font-variant-numeric: tabular-nums; letter-spacing: .01em; }
    .mg-mute {
      display: inline-grid;
      place-items: center;
      width: 38px;
      height: 38px;
      padding: 0;
      border: 1px solid var(--mg-line);
      border-radius: 12px;
      background: rgba(255, 252, 245, .82);
      color: inherit;
      font: inherit;
      font-size: 1rem;
      cursor: pointer;
      box-shadow: 0 3px 9px rgba(101, 60, 26, .07), inset 0 1px 0 #fff;
    }
    .mg-mute:hover { background: #fff2d8; }
    .mg-theme-night .mg-mute { border-color: rgba(255, 210, 158, .18); background: rgba(62, 48, 42, .72); box-shadow: inset 0 1px 0 rgba(255, 255, 255, .05); }
    .mg-mute:focus-visible, .mg-btn:focus-visible, .mg-modal button:focus-visible {
      outline: 3px solid var(--mg-accent);
      outline-offset: 2px;
    }
    .mg-stage {
      position: relative;
      overflow: hidden;
      border-radius: clamp(15px, 2vw, 22px);
      background: var(--mg-stage);
      box-shadow:
        inset 0 0 0 1px rgba(255, 225, 170, .16),
        0 8px 22px rgba(72, 39, 17, .22);
      isolation: isolate;
    }
    .mg-stage::after {
      content: "";
      position: absolute;
      inset: 0;
      z-index: 2;
      border-radius: inherit;
      pointer-events: none;
      box-shadow: inset 0 0 60px rgba(31, 14, 8, .26);
    }
    .mg-canvas {
      display: block;
      width: 100%;
      height: auto;
      aspect-ratio: 960 / 660;
      cursor: crosshair;
      touch-action: manipulation;
      outline: none;
      user-select: none;
    }
    .mg-canvas:focus-visible { box-shadow: inset 0 0 0 4px var(--mg-accent); }
    .mg-stage-tag {
      position: absolute;
      top: clamp(8px, 1.2vw, 14px);
      left: clamp(8px, 1.2vw, 14px);
      z-index: 3;
      display: inline-flex;
      align-items: center;
      gap: 5px;
      padding: 5px 9px;
      border: 1px solid rgba(255, 230, 176, .22);
      border-radius: 999px;
      background: rgba(39, 21, 14, .46);
      color: #ffe8b8;
      font-size: clamp(.58rem, .9vw, .7rem);
      font-weight: 750;
      letter-spacing: .03em;
      backdrop-filter: blur(7px);
      pointer-events: none;
    }
    .mg-avatar-dock {
      position: absolute;
      top: clamp(7px, 1.2vw, 14px);
      right: clamp(7px, 1.2vw, 14px);
      z-index: 4;
      width: clamp(58px, 7.4vw, 84px);
      pointer-events: none;
    }
    .mg-avatar-ring {
      position: relative;
      width: 100%;
      aspect-ratio: 1;
      padding: 3px;
      border-radius: 50%;
      background: conic-gradient(from -35deg, #ffe9a7, #ef9b2f, #b95d17, #ffe9a7);
      box-shadow:
        0 6px 18px rgba(41, 18, 7, .4),
        0 0 0 2px rgba(255, 248, 220, .26),
        inset 0 0 0 1px rgba(107, 54, 14, .35);
      transition: transform .2s ease, filter .2s ease;
    }
    .mg-avatar-ring::after {
      content: "";
      position: absolute;
      right: 3px;
      bottom: 0;
      width: 22%;
      aspect-ratio: 1;
      border-radius: 50%;
      background: radial-gradient(circle at 35% 30%, #fff4cf, #ec9c2e 62%, #a95b17);
      border: 1px solid rgba(255, 248, 215, .8);
      box-shadow: 0 2px 5px rgba(48, 20, 5, .3);
      font-size: 8px;
    }
    .mg-avatar-ring img {
      display: block;
      width: 100%;
      height: 100%;
      border-radius: 50%;
      border: 2px solid rgba(255, 248, 228, .92);
      object-fit: cover;
      background: #f4d49d;
    }
    .mg-avatar-dock.is-happy .mg-avatar-ring {
      animation: mgAvatarHappy .55s ease-in-out 2;
      filter: drop-shadow(0 0 12px rgba(255, 205, 85, .72));
    }
    .mg-avatar-dock.is-worried .mg-avatar-ring {
      filter: saturate(.88) drop-shadow(0 0 9px rgba(238, 113, 71, .38));
    }
    .mg-avatar-dock.is-worried .mg-avatar-ring::before {
      content: "💦";
      position: absolute;
      top: -2px;
      left: -3px;
      z-index: 3;
      font-size: clamp(13px, 1.8vw, 19px);
      filter: drop-shadow(0 2px 3px rgba(42, 20, 8, .4));
      animation: mgSweat 1.4s ease-in-out infinite;
    }
    .mg-mood-bubble {
      position: absolute;
      top: 12px;
      right: calc(100% + 9px);
      width: max-content;
      max-width: min(220px, 27vw);
      padding: 8px 11px;
      border: 1px solid rgba(234, 190, 123, .82);
      border-radius: 14px 14px 4px 14px;
      background: rgba(255, 250, 236, .96);
      color: #5a351d;
      box-shadow: 0 6px 16px rgba(44, 20, 7, .25), inset 0 1px 0 #fff;
      font-size: clamp(.68rem, 1vw, .8rem);
      font-weight: 750;
      line-height: 1.45;
      text-align: left;
      opacity: 0;
      transform: translateY(5px) scale(.96);
      transform-origin: right top;
      transition: opacity .2s ease, transform .2s ease;
      pointer-events: none;
    }
    .mg-mood-bubble::after {
      content: "";
      position: absolute;
      top: 8px;
      right: -6px;
      width: 10px;
      height: 10px;
      border-top: 1px solid rgba(234, 190, 123, .82);
      border-right: 1px solid rgba(234, 190, 123, .82);
      background: rgba(255, 250, 236, .96);
      transform: rotate(45deg);
    }
    .mg-avatar-dock.has-mood .mg-mood-bubble { opacity: 1; transform: translateY(0) scale(1); }
    .mg-avatar-dock.is-worried .mg-mood-bubble { border-color: rgba(208, 110, 66, .8); color: #8b351c; }
    .mg-pause-chip {
      position: absolute;
      top: 50%;
      left: 50%;
      z-index: 8;
      transform: translate(-50%, -50%);
      padding: 12px 20px;
      border: 1px solid rgba(255, 231, 185, .44);
      border-radius: 999px;
      background: rgba(39, 21, 14, .78);
      color: #ffe8b8;
      box-shadow: 0 10px 28px rgba(0, 0, 0, .3);
      font-size: 1rem;
      font-weight: 800;
      backdrop-filter: blur(9px);
    }
    .mg-overlay {
      position: absolute;
      inset: 0;
      z-index: 10;
      display: grid;
      place-items: center;
      padding: clamp(12px, 2.4vw, 26px);
      overflow: auto;
      background:
        radial-gradient(ellipse at 50% 18%, rgba(255, 211, 126, .15), transparent 48%),
        rgba(31, 17, 12, .58);
      backdrop-filter: blur(7px);
      animation: mgOverlayIn .22s ease both;
    }
    .mg-modal {
      position: relative;
      width: min(700px, 100%);
      max-height: 100%;
      overflow: auto;
      padding: clamp(18px, 2.8vw, 30px);
      border: 1px solid rgba(236, 196, 128, .74);
      border-radius: clamp(18px, 2.6vw, 27px);
      background:
        radial-gradient(ellipse at 86% 8%, rgba(255, 215, 137, .3), transparent 42%),
        linear-gradient(150deg, #fffdf7, #fff5e2 56%, #ffe9c5);
      color: #432817;
      box-shadow:
        0 24px 70px rgba(26, 12, 6, .48),
        inset 0 1px 0 rgba(255, 255, 255, .92);
      animation: mgModalIn .28s cubic-bezier(.2, .8, .2, 1) both;
    }
    .mg-modal::before {
      content: "";
      position: absolute;
      inset: 8px;
      border: 1px dashed rgba(189, 137, 66, .28);
      border-radius: inherit;
      pointer-events: none;
    }
    .mg-modal.mg-shop-modal {
      width: min(760px, 100%);
      background:
        radial-gradient(ellipse at 90% 0%, rgba(255, 228, 155, .5), transparent 42%),
        radial-gradient(ellipse at 8% 100%, rgba(255, 190, 130, .22), transparent 50%),
        linear-gradient(150deg, #fffdf7, #fff4df 56%, #ffe6bc);
    }
    .mg-modal.mg-over-modal {
      text-align: center;
    }
    .mg-kicker {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      margin-bottom: 7px;
      padding: 4px 9px;
      border: 1px solid rgba(184, 120, 42, .24);
      border-radius: 999px;
      background: rgba(255, 238, 197, .75);
      color: #9d5b1d;
      font-size: .66rem;
      font-weight: 850;
      letter-spacing: .08em;
    }
    .mg-modal h2, .mg-modal h3, .mg-modal p { margin: 0; }
    .mg-modal h2 {
      font-size: clamp(1.35rem, 3.5vw, 2.1rem);
      line-height: 1.15;
      letter-spacing: .01em;
    }
    .mg-modal h2 .mg-title-accent { color: #b7641c; }
    .mg-modal .mg-lead {
      margin-top: 9px;
      color: #7f5b3d;
      font-size: clamp(.78rem, 1.3vw, .9rem);
      line-height: 1.72;
    }
    .mg-intro-layout {
      display: grid;
      grid-template-columns: 128px minmax(0, 1fr);
      gap: clamp(14px, 2.6vw, 25px);
      align-items: center;
    }
    .mg-intro-art {
      position: relative;
      width: 100%;
      aspect-ratio: 1;
      padding: 5px;
      border-radius: 38% 38% 31% 31%;
      background: conic-gradient(from -40deg, #ffe9a7, #ed9d35, #bd641e, #ffe9a7);
      box-shadow: 0 12px 28px rgba(107, 56, 18, .23);
    }
    .mg-intro-art img {
      display: block;
      width: 100%;
      height: 100%;
      border-radius: 35% 35% 28% 28%;
      border: 3px solid #fff9e7;
      object-fit: cover;
      background: #f3d49a;
    }
    .mg-intro-art::after {
      content: "矿长";
      position: absolute;
      right: -5px;
      bottom: 1px;
      padding: 3px 7px;
      border: 1px solid #f1c98f;
      border-radius: 999px;
      background: #fff9e8;
      color: #a25a17;
      font-size: .62rem;
      font-weight: 850;
      box-shadow: 0 3px 8px rgba(83, 42, 12, .16);
    }
    .mg-chips { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 12px; }
    .mg-chip {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      padding: 4px 8px;
      border: 1px solid rgba(188, 126, 51, .2);
      border-radius: 999px;
      background: rgba(255, 250, 237, .82);
      color: #7c532e;
      font-size: .68rem;
      font-weight: 750;
      line-height: 1.4;
    }
    .mg-control-list {
      display: grid;
      gap: 6px;
      margin-top: 13px;
      padding: 10px 12px;
      border: 1px dashed rgba(185, 126, 50, .36);
      border-radius: 13px;
      background: rgba(255, 249, 234, .68);
      color: #76522f;
      font-size: .72rem;
      line-height: 1.55;
      text-align: left;
    }
    .mg-control-list b { color: #4c2d16; }
    .mg-primary, .mg-secondary, .mg-shop-buy, .mg-shop-continue {
      font: inherit;
      font-weight: 850;
      cursor: pointer;
      border-radius: 13px;
      transition: transform .16s ease, box-shadow .16s ease, filter .16s ease;
    }
    .mg-primary {
      width: 100%;
      min-height: 48px;
      margin-top: 15px;
      padding: 10px 18px;
      border: 1px solid #a95317;
      background: linear-gradient(165deg, #ffd78d, #f3a13e 56%, #db7b24);
      color: #45210b;
      font-size: 1rem;
      box-shadow: inset 0 1px 0 #fff4d0, 0 4px 0 #a45218, 0 10px 20px rgba(160, 79, 20, .23);
    }
    .mg-primary:hover { filter: brightness(1.04); transform: translateY(-1px); box-shadow: inset 0 1px 0 #fff4d0, 0 5px 0 #a45218, 0 12px 22px rgba(160, 79, 20, .26); }
    .mg-primary:active { transform: translateY(2px); box-shadow: inset 0 1px 0 #fff4d0, 0 1px 0 #a45218; }
    .mg-secondary {
      min-height: 42px;
      padding: 8px 16px;
      border: 1px solid rgba(153, 101, 47, .28);
      background: #fff9ec;
      color: #64401f;
      box-shadow: 0 2px 7px rgba(95, 53, 17, .08);
    }
    .mg-secondary:hover { background: #fff0d3; }
    .mg-shop-head {
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      gap: 14px;
    }
    .mg-shop-balance {
      flex: none;
      display: flex;
      align-items: center;
      gap: 7px;
      padding: 8px 12px;
      border: 1px solid rgba(176, 111, 38, .25);
      border-radius: 14px;
      background: rgba(255, 248, 229, .9);
      box-shadow: inset 0 1px 0 #fff;
      font-weight: 850;
      font-variant-numeric: tabular-nums;
      color: #8e5015;
      white-space: nowrap;
    }
    .mg-shop-balance small { display: block; color: #a88058; font-size: .58rem; font-weight: 750; }
    .mg-shop-grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 9px;
      margin-top: 15px;
    }
    .mg-shop-item {
      display: flex;
      gap: 9px;
      min-width: 0;
      padding: 10px;
      border: 1px solid rgba(183, 124, 51, .22);
      border-radius: 15px;
      background: rgba(255, 251, 240, .76);
      box-shadow: inset 0 1px 0 #fff;
      transition: border-color .2s ease, background .2s ease;
    }
    .mg-shop-item.is-owned { border-color: rgba(85, 156, 92, .45); background: rgba(237, 255, 232, .76); }
    .mg-shop-icon {
      display: grid;
      place-items: center;
      flex: none;
      width: 39px;
      height: 39px;
      border: 1px solid rgba(183, 124, 51, .22);
      border-radius: 12px;
      background: linear-gradient(145deg, #fff9e9, #ffe8be);
      font-size: 1.35rem;
      box-shadow: inset 0 1px 0 #fff;
    }
    .mg-shop-body { display: flex; flex: 1; min-width: 0; flex-direction: column; gap: 3px; }
    .mg-shop-name { display: flex; align-items: baseline; justify-content: space-between; gap: 7px; font-size: .84rem; font-weight: 850; }
    .mg-shop-price { color: #a65d16; font-size: .72rem; font-variant-numeric: tabular-nums; white-space: nowrap; }
    .mg-shop-desc { color: #896542; font-size: .67rem; line-height: 1.45; }
    .mg-shop-buy {
      align-self: stretch;
      margin-top: 3px;
      min-height: 30px;
      padding: 4px 9px;
      border: 1px solid rgba(168, 96, 25, .35);
      border-radius: 9px;
      background: linear-gradient(180deg, #fff2cf, #ffdf9d);
      color: #7a4213;
      font-size: .7rem;
      box-shadow: 0 2px 0 rgba(175, 103, 29, .2);
    }
    .mg-shop-buy:hover:not(:disabled) { filter: brightness(1.04); transform: translateY(-1px); }
    .mg-shop-buy:disabled { cursor: not-allowed; opacity: .5; filter: grayscale(.25); }
    .mg-shop-item.is-owned .mg-shop-buy { border-color: rgba(76, 150, 84, .35); background: #dff5d8; color: #2f7136; opacity: .8; }
    .mg-shop-footer {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      margin-top: 16px;
      padding-top: 12px;
      border-top: 1px dashed rgba(177, 117, 47, .25);
    }
    .mg-shop-footer .mg-next-note { color: #84603e; font-size: .69rem; line-height: 1.45; }
    .mg-shop-continue {
      flex: none;
      min-height: 42px;
      padding: 8px 16px;
      border: 1px solid #a95317;
      background: linear-gradient(165deg, #ffd78d, #f3a13e 56%, #db7b24);
      color: #45210b;
      box-shadow: inset 0 1px 0 #fff4d0, 0 3px 0 #a45218;
    }
    .mg-shop-continue:hover { filter: brightness(1.04); transform: translateY(-1px); }
    .mg-shop-continue:active { transform: translateY(2px); box-shadow: inset 0 1px 0 #fff4d0, 0 1px 0 #a45218; }
    .mg-over-emblem {
      display: grid;
      place-items: center;
      width: 66px;
      height: 66px;
      margin: 0 auto 11px;
      border: 2px solid rgba(188, 125, 44, .42);
      border-radius: 50%;
      background: radial-gradient(circle at 34% 28%, #fff9d9, #ffd66c 52%, #d98622);
      box-shadow: 0 8px 18px rgba(157, 90, 26, .22), inset 0 1px 0 #fffbe9;
      font-size: 2rem;
    }
    .mg-over-stats {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 8px;
      margin-top: 15px;
    }
    .mg-over-stat {
      padding: 10px 7px;
      border: 1px solid rgba(181, 120, 48, .2);
      border-radius: 13px;
      background: rgba(255, 251, 238, .8);
      box-shadow: inset 0 1px 0 #fff;
    }
    .mg-over-stat small { display: block; color: #99714d; font-size: .62rem; font-weight: 750; }
    .mg-over-stat b { display: block; margin-top: 4px; color: #633916; font-size: clamp(.95rem, 2.2vw, 1.24rem); font-variant-numeric: tabular-nums; }
    .mg-over-actions { display: flex; align-items: center; justify-content: center; gap: 9px; margin-top: 16px; }
    .mg-over-actions .mg-primary { margin-top: 0; width: auto; min-width: 150px; }
    .mg-small-note { margin-top: 10px; color: #a17d5a; font-size: .64rem; line-height: 1.5; text-align: center; }
    .mg-actionbar {
      display: flex;
      align-items: center;
      gap: 8px;
      padding: clamp(9px, 1.3vw, 13px) 3px 1px;
    }
    .mg-btn {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      min-height: 42px;
      padding: 8px 14px;
      border: 1px solid rgba(161, 100, 34, .3);
      border-radius: 12px;
      background: #fff9ec;
      color: #5f3b1c;
      font: inherit;
      font-size: .78rem;
      font-weight: 850;
      cursor: pointer;
      box-shadow: 0 3px 8px rgba(92, 52, 18, .08), inset 0 1px 0 #fff;
      transition: transform .15s ease, filter .15s ease, box-shadow .15s ease;
    }
    .mg-btn:hover:not(:disabled) { transform: translateY(-1px); filter: brightness(1.02); }
    .mg-btn:active:not(:disabled) { transform: translateY(1px); }
    .mg-btn:disabled { cursor: not-allowed; opacity: .44; filter: grayscale(.35); }
    .mg-btn kbd {
      padding: 1px 4px;
      border: 1px solid rgba(131, 82, 31, .24);
      border-radius: 4px;
      background: rgba(255, 248, 226, .8);
      color: #8c653e;
      font: inherit;
      font-size: .57rem;
      font-weight: 750;
    }
    .mg-btn.mg-launch {
      border-color: #a95d1d;
      background: linear-gradient(165deg, #ffd88f, #f4a642 58%, #e2872b);
      color: #46230d;
      box-shadow: inset 0 1px 0 #fff4d0, 0 3px 0 #a45a1c;
    }
    .mg-theme-night .mg-btn.mg-launch { color: #31170a; }
    .mg-btn.mg-bomb {
      border-color: rgba(174, 70, 42, .35);
      background: linear-gradient(165deg, #ffe8d5, #ffc8a7);
      color: #7a301a;
    }
    .mg-btn.mg-bomb.is-urgent {
      border-color: #c94c2a;
      background: linear-gradient(165deg, #ffc08e, #ff8e64);
      animation: mgBombPulse .85s ease-in-out infinite;
    }
    .mg-btn .mg-count {
      display: inline-block;
      padding: 1px 5px;
      border-radius: 999px;
      background: rgba(92, 42, 13, .12);
      font-size: .64rem;
      font-variant-numeric: tabular-nums;
    }
    .mg-hint {
      min-width: 0;
      margin-left: auto;
      color: #8e6847;
      font-size: .68rem;
      font-weight: 650;
      line-height: 1.45;
      text-align: right;
    }
    .mg-theme-night .mg-level,
    .mg-theme-night .mg-timer,
    .mg-theme-night .mg-coinbox,
    .mg-theme-night .mg-diamondbox,
    .mg-theme-night .mg-mute,
    .mg-theme-night .mg-btn,
    .mg-theme-night .mg-hint { color: #f0d9ba; }
    .mg-theme-night .mg-btn { border-color: rgba(255, 213, 163, .16); background: rgba(64, 49, 42, .75); box-shadow: inset 0 1px 0 rgba(255, 255, 255, .05); }
    .mg-theme-night .mg-btn.mg-launch { color: #321809; }
    .mg-theme-night .mg-btn.mg-bomb { color: #ffc3a8; }
    .mg-theme-night .mg-hint { color: #bda183; }
    .mg-sr-only {
      position: absolute !important;
      width: 1px !important;
      height: 1px !important;
      padding: 0 !important;
      margin: -1px !important;
      overflow: hidden !important;
      clip: rect(0, 0, 0, 0) !important;
      white-space: nowrap !important;
      border: 0 !important;
    }
    @keyframes mgTimerPulse { 0%, 100% { transform: scale(1); } 50% { transform: scale(1.035); } }
    @keyframes mgBombPulse { 0%, 100% { box-shadow: 0 0 0 0 rgba(202, 72, 39, .2), inset 0 1px 0 #fff; } 50% { box-shadow: 0 0 0 6px rgba(202, 72, 39, 0), inset 0 1px 0 #fff; } }
    @keyframes mgAvatarHappy { 0%, 100% { transform: rotate(0deg) scale(1); } 25% { transform: rotate(-4deg) scale(1.05); } 75% { transform: rotate(4deg) scale(1.05); } }
    @keyframes mgSweat { 0%, 100% { transform: translateY(0) rotate(4deg); opacity: .9; } 50% { transform: translateY(4px) rotate(-4deg); opacity: .58; } }
    @keyframes mgOverlayIn { from { opacity: 0; } to { opacity: 1; } }
    @keyframes mgModalIn { from { opacity: 0; transform: translateY(8px) scale(.985); } to { opacity: 1; transform: translateY(0) scale(1); } }
    @media (max-width: 760px) {
      .mg-shell { padding: 8px; border-radius: 20px; }
      .mg-topbar { grid-template-columns: minmax(0, 1fr) auto; gap: 7px; padding-bottom: 8px; }
      .mg-progress { grid-column: 1 / -1; grid-row: 2; }
      .mg-progress-head { margin-top: 1px; }
      .mg-hud-right { gap: 5px; }
      .mg-level, .mg-timer { min-height: 34px; padding: 4px 8px; font-size: .76rem; }
      .mg-timer b { font-size: 1rem; }
      .mg-coinbox, .mg-diamondbox { min-height: 34px; padding: 4px 7px; }
      .mg-coinbox b, .mg-diamondbox b { font-size: .78rem; }
      .mg-mute { width: 34px; height: 34px; }
      .mg-stage-tag { display: none; }
      .mg-mood-bubble { max-width: min(170px, 42vw); font-size: .66rem; padding: 7px 9px; }
      .mg-modal { padding: 17px; border-radius: 18px; }
      .mg-intro-layout { grid-template-columns: 88px minmax(0, 1fr); gap: 12px; }
      .mg-intro-art::after { font-size: .58rem; }
      .mg-shop-head { flex-direction: column; gap: 8px; }
      .mg-shop-balance { align-self: flex-start; }
      .mg-shop-grid { grid-template-columns: 1fr; }
      .mg-shop-footer { flex-direction: column; align-items: stretch; }
      .mg-shop-continue { width: 100%; }
      .mg-over-stats { gap: 5px; }
      .mg-actionbar { flex-wrap: wrap; }
      .mg-hint { order: 3; width: 100%; margin-left: 0; text-align: left; }
      .mg-btn { flex: 1; justify-content: center; }
    }
    @media (max-width: 470px) {
      .mg-coinbox small, .mg-diamondbox small { display: none; }
      .mg-coinbox, .mg-diamondbox { padding: 4px 6px; }
      .mg-level { font-size: .7rem; }
      .mg-buff { font-size: .58rem; }
      .mg-intro-layout { grid-template-columns: 70px minmax(0, 1fr); }
      .mg-control-list { font-size: .67rem; padding: 8px 9px; }
      .mg-over-stats { grid-template-columns: repeat(3, minmax(0, 1fr)); }
      .mg-over-stat { padding: 8px 4px; }
      .mg-over-stat small { font-size: .56rem; }
      .mg-over-stat b { font-size: .85rem; }
      .mg-mood-bubble { display: none; }
      .mg-btn kbd { display: none; }
    }
    @media (prefers-reduced-motion: reduce) {
      .mg-root *, .mg-root *::before, .mg-root *::after {
        animation-duration: .001ms !important;
        animation-iteration-count: 1 !important;
        transition-duration: .001ms !important;
      }
    }
  `;

  /* ==================== 小工具 ==================== */
  function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
  }

  function randRange(min, max) {
    return min + Math.random() * (max - min);
  }

  function money(value) {
    const number = Math.max(0, Math.round(Number(value) || 0));
    return "$" + number.toLocaleString("en-US");
  }

  function makeElement(tag, className, text) {
    const node = doc.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function mulberry32(seed) {
    let a = seed >>> 0;
    return function random() {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function pointSegmentDistance(px, py, x1, y1, x2, y2) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const lengthSq = dx * dx + dy * dy;
    if (lengthSq <= 0.0001) return { distance: Math.hypot(px - x1, py - y1), t: 0 };
    let t = ((px - x1) * dx + (py - y1) * dy) / lengthSq;
    t = clamp(t, 0, 1);
    const qx = x1 + dx * t;
    const qy = y1 + dy * t;
    return { distance: Math.hypot(px - qx, py - qy), t };
  }

  function targetForLevel(level) {
    if (level <= 1) return 650;
    if (level === 2) return 1400;
    if (level === 3) return 2300;
    // 前 3 关严格遵循 650 → 1400 → 2300；之后每关 +$900 无尽攀升。
    return 2300 + (level - 3) * 900;
  }

  function roundRect(ctx, x, y, w, h, r) {
    const radius = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2);
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.arcTo(x + w, y, x + w, y + h, radius);
    ctx.arcTo(x + w, y + h, x, y + h, radius);
    ctx.arcTo(x, y + h, x, y, radius);
    ctx.arcTo(x, y, x + w, y, radius);
    ctx.closePath();
  }

  function drawStar(ctx, x, y, radius, points, color, alpha) {
    ctx.save();
    ctx.translate(x, y);
    ctx.globalAlpha = alpha == null ? 1 : alpha;
    ctx.fillStyle = color;
    ctx.beginPath();
    for (let i = 0; i < points * 2; i += 1) {
      const r = i % 2 === 0 ? radius : radius * 0.34;
      const angle = (i / (points * 2)) * TAU - Math.PI / 2;
      const px = Math.cos(angle) * r;
      const py = Math.sin(angle) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  /* ==================== Web Audio 合成音效 ==================== */
  class MinerAudio {
    constructor() {
      this.ctx = null;
      this.master = null;
      this.noiseBuffer = null;
      this.muted = false;
      this.volume = 0.88;
      this.unsubscribeSfx = global.CapybaraArcadeAudio?.subscribe?.(() => this.syncGain());
    }

    ensure() {
      if (!this.ctx || this.ctx.state === "closed") {
        const AudioCtor = global.AudioContext || global.webkitAudioContext;
        if (!AudioCtor) return null;
        try {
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
          const length = Math.floor(this.ctx.sampleRate * 0.55);
          const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
          const data = buffer.getChannelData(0);
          for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1;
          this.noiseBuffer = buffer;
        } catch (error) {
          this.ctx = null;
          this.master = null;
          return null;
        }
      }
      if (this.ctx.state === "suspended" || this.ctx.state === "interrupted") {
        try {
          this.ctx.resume().catch(() => {});
        } catch (error) {
          /* 浏览器拒绝恢复时保持静默。 */
        }
      }
      return this.ctx;
    }

    unlockFromGesture() {
      global.CapybaraArcadeAudio?.unlock?.();
      this.ensure();
    }

    isSfxEnabled() {
      return !this.muted && global.CapybaraArcadeAudio?.isSfxEnabled?.() !== false;
    }

    syncGain() {
      if (this.master) this.master.gain.value = this.isSfxEnabled() ? this.volume : 0;
    }

    setMuted(muted) {
      this.muted = Boolean(muted);
      this.syncGain();
    }

    tone(freq, duration, type, gainValue, slideTo, delay) {
      if (!this.isSfxEnabled()) return;
      const ctx = this.ensure();
      if (!ctx || !this.master) return;
      const start = ctx.currentTime + (delay || 0);
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type || "sine";
      osc.frequency.setValueAtTime(Math.max(30, freq), start);
      if (slideTo) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), start + duration);
      }
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, gainValue ? Math.min(0.42, gainValue * 2.6) : 0.28), start + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + Math.max(0.04, duration));
      osc.connect(gain);
      gain.connect(this.master);
      osc.start(start);
      osc.stop(start + duration + 0.05);
    }

    noise(duration, gainValue, cutoff, delay) {
      if (!this.isSfxEnabled()) return;
      const ctx = this.ensure();
      if (!ctx || !this.master || !this.noiseBuffer) return;
      const start = ctx.currentTime + (delay || 0);
      const source = ctx.createBufferSource();
      source.buffer = this.noiseBuffer;
      const filter = ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.setValueAtTime(cutoff || 1200, start);
      filter.Q.value = 0.7;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(Math.max(0.0002, gainValue ? Math.min(0.42, gainValue * 2.6) : 0.28), start);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
      source.connect(filter);
      filter.connect(gain);
      gain.connect(this.master);
      source.start(start);
      source.stop(start + duration + 0.02);
    }

    launch() {
      this.tone(620, 0.14, "triangle", 0.05, 1180);
      this.noise(0.11, 0.035, 1900);
    }

    metal() {
      this.tone(1780, 0.12, "triangle", 0.09, 1420);
      this.tone(2520, 0.16, "sine", 0.055, 2180, 0.012);
    }

    dull() {
      this.tone(118, 0.11, "square", 0.055, 86);
      this.noise(0.08, 0.025, 420);
    }

    reel() {
      this.tone(240, 0.07, "triangle", 0.04, 142);
    }

    coin() {
      this.tone(1180, 0.09, "sine", 0.08, 1580);
      this.tone(1770, 0.13, "sine", 0.055, 2210, 0.06);
    }

    bag() {
      this.tone(620, 0.1, "triangle", 0.045, 920);
      this.tone(920, 0.14, "triangle", 0.05, 1440, 0.07);
      this.tone(1340, 0.2, "sine", 0.045, 1880, 0.15);
    }

    buy() {
      this.tone(780, 0.08, "triangle", 0.05, 980);
      this.tone(1180, 0.15, "sine", 0.06, 1620, 0.07);
    }

    tick() {
      this.tone(720, 0.05, "square", 0.025, 650);
    }

    explode() {
      this.noise(0.48, 0.2, 520);
      this.tone(74, 0.42, "sine", 0.15, 36);
      this.tone(160, 0.24, "sawtooth", 0.06, 42, 0.01);
    }

    clear() {
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((freq, index) => {
        this.tone(freq, 0.3, "triangle", 0.075, freq * 1.005, index * 0.11);
        this.tone(freq * 2, 0.18, "sine", 0.025, freq * 2, index * 0.11);
      });
    }

    over() {
      this.tone(392, 0.32, "triangle", 0.07, 330);
      this.tone(293.66, 0.42, "sine", 0.06, 220, 0.18);
      this.tone(196, 0.5, "sine", 0.04, 146, 0.38);
    }

    close() {
      this.unsubscribeSfx?.();
      if (this.ctx) {
        try {
          this.ctx.close().catch(() => {});
        } catch (error) {
          /* noop */
        }
      }
      this.ctx = null;
      this.master = null;
      this.noiseBuffer = null;
    }
  }

  /* ==================== 游戏主体 ==================== */
  class MinerGame {
    constructor(containerEl, hostApi) {
      this.container = containerEl;
      this.host = hostApi || {};
      this.doc = containerEl.ownerDocument || doc;
      this.win = this.doc.defaultView || global;
      this.disposed = false;
      this.refs = {};
      this.ctx = null;
      this.bgCanvas = null;
      this.themeName = "onsen";
      this.theme = THEMES.onsen;
      this.rafId = null;
      this.lastTs = 0;
      this.accumulator = 0;
      this.animTime = 0;
      this.hudClock = 0;
      this.lastTickSecond = 0;
      this.resizeObserver = null;
      this.themeObserver = null;
      this.listeners = [];
      this.audio = new MinerAudio();
      this.mood = { kind: "calm", text: "", until: 0, sticky: false };
      this._buffSignature = "";
      this._levelSeed = 1;
      this._autoPaused = false;
      this._shopFocus = false;

      const buffs = () => ({ strength: false, clover: false, polish: false });
      this.state = {
        phase: "intro",
        paused: false,
        level: 1,
        timeLeft: LEVEL_TIME,
        levelEarned: 0,
        coins: 0,
        totalGold: 0,
        diamonds: 0,
        dynamite: 1,
        activeBuffs: buffs(),
        pendingBuffs: buffs(),
        objects: [],
        particles: [],
        floats: [],
        rings: [],
        shake: 0,
        flash: 0,
        achieved: false,
        reported: false,
      };
      this.hook = this.newHook();
    }

    newHook() {
      return {
        mode: "swing",
        phase: Math.random() * TAU,
        angle: 0,
        len: REST_LEN,
        grabbed: null,
        reelClock: 0,
        hitPulse: 0,
      };
    }

    init() {
      this.buildDom();
      this.bindEvents();
      this.applyTheme((this.doc.body && this.doc.body.dataset.theme) || "onsen", true);
      this.resize();
      this.resetRun();
      this.prepareLevel(1);
      this.state.phase = "intro";
      this.showIntro();
      this.updateHud(true);
      this.startLoop();
    }

    /* ---------- DOM ---------- */
    buildDom() {
      const root = makeElement("div", "mg-root");
      const style = this.doc.createElement("style");
      style.textContent = CSS_TEXT;
      root.appendChild(style);
      const shell = makeElement("div", "mg-shell");
      shell.innerHTML = `
        <div class="mg-topbar">
          <div class="mg-hud-left">
            <span class="mg-level">第 1 关</span>
            <span class="mg-timer"><span aria-hidden="true">⏳</span><b>60</b><small>s</small></span>
          </div>
          <div class="mg-progress">
            <div class="mg-progress-head">
              <span>本关淘金</span>
              <span><b class="mg-earned">$0</b> <span class="mg-target">/ $650</span></span>
            </div>
            <div class="mg-progress-track"><i></i></div>
            <div class="mg-buffline"></div>
          </div>
          <div class="mg-hud-right">
            <div class="mg-coinbox" title="当前荷包金币">
              <span aria-hidden="true">🪙</span>
              <div><small>荷包</small><b class="mg-coins">$0</b></div>
            </div>
            <div class="mg-diamondbox" title="本局累计挖出的钻石">
              <span aria-hidden="true">💎</span>
              <div><small>钻石</small><b class="mg-diamond-count">0</b></div>
            </div>
            <button class="mg-mute" type="button" aria-label="静音" aria-pressed="false" title="静音">🔊</button>
          </div>
        </div>
        <div class="mg-stage">
          <canvas class="mg-canvas" width="960" height="660" tabindex="0" aria-label="黄金矿工游戏画布：点击或按空格放下抓钩"></canvas>
          <div class="mg-stage-tag" aria-hidden="true">⛏️ 噜噜矿井 · 黄金矿工</div>
          <div class="mg-avatar-dock" aria-live="polite">
            <div class="mg-mood-bubble"></div>
            <div class="mg-avatar-ring"><img alt="噜噜矿长头像" decoding="async"></div>
          </div>
          <div class="mg-pause-chip" hidden>⏸ 已暂停</div>
          <div class="mg-overlay" hidden></div>
        </div>
        <div class="mg-actionbar">
          <button class="mg-btn mg-launch" type="button"><span aria-hidden="true">🪝</span> 放钩 <kbd>空格</kbd></button>
          <button class="mg-btn mg-bomb" type="button"><span aria-hidden="true">💣</span> 炸石头 <span class="mg-count">×1</span></button>
          <span class="mg-hint">点击画布 / 空格 / ↓ 放钩 · 抓住石头按 ↑ / W / 右键扔炸药</span>
        </div>
      `;
      root.appendChild(shell);
      this.container.appendChild(root);

      const byClass = (name) => root.querySelector("." + name);
      this.refs = {
        root: root,
        style: style,
        shell: shell,
        level: byClass("mg-level"),
        timer: byClass("mg-timer"),
        timerNumber: byClass("mg-timer").querySelector("b"),
        progress: byClass("mg-progress"),
        earned: byClass("mg-earned"),
        target: byClass("mg-target"),
        progressFill: byClass("mg-progress-track").querySelector("i"),
        buffline: byClass("mg-buffline"),
        coins: byClass("mg-coins"),
        diamonds: byClass("mg-diamond-count"),
        mute: byClass("mg-mute"),
        stage: byClass("mg-stage"),
        canvas: byClass("mg-canvas"),
        avatarDock: byClass("mg-avatar-dock"),
        moodBubble: byClass("mg-mood-bubble"),
        pauseChip: byClass("mg-pause-chip"),
        overlay: byClass("mg-overlay"),
        launchBtn: byClass("mg-launch"),
        bombBtn: byClass("mg-bomb"),
        bombCount: byClass("mg-count"),
      };
      this.ctx = this.refs.canvas.getContext("2d");

      const avatar = root.querySelector(".mg-avatar-ring img");
      this.loadAvatar(avatar);
    }

    loadAvatar(image) {
      if (!image) return;
      let index = 0;
      image.src = AVATAR_PRIMARY;
      image.addEventListener("error", () => {
        if (index < AVATAR_FALLBACKS.length) {
          image.src = AVATAR_FALLBACKS[index];
          index += 1;
        }
      });
    }

    bindEvents() {
      const listen = (target, type, handler, options) => {
        if (!target) return;
        target.addEventListener(type, handler, options);
        this.listeners.push(() => target.removeEventListener(type, handler, options));
      };
      for (const type of ["pointerdown", "pointerup", "click", "contextmenu"]) {
        listen(this.refs.root, type, () => this.audio.unlockFromGesture(), true);
      }
      const canvas = this.refs.canvas;
      if (canvas) {
        listen(canvas, "pointerdown", (event) => {
          if (event.button !== undefined && event.button !== 0) return;
          try {
            canvas.focus({ preventScroll: true });
          } catch (error) {
            canvas.focus();
          }
        });
        listen(canvas, "click", () => {
          if (this.state.phase !== "running") return;
          this.launch();
        });
        listen(canvas, "contextmenu", (event) => {
          event.preventDefault();
          if (this.state.phase === "running") this.throwDynamite();
        });
      }
      listen(this.refs.launchBtn, "click", () => this.launch());
      listen(this.refs.bombBtn, "click", () => this.throwDynamite());
      listen(this.refs.mute, "click", () => this.toggleMute());
      listen(this.win, "keydown", (event) => this.handleKeyDown(event));
      listen(this.doc, "visibilitychange", () => this.handleVisibility());
      if (this.win.ResizeObserver) {
        this.resizeObserver = new this.win.ResizeObserver(() => {
          this.resize();
        });
        this.resizeObserver.observe(this.refs.stage);
      } else {
        listen(this.win, "resize", () => this.resize());
      }
      if (this.win.MutationObserver && this.doc.body) {
        this.themeObserver = new this.win.MutationObserver(() => {
          this.applyTheme(this.doc.body.dataset.theme || "onsen");
        });
        this.themeObserver.observe(this.doc.body, { attributes: true, attributeFilter: ["data-theme"] });
      }
    }

    handleKeyDown(event) {
      if (this.disposed) return;
      const target = event.target;
      const tagName = target && target.tagName ? target.tagName.toLowerCase() : "";
      if (tagName === "input" || tagName === "textarea" || tagName === "select" || (target && target.isContentEditable)) {
        return;
      }
      const key = event.key;
      if (!event.repeat && [" ", "Enter", "ArrowDown", "ArrowUp", "w", "W"].includes(key)) {
        this.audio.unlockFromGesture();
      }
      if (this.state.phase === "intro" && (key === " " || key === "Enter")) {
        event.preventDefault();
        this.startRun();
        return;
      }
      if (this.state.phase === "gameover" && key === "Enter") {
        event.preventDefault();
        this.retryRun();
        return;
      }
      if (this.state.phase !== "running" || this.state.paused) return;
      if (target && target.closest && target.closest("button, a")) return;
      if (key === " " || key === "ArrowDown") {
        event.preventDefault();
        if (!event.repeat) this.launch();
      } else if (key === "ArrowUp" || key === "w" || key === "W") {
        event.preventDefault();
        if (!event.repeat) this.throwDynamite();
      }
    }

    handleVisibility() {
      if (this.disposed) return;
      if (this.doc.hidden && this.state.phase === "running" && !this.state.paused) {
        this._autoPaused = true;
        this.pause();
      } else if (!this.doc.hidden && this._autoPaused) {
        this._autoPaused = false;
        this.resume();
      }
    }

    toggleMute() {
      const next = !this.audio.muted;
      this.audio.setMuted(next);
      this.refs.mute.textContent = next ? "🔇" : "🔊";
      this.refs.mute.setAttribute("aria-pressed", next ? "true" : "false");
      this.refs.mute.setAttribute("aria-label", next ? "取消静音" : "静音");
      this.refs.mute.title = next ? "取消静音" : "静音";
      if (!next) this.audio.tick();
    }

    /* ---------- 主题与尺寸 ---------- */
    applyTheme(name, silent) {
      const chosen = THEMES[name] ? name : "onsen";
      this.themeName = chosen;
      this.theme = THEMES[chosen];
      const root = this.refs.root;
      if (!root) return;
      root.style.setProperty("--mg-accent", this.theme.accent);
      root.style.setProperty("--mg-accent-deep", this.theme.accentDeep);
      root.style.setProperty("--mg-accent-soft", this.theme.accentSoft);
      root.classList.toggle("mg-theme-night", chosen === "night");
      this.bgCanvas = null;
      if (!silent && this.ctx) this.draw();
    }

    resize() {
      if (this.disposed || !this.refs.canvas || !this.refs.stage) return;
      const rect = this.refs.stage.getBoundingClientRect();
      const cssWidth = Math.max(280, rect.width || this.refs.stage.clientWidth || 960);
      const cssHeight = (cssWidth * H) / W;
      const dpr = clamp(this.win.devicePixelRatio || 1, 1, 2.5);
      this.refs.canvas.width = Math.max(280, Math.round(cssWidth * dpr));
      this.refs.canvas.height = Math.max(193, Math.round(cssHeight * dpr));
      this.ctx = this.refs.canvas.getContext("2d");
      this.draw();
    }

    /* ---------- 生命周期 ---------- */
    startLoop() {
      if (this.rafId || this.disposed) return;
      this.lastTs = 0;
      this.accumulator = 0;
      const frame = (ts) => {
        if (this.disposed) return;
        if (!this.lastTs) this.lastTs = ts;
        let delta = (ts - this.lastTs) / 1000;
        this.lastTs = ts;
        delta = clamp(delta, 0, 0.08);
        if (!this.state.paused) {
          this.animTime += delta;
          this.accumulator += delta;
          let steps = 0;
          while (this.accumulator >= STEP && steps < MAX_STEPS) {
            this.update(STEP);
            this.accumulator -= STEP;
            steps += 1;
          }
          if (steps >= MAX_STEPS) this.accumulator = 0;
          this.updateMood();
          this.draw();
        }
        this.rafId = this.win.requestAnimationFrame(frame);
      };
      this.rafId = this.win.requestAnimationFrame(frame);
    }

    stopLoop() {
      if (this.rafId) {
        this.win.cancelAnimationFrame(this.rafId);
        this.rafId = null;
      }
    }

    pause() {
      if (this.disposed || this.state.paused) return;
      this.state.paused = true;
      this.stopLoop();
      if (this.refs.pauseChip) this.refs.pauseChip.hidden = false;
      this.updateHud(true);
    }

    resume() {
      if (this.disposed || !this.state.paused) return;
      this.state.paused = false;
      if (this.refs.pauseChip) this.refs.pauseChip.hidden = true;
      this.startLoop();
      this.draw();
      this.updateHud(true);
    }

    onThemeChange(themeName) {
      this.applyTheme(themeName || (this.doc.body && this.doc.body.dataset.theme) || "onsen");
    }

    destroy() {
      if (this.disposed) return;
      this.disposed = true;
      this.stopLoop();
      this.audio.close();
      this.listeners.forEach((remove) => {
        try {
          remove();
        } catch (error) {
          /* noop */
        }
      });
      this.listeners.length = 0;
      if (this.resizeObserver) {
        try {
          this.resizeObserver.disconnect();
        } catch (error) {
          /* noop */
        }
        this.resizeObserver = null;
      }
      if (this.themeObserver) {
        try {
          this.themeObserver.disconnect();
        } catch (error) {
          /* noop */
        }
        this.themeObserver = null;
      }
      this.state.objects = [];
      this.state.particles = [];
      this.state.floats = [];
      this.state.rings = [];
      this.bgCanvas = null;
      this.ctx = null;
      if (this.refs.root && this.refs.root.parentNode) {
        this.refs.root.parentNode.removeChild(this.refs.root);
      }
      this.refs = {};
    }

    /* ---------- 运行状态 ---------- */
    resetRun() {
      const buffs = () => ({ strength: false, clover: false, polish: false });
      this.state.phase = "intro";
      this.state.level = 1;
      this.state.timeLeft = LEVEL_TIME;
      this.state.levelEarned = 0;
      this.state.coins = 0;
      this.state.totalGold = 0;
      this.state.diamonds = 0;
      this.state.dynamite = 1;
      this.state.activeBuffs = buffs();
      this.state.pendingBuffs = buffs();
      this.state.objects = [];
      this.state.particles = [];
      this.state.floats = [];
      this.state.rings = [];
      this.state.shake = 0;
      this.state.flash = 0;
      this.state.achieved = false;
      this.state.reported = false;
      this.hook = this.newHook();
      this.lastTickSecond = Math.ceil(LEVEL_TIME);
      this.mood = { kind: "calm", text: "", until: 0, sticky: false };
      this.clearMood();
    }

    prepareLevel(level) {
      this.state.level = level;
      this.state.timeLeft = LEVEL_TIME;
      this.state.levelEarned = 0;
      this.state.achieved = false;
      this.state.particles = [];
      this.state.floats = [];
      this.state.rings = [];
      this.state.shake = 0;
      this.state.flash = 0;
      this.state.activeBuffs = {
        strength: Boolean(this.state.pendingBuffs.strength),
        clover: Boolean(this.state.pendingBuffs.clover),
        polish: Boolean(this.state.pendingBuffs.polish),
      };
      this.state.pendingBuffs = { strength: false, clover: false, polish: false };
      this._levelSeed = ((Date.now() & 0xffffffff) ^ Math.imul(level + 17, 2654435761)) >>> 0;
      this.state.objects = this.generateTreasures(level);
      this.hook = this.newHook();
      this.hook.phase = Math.random() * TAU;
      this.hook.angle = Math.sin(this.hook.phase) * MAX_ANGLE;
      this.bgCanvas = null;
      this.lastTickSecond = Math.ceil(LEVEL_TIME);
      this.hudClock = 1;
      this.updateHud(true);
    }

    startRun() {
      if (this.state.phase !== "intro") return;
      this.audio.ensure();
      this.hideOverlay();
      this.state.phase = "running";
      this.state.timeLeft = LEVEL_TIME;
      this.state.levelEarned = 0;
      this.state.objects = this.generateTreasures(1);
      this.hook = this.newHook();
      this.hook.angle = Math.sin(this.hook.phase) * MAX_ANGLE;
      this.bgCanvas = null;
      this.lastTickSecond = Math.ceil(LEVEL_TIME);
      this.updateHud(true);
      this.setMood("happy", "下矿咯！噜噜矿长给你加油！", 2100);
      try {
        this.refs.canvas.focus({ preventScroll: true });
      } catch (error) {
        this.refs.canvas.focus();
      }
    }

    retryRun() {
      if (this.state.phase !== "gameover") return;
      this.hideOverlay();
      this.audio.ensure();
      this.resetRun();
      this.prepareLevel(1);
      this.state.phase = "running";
      this.state.timeLeft = LEVEL_TIME;
      this.updateHud(true);
      this.setMood("happy", "再挖一局！这次一定装满金矿车！", 2200);
      try {
        this.refs.canvas.focus({ preventScroll: true });
      } catch (error) {
        this.refs.canvas.focus();
      }
    }

    /* ---------- 关卡与宝物生成 ---------- */
    generateTreasures(level) {
      const rng = mulberry32(this._levelSeed || 1);
      const counts = {
        small: 3 + Math.floor(level * 0.55),
        medium: 2 + Math.floor(level * 0.4),
        large: 1 + Math.floor(level * 0.25),
        diamond: 1 + Math.floor(level * 0.28),
        bag: 2 + Math.floor(level * 0.25),
        rock: 4 + Math.floor(level * 0.45),
        tnt: 1 + Math.floor(level / 4),
      };
      const entries = [];
      Object.keys(counts).forEach((type) => {
        for (let i = 0; i < counts[type]; i += 1) entries.push(type);
      });
      // 大件先放，避免后期被小件挤得无处安身。
      const sizeOrder = { large: 0, rock: 1, medium: 2, tnt: 3, bag: 4, diamond: 5, small: 6 };
      entries.sort((a, b) => sizeOrder[a] - sizeOrder[b]);

      const objects = [];
      let nextId = 1;
      const placed = [];
      const top = 286;
      const bottom = 622;

      entries.forEach((type) => {
        const base = TYPES[type];
        let radius = base.radius;
        let weight = base.weight;
        if (type === "rock") {
          radius = 24 + rng() * 16;
          weight = 4.8 + radius / 18;
        }
        let value = base.value;
        if (type === "diamond") value += this.state.activeBuffs.polish ? 200 : 0;
        const descriptor = { type, base, radius, weight, value };
        let chosen = null;
        for (let attempt = 0; attempt < 360; attempt += 1) {
          const pad = attempt < 150 ? 13 : attempt < 260 ? 6 : 0;
          const x = 58 + radius + rng() * (W - 116 - radius * 2);
          const y = top + radius + rng() * (bottom - top - radius * 2);
          let fits = true;
          for (let i = 0; i < placed.length; i += 1) {
            const other = placed[i];
            const minDistance = radius + other.radius + pad;
            const dx = x - other.x;
            const dy = y - other.y;
            if (dx * dx + dy * dy < minDistance * minDistance) {
              fits = false;
              break;
            }
          }
          if (fits) {
            chosen = { x, y };
            break;
          }
        }
        if (!chosen) {
          const slot = placed.length;
          const cols = 8;
          const col = slot % cols;
          const row = Math.floor(slot / cols) % 5;
          chosen = {
            x: 72 + col * ((W - 144) / (cols - 1)) + (rng() - 0.5) * 14,
            y: top + 46 + row * 76 + (rng() - 0.5) * 18,
          };
        }
        const pts = [];
        const pointCount = type === "rock" ? 9 : type === "large" ? 9 : type === "medium" ? 8 : 7;
        for (let i = 0; i < pointCount; i += 1) {
          const angle = (i / pointCount) * TAU;
          const wobble = 0.78 + rng() * 0.26;
          pts.push({ angle, radius: wobble });
        }
        const obj = {
          id: nextId,
          type,
          kind: type === "small" || type === "medium" || type === "large" ? "gold" : type,
          name: base.name,
          x: chosen.x,
          y: chosen.y,
          r: radius,
          weight,
          value,
          rot: (rng() - 0.5) * 0.55,
          seed: Math.floor(rng() * 100000) + nextId * 37,
          pts,
          scale: type === "rock" ? radius / 30 : 1,
        };
        nextId += 1;
        placed.push({ x: obj.x, y: obj.y, radius: obj.r });
        objects.push(obj);
      });
      return objects;
    }

    /* ---------- 输入 ---------- */
    launch() {
      if (this.state.phase !== "running" || this.state.paused) return;
      if (!this.hook || this.hook.mode !== "swing") return;
      this.audio.ensure();
      this.audio.launch();
      this.hook.mode = "extend";
      this.hook.len = REST_LEN;
      this.hook.grabbed = null;
      this.hook.reelClock = 0;
      this.setMood("calm", "", 0);
      this.updateActionButtonState();
    }

    throwDynamite() {
      if (this.state.phase !== "running" || this.state.paused) return;
      const held = this.hook && this.hook.grabbed;
      if (!held || held.kind !== "rock") return;
      if (this.state.dynamite <= 0) {
        this.setMood("worried", "炸药用完啦…快把它拉上来！", 1600);
        this.audio.dull();
        return;
      }
      this.state.dynamite -= 1;
      const x = held.x;
      const y = held.y;
      this.hook.grabbed = null;
      this.hook.mode = "retract";
      this.explodeAt(x, y, 122, { big: false });
      this.audio.explode();
      this.addFloat("石头炸碎！", x, y - held.r - 8, "#ffd58c", 18);
      this.setMood("happy", "砰！石头清场，收钩回家！", 1700);
      this.updateHud(true);
    }

    /* ---------- 每帧更新 ---------- */
    update(dt) {
      this.state.shake = Math.max(0, this.state.shake - dt * 30);
      this.state.flash = Math.max(0, this.state.flash - dt * 3.1);
      this.updateEffects(dt);
      if (this.state.phase !== "running" || this.state.paused) return;

      this.state.timeLeft = Math.max(0, this.state.timeLeft - dt);
      const second = Math.max(0, Math.ceil(this.state.timeLeft));
      if (second !== this.lastTickSecond) {
        this.lastTickSecond = second;
        if (second <= 10 && second > 0) this.audio.tick();
      }
      this.updateHook(dt);
      this.hudClock += dt;
      if (this.hudClock >= 0.075) {
        this.hudClock = 0;
        this.updateHud();
      }
      if (this.state.timeLeft <= 0) {
        this.endLevel();
        return;
      }
      if (!this.state.achieved && this.state.levelEarned >= targetForLevel(this.state.level)) {
        this.state.achieved = true;
        this.setMood("happy", "目标达成！继续淘金，攒钱买补给！", 2600);
        this.audio.clear();
        this.updateHud(true);
      }
    }

    updateHook(dt) {
      const hook = this.hook;
      if (!hook) return;
      if (hook.hitPulse > 0) hook.hitPulse = Math.max(0, hook.hitPulse - dt * 3);
      if (hook.mode === "swing") {
        hook.phase += SWING_SPEED * dt;
        hook.angle = Math.sin(hook.phase) * MAX_ANGLE;
        hook.len = REST_LEN;
        return;
      }
      if (hook.mode === "extend") {
        const old = this.tipPosition(hook.len);
        hook.len += EXTEND_SPEED * dt;
        const maxLen = this.maxRopeLength(hook.angle);
        if (hook.len >= maxLen) {
          hook.len = maxLen;
          const newTip = this.tipPosition(hook.len);
          this.checkHookHit(old, newTip);
          if (hook.mode === "extend") {
            hook.mode = "retract";
            hook.reelClock = 0;
            this.audio.dull();
          }
          return;
        }
        const newTip = this.tipPosition(hook.len);
        this.checkHookHit(old, newTip);
        return;
      }
      if (hook.mode === "pull" && hook.grabbed) {
        const speed = this.pullSpeed(hook.grabbed);
        hook.len -= speed * dt;
        hook.reelClock += dt;
        if (hook.reelClock > 0.2) {
          hook.reelClock = 0;
          this.audio.reel();
        }
        if (hook.len <= REST_LEN) {
          hook.len = REST_LEN;
          this.collectHeld();
        }
        return;
      }
      if (hook.mode === "retract") {
        hook.len -= EMPTY_RETRACT_SPEED * dt;
        hook.reelClock += dt;
        if (hook.reelClock > 0.17) {
          hook.reelClock = 0;
          this.audio.reel();
        }
        if (hook.len <= REST_LEN) {
          hook.len = REST_LEN;
          hook.mode = "swing";
          const normalized = clamp(hook.angle / MAX_ANGLE, -1, 1);
          hook.phase = Math.asin(normalized);
          hook.reelClock = 0;
        }
      }
    }

    tipPosition(length) {
      const len = length == null ? this.hook.len : length;
      const angle = this.hook.angle;
      return {
        x: PIVOT_X + Math.sin(angle) * len,
        y: PIVOT_Y + Math.cos(angle) * len,
      };
    }

    maxRopeLength(angle) {
      const dx = Math.sin(angle);
      const dy = Math.cos(angle);
      const lengths = [];
      if (dx < -0.0001) lengths.push((PIVOT_X - 12) / -dx);
      if (dx > 0.0001) lengths.push((W - 12 - PIVOT_X) / dx);
      if (dy > 0.0001) lengths.push((H - 16 - PIVOT_Y) / dy);
      return Math.max(REST_LEN + 10, Math.min.apply(null, lengths));
    }

    checkHookHit(oldTip, newTip) {
      const objects = this.state.objects;
      let best = null;
      let bestT = Infinity;
      for (let i = 0; i < objects.length; i += 1) {
        const obj = objects[i];
        const hitRadius = obj.r * (obj.kind === "tnt" ? 0.92 : 0.82);
        const info = pointSegmentDistance(obj.x, obj.y, oldTip.x, oldTip.y, newTip.x, newTip.y);
        if (info.distance <= hitRadius && info.t < bestT) {
          bestT = info.t;
          best = obj;
        }
      }
      if (!best) return;
      this.handleHit(best, newTip);
    }

    handleHit(obj, tip) {
      const index = this.state.objects.indexOf(obj);
      if (index < 0) return;
      const hook = this.hook;
      if (obj.kind === "tnt") {
        this.state.objects.splice(index, 1);
        this.explodeAt(obj.x, obj.y, 158, { big: true });
        this.audio.explode();
        this.addFloat("轰！！", obj.x, obj.y - 30, "#ffd17f", 26);
        this.setMood("happy", "轰！TNT 清了一圈石头，太爽啦！", 2200);
        hook.mode = "retract";
        hook.grabbed = null;
        hook.reelClock = 0;
        hook.len = Math.min(hook.len, this.maxRopeLength(hook.angle));
        this.updateHud(true);
        return;
      }

      this.state.objects.splice(index, 1);
      hook.grabbed = obj;
      hook.mode = "pull";
      hook.reelClock = 0;
      hook.hitPulse = 1;
      this.spawnHitBurst(tip.x, tip.y, obj);
      if (obj.kind === "rock") {
        this.audio.dull();
        this.setMood("worried", "呜…抓到一块大石头！按 ↑ / W / 右键炸掉它！", 0, true);
      } else if (obj.kind === "diamond" || obj.kind === "large" || obj.kind === "bag") {
        this.audio.metal();
        this.setMood("happy", obj.kind === "diamond" ? "哇！蓝钻！噜噜眼睛都被闪亮啦！" : "抓到大家伙！慢慢拉，别急～", 2300);
      } else {
        this.audio.metal();
      }
      this.updateActionButtonState();
    }

    pullSpeed(obj) {
      let speed = 680 / Math.max(0.42, obj.weight);
      if (obj.kind === "diamond") speed = 1240;
      if (obj.kind === "tnt") speed = 520;
      if (this.state.activeBuffs.strength) speed *= 2;
      return clamp(speed, 78, 1520);
    }

    collectHeld() {
      const hook = this.hook;
      const obj = hook.grabbed;
      hook.grabbed = null;
      hook.mode = "swing";
      hook.len = REST_LEN;
      hook.phase = Math.asin(clamp(hook.angle / MAX_ANGLE, -1, 1));
      hook.reelClock = 0;
      if (!obj) {
        this.updateActionButtonState();
        return;
      }
      const tip = this.tipPosition(REST_LEN);
      if (obj.kind === "bag") {
        this.openBag(obj, tip.x, tip.y);
      } else if (obj.kind === "rock") {
        this.state.coins += obj.value;
        this.state.levelEarned += obj.value;
        this.state.totalGold += obj.value;
        this.audio.dull();
        this.addFloat("+" + money(obj.value), tip.x, tip.y - 16, "#d6c7b3", 17);
        this.spawnDust(tip.x, tip.y, 9);
        this.setMood("calm", "", 0);
        this.updateHud(true);
      } else {
        this.addGold(obj.value, tip.x, tip.y, obj.kind === "diamond" ? "diamond" : "gold");
        if (obj.kind === "diamond") {
          this.state.diamonds += 1;
          this.setMood("happy", "蓝钻入账！噜噜开心得冒泡泡！", 2400);
        } else if (obj.kind === "large") {
          this.setMood("happy", "超大金块到手！今天加餐！", 2200);
        } else if (obj.kind === "medium") {
          this.setMood("happy", "中金块稳稳入袋～", 1500);
        }
      }
      this.updateHud(true);
    }

    addGold(amount, x, y, kind) {
      const value = Math.max(0, Math.round(amount));
      this.state.coins += value;
      this.state.levelEarned += value;
      this.state.totalGold += value;
      this.audio.coin();
      this.addFloat("+" + money(value), x, y - 18, kind === "diamond" ? "#9ee8ff" : "#ffe18d", kind === "diamond" ? 22 : 18);
      this.spawnGoldBurst(x, y, kind === "diamond" ? 16 : 10, kind);
      if (this.state.levelEarned >= targetForLevel(this.state.level) && !this.state.achieved) {
        this.state.achieved = true;
        this.audio.clear();
        this.setMood("happy", "达标啦！继续淘金，攒钱买温泉补给！", 2600);
      }
      this.updateHud(true);
    }

    openBag(obj, x, y) {
      const clover = this.state.activeBuffs.clover;
      const roll = Math.random();
      this.audio.bag();
      const coinChance = clover ? 0.48 : 0.64;
      const bombChance = clover ? 0.17 : 0.17;
      const potionChance = clover ? 0.17 : 0.12;
      if (roll < coinChance) {
        const amount = 200 + Math.floor(Math.random() * 19) * 25;
        this.addGold(amount, x, y, "bagcoin");
        this.addFloat("布袋开出 " + money(amount) + "！", x, y - 45, "#ffe2a1", 15);
        this.setMood("happy", "布袋叮当响！开出一把金币！", 1900);
      } else if (roll < coinChance + bombChance) {
        this.state.dynamite += 1;
        this.addFloat("💣 炸药 +1", x, y - 20, "#ffc2a3", 19);
        this.spawnSpark(x, y, 14, "#ffb076");
        this.setMood("happy", "布袋里是炸药！下次砸石头更爽啦。", 1900);
      } else if (roll < coinChance + bombChance + potionChance) {
        this.state.activeBuffs.strength = true;
        this.addFloat("💪 大力药水！本关拉钩翻倍", x, y - 24, "#ffd58d", 18);
        this.spawnSpark(x, y, 16, "#ffc865");
        this.setMood("happy", "喝下大力药水，噜噜力气变大大！", 2200);
      } else {
        const jackpot = 700;
        this.addGold(jackpot, x, y, "bagcoin");
        this.addFloat("🎉 布袋大奖 " + money(jackpot) + "！", x, y - 48, "#ffe08a", 18);
        this.spawnSpark(x, y, 24, "#ffe18d");
        this.setMood("happy", "哇！！布袋开出金灿灿的大奖！", 2600);
      }
      this.updateHud(true);
    }

    /* ---------- 炸药与粒子 ---------- */
    explodeAt(x, y, radius, options) {
      const opts = options || {};
      const before = this.state.objects.length;
      const survivors = [];
      for (let i = 0; i < this.state.objects.length; i += 1) {
        const obj = this.state.objects[i];
        if (obj.kind === "rock") {
          const dist = Math.hypot(obj.x - x, obj.y - y);
          if (dist <= radius + obj.r * 0.25) {
            this.spawnRockDebris(obj.x, obj.y, obj.r);
            continue;
          }
        }
        survivors.push(obj);
      }
      this.state.objects = survivors;
      const removed = before - survivors.length;
      if (removed > 0) {
        this.addFloat("炸碎 " + removed + " 块石头！", x, y - 42, "#ffd89a", 16);
      }
      this.spawnExplosion(x, y, opts.big ? 34 : 22, opts.big);
      this.state.shake = Math.max(this.state.shake, opts.big ? 15 : 8);
      this.state.flash = Math.max(this.state.flash, opts.big ? 0.72 : 0.36);
      this.state.rings.push({ x, y, radius: 8, maxRadius: radius * 1.2, life: 0.46, maxLife: 0.46, color: "#ffd08a" });
    }

    spawnExplosion(x, y, count, big) {
      for (let i = 0; i < count; i += 1) {
        const angle = Math.random() * TAU;
        const speed = randRange(90, big ? 430 : 300);
        this.state.particles.push({
          kind: Math.random() < 0.68 ? "spark" : "debris",
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - randRange(20, 110),
          gravity: 360,
          life: randRange(0.32, big ? 0.95 : 0.68),
          maxLife: 0.95,
          size: randRange(1.6, big ? 5.2 : 3.8),
          color: ["#ffe29a", "#ffb25e", "#ff7d45", "#fff4ce"][Math.floor(Math.random() * 4)],
          rot: Math.random() * TAU,
          vr: randRange(-8, 8),
        });
      }
      for (let i = 0; i < 10; i += 1) {
        this.state.particles.push({
          kind: "dust",
          x: x + randRange(-20, 20),
          y: y + randRange(-14, 22),
          vx: randRange(-70, 70),
          vy: randRange(-70, 10),
          gravity: -8,
          life: randRange(0.5, 1.2),
          maxLife: 1.2,
          size: randRange(9, big ? 24 : 17),
          color: "rgba(94, 60, 41, .36)",
        });
      }
    }

    spawnRockDebris(x, y, radius) {
      const count = 7 + Math.floor(radius / 6);
      for (let i = 0; i < count; i += 1) {
        const angle = Math.random() * TAU;
        const speed = randRange(60, 240);
        this.state.particles.push({
          kind: "debris",
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - randRange(20, 110),
          gravity: 420,
          life: randRange(0.35, 0.8),
          maxLife: 0.8,
          size: randRange(2.5, 6),
          color: ["#aaa49a", "#7d766c", "#d0c6b6"][Math.floor(Math.random() * 3)],
          rot: Math.random() * TAU,
          vr: randRange(-9, 9),
        });
      }
    }

    spawnGoldBurst(x, y, count, kind) {
      const color = kind === "diamond" ? "#98e8ff" : "#ffd76f";
      for (let i = 0; i < count; i += 1) {
        const angle = randRange(-Math.PI * 0.9, -Math.PI * 0.1);
        const speed = randRange(60, 210);
        this.state.particles.push({
          kind: "coin",
          x: x + randRange(-8, 8),
          y: y - 4,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          gravity: 300,
          life: randRange(0.45, 0.95),
          maxLife: 0.95,
          size: randRange(2.6, 5.4),
          color,
        });
      }
    }

    spawnSpark(x, y, count, color) {
      for (let i = 0; i < count; i += 1) {
        const angle = Math.random() * TAU;
        const speed = randRange(40, 190);
        this.state.particles.push({
          kind: "spark",
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          gravity: 60,
          life: randRange(0.28, 0.65),
          maxLife: 0.65,
          size: randRange(1.2, 3.2),
          color,
        });
      }
    }

    spawnHitBurst(x, y, obj) {
      const color = obj.kind === "diamond" ? "#b7f2ff" : obj.kind === "rock" ? "#c7bdae" : "#ffe09a";
      for (let i = 0; i < 8; i += 1) {
        const angle = randRange(0, TAU);
        const speed = randRange(25, 110);
        this.state.particles.push({
          kind: "spark",
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          gravity: 80,
          life: randRange(0.18, 0.42),
          maxLife: 0.42,
          size: randRange(1, 2.7),
          color,
        });
      }
      this.state.rings.push({ x, y, radius: 3, maxRadius: 34, life: 0.28, maxLife: 0.28, color });
    }

    spawnDust(x, y, count) {
      for (let i = 0; i < count; i += 1) {
        this.state.particles.push({
          kind: "dust",
          x: x + randRange(-12, 12),
          y: y + randRange(-4, 12),
          vx: randRange(-34, 34),
          vy: randRange(-40, -4),
          gravity: -12,
          life: randRange(0.35, 0.8),
          maxLife: 0.8,
          size: randRange(5, 12),
          color: "rgba(120, 90, 62, .3)",
        });
      }
    }

    updateEffects(dt) {
      const parts = this.state.particles;
      for (let i = parts.length - 1; i >= 0; i -= 1) {
        const p = parts[i];
        p.life -= dt;
        if (p.life <= 0) {
          parts.splice(i, 1);
          continue;
        }
        p.vy += (p.gravity || 0) * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        if (p.rot != null) p.rot += (p.vr || 0) * dt;
      }
      if (parts.length > MAX_PARTICLES) parts.splice(0, parts.length - MAX_PARTICLES);
      const floats = this.state.floats;
      for (let i = floats.length - 1; i >= 0; i -= 1) {
        const f = floats[i];
        f.life -= dt;
        f.y -= 34 * dt;
        if (f.life <= 0) floats.splice(i, 1);
      }
      const rings = this.state.rings;
      for (let i = rings.length - 1; i >= 0; i -= 1) {
        const ring = rings[i];
        ring.life -= dt;
        if (ring.life <= 0) rings.splice(i, 1);
      }
    }

    /* ---------- 关卡结束与商店 ---------- */
    endLevel() {
      if (this.state.phase !== "running") return;
      this.state.timeLeft = 0;
      this.hook.mode = "swing";
      this.hook.grabbed = null;
      this.hook.len = REST_LEN;
      this.updateHud(true);
      const target = targetForLevel(this.state.level);
      if (this.state.levelEarned >= target) {
        this.state.phase = "shop";
        this.audio.clear();
        this.setMood("happy", "这一关达标啦！去温泉商店挑补给吧～", 3200);
        this.showShop();
      } else {
        this.state.phase = "gameover";
        this.audio.over();
        this.setMood("worried", "时间到啦…不过噜噜觉得你已经很棒了！", 4000);
        this.showGameOver();
        this.reportScore();
      }
    }

    scheduledOpen() {
      /* 保留给扩展动作；当前重绘由主循环驱动。 */
    }

    showIntro() {
      const overlay = this.refs.overlay;
      if (!overlay) return;
      overlay.innerHTML = `
        <div class="mg-modal" role="dialog" aria-modal="true" aria-label="黄金矿工游戏介绍">
          <div class="mg-intro-layout">
            <div class="mg-intro-art"><img alt="噜噜矿长" decoding="async" src="${AVATAR_PRIMARY}"></div>
            <div>
              <div class="mg-kicker">4399 经典淘金 · 水豚矿长陪你下矿</div>
              <h2>⛏️ 黄金矿工 <span class="mg-title-accent">水豚淘金大冒险</span></h2>
              <p class="mg-lead">摇摆抓钩、沉甸甸的大金块、神秘布袋和 TNT 都在井下等你。60 秒内达到目标金额，就能带着金币去温泉补给商店，越挖越上头！</p>
              <div class="mg-chips">
                <span class="mg-chip">💎 蓝钻 +$600</span>
                <span class="mg-chip">💰 布袋 $200~$700</span>
                <span class="mg-chip">💣 石头一键炸</span>
                <span class="mg-chip">♨️ 4 种补给</span>
              </div>
            </div>
          </div>
          <div class="mg-control-list">
            <span><b>放钩：</b>点击画布 / 空格 / ↓，抓钩碰到宝物自动夹住拉回</span>
            <span><b>炸石头：</b>抓到灰石头后按 ↑ / W / 右键，或点下方「炸石头」</span>
            <span><b>重量手感：</b>蓝钻和小金块飞快，大金块吃力，大石头极慢</span>
          </div>
          <button class="mg-primary" type="button">下矿淘金 ⛏️</button>
          <p class="mg-small-note">每次过关都能在温泉商店购买炸药、大力药水、幸运四叶草和钻石抛光剂。</p>
        </div>
      `;
      this.loadAvatar(overlay.querySelector(".mg-intro-art img"));
      const startButton = overlay.querySelector(".mg-primary");
      if (startButton) startButton.addEventListener("click", () => this.startRun());
      overlay.hidden = false;
      this._shopFocus = false;
      if (startButton) {
        try {
          startButton.focus({ preventScroll: true });
        } catch (error) {
          startButton.focus();
        }
      }
    }

    showShop() {
      const overlay = this.refs.overlay;
      if (!overlay) return;
      const nextLevel = this.state.level + 1;
      const nextTarget = targetForLevel(nextLevel);
      overlay.innerHTML = `
        <div class="mg-modal mg-shop-modal" role="dialog" aria-modal="true" aria-label="温泉淘金补给商店">
          <div class="mg-shop-head">
            <div>
              <div class="mg-kicker">♨️ 温泉淘金补给商店</div>
              <h2>第 ${this.state.level} 关达标！</h2>
              <p class="mg-lead">炉火正暖，矿长噜噜给你备好了补给。买完继续下矿，向第 ${nextLevel} 关的 <b>${money(nextTarget)}</b> 目标出发。</p>
            </div>
            <div class="mg-shop-balance"><span aria-hidden="true">🪙</span><div><small>可用金币</small><b class="mg-shop-coin">${money(this.state.coins)}</b></div></div>
          </div>
          <div class="mg-shop-grid"></div>
          <div class="mg-shop-footer">
            <span class="mg-next-note">补给仅持续下一关；炸药数量可累积。过关金币会保留在荷包里。</span>
            <button class="mg-shop-continue" type="button">带着补给下矿 →</button>
          </div>
        </div>
      `;
      const grid = overlay.querySelector(".mg-shop-grid");
      SHOP_ITEMS.forEach((item) => {
        const card = makeElement("article", "mg-shop-item");
        card.dataset.shopId = item.id;
        card.innerHTML = `
          <div class="mg-shop-icon" aria-hidden="true">${item.icon}</div>
          <div class="mg-shop-body">
            <div class="mg-shop-name"><span>${item.name}</span><span class="mg-shop-price">${money(item.price)}</span></div>
            <div class="mg-shop-desc">${item.desc}</div>
            <button class="mg-shop-buy" type="button" data-buy="${item.id}">购买</button>
          </div>
        `;
        const button = card.querySelector(".mg-shop-buy");
        button.addEventListener("click", () => this.buyItem(item, card, button));
        grid.appendChild(card);
      });
      const continueButton = overlay.querySelector(".mg-shop-continue");
      if (continueButton) continueButton.addEventListener("click", () => this.nextLevel());
      overlay.hidden = false;
      this._shopFocus = true;
      this.updateShopUi();
      if (continueButton) {
        try {
          continueButton.focus({ preventScroll: true });
        } catch (error) {
          continueButton.focus();
        }
      }
    }

    updateShopUi() {
      const overlay = this.refs.overlay;
      if (!overlay) return;
      const coin = overlay.querySelector(".mg-shop-coin");
      if (coin) coin.textContent = money(this.state.coins);
      SHOP_ITEMS.forEach((item) => {
        const card = overlay.querySelector('[data-shop-id="' + item.id + '"]');
        if (!card) return;
        const button = card.querySelector(".mg-shop-buy");
        let owned = false;
        if (item.id === "dynamite") {
          owned = false;
        } else {
          owned = Boolean(this.state.pendingBuffs[item.id]);
        }
        card.classList.toggle("is-owned", owned);
        if (button) {
          const disabled = this.state.coins < item.price || owned;
          button.disabled = disabled;
          if (owned) {
            button.textContent = "已备好 ✦";
          } else if (item.id === "dynamite") {
            button.textContent = "购买 · 持有 ×" + this.state.dynamite;
          } else {
            button.textContent = this.state.coins < item.price ? "金币不足" : "购买";
          }
        }
      });
    }

    buyItem(item, card, button) {
      if (this.state.phase !== "shop") return;
      if (this.state.coins < item.price) return;
      if (item.id !== "dynamite" && this.state.pendingBuffs[item.id]) return;
      this.state.coins -= item.price;
      if (item.id === "dynamite") {
        this.state.dynamite += 1;
      } else {
        this.state.pendingBuffs[item.id] = true;
      }
      this.audio.ensure();
      this.audio.buy();
      if (button) {
        button.classList.remove("mg-buy-pop");
        void button.offsetWidth;
        button.classList.add("mg-buy-pop");
      }
      if (card) {
        card.classList.remove("is-bought");
        void card.offsetWidth;
        card.classList.add("is-bought");
      }
      this.updateShopUi();
      this.updateHud(true);
    }

    nextLevel() {
      if (this.state.phase !== "shop") return;
      this.audio.ensure();
      this.hideOverlay();
      this.state.phase = "running";
      this.prepareLevel(this.state.level + 1);
      this.setMood("happy", "第 " + this.state.level + " 关出发！目标 " + money(targetForLevel(this.state.level)), 2300);
      try {
        this.refs.canvas.focus({ preventScroll: true });
      } catch (error) {
        this.refs.canvas.focus();
      }
    }

    showGameOver() {
      const overlay = this.refs.overlay;
      if (!overlay) return;
      const target = targetForLevel(this.state.level);
      let best = 0;
      try {
        if (typeof this.host.getBestScore === "function") best = Number(this.host.getBestScore(GAME_ID)) || 0;
      } catch (error) {
        best = 0;
      }
      overlay.innerHTML = `
        <div class="mg-modal mg-over-modal" role="dialog" aria-modal="true" aria-label="本局淘金结算">
          <div class="mg-over-emblem" aria-hidden="true">⛏️</div>
          <div class="mg-kicker">本次矿井收工结算</div>
          <h2>时间到啦，但噜噜为你骄傲！</h2>
          <p class="mg-lead">本关目标 ${money(target)}，你挖到了 ${money(this.state.levelEarned)}。攒下的金币去下次温泉商店还能继续用。</p>
          <div class="mg-over-stats">
            <div class="mg-over-stat"><small>总金币</small><b>${money(this.state.totalGold)}</b></div>
            <div class="mg-over-stat"><small>到达关卡</small><b>第 ${this.state.level} 关</b></div>
            <div class="mg-over-stat"><small>挖出钻石</small><b>${this.state.diamonds} 颗</b></div>
          </div>
          <div class="mg-over-actions">
            <button class="mg-secondary" type="button" data-action="stay">看看矿井</button>
            <button class="mg-primary" type="button" data-action="retry">再挖一局 ⛏️</button>
          </div>
          <p class="mg-small-note">最高分 ${money(best)} · 成绩会记录到游乐场排行榜</p>
        </div>
      `;
      const retry = overlay.querySelector('[data-action="retry"]');
      if (retry) retry.addEventListener("click", () => this.retryRun());
      const stay = overlay.querySelector('[data-action="stay"]');
      if (stay) {
        stay.addEventListener("click", () => {
          overlay.hidden = true;
          this.state.phase = "gameover";
          this._shopFocus = false;
        });
      }
      overlay.hidden = false;
      this._shopFocus = false;
      if (retry) {
        try {
          retry.focus({ preventScroll: true });
        } catch (error) {
          retry.focus();
        }
      }
    }

    hideOverlay() {
      if (this.refs.overlay) {
        this.refs.overlay.hidden = true;
        this.refs.overlay.replaceChildren();
      }
    }

    reportScore() {
      if (this.state.reported) return;
      this.state.reported = true;
      const score = Math.max(0, Math.round(this.state.totalGold));
      const meta = { level: this.state.level, diamonds: this.state.diamonds };
      try {
        if (typeof this.host.reportScore === "function") {
          const result = this.host.reportScore(GAME_ID, score, meta);
          if (result && typeof result.catch === "function") result.catch(() => {});
        }
      } catch (error) {
        /* 宿主排行服务不可用时不影响结算画面。 */
      }
    }

    /* ---------- HUD 与情绪 ---------- */
    setMood(kind, text, durationMs, sticky) {
      if (!this.refs.avatarDock) return;
      this.mood = {
        kind: kind || "calm",
        text: text || "",
        until: durationMs ? this.animTime + durationMs / 1000 : 0,
        sticky: Boolean(sticky),
      };
      const dock = this.refs.avatarDock;
      const bubble = this.refs.moodBubble;
      dock.classList.toggle("has-mood", kind !== "calm" && Boolean(text));
      dock.classList.toggle("is-happy", kind === "happy");
      dock.classList.toggle("is-worried", kind === "worried");
      if (bubble) bubble.textContent = text || "";
    }

    clearMood() {
      if (!this.refs.avatarDock) return;
      this.mood = { kind: "calm", text: "", until: 0, sticky: false };
      this.refs.avatarDock.classList.remove("has-mood", "is-happy", "is-worried");
      if (this.refs.moodBubble) this.refs.moodBubble.textContent = "";
    }

    updateMood() {
      if (!this.mood || this.mood.kind === "calm") return;
      if (this.mood.sticky) return;
      if (this.mood.until && this.animTime >= this.mood.until) this.clearMood();
    }

    updateHud(force) {
      const state = this.state;
      if (!this.refs.level) return;
      const target = targetForLevel(state.level);
      const achieved = state.levelEarned >= target;
      this.refs.level.textContent = "第 " + state.level + " 关";
      if (this.refs.timerNumber) this.refs.timerNumber.textContent = String(Math.max(0, Math.ceil(state.timeLeft)));
      if (this.refs.timer) {
        this.refs.timer.classList.toggle("is-urgent", state.phase === "running" && state.timeLeft <= 10 && state.timeLeft > 0);
        this.refs.timer.setAttribute("aria-label", "剩余时间 " + Math.max(0, Math.ceil(state.timeLeft)) + " 秒");
      }
      if (this.refs.earned) this.refs.earned.textContent = money(state.levelEarned);
      if (this.refs.target) this.refs.target.textContent = "/ " + money(target);
      if (this.refs.progressFill) {
        const pct = clamp((state.levelEarned / target) * 100, 0, 100);
        this.refs.progressFill.style.width = pct.toFixed(2) + "%";
      }
      if (this.refs.progress) this.refs.progress.classList.toggle("is-achieved", achieved);
      if (this.refs.coins) this.refs.coins.textContent = money(state.coins);
      if (this.refs.diamonds) this.refs.diamonds.textContent = String(state.diamonds);
      if (this.refs.bombCount) this.refs.bombCount.textContent = "×" + state.dynamite;

      const buffSignature = [
        state.activeBuffs.strength ? "s" : "",
        state.activeBuffs.clover ? "c" : "",
        state.activeBuffs.polish ? "p" : "",
        state.pendingBuffs.strength ? "S" : "",
        state.pendingBuffs.clover ? "C" : "",
        state.pendingBuffs.polish ? "P" : "",
      ].join("");
      if (force || buffSignature !== this._buffSignature) {
        this._buffSignature = buffSignature;
        const chips = [];
        if (state.activeBuffs.strength) chips.push('💪 大力 ×2');
        if (state.activeBuffs.clover) chips.push("🍀 幸运");
        if (state.activeBuffs.polish) chips.push("💎 +$200");
        if (state.pendingBuffs.strength) chips.push("💪 下关");
        if (state.pendingBuffs.clover) chips.push("🍀 下关");
        if (state.pendingBuffs.polish) chips.push("💎 下关");
        if (this.refs.buffline) {
          this.refs.buffline.replaceChildren();
          chips.forEach((text) => this.refs.buffline.appendChild(makeElement("span", "mg-buff", text)));
        }
      }
      this.updateActionButtonState();
    }

    updateActionButtonState() {
      const state = this.state;
      const held = this.hook && this.hook.grabbed;
      const canLaunch = state.phase === "running" && !state.paused && this.hook && this.hook.mode === "swing";
      const canBomb = state.phase === "running" && !state.paused && Boolean(held && held.kind === "rock") && state.dynamite > 0;
      if (this.refs.launchBtn) this.refs.launchBtn.disabled = !canLaunch;
      if (this.refs.bombBtn) {
        this.refs.bombBtn.disabled = !canBomb;
        this.refs.bombBtn.classList.toggle("is-urgent", Boolean(held && held.kind === "rock") && state.dynamite > 0);
      }
    }

    /* ---------- 绘制 ---------- */
    draw() {
      const canvas = this.refs.canvas;
      const ctx = this.ctx;
      if (!canvas || !ctx || this.disposed) return;
      if (!this.bgCanvas) this.buildBackground();
      const sx = canvas.width / W;
      const sy = canvas.height / H;
      ctx.setTransform(sx, 0, 0, sy, 0, 0);
      ctx.clearRect(0, 0, W, H);
      ctx.save();
      if (this.state.shake > 0.2) {
        const amount = this.state.shake;
        ctx.translate((Math.random() * 2 - 1) * amount, (Math.random() * 2 - 1) * amount * 0.7);
      }
      if (this.bgCanvas) ctx.drawImage(this.bgCanvas, 0, 0, W, H);
      this.drawAtmosphere(ctx);
      this.drawCart(ctx);
      this.drawWorldObjects(ctx);
      this.drawHook(ctx);
      this.drawEffects(ctx);
      this.drawForeground(ctx);
      ctx.restore();
      if (this.state.flash > 0.01) {
        ctx.save();
        ctx.globalAlpha = clamp(this.state.flash, 0, 1) * 0.38;
        ctx.fillStyle = "#ffe0a0";
        ctx.fillRect(0, 0, W, H);
        ctx.restore();
      }
    }

    buildBackground() {
      const canvas = this.doc.createElement("canvas");
      canvas.width = W * BG_SCALE;
      canvas.height = H * BG_SCALE;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        this.bgCanvas = null;
        return;
      }
      ctx.setTransform(BG_SCALE, 0, 0, BG_SCALE, 0, 0);
      const t = this.theme;
      const rng = mulberry32((this._levelSeed || 1) ^ 0x9e3779b9);

      // 天空与暖阳。
      const sky = ctx.createLinearGradient(0, 0, 0, MINE_TOP);
      sky.addColorStop(0, t.skyTop);
      sky.addColorStop(0.58, t.skyMid);
      sky.addColorStop(1, t.skyBottom);
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, W, MINE_TOP + 2);

      const sunX = 763;
      const sunY = 76;
      const sunGlow = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 150);
      sunGlow.addColorStop(0, t.sunGlow);
      sunGlow.addColorStop(0.48, t.sunGlow);
      sunGlow.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = sunGlow;
      ctx.beginPath();
      ctx.arc(sunX, sunY, 150, 0, TAU);
      ctx.fill();
      ctx.fillStyle = t.sun;
      ctx.beginPath();
      ctx.arc(sunX, sunY, 32, 0, TAU);
      ctx.fill();

      if (this.themeName === "night") {
        for (let i = 0; i < 42; i += 1) {
          ctx.globalAlpha = 0.25 + rng() * 0.65;
          ctx.fillStyle = rng() > 0.82 ? "#ffe0a0" : "#e6eefc";
          ctx.fillRect(rng() * W, rng() * 160, rng() * 1.7 + 0.7, rng() * 1.7 + 0.7);
        }
        ctx.globalAlpha = 1;
      } else {
        this.drawCloud(ctx, 145, 74, 1.1, t.cloud);
        this.drawCloud(ctx, 540, 48, 0.75, t.cloud);
        this.drawCloud(ctx, 846, 124, 0.55, t.cloud);
      }

      // 远山与近山。
      const ridgeFar = ctx.createLinearGradient(0, 150, 0, 235);
      ridgeFar.addColorStop(0, t.mountainFar);
      ridgeFar.addColorStop(1, t.mountainNear);
      ctx.fillStyle = ridgeFar;
      ctx.beginPath();
      ctx.moveTo(-20, MINE_TOP);
      ctx.bezierCurveTo(80, 176, 125, 191, 194, 168);
      ctx.bezierCurveTo(278, 139, 315, 185, 382, 173);
      ctx.bezierCurveTo(465, 157, 495, 121, 576, 153);
      ctx.bezierCurveTo(648, 182, 678, 148, 756, 166);
      ctx.bezierCurveTo(832, 184, 887, 150, 980, 181);
      ctx.lineTo(980, MINE_TOP);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = t.mountainNear;
      ctx.beginPath();
      ctx.moveTo(-20, MINE_TOP);
      ctx.bezierCurveTo(80, 205, 135, 219, 211, 204);
      ctx.bezierCurveTo(296, 187, 348, 218, 431, 210);
      ctx.bezierCurveTo(523, 201, 591, 184, 675, 208);
      ctx.bezierCurveTo(765, 234, 816, 205, 980, 218);
      ctx.lineTo(980, MINE_TOP);
      ctx.closePath();
      ctx.fill();

      // 矿井上方的木轨与支架。
      this.drawRails(ctx, rng);
      this.drawHeadframe(ctx, rng);

      // 地下土层。
      const soil = ctx.createLinearGradient(0, MINE_TOP - 8, 0, H);
      soil.addColorStop(0, t.soilTop);
      soil.addColorStop(0.38, t.soilMid);
      soil.addColorStop(1, t.soilBottom);
      ctx.fillStyle = soil;
      ctx.beginPath();
      ctx.moveTo(0, MINE_TOP + 4);
      for (let x = 0; x <= W; x += 36) {
        const wobble = Math.sin(x * 0.023 + 1.4) * 4 + Math.sin(x * 0.061) * 2;
        ctx.lineTo(x, MINE_TOP + 4 + wobble);
      }
      ctx.lineTo(W, H);
      ctx.lineTo(0, H);
      ctx.closePath();
      ctx.fill();

      // 矿层纹理。
      for (let i = 0; i < 12; i += 1) {
        const y = 260 + i * 34 + rng() * 12;
        ctx.globalAlpha = 0.35 + rng() * 0.32;
        ctx.strokeStyle = i % 3 === 0 ? t.strataDark : t.strata;
        ctx.lineWidth = 1.2 + rng() * 1.8;
        ctx.beginPath();
        ctx.moveTo(-20, y);
        for (let x = 0; x <= W + 40; x += 60) {
          ctx.lineTo(x, y + Math.sin(x * 0.014 + i) * 6 + (rng() - 0.5) * 4);
        }
        ctx.stroke();
      }
      ctx.globalAlpha = 1;

      // 土层里的小石子和矿点。
      for (let i = 0; i < 110; i += 1) {
        const x = rng() * W;
        const y = MINE_TOP + 18 + rng() * (H - MINE_TOP - 20);
        const r = 0.6 + rng() * 2.2;
        ctx.globalAlpha = 0.14 + rng() * 0.22;
        ctx.fillStyle = rng() > 0.76 ? "#ffd27f" : rng() > 0.45 ? "#d4aa7b" : "#1c0f0b";
        ctx.beginPath();
        ctx.arc(x, y, r, 0, TAU);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // 上方边缘的草叶和土块。
      for (let x = 8; x < W; x += 13 + rng() * 11) {
        const length = 4 + rng() * 10;
        ctx.strokeStyle = rng() > 0.5 ? t.grass : t.grassDark;
        ctx.lineWidth = 1.2 + rng();
        ctx.beginPath();
        ctx.moveTo(x, MINE_TOP + 2);
        ctx.quadraticCurveTo(x + (rng() - 0.5) * 6, MINE_TOP - length * 0.6, x + (rng() - 0.5) * 8, MINE_TOP - length);
        ctx.stroke();
      }
      ctx.fillStyle = t.grassDark;
      for (let x = 0; x < W; x += 24) {
        ctx.beginPath();
        ctx.ellipse(x + rng() * 15, MINE_TOP + 3, 6 + rng() * 9, 2 + rng() * 2.4, 0, 0, TAU);
        ctx.fill();
      }

      // 侧边木支架。
      this.drawMineBeam(ctx, 23, MINE_TOP - 8, 18, H - MINE_TOP + 30, t);
      this.drawMineBeam(ctx, W - 41, MINE_TOP - 8, 18, H - MINE_TOP + 30, t);
      this.drawMineBeam(ctx, 0, 312, W, 16, t);
      this.drawMineBeam(ctx, 0, 541, W, 14, t);

      // 顶部暖光倾泻与岩壁暗角。
      ctx.save();
      ctx.globalCompositeOperation = "screen";
      const shaft = ctx.createLinearGradient(0, MINE_TOP, 0, H);
      shaft.addColorStop(0, "rgba(255, 202, 117, .12)");
      shaft.addColorStop(0.58, "rgba(255, 184, 83, .035)");
      shaft.addColorStop(1, "rgba(255, 184, 83, 0)");
      ctx.fillStyle = shaft;
      ctx.beginPath();
      ctx.moveTo(287, MINE_TOP);
      ctx.lineTo(690, MINE_TOP);
      ctx.lineTo(834, H);
      ctx.lineTo(118, H);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // 吊灯与壁灯。
      this.drawHangingLantern(ctx, 127, 55, 1, t);
      this.drawHangingLantern(ctx, 826, 48, 0.9, t);
      this.drawHangingLantern(ctx, 79, 292, 0.84, t);
      this.drawHangingLantern(ctx, 887, 363, 0.9, t);

      // 发光蘑菇和根须。
      for (let i = 0; i < 17; i += 1) {
        const x = 50 + rng() * (W - 100);
        const y = 330 + rng() * 270;
        if (x > 230 && x < 730 && y < 480) continue;
        ctx.strokeStyle = "rgba(120, 77, 45, .34)";
        ctx.lineWidth = 0.8 + rng() * 1.4;
        ctx.beginPath();
        ctx.moveTo(x, MINE_TOP);
        ctx.bezierCurveTo(x + rng() * 28 - 14, 275, x - 20, 320, x + rng() * 34 - 17, y);
        ctx.stroke();
      }
      this.drawMushrooms(ctx, 91, 585, 1.1, rng);
      this.drawMushrooms(ctx, 867, 477, 0.8, rng);
      this.drawMushrooms(ctx, 568, 633, 0.7, rng);

      // 底部暗角和细碎金光。
      const vignette = ctx.createRadialGradient(W / 2, H * 0.42, 180, W / 2, H * 0.5, 610);
      vignette.addColorStop(0, "rgba(0,0,0,0)");
      vignette.addColorStop(0.76, "rgba(17, 7, 4, .1)");
      vignette.addColorStop(1, "rgba(10, 4, 2, .52)");
      ctx.fillStyle = vignette;
      ctx.fillRect(0, 0, W, H);

      this.bgCanvas = canvas;
    }

    drawCloud(ctx, x, y, scale, color) {
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(scale, scale);
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.ellipse(0, 0, 48, 17, 0, 0, TAU);
      ctx.ellipse(-27, 0, 25, 11, 0, 0, TAU);
      ctx.ellipse(29, -2, 28, 13, 0, 0, TAU);
      ctx.ellipse(2, -10, 26, 16, 0, 0, TAU);
      ctx.fill();
      ctx.restore();
    }

    drawRails(ctx, rng) {
      const t = this.theme;
      // 枕木。
      for (let x = -20; x < W + 20; x += 43) {
        ctx.fillStyle = "rgba(66, 41, 26, .72)";
        roundRect(ctx, x, 166, 31, 11, 3);
        ctx.fill();
        ctx.fillStyle = "rgba(255, 220, 158, .08)";
        roundRect(ctx, x + 2, 167, 27, 3, 1.5);
        ctx.fill();
      }
      ctx.strokeStyle = "rgba(82, 58, 40, .9)";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(0, 174);
      ctx.lineTo(W, 174);
      ctx.stroke();
      ctx.strokeStyle = "rgba(218, 184, 128, .58)";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(0, 172);
      ctx.lineTo(W, 172);
      ctx.stroke();
      // 支撑木柱。
      ctx.strokeStyle = t.beamDark;
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(300, 174);
      ctx.lineTo(300, 219);
      ctx.moveTo(660, 174);
      ctx.lineTo(660, 219);
      ctx.stroke();
      ctx.strokeStyle = t.beamLight;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(298, 178);
      ctx.lineTo(298, 217);
      ctx.moveTo(658, 178);
      ctx.lineTo(658, 217);
      ctx.stroke();
    }

    drawHeadframe(ctx, rng) {
      const t = this.theme;
      ctx.save();
      ctx.globalAlpha = 0.88;
      // 后方矿井入口木架。
      ctx.strokeStyle = t.beamDark;
      ctx.lineWidth = 12;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(360, 202);
      ctx.lineTo(392, 94);
      ctx.lineTo(568, 94);
      ctx.lineTo(600, 202);
      ctx.stroke();
      ctx.strokeStyle = t.beamLight;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(364, 198);
      ctx.lineTo(395, 98);
      ctx.moveTo(596, 198);
      ctx.lineTo(565, 98);
      ctx.stroke();
      ctx.strokeStyle = t.beam;
      ctx.lineWidth = 9;
      ctx.beginPath();
      ctx.moveTo(391, 118);
      ctx.lineTo(569, 118);
      ctx.stroke();
      ctx.globalAlpha = 1;
      // 吊绳和挂钩座。
      ctx.strokeStyle = "rgba(58, 35, 22, .68)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(480, 118);
      ctx.lineTo(480, 161);
      ctx.stroke();
      ctx.fillStyle = "#5b5148";
      ctx.beginPath();
      ctx.arc(480, 163, 5.5, 0, TAU);
      ctx.fill();
      ctx.fillStyle = "#c9b89f";
      ctx.beginPath();
      ctx.arc(478.5, 161.5, 1.8, 0, TAU);
      ctx.fill();
      ctx.restore();
    }

    drawMineBeam(ctx, x, y, w, h, t) {
      const grad = ctx.createLinearGradient(x, 0, x + w, 0);
      grad.addColorStop(0, t.beamDark);
      grad.addColorStop(0.42, t.beam);
      grad.addColorStop(0.72, t.beamLight);
      grad.addColorStop(1, t.beamDark);
      ctx.fillStyle = grad;
      roundRect(ctx, x, y, w, h, Math.min(5, w / 2));
      ctx.fill();
      ctx.globalAlpha = 0.2;
      ctx.strokeStyle = "#2c160b";
      for (let yy = y + 18; yy < y + h; yy += 37) {
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(x + 3, yy);
        ctx.lineTo(x + w - 3, yy + 3);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }

    drawHangingLantern(ctx, x, y, scale, t) {
      ctx.save();
      const glow = ctx.createRadialGradient(x, y + 20, 3, x, y + 20, 82);
      glow.addColorStop(0, t.glow);
      glow.addColorStop(1, "rgba(255, 190, 100, 0)");
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(x, y + 20, 82, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = "rgba(50, 30, 18, .6)";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(x, y - 25);
      ctx.lineTo(x, y + 8);
      ctx.stroke();
      ctx.translate(x, y + 8);
      ctx.scale(scale, scale);
      ctx.fillStyle = "#4e3425";
      roundRect(ctx, -4, 0, 8, 6, 2);
      ctx.fill();
      ctx.fillStyle = "#ffcf7a";
      roundRect(ctx, -10, 6, 20, 22, 7);
      ctx.fill();
      ctx.fillStyle = "rgba(255, 247, 207, .62)";
      roundRect(ctx, -5, 10, 5, 13, 2.5);
      ctx.fill();
      ctx.strokeStyle = "#5b3b24";
      ctx.lineWidth = 2.3;
      roundRect(ctx, -11, 5, 22, 24, 7);
      ctx.stroke();
      ctx.fillStyle = "#513421";
      roundRect(ctx, -7, 27, 14, 4, 2);
      ctx.fill();
      ctx.restore();
    }

    drawMushrooms(ctx, x, y, scale, rng) {
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(scale, scale);
      for (let i = 0; i < 3; i += 1) {
        const ox = i * 9 - 8 + rng() * 6;
        const oy = rng() * 8;
        ctx.strokeStyle = "rgba(222, 203, 171, .55)";
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(ox, oy);
        ctx.lineTo(ox - 1, oy - 7);
        ctx.stroke();
        const glow = ctx.createRadialGradient(ox, oy - 9, 1, ox, oy - 9, 13);
        glow.addColorStop(0, "rgba(255, 196, 105, .28)");
        glow.addColorStop(1, "rgba(255, 196, 105, 0)");
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(ox, oy - 9, 13, 0, TAU);
        ctx.fill();
        ctx.fillStyle = "#e5b06b";
        ctx.beginPath();
        ctx.ellipse(ox, oy - 9, 5.5, 2.8, 0, 0, TAU);
        ctx.fill();
      }
      ctx.restore();
    }

    drawAtmosphere(ctx) {
      // 动态暖光呼吸。
      const t = this.theme;
      const pulse = 0.7 + Math.sin(this.animTime * 1.35) * 0.3;
      const glow = ctx.createRadialGradient(758, 334, 20, 758, 334, 235);
      glow.addColorStop(0, "rgba(255, 195, 104, " + (0.045 * pulse).toFixed(3) + ")");
      glow.addColorStop(1, "rgba(255, 195, 104, 0)");
      ctx.fillStyle = glow;
      ctx.fillRect(480, 120, 480, 540);
      const glow2 = ctx.createRadialGradient(128, 307, 12, 128, 307, 180);
      glow2.addColorStop(0, "rgba(255, 190, 100, " + (0.04 * pulse).toFixed(3) + ")");
      glow2.addColorStop(1, "rgba(255, 190, 100, 0)");
      ctx.fillStyle = glow2;
      ctx.fillRect(0, 150, 330, 460);

      // 空气尘埃。
      for (let i = 0; i < 30; i += 1) {
        const seed = i * 12.37;
        const x = (seed * 71 + Math.sin(this.animTime * 0.17 + i) * 20 + W) % W;
        const y = 220 + ((seed * 53 + this.animTime * (5 + (i % 4) * 2)) % 400);
        const alpha = 0.12 + (Math.sin(this.animTime * 1.4 + i) + 1) * 0.09;
        ctx.globalAlpha = alpha;
        ctx.fillStyle = t.dust;
        ctx.beginPath();
        ctx.arc(x, y, 0.8 + (i % 3) * 0.55, 0, TAU);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // 底部暖雾。
      const fog = ctx.createLinearGradient(0, H - 120, 0, H);
      fog.addColorStop(0, "rgba(255, 176, 84, 0)");
      fog.addColorStop(1, t.fog);
      ctx.fillStyle = fog;
      ctx.fillRect(0, H - 120, W, 120);
    }

    drawCart(ctx) {
      const x = PIVOT_X;
      ctx.save();
      // 车下阴影。
      ctx.fillStyle = "rgba(20, 10, 5, .3)";
      ctx.beginPath();
      ctx.ellipse(x, 177, 83, 9, 0, 0, TAU);
      ctx.fill();

      // 车轮。
      [-47, 47].forEach((offset) => {
        ctx.fillStyle = "#4a3324";
        ctx.beginPath();
        ctx.arc(x + offset, 164, 13, 0, TAU);
        ctx.fill();
        ctx.strokeStyle = "#d3b27c";
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(x + offset, 164, 8.5, 0, TAU);
        ctx.stroke();
        ctx.strokeStyle = "rgba(255, 235, 187, .5)";
        ctx.lineWidth = 1.2;
        for (let i = 0; i < 4; i += 1) {
          const angle = (i / 4) * Math.PI;
          ctx.beginPath();
          ctx.moveTo(x + offset - Math.cos(angle) * 7, 164 - Math.sin(angle) * 7);
          ctx.lineTo(x + offset + Math.cos(angle) * 7, 164 + Math.sin(angle) * 7);
          ctx.stroke();
        }
      });

      // 车斗。
      const body = ctx.createLinearGradient(x, 96, x, 158);
      body.addColorStop(0, "#9b643c");
      body.addColorStop(0.5, "#75462b");
      body.addColorStop(1, "#4e2d1c");
      ctx.fillStyle = body;
      ctx.beginPath();
      ctx.moveTo(x - 72, 104);
      ctx.lineTo(x + 72, 104);
      ctx.lineTo(x + 58, 151);
      ctx.lineTo(x - 58, 151);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = "#3c2415";
      ctx.lineWidth = 2.4;
      ctx.stroke();
      // 车斗木板。
      ctx.strokeStyle = "rgba(255, 214, 156, .18)";
      ctx.lineWidth = 1.3;
      for (let i = -45; i <= 45; i += 20) {
        ctx.beginPath();
        ctx.moveTo(x + i, 108);
        ctx.lineTo(x + i * 0.82, 147);
        ctx.stroke();
      }
      // 金属包边。
      ctx.strokeStyle = "#c7b28d";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(x - 73, 104);
      ctx.lineTo(x + 73, 104);
      ctx.stroke();
      ctx.strokeStyle = "rgba(255, 244, 205, .45)";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(x - 67, 107);
      ctx.lineTo(x + 67, 107);
      ctx.stroke();

      // 车里的小金块。
      const nuggets = [
        { x: -42, y: 103, r: 15, c: "#ffca4f" },
        { x: -14, y: 98, r: 18, c: "#ffdc70" },
        { x: 20, y: 104, r: 16, c: "#efa92e" },
        { x: 45, y: 100, r: 12, c: "#ffd35d" },
      ];
      nuggets.forEach((n) => {
        const grad = ctx.createRadialGradient(x + n.x - n.r * 0.3, n.y - n.r * 0.35, 1, x + n.x, n.y, n.r);
        grad.addColorStop(0, "#fff8cf");
        grad.addColorStop(0.45, n.c);
        grad.addColorStop(1, "#a96211");
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(x + n.x, n.y, n.r, 0, TAU);
        ctx.fill();
        ctx.strokeStyle = "rgba(128, 70, 9, .5)";
        ctx.lineWidth = 1.2;
        ctx.stroke();
      });

      // 滑轮轴与吊架。
      ctx.fillStyle = "#4e4034";
      roundRect(ctx, x - 16, 151, 32, 10, 4);
      ctx.fill();
      ctx.fillStyle = "#a68b64";
      roundRect(ctx, x - 3, 154, 6, 24, 2);
      ctx.fill();
      ctx.strokeStyle = "#5d4a36";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x, PIVOT_Y, 8, 0, TAU);
      ctx.stroke();
      ctx.fillStyle = "#c9b48f";
      ctx.beginPath();
      ctx.arc(x - 1, PIVOT_Y - 1, 3.3, 0, TAU);
      ctx.fill();
      ctx.fillStyle = "#4f4032";
      ctx.beginPath();
      ctx.arc(x + 1, PIVOT_Y + 1, 1.6, 0, TAU);
      ctx.fill();
      ctx.restore();
    }

    drawWorldObjects(ctx) {
      const list = this.state.objects.slice().sort((a, b) => a.y - b.y);
      for (let i = 0; i < list.length; i += 1) this.drawTreasure(ctx, list[i], null, null, 1, false);
    }

    drawHook(ctx) {
      const hook = this.hook;
      if (!hook) return;
      const tip = this.tipPosition();
      const ropeColor = this.theme.rope;
      ctx.save();
      // 绳子阴影。
      ctx.lineCap = "round";
      ctx.strokeStyle = "rgba(25, 12, 6, .46)";
      ctx.lineWidth = 6.5;
      ctx.beginPath();
      ctx.moveTo(PIVOT_X + 1.4, PIVOT_Y + 2.2);
      ctx.lineTo(tip.x + 1.4, tip.y + 2.2);
      ctx.stroke();
      // 麻绳。
      ctx.strokeStyle = ropeColor;
      ctx.lineWidth = 4.4;
      ctx.beginPath();
      ctx.moveTo(PIVOT_X, PIVOT_Y);
      ctx.lineTo(tip.x, tip.y);
      ctx.stroke();
      ctx.strokeStyle = "rgba(255, 239, 197, .48)";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(PIVOT_X - 0.8, PIVOT_Y);
      ctx.lineTo(tip.x - 0.8, tip.y);
      ctx.stroke();
      // 绳结。
      const knots = Math.max(1, Math.floor(hook.len / 46));
      for (let i = 1; i < knots; i += 1) {
        const t = i / knots;
        const kx = PIVOT_X + (tip.x - PIVOT_X) * t;
        const ky = PIVOT_Y + (tip.y - PIVOT_Y) * t;
        ctx.fillStyle = "rgba(113, 74, 37, .5)";
        ctx.beginPath();
        ctx.arc(kx, ky, 2.2, 0, TAU);
        ctx.fill();
      }
      // 被抓住的宝物。
      if (hook.grabbed) {
        const held = hook.grabbed;
        const hx = tip.x;
        const hy = tip.y + Math.min(held.r * 0.48, 25);
        this.drawTreasure(ctx, held, hx, hy, 1, true);
        if (held.kind === "rock") {
          ctx.globalAlpha = 0.72 + Math.sin(this.animTime * 7) * 0.2;
          ctx.fillStyle = "#ffd9a1";
          ctx.font = "800 16px 'PingFang SC', 'Microsoft YaHei', sans-serif";
          ctx.textAlign = "center";
          ctx.fillText("↑ 炸掉！", hx, hy - held.r - 12);
          ctx.globalAlpha = 1;
        }
      }
      // 抓钩本体：钩柄局部沿 -Y（指向滑轮），双爪朝 +Y 张开，
      // 因此旋转到绳子方向后再回退 90°，才能让柄轴与绳子共线、爪尖顺着绳子前进方向。
      const ropeAngle = Math.atan2(tip.y - PIVOT_Y, tip.x - PIVOT_X);
      ctx.translate(tip.x, tip.y);
      ctx.rotate(ropeAngle - Math.PI / 2);
      const closed = Boolean(hook.grabbed);
      const spread = closed ? 5 : 12;
      ctx.strokeStyle = "#3f3229";
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(0, -9);
      ctx.lineTo(0, 5);
      ctx.stroke();
      ctx.strokeStyle = "#d8c7a5";
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(0, -8);
      ctx.lineTo(0, 5);
      ctx.stroke();
      ctx.strokeStyle = "#46362a";
      ctx.lineWidth = 5.2;
      ctx.beginPath();
      ctx.moveTo(-1, 3);
      ctx.quadraticCurveTo(-spread - 5, 11, -spread, 23);
      ctx.moveTo(1, 3);
      ctx.quadraticCurveTo(spread + 5, 11, spread, 23);
      ctx.stroke();
      ctx.strokeStyle = "#e2d2b0";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-1, 3);
      ctx.quadraticCurveTo(-spread - 4, 11, -spread, 22);
      ctx.moveTo(1, 3);
      ctx.quadraticCurveTo(spread + 4, 11, spread, 22);
      ctx.stroke();
      ctx.fillStyle = "#6c5a46";
      ctx.beginPath();
      ctx.arc(0, 3, 5.2, 0, TAU);
      ctx.fill();
      ctx.fillStyle = "#d8c7a5";
      ctx.beginPath();
      ctx.arc(-1, 1.6, 2.5, 0, TAU);
      ctx.fill();
      if (hook.hitPulse > 0) {
        ctx.globalAlpha = hook.hitPulse * 0.7;
        ctx.strokeStyle = "#fff0b8";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 10, 14 + (1 - hook.hitPulse) * 16, 0, TAU);
        ctx.stroke();
        ctx.globalAlpha = 1;
      }
      ctx.restore();
    }

    drawTreasure(ctx, obj, atX, atY, scale, held) {
      const x = atX == null ? obj.x : atX;
      const y = atY == null ? obj.y : atY;
      const s = scale == null ? 1 : scale;
      const r = obj.r;
      ctx.save();
      ctx.translate(x, y);
      if (!held) {
        ctx.save();
        ctx.globalAlpha = 0.24;
        ctx.fillStyle = "#150a07";
        ctx.beginPath();
        ctx.ellipse(0, r * 0.78, r * 0.9, r * 0.28, 0, 0, TAU);
        ctx.fill();
        ctx.restore();
      }
      ctx.scale(s, s);
      ctx.rotate(obj.rot || 0);
      if (obj.kind === "gold") {
        this.drawGold(ctx, obj, r);
      } else if (obj.kind === "diamond") {
        this.drawDiamond(ctx, obj, r);
      } else if (obj.kind === "bag") {
        this.drawBag(ctx, obj, r);
      } else if (obj.kind === "rock") {
        this.drawRock(ctx, obj, r);
      } else if (obj.kind === "tnt") {
        this.drawTnt(ctx, obj, r);
      }
      ctx.restore();
    }

    drawGold(ctx, obj, r) {
      const pts = obj.pts || [];
      const path = () => {
        ctx.beginPath();
        for (let i = 0; i < pts.length; i += 1) {
          const p = pts[i];
          const px = Math.cos(p.angle) * r * p.radius * 0.95;
          const py = Math.sin(p.angle) * r * p.radius * 0.84;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
      };
      // 暗金底座。
      path();
      ctx.fillStyle = "#9d5b0e";
      ctx.fill();
      // 主金面。
      const grad = ctx.createLinearGradient(-r * 0.7, -r * 0.8, r * 0.8, r * 0.8);
      grad.addColorStop(0, "#fff5b5");
      grad.addColorStop(0.25, "#ffdf67");
      grad.addColorStop(0.62, "#f4b52d");
      grad.addColorStop(1, "#a9630c");
      ctx.fillStyle = grad;
      ctx.save();
      ctx.scale(0.93, 0.93);
      path();
      ctx.fill();
      ctx.restore();
      // 高光切面。
      ctx.save();
      ctx.globalAlpha = 0.55;
      ctx.fillStyle = "#fff9cf";
      ctx.beginPath();
      ctx.moveTo(-r * 0.54, -r * 0.34);
      ctx.lineTo(-r * 0.12, -r * 0.67);
      ctx.lineTo(r * 0.21, -r * 0.33);
      ctx.lineTo(-r * 0.14, -r * 0.08);
      ctx.closePath();
      ctx.fill();
      ctx.globalAlpha = 0.28;
      ctx.fillStyle = "#7f4607";
      ctx.beginPath();
      ctx.moveTo(r * 0.23, -r * 0.3);
      ctx.lineTo(r * 0.52, -r * 0.03);
      ctx.lineTo(r * 0.28, r * 0.46);
      ctx.lineTo(-r * 0.08, r * 0.2);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      // 边缘和闪光。
      path();
      ctx.strokeStyle = "rgba(108, 61, 9, .62)";
      ctx.lineWidth = Math.max(1, r * 0.045);
      ctx.stroke();
      ctx.save();
      ctx.globalAlpha = 0.26 + Math.sin(this.animTime * 2.3 + obj.seed) * 0.12;
      ctx.fillStyle = "#fffef0";
      ctx.beginPath();
      ctx.ellipse(-r * 0.36, -r * 0.45, r * 0.24, r * 0.08, -0.55, 0, TAU);
      ctx.fill();
      ctx.restore();
      drawStar(ctx, r * 0.5, -r * 0.43, r * 0.18, 4, "#fff8bf", 0.62 + Math.sin(this.animTime * 3.1 + obj.seed) * 0.2);
      // 刻字金额。
      ctx.fillStyle = "rgba(122, 65, 8, .7)";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.font = "900 " + Math.max(8, r * 0.27) + "px 'PingFang SC', 'Microsoft YaHei', sans-serif";
      ctx.fillText("$" + obj.value, 0, r * 0.13);
    }

    drawDiamond(ctx, obj, r) {
      const glow = ctx.createRadialGradient(0, 0, r * 0.15, 0, 0, r * 1.7);
      glow.addColorStop(0, "rgba(106, 220, 255, .3)");
      glow.addColorStop(1, "rgba(106, 220, 255, 0)");
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, 0, r * 1.7, 0, TAU);
      ctx.fill();
      const top = -r * 0.72;
      const mid = -r * 0.18;
      const bottom = r * 0.74;
      // 外轮廓。
      ctx.beginPath();
      ctx.moveTo(0, top);
      ctx.lineTo(r * 0.5, mid);
      ctx.lineTo(r * 0.42, r * 0.2);
      ctx.lineTo(0, bottom);
      ctx.lineTo(-r * 0.42, r * 0.2);
      ctx.lineTo(-r * 0.5, mid);
      ctx.closePath();
      const base = ctx.createLinearGradient(-r * 0.5, -r * 0.6, r * 0.5, r * 0.8);
      base.addColorStop(0, "#eaffff");
      base.addColorStop(0.28, "#85e7ff");
      base.addColorStop(0.58, "#2aa9e8");
      base.addColorStop(1, "#15549a");
      ctx.fillStyle = base;
      ctx.fill();
      ctx.strokeStyle = "rgba(16, 75, 134, .76)";
      ctx.lineWidth = Math.max(1, r * 0.055);
      ctx.stroke();
      // 切面。
      ctx.save();
      ctx.globalAlpha = 0.48;
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.moveTo(0, top);
      ctx.lineTo(r * 0.5, mid);
      ctx.lineTo(r * 0.08, mid + r * 0.1);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#bff8ff";
      ctx.beginPath();
      ctx.moveTo(-r * 0.5, mid);
      ctx.lineTo(0, top);
      ctx.lineTo(-r * 0.08, mid + r * 0.07);
      ctx.closePath();
      ctx.fill();
      ctx.globalAlpha = 0.4;
      ctx.fillStyle = "#0c6fb6";
      ctx.beginPath();
      ctx.moveTo(r * 0.5, mid);
      ctx.lineTo(r * 0.42, r * 0.2);
      ctx.lineTo(r * 0.14, r * 0.48);
      ctx.closePath();
      ctx.fill();
      ctx.globalAlpha = 0.6;
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.moveTo(-r * 0.2, mid);
      ctx.lineTo(r * 0.18, mid - r * 0.05);
      ctx.lineTo(0, bottom * 0.7);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      // 星芒。
      const twinkle = 0.55 + Math.sin(this.animTime * 3.6 + obj.seed) * 0.3;
      drawStar(ctx, r * 0.6, -r * 0.7, r * 0.38, 4, "#e9ffff", twinkle);
      drawStar(ctx, -r * 0.58, r * 0.1, r * 0.18, 4, "#ffffff", twinkle * 0.7);
      ctx.fillStyle = "rgba(255, 255, 255, .82)";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.font = "900 " + Math.max(7, r * 0.24) + "px 'PingFang SC', 'Microsoft YaHei', sans-serif";
      ctx.fillText("$" + obj.value, 0, r * 0.36);
    }

    drawBag(ctx, obj, r) {
      ctx.save();
      const glow = ctx.createRadialGradient(0, 0, r * 0.2, 0, 0, r * 1.4);
      glow.addColorStop(0, "rgba(255, 209, 126, .18)");
      glow.addColorStop(1, "rgba(255, 209, 126, 0)");
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, 0, r * 1.4, 0, TAU);
      ctx.fill();
      const bag = ctx.createLinearGradient(-r * 0.6, -r * 0.5, r * 0.7, r * 0.7);
      bag.addColorStop(0, "#f5d9a7");
      bag.addColorStop(0.5, "#d7a964");
      bag.addColorStop(1, "#8a5a2c");
      ctx.fillStyle = bag;
      ctx.beginPath();
      ctx.moveTo(-r * 0.38, -r * 0.42);
      ctx.quadraticCurveTo(-r * 0.9, -r * 0.05, -r * 0.68, r * 0.52);
      ctx.quadraticCurveTo(-r * 0.35, r * 0.92, 0, r * 0.85);
      ctx.quadraticCurveTo(r * 0.55, r * 0.86, r * 0.72, r * 0.38);
      ctx.quadraticCurveTo(r * 0.8, -r * 0.1, r * 0.35, -r * 0.42);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = "rgba(91, 54, 24, .6)";
      ctx.lineWidth = Math.max(1, r * 0.045);
      ctx.stroke();
      // 袋口。
      ctx.fillStyle = "#b07a3d";
      ctx.beginPath();
      ctx.ellipse(0, -r * 0.43, r * 0.45, r * 0.17, 0, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = "#6d421e";
      ctx.lineWidth = r * 0.1;
      ctx.beginPath();
      ctx.moveTo(-r * 0.4, -r * 0.43);
      ctx.quadraticCurveTo(0, -r * 0.27, r * 0.4, -r * 0.43);
      ctx.stroke();
      ctx.strokeStyle = "#f2d49a";
      ctx.lineWidth = r * 0.045;
      ctx.beginPath();
      ctx.moveTo(-r * 0.3, -r * 0.34);
      ctx.quadraticCurveTo(0, -r * 0.22, r * 0.32, -r * 0.34);
      ctx.stroke();
      // 高光与问号。
      ctx.globalAlpha = 0.3;
      ctx.fillStyle = "#fff4cf";
      ctx.beginPath();
      ctx.ellipse(-r * 0.31, -r * 0.02, r * 0.12, r * 0.3, -0.32, 0, TAU);
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.fillStyle = "#79501e";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.font = "900 " + Math.max(12, r * 0.58) + "px Georgia, 'PingFang SC', serif";
      ctx.fillText("?", 0, r * 0.16);
      ctx.fillStyle = "rgba(255, 247, 214, .42)";
      ctx.beginPath();
      ctx.arc(r * 0.27, r * 0.1, r * 0.045, 0, TAU);
      ctx.fill();
      ctx.restore();
    }

    drawRock(ctx, obj, r) {
      const pts = obj.pts || [];
      const path = () => {
        ctx.beginPath();
        for (let i = 0; i < pts.length; i += 1) {
          const p = pts[i];
          const px = Math.cos(p.angle) * r * p.radius * 1.03;
          const py = Math.sin(p.angle) * r * p.radius * 0.82;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
      };
      path();
      const grad = ctx.createLinearGradient(-r * 0.7, -r * 0.8, r * 0.6, r * 0.8);
      grad.addColorStop(0, "#d2cabd");
      grad.addColorStop(0.38, "#9b9489");
      grad.addColorStop(0.76, "#6d665c");
      grad.addColorStop(1, "#464039");
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.strokeStyle = "rgba(47, 41, 35, .58)";
      ctx.lineWidth = Math.max(1, r * 0.045);
      ctx.stroke();
      ctx.save();
      ctx.globalAlpha = 0.32;
      ctx.fillStyle = "#f5eee0";
      ctx.beginPath();
      ctx.ellipse(-r * 0.3, -r * 0.4, r * 0.33, r * 0.11, -0.45, 0, TAU);
      ctx.fill();
      ctx.restore();
      // 裂缝。
      ctx.strokeStyle = "rgba(45, 39, 33, .45)";
      ctx.lineWidth = Math.max(1, r * 0.035);
      ctx.beginPath();
      ctx.moveTo(-r * 0.2, -r * 0.1);
      ctx.lineTo(r * 0.08, r * 0.03);
      ctx.lineTo(r * 0.02, r * 0.35);
      ctx.moveTo(r * 0.08, r * 0.03);
      ctx.lineTo(r * 0.37, r * 0.12);
      ctx.stroke();
      // 一点苔藓。
      ctx.fillStyle = "rgba(101, 132, 68, .55)";
      ctx.beginPath();
      ctx.ellipse(-r * 0.35, -r * 0.13, r * 0.1, r * 0.04, -0.5, 0, TAU);
      ctx.fill();
      ctx.fillStyle = "rgba(70, 65, 57, .58)";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.font = "800 " + Math.max(7, r * 0.22) + "px 'PingFang SC', 'Microsoft YaHei', sans-serif";
      ctx.fillText("$20", 0, r * 0.18);
    }

    drawTnt(ctx, obj, r) {
      const pulse = 0.62 + Math.sin(this.animTime * 4.2 + obj.seed) * 0.28;
      const glow = ctx.createRadialGradient(0, 0, r * 0.1, 0, 0, r * 1.55);
      glow.addColorStop(0, "rgba(255, 125, 64, " + (0.18 * pulse).toFixed(3) + ")");
      glow.addColorStop(1, "rgba(255, 125, 64, 0)");
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, 0, r * 1.55, 0, TAU);
      ctx.fill();
      // 桶体。
      const body = ctx.createLinearGradient(-r * 0.7, 0, r * 0.7, 0);
      body.addColorStop(0, "#7c2019");
      body.addColorStop(0.28, "#df4932");
      body.addColorStop(0.54, "#b72b24");
      body.addColorStop(1, "#681715");
      ctx.fillStyle = body;
      roundRect(ctx, -r * 0.62, -r * 0.72, r * 1.24, r * 1.48, r * 0.18);
      ctx.fill();
      ctx.strokeStyle = "rgba(70, 17, 13, .7)";
      ctx.lineWidth = Math.max(1, r * 0.05);
      ctx.stroke();
      // 桶箍。
      ctx.strokeStyle = "#4f3325";
      ctx.lineWidth = r * 0.08;
      ctx.beginPath();
      ctx.moveTo(-r * 0.6, -r * 0.4);
      ctx.lineTo(r * 0.6, -r * 0.4);
      ctx.moveTo(-r * 0.6, r * 0.46);
      ctx.lineTo(r * 0.6, r * 0.46);
      ctx.stroke();
      ctx.strokeStyle = "rgba(255, 222, 176, .28)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(-r * 0.57, -r * 0.37);
      ctx.lineTo(r * 0.57, -r * 0.37);
      ctx.stroke();
      // TNT 字样。
      ctx.fillStyle = "#ffe9bd";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.font = "900 " + Math.max(10, r * 0.4) + "px 'Arial Black', 'PingFang SC', sans-serif";
      ctx.fillText("TNT", 0, r * 0.01);
      ctx.font = "700 " + Math.max(6, r * 0.15) + "px 'PingFang SC', sans-serif";
      ctx.fillStyle = "rgba(255, 227, 180, .72)";
      ctx.fillText("DANGER", 0, r * 0.27);
      // 引线。
      ctx.strokeStyle = "#6a4a2c";
      ctx.lineWidth = r * 0.08;
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.72);
      ctx.bezierCurveTo(r * 0.15, -r * 0.98, r * 0.25, -r * 0.93, r * 0.34, -r * 1.15);
      ctx.stroke();
      drawStar(ctx, r * 0.37, -r * 1.18, r * 0.22 * pulse, 4, "#fff3b1", 0.9);
      drawStar(ctx, r * 0.37, -r * 1.18, r * 0.1 * pulse, 4, "#ff9a44", 0.95);
    }

    drawEffects(ctx) {
      const rings = this.state.rings;
      for (let i = 0; i < rings.length; i += 1) {
        const ring = rings[i];
        const progress = 1 - ring.life / ring.maxLife;
        const radius = ring.radius + (ring.maxRadius - ring.radius) * progress;
        ctx.save();
        ctx.globalAlpha = (1 - progress) * 0.66;
        ctx.strokeStyle = ring.color || "#ffd08a";
        ctx.lineWidth = 3 * (1 - progress) + 0.6;
        ctx.beginPath();
        ctx.arc(ring.x, ring.y, radius, 0, TAU);
        ctx.stroke();
        ctx.restore();
      }
      const parts = this.state.particles;
      for (let i = 0; i < parts.length; i += 1) {
        const p = parts[i];
        const alpha = clamp(p.life / (p.maxLife || p.life), 0, 1);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.fillStyle = p.color || "#ffd57d";
        if (p.kind === "spark") {
          ctx.translate(p.x, p.y);
          ctx.rotate(Math.atan2(p.vy, p.vx));
          ctx.fillRect(-p.size * 1.8, -p.size * 0.4, p.size * 3.6, p.size * 0.8);
        } else if (p.kind === "debris") {
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rot || 0);
          ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.75);
        } else if (p.kind === "coin") {
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size, 0, TAU);
          ctx.fill();
          ctx.globalAlpha = alpha * 0.55;
          ctx.fillStyle = "#fff7d0";
          ctx.beginPath();
          ctx.arc(p.x - p.size * 0.25, p.y - p.size * 0.25, p.size * 0.32, 0, TAU);
          ctx.fill();
        } else {
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size, 0, TAU);
          ctx.fill();
        }
        ctx.restore();
      }
      const floats = this.state.floats;
      for (let i = 0; i < floats.length; i += 1) {
        const f = floats[i];
        const alpha = clamp(f.life / f.maxLife, 0, 1);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.fillStyle = f.color || "#ffe18d";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.font = "900 " + (f.size || 18) + "px 'PingFang SC', 'Microsoft YaHei', sans-serif";
        ctx.shadowColor = "rgba(54, 24, 7, .45)";
        ctx.shadowBlur = 5;
        ctx.fillText(f.text, f.x, f.y);
        ctx.restore();
      }
    }

    drawForeground(ctx) {
      // 矿井前缘的微光和碎石，让抓钩穿过时更有层次。
      const glow = ctx.createLinearGradient(0, H - 62, 0, H);
      glow.addColorStop(0, "rgba(255, 194, 110, 0)");
      glow.addColorStop(1, "rgba(255, 194, 110, .08)");
      ctx.fillStyle = glow;
      ctx.fillRect(0, H - 62, W, 62);
      ctx.save();
      ctx.globalAlpha = 0.5;
      ctx.fillStyle = "rgba(19, 10, 7, .55)";
      for (let i = 0; i < 17; i += 1) {
        const x = (i * 73 + 31) % W;
        const y = H - 9 - (i % 3) * 4;
        ctx.beginPath();
        ctx.ellipse(x, y, 5 + (i % 4) * 2.4, 2 + (i % 2) * 1.4, 0.2, 0, TAU);
        ctx.fill();
      }
      ctx.restore();
    }

    addFloat(text, x, y, color, size) {
      this.state.floats.push({
        text: String(text),
        x,
        y,
        color: color || "#ffe18d",
        size: size || 18,
        life: 1.12,
        maxLife: 1.12,
      });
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
      game = new MinerGame(containerEl, hostApi);
      game.init();
    } catch (error) {
      if (game) {
        try {
          game.destroy();
        } catch (cleanupError) {
          /* noop */
        }
      }
      if (typeof console !== "undefined" && console.error) console.error("[miner] mount failed", error);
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
      onThemeChange(themeName) {
        if (game) game.onThemeChange(themeName);
      },
    };
  }

  window.CapybaraGames.register({
    id: "miner",
    name: "黄金矿工",
    subtitle: "4399 经典淘金",
    icon: "⛏️",
    tagline: "经典摇摆抓钩挖金块钻石 + 神秘布袋 + 炸药大力药水商店",
    controlsHint: "点击画布 / 空格 / ↓ 放钩，抓到石头时按 ↑ / W / 右键扔炸药",
    mount,
  });
})(typeof window !== "undefined" ? window : globalThis);
