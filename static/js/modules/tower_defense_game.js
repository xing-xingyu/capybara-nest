/* ============================================================================
 * 🏰 温泉保卫战 · 策略塔防
 * 噜噜的温泉堡垒守卫战：4 种可三阶进化的防御塔、2 个主动大招、20 波怪物与
 * 每 5 波一位巨型 Boss。纯 Canvas 2D + Web Audio 合成音效，零外部依赖，
 * 支持 HiDPI、三档主题自适应、1x/2x 倍速与完整的 mount/destroy 生命周期。
 *
 * 仅注册 window.CapybaraGames 插件，不修改任何其他文件。
 * ========================================================================== */
"use strict";

(function initTowerDefenseScope(global) {
  const GAME_ID = "td";
  const MUTE_KEY = "capybara_td_muted";
  const WORLD_W = 1000;
  const WORLD_H = 640;
  const CELL = 40;
  const COLS = 25;
  const ROWS = 16;
  const ROAD_HALF = 30;
  const ROAD_CLEARANCE = ROAD_HALF + 20;
  const START_GOLD = 260;
  const START_LIVES = 15;
  const MAX_WAVES = 20;
  const FIRST_PREP = 12;
  const PREP_TIME = 8;
  const STEP_DT = 1 / 60;
  const METEOR_CD = 38;
  const FREEZE_CD = 48;
  const TAU = Math.PI * 2;
  const MAX_PARTICLES = 460;

  const BASE = { x: 938, y: 520, r: 52 };

  const LULU_ART = {
    primary: "/static/img/lulu/lulu3d_11_sohu01.webp",
    fallback: "/static/img/lulu/lulu3d_03_laugh.jpg",
  };

  /* 多弯道地图：暖木栈道 + 青石小径，最后一路通向噜噜温泉堡垒。 */
  const PATH_POINTS = [
    { x: -40, y: 120 },
    { x: 160, y: 120 },
    { x: 160, y: 280 },
    { x: 80, y: 280 },
    { x: 80, y: 480 },
    { x: 400, y: 480 },
    { x: 400, y: 240 },
    { x: 600, y: 240 },
    { x: 600, y: 440 },
    { x: 800, y: 440 },
    { x: 800, y: 160 },
    { x: 920, y: 160 },
    { x: 920, y: 520 },
  ];

  const THEME_PRESETS = {
    onsen: {
      label: "温泉",
      grassTop: "#d3edb0",
      grassBottom: "#8cc57a",
      grassMid: "#b3dc90",
      gridLine: "rgba(255,255,255,0.11)",
      stone: "#b9ae9a",
      stoneDark: "#8b806c",
      stoneLight: "#ded4bf",
      wood: "#cf9a5b",
      woodLight: "#efc68c",
      woodDark: "#9d6b37",
      moss: "rgba(116,164,84,0.72)",
      water: "#7bdcd2",
      waterDeep: "#2d9e9b",
      blossom: "#ffd9e6",
      flowers: ["#ffd6e7", "#fff0a8", "#d6f0ff", "#ffc39a", "#e9d5ff"],
      firefly: "#fff0b8",
      accent: "#ffb45e",
      outer: "#7fae6a",
      shadow: "#3f5c35",
      label: "#4b3a27",
    },
    milk: {
      label: "奶咖",
      grassTop: "#f0e2c4",
      grassBottom: "#c9b385",
      grassMid: "#e0cda3",
      gridLine: "rgba(255,250,235,0.18)",
      stone: "#c8b8a0",
      stoneDark: "#9b8a70",
      stoneLight: "#efe3cb",
      wood: "#d9a96e",
      woodLight: "#f3d29b",
      woodDark: "#a57640",
      moss: "rgba(152,156,92,0.62)",
      water: "#9fdfd2",
      waterDeep: "#4eaaa1",
      blossom: "#ffe9d2",
      flowers: ["#ffe3be", "#fff7cf", "#e0f4ef", "#ffd0c2", "#f2e6ff"],
      firefly: "#ffe7b0",
      accent: "#f0ae63",
      outer: "#bfa77c",
      shadow: "#6c5434",
      label: "#4a3421",
    },
    sakura: {
      label: "樱粉",
      grassTop: "#f9dce5",
      grassBottom: "#dfa9be",
      grassMid: "#f2c6d4",
      gridLine: "rgba(255,255,255,0.24)",
      stone: "#d3b6bd",
      stoneDark: "#a4828b",
      stoneLight: "#f6dfe5",
      wood: "#ce9d8f",
      woodLight: "#efc7b8",
      woodDark: "#9d6c62",
      moss: "rgba(146,168,104,0.58)",
      water: "#f5b9d2",
      waterDeep: "#b96b92",
      blossom: "#fff0f5",
      flowers: ["#ffe1ee", "#fff4c9", "#e5dcff", "#ffc9dd", "#ffffff"],
      firefly: "#ffe4f2",
      accent: "#ff9dbe",
      outer: "#d8a0b5",
      shadow: "#7d4d60",
      label: "#562b3c",
    },
    night: {
      label: "汤池夜",
      grassTop: "#2b4155",
      grassBottom: "#142536",
      grassMid: "#20374a",
      gridLine: "rgba(160,225,255,0.08)",
      stone: "#596273",
      stoneDark: "#3a4352",
      stoneLight: "#7a8598",
      wood: "#987454",
      woodLight: "#c3a077",
      woodDark: "#6b4d33",
      moss: "rgba(92,155,132,0.55)",
      water: "#5fb9d8",
      waterDeep: "#245f88",
      blossom: "#a8d8ef",
      flowers: ["#a9e2ff", "#ffd2ee", "#d8c7ff", "#ffe7a8", "#9ff0d4"],
      firefly: "#b8f1ff",
      accent: "#8ad9ff",
      outer: "#132232",
      shadow: "#09131e",
      label: "#ecf6ff",
    },
  };

  const TOWER_ORDER = ["orange", "ice", "lava", "thunder"];

  const TOWER_DEFS = {
    orange: {
      id: "orange",
      name: "橘子速射塔",
      short: "橘子塔",
      icon: "🏹",
      cost: 60,
      hotkey: "1",
      color: "#f08a2e",
      glow: "#ffd166",
      desc: "高攻速精准单体，满级双发连射，清快怪利器。",
      upgrades: [48, 72],
      levels: [
        { range: 132, damage: 12, interval: 0.48, speed: 660 },
        { range: 150, damage: 19, interval: 0.37, speed: 720 },
        { range: 168, damage: 30, interval: 0.27, speed: 790 },
      ],
    },
    ice: {
      id: "ice",
      name: "寒冰温泉塔",
      short: "寒冰塔",
      icon: "❄️",
      cost: 85,
      hotkey: "2",
      color: "#4aa8d8",
      glow: "#b6f2ff",
      desc: "冰霜射线同时冻结多个目标，减速 40%~60%，雪花环绕。",
      upgrades: [66, 100],
      levels: [
        { range: 126, damage: 7, interval: 1.15, targets: 2, slow: 0.4, slowDur: 1.8 },
        { range: 144, damage: 11, interval: 1.0, targets: 3, slow: 0.5, slowDur: 2.0 },
        { range: 162, damage: 16, interval: 0.85, targets: 4, slow: 0.6, slowDur: 2.2 },
      ],
    },
    lava: {
      id: "lava",
      name: "熔岩火炮塔",
      short: "熔岩塔",
      icon: "💣",
      cost: 110,
      hotkey: "3",
      color: "#d9533b",
      glow: "#ffb057",
      desc: "抛物线熔岩炮弹，落点范围爆炸，附带火光冲击波与碎屑。",
      upgrades: [84, 126],
      levels: [
        { range: 152, damage: 32, interval: 1.65, splash: 48, speed: 300 },
        { range: 172, damage: 52, interval: 1.45, splash: 58, speed: 330 },
        { range: 192, damage: 80, interval: 1.22, splash: 70, speed: 360 },
      ],
    },
    thunder: {
      id: "thunder",
      name: "雷霆连锁塔",
      short: "雷霆塔",
      icon: "⚡",
      cost: 130,
      hotkey: "4",
      color: "#7a6ce0",
      glow: "#d9caff",
      desc: "锯齿闪电链在 3~5 个怪物之间跳跃弹射，电光四射。",
      upgrades: [102, 148],
      levels: [
        { range: 158, damage: 22, interval: 1.5, chains: 3, chainRange: 122 },
        { range: 178, damage: 34, interval: 1.32, chains: 4, chainRange: 138 },
        { range: 198, damage: 50, interval: 1.12, chains: 5, chainRange: 154 },
      ],
    },
  };

  const ENEMY_DEFS = {
    slime: {
      name: "橘子史莱姆",
      hp: 58,
      speed: 72,
      radius: 14,
      reward: 7,
      damage: 1,
      color: "#8fd16b",
      dark: "#4f9a4a",
      accent: "#ecffb4",
    },
    runner: {
      name: "疾行小妖",
      hp: 40,
      speed: 122,
      radius: 11,
      reward: 8,
      damage: 1,
      color: "#63d9cf",
      dark: "#2c8f89",
      accent: "#d8fff9",
    },
    armored: {
      name: "重甲石怪",
      hp: 175,
      speed: 50,
      radius: 17,
      reward: 14,
      damage: 1,
      armor: 0.28,
      color: "#aaa28f",
      dark: "#655f54",
      accent: "#ffcf8a",
    },
    healer: {
      name: "回血巫师",
      hp: 110,
      speed: 60,
      radius: 15,
      reward: 15,
      damage: 1,
      heal: 9,
      healRange: 95,
      color: "#b78ce0",
      dark: "#6c4a94",
      accent: "#b6ffcf",
    },
    boss: {
      name: "温泉巨兽",
      hp: 1250,
      speed: 38,
      radius: 29,
      reward: 120,
      damage: 3,
      armor: 0.18,
      boss: true,
      color: "#e2795f",
      dark: "#8f3b32",
      accent: "#ffd27a",
    },
  };

  const BOSS_NAMES = ["熔岩巨兽", "玄冰巨像", "雷霆暴君", "温泉吞噬者"];
  const BOSS_TITLES = ["熔岩暴走", "寒霜降临", "雷云压境", "终局吞噬"];

  /* --------------------------------------------------------------------------
   * 通用工具
   * ------------------------------------------------------------------------ */
  function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function easeOutCubic(t) {
    const p = clamp(t, 0, 1);
    return 1 - Math.pow(1 - p, 3);
  }

  function easeInQuad(t) {
    const p = clamp(t, 0, 1);
    return p * p;
  }

  function angleLerp(from, to, t) {
    let delta = ((to - from + Math.PI) % TAU + TAU) % TAU - Math.PI;
    return from + delta * clamp(t, 0, 1);
  }

  function formatNumber(value) {
    const num = Math.max(0, Math.round(Number(value) || 0));
    try {
      return num.toLocaleString("zh-CN");
    } catch {
      return String(num);
    }
  }

  function makeRng(seed) {
    let state = seed >>> 0;
    return function nextRandom() {
      state = (state * 1664525 + 1013904223) >>> 0;
      return state / 4294967296;
    };
  }

  function dist2(ax, ay, bx, by) {
    const dx = ax - bx;
    const dy = ay - by;
    return dx * dx + dy * dy;
  }

  function roundRectPath(ctx, x, y, width, height, radius) {
    const r = Math.max(0, Math.min(radius, Math.abs(width) / 2, Math.abs(height) / 2));
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + width - r, y);
    ctx.quadraticCurveTo(x + width, y, x + width, y + r);
    ctx.lineTo(x + width, y + height - r);
    ctx.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
    ctx.lineTo(x + r, y + height);
    ctx.quadraticCurveTo(x, y + height, x, y + height - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }

  function hexToRgb(hex) {
    const text = String(hex || "").trim();
    if (text.charAt(0) === "#") {
      let body = text.slice(1);
      if (body.length === 3) {
        body = body.split("").map((ch) => ch + ch).join("");
      }
      if (body.length >= 6) {
        const r = parseInt(body.slice(0, 2), 16);
        const g = parseInt(body.slice(2, 4), 16);
        const b = parseInt(body.slice(4, 6), 16);
        if ([r, g, b].every((n) => Number.isFinite(n))) return [r, g, b];
      }
    }
    return [255, 170, 90];
  }

  function rgba(hex, alpha) {
    const rgb = hexToRgb(hex);
    return `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${clamp(alpha, 0, 1)})`;
  }

  function loadMuted() {
    try {
      return global.localStorage.getItem(MUTE_KEY) === "1";
    } catch {
      return false;
    }
  }

  function saveMuted(muted) {
    try {
      global.localStorage.setItem(MUTE_KEY, muted ? "1" : "0");
    } catch {
      /* 本地存储不可用时静音仅对本局生效。 */
    }
  }

  /* --------------------------------------------------------------------------
   * 弯曲路径：圆角贝塞尔采样 + 按弧长取点，怪物沿平滑曲线行进。
   * ------------------------------------------------------------------------ */
  function createPath(points, cornerRadius) {
    const samples = [];

    function pushPoint(x, y) {
      if (!Number.isFinite(x) || !Number.isFinite(y)) return;
      const last = samples[samples.length - 1];
      if (last && Math.abs(last.x - x) < 0.001 && Math.abs(last.y - y) < 0.001) return;
      samples.push({ x, y, dist: 0 });
    }

    function sampleLine(a, b) {
      const length = Math.hypot(b.x - a.x, b.y - a.y);
      const steps = Math.max(1, Math.ceil(length / 6));
      for (let i = 1; i <= steps; i += 1) {
        pushPoint(lerp(a.x, b.x, i / steps), lerp(a.y, b.y, i / steps));
      }
    }

    function sampleQuad(a, control, b) {
      const approx =
        Math.hypot(control.x - a.x, control.y - a.y) +
        Math.hypot(b.x - control.x, b.y - control.y);
      const steps = Math.max(6, Math.ceil(approx / 6));
      for (let i = 1; i <= steps; i += 1) {
        const t = i / steps;
        const u = 1 - t;
        pushPoint(
          u * u * a.x + 2 * u * t * control.x + t * t * b.x,
          u * u * a.y + 2 * u * t * control.y + t * t * b.y
        );
      }
    }

    pushPoint(points[0].x, points[0].y);
    let previous = points[0];

    for (let i = 1; i < points.length - 1; i += 1) {
      const corner = points[i];
      const next = points[i + 1];
      const inLength = Math.hypot(previous.x - corner.x, previous.y - corner.y) || 1;
      const outLength = Math.hypot(next.x - corner.x, next.y - corner.y) || 1;
      const radius = Math.min(cornerRadius, inLength / 2, outLength / 2);
      const inDirX = (previous.x - corner.x) / inLength;
      const inDirY = (previous.y - corner.y) / inLength;
      const outDirX = (next.x - corner.x) / outLength;
      const outDirY = (next.y - corner.y) / outLength;
      const entry = { x: corner.x + inDirX * radius, y: corner.y + inDirY * radius };
      const exit = { x: corner.x + outDirX * radius, y: corner.y + outDirY * radius };
      sampleLine(previous, entry);
      sampleQuad(entry, corner, exit);
      previous = exit;
    }

    sampleLine(previous, points[points.length - 1]);

    let total = 0;
    for (let i = 0; i < samples.length; i += 1) {
      if (i > 0) {
        total += Math.hypot(samples[i].x - samples[i - 1].x, samples[i].y - samples[i - 1].y);
      }
      samples[i].dist = total;
    }

    function at(distance) {
      if (!samples.length) return { x: 0, y: 0, angle: 0 };
      const d = clamp(Number(distance) || 0, 0, total);
      let low = 0;
      let high = samples.length - 1;
      while (low < high) {
        const mid = (low + high) >> 1;
        if (samples[mid].dist < d) low = mid + 1;
        else high = mid;
      }
      const index = Math.max(1, low);
      const b = samples[index];
      const a = samples[index - 1];
      const span = b.dist - a.dist || 1;
      const t = clamp((d - a.dist) / span, 0, 1);
      return {
        x: lerp(a.x, b.x, t),
        y: lerp(a.y, b.y, t),
        angle: Math.atan2(b.y - a.y, b.x - a.x),
      };
    }

    return { samples, total, length: total, at };
  }

  const PATH = createPath(PATH_POINTS, 32);

  function distanceToPath(x, y) {
    let best = Infinity;
    const list = PATH.samples;
    for (let i = 0; i < list.length; i += 2) {
      const d = dist2(x, y, list[i].x, list[i].y);
      if (d < best) best = d;
    }
    return Math.sqrt(best);
  }

  function createBuildMask() {
    const mask = new Uint8Array(COLS * ROWS);
    for (let gy = 0; gy < ROWS; gy += 1) {
      for (let gx = 0; gx < COLS; gx += 1) {
        const x = gx * CELL + CELL / 2;
        const y = gy * CELL + CELL / 2;
        const nearBase = Math.hypot(x - BASE.x, y - BASE.y) < BASE.r + 34;
        mask[gy * COLS + gx] = !nearBase && distanceToPath(x, y) > ROAD_CLEARANCE ? 1 : 0;
      }
    }
    return mask;
  }

  const CELL_MASK = createBuildMask();

  /* 固定种子装饰：草地花簇、苔藓、花瓣与萤火虫，保证每局地图一致。 */
  function createSceneDecor() {
    const rng = makeRng(0x5eed1234);
    const inMap = (x, y, pad) =>
      x > pad && x < WORLD_W - pad && y > pad && y < WORLD_H - pad;
    const farFromRoad = (x, y, extra) => distanceToPath(x, y) > ROAD_HALF + (extra || 16);
    const farFromBase = (x, y, extra) =>
      Math.hypot(x - BASE.x, y - BASE.y) > BASE.r + (extra || 26);

    const patches = [];
    for (let i = 0; i < 10; i += 1) {
      const x = 60 + rng() * (WORLD_W - 120);
      const y = 60 + rng() * (WORLD_H - 120);
      if (!farFromRoad(x, y, 10)) continue;
      patches.push({
        x,
        y,
        rx: 70 + rng() * 110,
        ry: 45 + rng() * 80,
        tone: rng() > 0.5 ? 1 : -1,
        alpha: 0.1 + rng() * 0.1,
      });
    }

    const tufts = [];
    for (let i = 0; i < 110; i += 1) {
      const x = 16 + rng() * (WORLD_W - 32);
      const y = 16 + rng() * (WORLD_H - 32);
      if (!farFromRoad(x, y, 12) || !farFromBase(x, y, 30)) continue;
      tufts.push({
        x,
        y,
        size: 4 + rng() * 7,
        tilt: -0.5 + rng(),
        blades: 2 + Math.floor(rng() * 3),
        shade: rng(),
      });
    }

    const flowers = [];
    for (let i = 0; i < 54; i += 1) {
      const x = 18 + rng() * (WORLD_W - 36);
      const y = 18 + rng() * (WORLD_H - 36);
      if (!farFromRoad(x, y, 14) || !farFromBase(x, y, 34)) continue;
      flowers.push({
        x,
        y,
        size: 2.2 + rng() * 3.4,
        color: Math.floor(rng() * 5),
        rot: rng() * TAU,
        petals: 4 + Math.floor(rng() * 3),
      });
    }

    const rocks = [];
    for (let i = 0; i < 14; i += 1) {
      const x = 24 + rng() * (WORLD_W - 48);
      const y = 24 + rng() * (WORLD_H - 48);
      if (!farFromRoad(x, y, 20) || !farFromBase(x, y, 40)) continue;
      rocks.push({
        x,
        y,
        rx: 4 + rng() * 8,
        ry: 3 + rng() * 5,
        rot: rng() * TAU,
        tone: rng(),
      });
    }

    const pathMoss = [];
    for (let i = 0; i < 30; i += 1) {
      pathMoss.push({
        d: 50 + rng() * Math.max(1, PATH.total - 100),
        side: rng() > 0.5 ? 1 : -1,
        size: 3 + rng() * 6,
        alpha: 0.3 + rng() * 0.3,
      });
    }

    const petals = [];
    for (let i = 0; i < 22; i += 1) {
      petals.push({
        x: 30 + rng() * (WORLD_W - 60),
        y: 30 + rng() * (WORLD_H - 60),
        phase: rng() * TAU,
        speed: 0.25 + rng() * 0.4,
        size: 2 + rng() * 2.6,
        color: Math.floor(rng() * 5),
      });
    }

    const fireflies = [];
    for (let i = 0; i < 18; i += 1) {
      fireflies.push({
        x: 40 + rng() * (WORLD_W - 80),
        y: 40 + rng() * (WORLD_H - 80),
        phase: rng() * TAU,
        speed: 0.5 + rng() * 0.7,
        radius: 8 + rng() * 16,
        size: 1.4 + rng() * 1.8,
      });
    }

    return { patches, tufts, flowers, rocks, pathMoss, petals, fireflies, rng };
  }

  const SCENE = createSceneDecor();

  /* --------------------------------------------------------------------------
   * Web Audio 合成音效引擎（轻量、可静音、随时释放）
   * ------------------------------------------------------------------------ */
  class SoundKit {
    constructor(muted) {
      this.muted = Boolean(muted);
      this.ctx = null;
      this.master = null;
      this.noiseBuffer = null;
      this.lastAt = Object.create(null);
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

    throttled(key, ms) {
      const now = Date.now();
      if (this.lastAt[key] && now - this.lastAt[key] < ms) return false;
      this.lastAt[key] = now;
      return true;
    }

    tone(freq, duration, type, volume, when, slideTo) {
      if (!this.isSfxEnabled() || !this.ensure()) return;
      try {
        const t0 = this.ctx.currentTime + (when || 0);
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = type || "sine";
        osc.frequency.setValueAtTime(Math.max(24, freq), t0);
        if (slideTo) {
          osc.frequency.exponentialRampToValueAtTime(Math.max(24, slideTo), t0 + duration);
        }
        gain.gain.setValueAtTime(0.0001, t0);
        gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, volume ? Math.min(0.42, volume * 2.8) : 0.28), t0 + 0.012);
        gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
        osc.connect(gain);
        gain.connect(this.master);
        osc.start(t0);
        osc.stop(t0 + duration + 0.04);
      } catch {
        /* 忽略音频节点创建失败。 */
      }
    }

    noise(duration, volume, frequency, when, filterType) {
      if (!this.isSfxEnabled() || !this.ensure()) return;
      try {
        if (!this.noiseBuffer) {
          const rate = this.ctx.sampleRate;
          const length = Math.max(1, Math.floor(rate * 0.7));
          const buffer = this.ctx.createBuffer(1, length, rate);
          const data = buffer.getChannelData(0);
          for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1;
          this.noiseBuffer = buffer;
        }
        const t0 = this.ctx.currentTime + (when || 0);
        const source = this.ctx.createBufferSource();
        source.buffer = this.noiseBuffer;
        const filter = this.ctx.createBiquadFilter();
        filter.type = filterType || "lowpass";
        filter.frequency.setValueAtTime(frequency || 900, t0);
        filter.Q.value = 0.7;
        const gain = this.ctx.createGain();
        gain.gain.setValueAtTime(Math.max(0.0002, volume ? Math.min(0.38, volume * 2.2) : 0.28), t0);
        gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
        source.connect(filter);
        filter.connect(gain);
        gain.connect(this.master);
        source.start(t0);
        source.stop(t0 + duration + 0.03);
      } catch {
        /* 忽略音频节点创建失败。 */
      }
    }

    click() {
      this.tone(620, 0.05, "triangle", 0.045, 0, 760);
    }

    deny() {
      this.tone(180, 0.12, "square", 0.04, 0, 120);
    }

    build() {
      this.tone(392, 0.12, "triangle", 0.07, 0, 523);
      this.tone(523, 0.16, "triangle", 0.06, 0.06, 659);
      this.tone(784, 0.18, "sine", 0.05, 0.13, 784);
      this.noise(0.12, 0.05, 1600);
    }

    upgrade() {
      [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
        this.tone(freq, 0.22, "triangle", 0.055, i * 0.055, freq * 1.01);
        this.tone(freq / 2, 0.2, "sine", 0.02, i * 0.055);
      });
    }

    sell() {
      this.tone(880, 0.1, "sine", 0.05, 0, 1174);
      this.tone(1318.5, 0.18, "sine", 0.045, 0.08, 1318.5);
    }

    coin() {
      if (!this.throttled("coin", 70)) return;
      this.tone(988, 0.06, "sine", 0.035, 0, 1319);
      this.tone(1319, 0.09, "triangle", 0.028, 0.04, 1568);
    }

    arrow() {
      if (!this.throttled("arrow", 70)) return;
      this.tone(1250, 0.055, "triangle", 0.022, 0, 640);
      this.noise(0.04, 0.015, 3200, 0, "highpass");
    }

    ice() {
      if (!this.throttled("ice", 110)) return;
      this.tone(1500, 0.14, "sine", 0.03, 0, 2100);
      this.tone(2100, 0.1, "triangle", 0.02, 0.03, 1700);
      this.noise(0.1, 0.02, 5200, 0, "highpass");
    }

    cannon() {
      if (!this.throttled("cannon", 110)) return;
      this.noise(0.3, 0.11, 420);
      this.tone(110, 0.28, "sine", 0.07, 0, 46);
    }

    thunder() {
      if (!this.throttled("thunder", 120)) return;
      this.noise(0.22, 0.08, 2600, 0, "highpass");
      this.tone(150, 0.2, "sawtooth", 0.045, 0, 56);
      this.tone(78, 0.3, "square", 0.03, 0.02, 42);
    }

    meteor() {
      this.noise(1.1, 0.09, 340, 0, "lowpass");
      this.tone(90, 0.9, "sine", 0.07, 0, 38);
      [740, 660, 560, 470].forEach((freq, i) => {
        this.tone(freq, 0.2, "triangle", 0.025, i * 0.08, freq * 0.7);
      });
    }

    meteorHit() {
      if (!this.throttled("meteorHit", 70)) return;
      this.noise(0.38, 0.12, 260);
      this.tone(72, 0.4, "sine", 0.08, 0, 32);
    }

    freeze() {
      [1568, 1319, 1047, 880, 698].forEach((freq, i) => {
        this.tone(freq, 0.36, "sine", 0.035, i * 0.06, freq * 0.72);
      });
      this.noise(0.6, 0.06, 6800, 0, "highpass");
    }

    hurt() {
      this.tone(196, 0.22, "square", 0.05, 0, 98);
      this.noise(0.16, 0.05, 500);
    }

    kill() {
      if (!this.throttled("kill", 60)) return;
      this.tone(520, 0.08, "triangle", 0.025, 0, 780);
    }

    wave() {
      [392, 523.25, 659.25].forEach((freq, i) => {
        this.tone(freq, 0.3, "triangle", 0.05, i * 0.09, freq * 1.01);
      });
    }

    boss() {
      [110, 146.8, 110, 87.3].forEach((freq, i) => {
        this.tone(freq, 0.55, "sawtooth", 0.045, i * 0.18, freq * 0.94);
      });
      this.noise(0.5, 0.05, 300, 0.1);
    }

    victory() {
      const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
      notes.forEach((freq, i) => {
        this.tone(freq, 0.55, "sine", 0.06, i * 0.11, freq * 1.005);
        this.tone(freq / 2, 0.45, "triangle", 0.022, i * 0.11);
      });
      this.tone(1567.98, 0.8, "sine", 0.03, 0.55, 1567.98);
    }

    defeat() {
      [440, 349.23, 293.66, 196].forEach((freq, i) => {
        this.tone(freq, 0.45, "triangle", 0.055, i * 0.18, freq * 0.9);
      });
      this.tone(98, 0.9, "sine", 0.05, 0.6, 62);
    }

    close() {
      this.unsubscribeSfx?.();
      if (this.ctx) {
        try {
          this.ctx.close().catch(() => {});
        } catch {
          /* 已关闭或不可用。 */
        }
      }
      this.ctx = null;
      this.master = null;
      this.noiseBuffer = null;
    }
  }

  /* --------------------------------------------------------------------------
   * 作用域样式：全部挂在 .td-root 下，不污染项目其他页面。
   * ------------------------------------------------------------------------ */
  const STYLES = `
    .td-root {
      --td-accent: #e8893b;
      --td-accent-2: #ffc46b;
      --td-panel: rgba(255, 252, 245, 0.93);
      --td-panel-soft: rgba(255, 247, 232, 0.8);
      --td-line: rgba(120, 82, 46, 0.18);
      --td-text: var(--text, #462a19);
      --td-muted: var(--text-muted, #866045);
      --td-shadow: 0 10px 26px rgba(84, 52, 24, 0.12);
      position: relative;
      width: 100%;
      min-width: 0;
      color: var(--td-text);
      font-family: "PingFang SC", "Microsoft YaHei", "Noto Sans SC", system-ui, sans-serif;
      -webkit-tap-highlight-color: transparent;
    }
    .td-root *,
    .td-root *::before,
    .td-root *::after { box-sizing: border-box; }
    .td-root [hidden] { display: none !important; }
    .td-root .td-shell { display: flex; flex-direction: column; gap: 10px; width: 100%; min-width: 0; }
    .td-root .td-topbar {
      display: flex; align-items: center; flex-wrap: wrap; gap: 7px 11px;
      padding: 9px 11px; border: 1px solid var(--td-line); border-radius: 17px;
      background: linear-gradient(135deg, var(--td-panel), var(--td-panel-soft));
      box-shadow: var(--td-shadow);
    }
    .td-root .td-brand { display: flex; align-items: center; gap: 8px; min-width: 0; }
    .td-root .td-brand-mark {
      display: grid; place-items: center; flex: 0 0 auto;
      width: 34px; height: 34px; border-radius: 12px;
      background: linear-gradient(150deg, #ffe8ba, #ffb45e);
      box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.7), 0 4px 10px rgba(185, 106, 38, 0.2);
      font-size: 18px;
    }
    .td-root .td-brand-text { display: flex; flex-direction: column; line-height: 1.15; min-width: 0; }
    .td-root .td-brand-text strong {
      font-size: 0.95rem; font-weight: 850; letter-spacing: 0.01em; white-space: nowrap;
    }
    .td-root .td-brand-text small {
      font-size: 0.64rem; color: var(--td-muted); white-space: nowrap; margin-top: 1px;
    }
    .td-root .td-stats { display: flex; align-items: center; flex-wrap: wrap; gap: 5px; margin-left: auto; }
    .td-root .td-stat {
      display: inline-flex; align-items: center; gap: 4px; padding: 4px 8px;
      border: 1px solid var(--td-line); border-radius: 999px;
      background: rgba(255, 255, 255, 0.42); font-size: 0.69rem; line-height: 1.2;
      white-space: nowrap; font-variant-numeric: tabular-nums;
    }
    .td-root .td-stat b { font-size: 0.79rem; font-weight: 850; }
    .td-root .td-stat-gold {
      background: linear-gradient(135deg, #fff1ca, #ffda97);
      border-color: #e6ba70; color: #76470b;
    }
    .td-root .td-stat-life {
      background: linear-gradient(135deg, #ffe5e3, #ffc4c0);
      border-color: #e7a39d; color: #7b2a25;
    }
    .td-root .td-tools { display: flex; gap: 5px; margin-left: 2px; }
    .td-root .td-tool {
      display: grid; place-items: center; width: 32px; height: 32px;
      padding: 0; border: 1px solid var(--td-line); border-radius: 10px;
      background: rgba(255, 255, 255, 0.5); color: var(--td-text);
      font: inherit; font-size: 0.78rem; font-weight: 850; cursor: pointer;
      transition: transform 0.14s ease, background 0.14s ease, border-color 0.14s ease;
    }
    .td-root .td-tool:hover { background: rgba(255, 255, 255, 0.82); border-color: var(--td-accent); }
    .td-root .td-tool:active { transform: translateY(1px); }
    .td-root .td-stage {
      position: relative; width: 100%; aspect-ratio: 25 / 16; min-height: 272px;
      overflow: hidden; border: 1px solid var(--td-line); border-radius: 21px;
      background: #8fc97e;
      box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.25), 0 15px 30px rgba(63, 45, 25, 0.17);
      touch-action: none;
    }
    .td-root .td-canvas {
      position: absolute; inset: 0; display: block; width: 100%; height: 100%;
      outline: none; cursor: crosshair; touch-action: none;
    }
    .td-root[data-building="true"] .td-canvas { cursor: copy; }
    .td-root .td-banner {
      position: absolute; left: 50%; top: 8.5%; z-index: 4;
      display: flex; flex-direction: column; align-items: center; gap: 2px;
      max-width: min(90%, 540px); padding: 9px 20px;
      border: 1px solid rgba(255, 255, 255, 0.46); border-radius: 16px;
      background: linear-gradient(135deg, rgba(62, 42, 25, 0.93), rgba(122, 74, 34, 0.91));
      color: #fff6e4; text-align: center; pointer-events: none;
      box-shadow: 0 14px 30px rgba(40, 20, 8, 0.26);
      backdrop-filter: blur(6px);
      opacity: 0; transform: translate(-50%, -14px) scale(0.92);
      transition: opacity 0.22s ease, transform 0.28s cubic-bezier(0.2, 0.8, 0.25, 1);
    }
    .td-root .td-banner.show { opacity: 1; transform: translate(-50%, 0) scale(1); }
    .td-root .td-banner-title {
      font-size: clamp(0.9rem, 2.4vw, 1.06rem); font-weight: 900; letter-spacing: 0.02em; line-height: 1.3;
    }
    .td-root .td-banner-sub {
      font-size: clamp(0.64rem, 1.8vw, 0.75rem); line-height: 1.45; opacity: 0.84;
    }
    .td-root .td-banner[data-tone="boss"] {
      border-color: #ffb183;
      background: linear-gradient(135deg, rgba(84, 16, 28, 0.95), rgba(172, 56, 37, 0.93));
      animation: td-boss-pulse 1.1s ease-in-out infinite alternate;
    }
    .td-root .td-banner[data-tone="clear"] {
      background: linear-gradient(135deg, rgba(30, 86, 70, 0.93), rgba(66, 141, 95, 0.9));
    }
    .td-root .td-banner[data-tone="victory"] {
      border-color: #ffe6a3;
      background: linear-gradient(135deg, rgba(122, 72, 12, 0.95), rgba(206, 137, 41, 0.93));
    }
    .td-root .td-banner[data-tone="defeat"] {
      background: linear-gradient(135deg, rgba(56, 45, 55, 0.95), rgba(108, 65, 68, 0.93));
    }
    .td-root .td-toast {
      position: absolute; left: 50%; bottom: 13px; z-index: 6;
      max-width: 86%; margin: 0; padding: 6px 13px; border-radius: 999px;
      background: rgba(48, 32, 18, 0.88); color: #fff4df;
      font-size: 0.71rem; font-weight: 700; line-height: 1.4; text-align: center;
      pointer-events: none; opacity: 0; transform: translate(-50%, 8px);
      transition: opacity 0.2s ease, transform 0.2s ease;
    }
    .td-root .td-toast.show { opacity: 1; transform: translate(-50%, 0); }
    .td-root .td-hint {
      position: absolute; left: 11px; bottom: 11px; z-index: 3;
      max-width: min(78%, 520px); margin: 0; padding: 5px 10px;
      border: 1px solid rgba(255, 255, 255, 0.5); border-radius: 999px;
      background: rgba(255, 252, 244, 0.72); color: #5a3d22;
      font-size: 0.63rem; line-height: 1.35; pointer-events: none;
      backdrop-filter: blur(6px);
    }
    .td-root .td-overlay {
      position: absolute; inset: 0; z-index: 7; display: grid; place-items: center;
      padding: 14px; background: rgba(43, 30, 20, 0.42);
      backdrop-filter: blur(5px); animation: td-fade 0.2s ease;
    }
    .td-root .td-panel,
    .td-root .td-result-card {
      width: min(92%, 368px); padding: 17px 18px; border-radius: 20px;
      border: 1px solid rgba(255, 255, 255, 0.56);
      background: linear-gradient(160deg, #fffdf6, #ffefd3);
      color: #4a2f1b; text-align: center;
      box-shadow: 0 24px 52px rgba(35, 20, 8, 0.36);
    }
    .td-root .td-panel-icon { display: block; font-size: 1.9rem; line-height: 1.2; }
    .td-root .td-panel h3,
    .td-root .td-result-card h3 {
      margin: 6px 0 4px; font-size: 1.08rem; font-weight: 900; line-height: 1.35;
    }
    .td-root .td-panel p,
    .td-root .td-result-sub {
      margin: 0; color: #87644a; font-size: 0.76rem; line-height: 1.6;
    }
    .td-root .td-primary {
      width: 100%; min-height: 38px; margin-top: 12px; padding: 7px 12px;
      border: 1px solid #b45f20; border-radius: 12px;
      background: linear-gradient(165deg, #ffd793, #f9a252 58%, #ee8438);
      color: #55270a; font: inherit; font-size: 0.84rem; font-weight: 900;
      cursor: pointer;
      box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.55), 0 3px 0 #ad5720;
    }
    .td-root .td-primary:active { transform: translateY(2px); box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.55), 0 1px 0 #ad5720; }
    .td-root .td-result-card { width: min(94%, 424px); padding: 15px 18px 16px; }
    .td-root .td-result-icon { display: block; font-size: 2rem; line-height: 1.15; }
    .td-root .td-result-grid {
      display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 7px; margin: 11px 0 6px;
    }
    .td-root .td-result-grid > div {
      padding: 7px 5px; border: 1px solid rgba(190, 140, 85, 0.24); border-radius: 12px;
      background: rgba(255, 255, 255, 0.6);
    }
    .td-root .td-result-grid span { display: block; color: #96704f; font-size: 0.61rem; line-height: 1.35; }
    .td-root .td-result-grid b {
      display: block; margin-top: 2px; color: #61381b; font-size: 1rem;
      font-variant-numeric: tabular-nums; line-height: 1.25;
    }
    .td-root .td-report {
      min-height: 1em; margin: 4px 0 0 !important;
      color: #9a7a5c !important; font-size: 0.65rem !important; line-height: 1.5 !important;
    }
    .td-root .td-dock {
      display: grid; grid-template-columns: minmax(0, 1.5fr) minmax(258px, 0.9fr);
      gap: 9px; align-items: stretch;
    }
    .td-root .td-builds { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 7px; }
    .td-root .td-build {
      position: relative; display: flex; flex-direction: column; align-items: flex-start; gap: 2px;
      min-width: 0; padding: 8px 9px 7px; overflow: hidden;
      border: 1.5px solid var(--td-line); border-radius: 14px;
      background: linear-gradient(160deg, rgba(255, 255, 255, 0.62), rgba(255, 246, 229, 0.4));
      color: var(--td-text); text-align: left; font: inherit; cursor: pointer;
      transition: transform 0.15s ease, border-color 0.15s ease, box-shadow 0.15s ease, background 0.15s ease;
    }
    .td-root .td-build::after {
      content: ""; position: absolute; right: -18px; bottom: -24px;
      width: 58px; height: 58px; border-radius: 50%;
      background: var(--tower-color, #f08a2e); opacity: 0.12; filter: blur(2px);
    }
    .td-root .td-build:hover {
      transform: translateY(-2px); border-color: var(--tower-color, var(--td-accent));
      box-shadow: 0 8px 16px rgba(80, 50, 20, 0.14);
    }
    .td-root .td-build[aria-pressed="true"] {
      border-color: var(--tower-color, var(--td-accent));
      background: linear-gradient(160deg, rgba(255, 255, 255, 0.92), rgba(255, 236, 200, 0.72));
      box-shadow: 0 0 0 2px var(--tower-glow, #ffd166), 0 8px 16px rgba(80, 50, 20, 0.14);
    }
    .td-root .td-build.is-poor { opacity: 0.56; }
    .td-root .td-build-key {
      position: absolute; right: 7px; top: 6px;
      display: grid; place-items: center; width: 16px; height: 16px;
      border-radius: 5px; background: rgba(80, 50, 20, 0.1);
      color: var(--td-muted); font-size: 0.57rem; font-weight: 800;
    }
    .td-root .td-build-icon { font-size: 1.12rem; line-height: 1.15; }
    .td-root .td-build-name {
      max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
      font-size: 0.73rem; font-weight: 850; line-height: 1.28;
    }
    .td-root .td-build-cost {
      color: #9a6526; font-size: 0.65rem; font-weight: 750; line-height: 1.3; white-space: nowrap;
    }
    .td-root .td-side { display: flex; flex-direction: column; gap: 7px; min-width: 0; }
    .td-root .td-selected {
      display: flex; flex: 1 1 auto; flex-direction: column; justify-content: center;
      min-height: 92px; padding: 8px 9px; border: 1px solid var(--td-line); border-radius: 14px;
      background: linear-gradient(160deg, rgba(255, 255, 255, 0.58), rgba(255, 244, 226, 0.36));
    }
    .td-root .td-sel-empty { margin: 0; color: var(--td-muted); font-size: 0.7rem; line-height: 1.55; }
    .td-root .td-sel-body { display: flex; flex-direction: column; gap: 5px; }
    .td-root .td-sel-head { display: flex; align-items: center; gap: 6px; min-width: 0; }
    .td-root .td-sel-icon { font-size: 1.06rem; line-height: 1; }
    .td-root .td-sel-title { display: flex; flex-direction: column; min-width: 0; line-height: 1.2; }
    .td-root .td-sel-title b {
      overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
      font-size: 0.74rem; font-weight: 850;
    }
    .td-root .td-sel-title small { color: var(--td-muted); font-size: 0.6rem; margin-top: 1px; }
    .td-root .td-sel-close {
      display: grid; place-items: center; flex: 0 0 auto;
      width: 20px; height: 20px; margin-left: auto; padding: 0;
      border: 0; border-radius: 7px; background: rgba(100, 70, 40, 0.09);
      color: var(--td-muted); font: inherit; font-size: 0.86rem; line-height: 1; cursor: pointer;
    }
    .td-root .td-sel-stats {
      display: flex; flex-wrap: wrap; gap: 4px 8px;
      color: var(--td-muted); font-size: 0.62rem; line-height: 1.35;
    }
    .td-root .td-sel-stats b {
      color: var(--td-text); font-size: 0.67rem; font-weight: 800; font-variant-numeric: tabular-nums;
    }
    .td-root .td-sel-actions { display: flex; gap: 5px; }
    .td-root .td-upgrade,
    .td-root .td-sell {
      flex: 1 1 0; min-width: 0; min-height: 28px; padding: 4px 6px;
      overflow: hidden; border-radius: 9px; border: 1px solid transparent;
      font: inherit; font-size: 0.64rem; font-weight: 800; line-height: 1.3;
      white-space: nowrap; text-overflow: ellipsis; cursor: pointer;
    }
    .td-root .td-upgrade {
      background: linear-gradient(160deg, #ffe2a9, #ffc266);
      border-color: #e5a648; color: #63380b;
    }
    .td-root .td-sell {
      background: rgba(255, 255, 255, 0.55); border-color: var(--td-line); color: #8a5a33;
    }
    .td-root .td-upgrade:disabled { opacity: 0.45; cursor: not-allowed; filter: grayscale(0.3); }
    .td-root .td-upgrade i,
    .td-root .td-sell i { font-style: normal; font-weight: 850; opacity: 0.86; }
    .td-root .td-ults { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 6px; }
    .td-root .td-ult {
      position: relative; min-height: 46px; padding: 6px 8px 8px; overflow: hidden;
      border: 1.5px solid var(--td-line); border-radius: 12px;
      background: linear-gradient(160deg, rgba(255, 255, 255, 0.62), rgba(255, 237, 206, 0.4));
      color: var(--td-text); font: inherit; text-align: left; cursor: pointer;
      transition: border-color 0.2s ease, transform 0.15s ease, box-shadow 0.2s ease;
    }
    .td-root .td-ult:hover:not(:disabled) { transform: translateY(-1px); }
    .td-root .td-ult[data-ready="true"] {
      border-color: #e9a35c;
      box-shadow: 0 0 0 1px rgba(255, 193, 111, 0.42), inset 0 0 18px rgba(255, 170, 70, 0.12);
    }
    .td-root .td-ult[data-ready="true"] .td-ult-cd { color: #b8621d; }
    .td-root .td-ult:disabled { cursor: not-allowed; }
    .td-root .td-ult-icon { margin-right: 2px; font-size: 0.94rem; line-height: 1; }
    .td-root .td-ult-copy { display: inline-flex; flex-direction: column; vertical-align: middle; line-height: 1.2; }
    .td-root .td-ult-copy b { font-size: 0.65rem; font-weight: 850; white-space: nowrap; }
    .td-root .td-ult-copy small { color: var(--td-muted); font-size: 0.56rem; white-space: nowrap; }
    .td-root .td-ult-cd {
      position: absolute; right: 6px; top: 5px;
      color: var(--td-muted); font-size: 0.58rem; font-weight: 850;
      font-variant-numeric: tabular-nums;
    }
    .td-root .td-ult-bar {
      position: absolute; left: 0; right: 0; bottom: 0; height: 3px;
      background: rgba(120, 80, 40, 0.12);
    }
    .td-root .td-ult-bar i {
      display: block; width: 0; height: 100%;
      background: linear-gradient(90deg, #ffd166, #f08a2e);
      transition: width 0.18s linear;
    }
    .td-root .td-next {
      min-height: 36px; padding: 7px 10px; overflow: hidden;
      border: 1px solid #b46a2b; border-radius: 11px;
      background: linear-gradient(165deg, #ffd58c, #ffb35e 55%, #f08a3d);
      color: #4d250a; font: inherit; font-size: 0.72rem; font-weight: 900;
      line-height: 1.35; white-space: nowrap; text-overflow: ellipsis; cursor: pointer;
      box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.55), 0 3px 0 #b9662a, 0 6px 12px rgba(170, 90, 30, 0.18);
    }
    .td-root .td-next:active:not(:disabled) {
      transform: translateY(2px);
      box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.55), 0 1px 0 #b9662a;
    }
    .td-root .td-next:disabled { opacity: 0.58; cursor: not-allowed; box-shadow: none; filter: saturate(0.7); }
    .td-root button:focus-visible,
    .td-root .td-canvas:focus-visible { outline: 2px solid var(--td-accent); outline-offset: 2px; }
    .td-root[data-td-theme="night"] {
      --td-panel: rgba(42, 34, 54, 0.93);
      --td-panel-soft: rgba(58, 46, 72, 0.82);
      --td-line: rgba(255, 224, 190, 0.16);
      --td-text: #fff3e5;
      --td-muted: #c9b5cd;
      --td-shadow: 0 10px 26px rgba(0, 0, 0, 0.3);
      color: var(--td-text);
    }
    .td-root[data-td-theme="night"] .td-stat:not(.td-stat-gold):not(.td-stat-life) {
      background: rgba(255, 255, 255, 0.08); color: #f2e4f2;
    }
    .td-root[data-td-theme="night"] .td-tool { background: rgba(255, 255, 255, 0.08); }
    .td-root[data-td-theme="night"] .td-tool:hover { background: rgba(255, 255, 255, 0.16); }
    .td-root[data-td-theme="night"] .td-build,
    .td-root[data-td-theme="night"] .td-ult,
    .td-root[data-td-theme="night"] .td-selected {
      background: linear-gradient(160deg, rgba(255, 255, 255, 0.07), rgba(255, 255, 255, 0.02));
    }
    .td-root[data-td-theme="night"] .td-build[aria-pressed="true"] {
      background: linear-gradient(160deg, rgba(255, 255, 255, 0.14), rgba(255, 220, 170, 0.08));
    }
    .td-root[data-td-theme="night"] .td-build-cost { color: #ffcf8a; }
    .td-root[data-td-theme="night"] .td-sell { background: rgba(255, 255, 255, 0.08); color: #f0d9c4; }
    .td-root[data-td-theme="night"] .td-hint {
      background: rgba(24, 18, 32, 0.74); color: #f4e6d4; border-color: rgba(255, 255, 255, 0.14);
    }
    @keyframes td-fade { from { opacity: 0; } to { opacity: 1; } }
    @keyframes td-boss-pulse {
      from { box-shadow: 0 14px 30px rgba(40, 8, 8, 0.3), 0 0 0 0 rgba(255, 142, 102, 0.34); }
      to { box-shadow: 0 14px 30px rgba(40, 8, 8, 0.3), 0 0 0 9px rgba(255, 142, 102, 0); }
    }
    @media (max-width: 860px) {
      .td-root .td-dock { grid-template-columns: minmax(0, 1fr); }
      .td-root .td-side { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); align-items: stretch; }
      .td-root .td-selected { grid-column: 1 / -1; }
      .td-root .td-ults { grid-column: 1 / -1; }
      .td-root .td-next { grid-column: 1 / -1; }
    }
    @media (max-width: 680px) {
      .td-root .td-topbar { padding: 8px; gap: 6px 8px; }
      .td-root .td-brand-mark { width: 30px; height: 30px; font-size: 16px; border-radius: 10px; }
      .td-root .td-brand-text small { display: none; }
      .td-root .td-stats { order: 5; width: 100%; margin-left: 0; justify-content: space-between; gap: 3px; }
      .td-root .td-stat { padding: 3px 6px; font-size: 0.63rem; gap: 3px; }
      .td-root .td-stat b { font-size: 0.71rem; }
      .td-root .td-tools { margin-left: auto; }
      .td-root .td-tool { width: 30px; height: 30px; border-radius: 9px; }
      .td-root .td-stage { min-height: 248px; }
      .td-root .td-hint { display: none; }
      .td-root .td-dock { gap: 7px; }
      .td-root .td-builds { grid-template-columns: repeat(2, minmax(0, 1fr)); }
      .td-root .td-side { grid-template-columns: minmax(0, 1fr); }
      .td-root .td-selected,
      .td-root .td-ults,
      .td-root .td-next { grid-column: auto; }
      .td-root .td-banner { top: 6.5%; padding: 7px 13px; border-radius: 13px; }
      .td-root .td-toast { bottom: 9px; font-size: 0.67rem; }
      .td-root .td-result-card { padding: 12px 13px 13px; }
      .td-root .td-result-grid b { font-size: 0.9rem; }
    }
    @media (prefers-reduced-motion: reduce) {
      .td-root .td-banner,
      .td-root .td-build,
      .td-root .td-tool,
      .td-root .td-ult { transition: none !important; }
      .td-root .td-banner[data-tone="boss"] { animation: none; }
    }
  `;

  const MARKUP = `
    <div class="td-shell">
      <header class="td-topbar">
        <div class="td-brand">
          <span class="td-brand-mark" aria-hidden="true">🏰</span>
          <span class="td-brand-text"><strong>温泉保卫战</strong><small>噜噜的 20 波温泉防线</small></span>
        </div>
        <div class="td-stats" role="group" aria-label="战况">
          <span class="td-stat td-stat-gold" title="金币"><span aria-hidden="true">🍊</span><b data-gold>260</b></span>
          <span class="td-stat td-stat-life" title="堡垒生命"><span aria-hidden="true">❤️</span><b data-lives>15</b></span>
          <span class="td-stat" title="波次"><span aria-hidden="true">🌊</span><b data-wave>1/20</b></span>
          <span class="td-stat" title="击杀"><span aria-hidden="true">⚔️</span><b data-kills>0</b></span>
          <span class="td-stat" title="得分"><span aria-hidden="true">✨</span><b data-score>0</b></span>
        </div>
        <div class="td-tools">
          <button type="button" class="td-tool" data-speed title="切换 1x / 2x 倍速" aria-label="切换倍速">1x</button>
          <button type="button" class="td-tool" data-mute title="静音开关" aria-label="静音开关">🔊</button>
          <button type="button" class="td-tool" data-pause title="暂停或继续 (空格)" aria-label="暂停或继续">⏸</button>
          <button type="button" class="td-tool" data-restart title="重新开始" aria-label="重新开始">↻</button>
        </div>
      </header>
      <div class="td-stage" data-stage>
        <canvas class="td-canvas" data-canvas tabindex="0" aria-label="温泉保卫战塔防战场：点击草地建塔，点击防御塔升级或出售"></canvas>
        <div class="td-banner" data-banner aria-live="polite">
          <strong class="td-banner-title" data-banner-title></strong>
          <span class="td-banner-sub" data-banner-sub></span>
        </div>
        <p class="td-toast" data-toast role="status" aria-live="polite"></p>
        <div class="td-hint" data-hint>点击草地建塔 · 点击防御塔升级 / 出售 · 快捷键 1-4</div>
        <div class="td-overlay" data-pause-overlay hidden>
          <div class="td-panel">
            <span class="td-panel-icon" aria-hidden="true">⏸</span>
            <h3>温泉小憩中</h3>
            <p>噜噜在等你回来继续守护温泉。</p>
            <button type="button" class="td-primary" data-resume>继续战斗</button>
          </div>
        </div>
        <div class="td-overlay" data-result hidden>
          <div class="td-result-card">
            <span class="td-result-icon" data-result-icon aria-hidden="true">🎉</span>
            <h3 data-result-title>温泉守住了！</h3>
            <p class="td-result-sub" data-result-sub>噜噜给你一个大大的拥抱。</p>
            <div class="td-result-grid">
              <div><span>总分</span><b data-result-score>0</b></div>
              <div><span>坚持波数</span><b data-result-wave>0</b></div>
              <div><span>击杀怪物</span><b data-result-kills>0</b></div>
            </div>
            <p class="td-report" data-report>正在记录战绩…</p>
            <button type="button" class="td-primary" data-again>再守一局</button>
          </div>
        </div>
      </div>
      <div class="td-dock">
        <div class="td-builds" role="group" aria-label="建造防御塔">
          <button type="button" class="td-build" data-tower="orange" aria-pressed="false" style="--tower-color:#f08a2e;--tower-glow:#ffd166" title="橘子速射塔：高攻速单体，满级双发连射">
            <span class="td-build-key">1</span>
            <span class="td-build-icon" aria-hidden="true">🏹</span>
            <span class="td-build-name">橘子速射塔</span>
            <span class="td-build-cost">🍊 60</span>
          </button>
          <button type="button" class="td-build" data-tower="ice" aria-pressed="false" style="--tower-color:#4aa8d8;--tower-glow:#b6f2ff" title="寒冰温泉塔：冰霜射线减速 40%~60%">
            <span class="td-build-key">2</span>
            <span class="td-build-icon" aria-hidden="true">❄️</span>
            <span class="td-build-name">寒冰温泉塔</span>
            <span class="td-build-cost">🍊 85</span>
          </button>
          <button type="button" class="td-build" data-tower="lava" aria-pressed="false" style="--tower-color:#d9533b;--tower-glow:#ffb057" title="熔岩火炮塔：抛物线炮弹范围爆炸">
            <span class="td-build-key">3</span>
            <span class="td-build-icon" aria-hidden="true">💣</span>
            <span class="td-build-name">熔岩火炮塔</span>
            <span class="td-build-cost">🍊 110</span>
          </button>
          <button type="button" class="td-build" data-tower="thunder" aria-pressed="false" style="--tower-color:#7a6ce0;--tower-glow:#d9caff" title="雷霆连锁塔：闪电链弹射 3~5 个目标">
            <span class="td-build-key">4</span>
            <span class="td-build-icon" aria-hidden="true">⚡</span>
            <span class="td-build-name">雷霆连锁塔</span>
            <span class="td-build-cost">🍊 130</span>
          </button>
        </div>
        <div class="td-side">
          <div class="td-selected" data-selected>
            <p class="td-sel-empty" data-sel-empty>🌱 选一块草地，建起第一座防御塔吧！点击已建塔可升级或卖出。</p>
            <div class="td-sel-body" data-sel-body hidden>
              <div class="td-sel-head">
                <span class="td-sel-icon" data-sel-icon aria-hidden="true">🏹</span>
                <span class="td-sel-title"><b data-sel-name>橘子速射塔</b><small data-sel-lv>Lv.1</small></span>
                <button type="button" class="td-sel-close" data-sel-close aria-label="取消选中">×</button>
              </div>
              <div class="td-sel-stats">
                <span>伤害 <b data-sel-dmg>12</b></span>
                <span>射程 <b data-sel-range>132</b></span>
                <span><span data-sel-extra-label>攻速</span> <b data-sel-extra>2.1/s</b></span>
              </div>
              <div class="td-sel-actions">
                <button type="button" class="td-upgrade" data-upgrade>⬆ 升级 <i data-upgrade-cost>$48</i></button>
                <button type="button" class="td-sell" data-sell>卖出 <i data-sell-value>+$45</i></button>
              </div>
            </div>
          </div>
          <div class="td-ults" role="group" aria-label="主动大招">
            <button type="button" class="td-ult" data-ult="meteor" title="金橘流星雨：全屏定点轰炸 (Q)" data-ready="true">
              <span class="td-ult-icon" aria-hidden="true">☄️</span>
              <span class="td-ult-copy"><b>金橘流星雨</b><small>全屏轰炸 · Q</small></span>
              <span class="td-ult-cd" data-ult-cd="meteor">就绪</span>
              <span class="td-ult-bar"><i data-ult-bar="meteor"></i></span>
            </button>
            <button type="button" class="td-ult" data-ult="freeze" title="极寒冻结风暴：冰封全场 3.5 秒 (E)" data-ready="true">
              <span class="td-ult-icon" aria-hidden="true">🧊</span>
              <span class="td-ult-copy"><b>极寒冻结风暴</b><small>全场冰封 · E</small></span>
              <span class="td-ult-cd" data-ult-cd="freeze">就绪</span>
              <span class="td-ult-bar"><i data-ult-bar="freeze"></i></span>
            </button>
          </div>
          <button type="button" class="td-next" data-next>⚡ 召唤第 1 波</button>
        </div>
      </div>
    </div>
  `;

  /* 每组依次入场。第五、十、十五、二十波各有一位具名 Boss。 */
  const WAVE_GROUPS = [
    { slime: 8 },
    { slime: 6, runner: 6 },
    { slime: 9, runner: 7 },
    { armored: 4, runner: 10 },
    { slime: 12, armored: 4, boss: 1 },
    { runner: 16, healer: 3 },
    { armored: 9, slime: 9 },
    { healer: 4, runner: 18 },
    { slime: 14, armored: 10, healer: 4 },
    { runner: 14, armored: 9, boss: 1 },
    { healer: 6, slime: 20 },
    { armored: 12, runner: 17 },
    { healer: 8, runner: 22 },
    { slime: 18, armored: 15, healer: 6 },
    { armored: 13, healer: 7, runner: 12, boss: 1 },
    { runner: 28, armored: 12 },
    { healer: 10, runner: 27 },
    { armored: 21, slime: 14, healer: 8 },
    { runner: 28, healer: 10, armored: 18 },
    { armored: 20, healer: 10, runner: 20, boss: 1 },
  ];

  const ULT_COOLDOWNS = { meteor: METEOR_CD, freeze: FREEZE_CD };

  function mount(container, hostApi) {
    const doc = container.ownerDocument;
    const root = doc.createElement("div");
    root.className = "td-root";
    const style = doc.createElement("style");
    style.textContent = STYLES;
    root.innerHTML = MARKUP;
    root.prepend(style);
    container.replaceChildren(root);

    const ui = new Map(Array.from(root.querySelectorAll("*")).flatMap((node) =>
      Array.from(node.attributes)
        .filter(({ name }) => name.startsWith("data-"))
        .map(({ name, value }) => [value ? name + "=" + value : name, node])
    ));
    const get = (key) => ui.get("data-" + key);
    function write(key, value) {
      const node = get(key);
      const text = String(value);
      if (node.textContent !== text) node.textContent = text;
    }

    const canvas = get("canvas");
    const ctx = canvas.getContext("2d");
    const terrain = doc.createElement("canvas");
    const terrainCtx = terrain.getContext("2d");
    if (!ctx || !terrainCtx) {
      root.remove();
      throw new Error("Canvas 2D is unavailable");
    }

    const listeners = [];
    function listen(target, type, handler, options) {
      target.addEventListener(type, handler, options);
      listeners.push(() => target.removeEventListener(type, handler, options));
    }

    let muted = loadMuted();
    const sound = new SoundKit(muted);
    const reducedMotion = global.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    let game;
    let theme;
    let terrainDirty = true;
    let frameId;
    let previousTime;
    let accumulator = 0;
    let destroyed = false;
    let lulu;

    function reset() {
      game = {
        wave: 0, kills: 0, score: 0, gold: START_GOLD, lives: START_LIVES,
        phase: "prep", prep: FIRST_PREP, speed: 1, paused: false, time: 0,
        selected: null, build: "orange", hover: null, towers: new Map(),
        enemies: [], shots: [], effects: [], particles: [],
        queue: [], spawnIndex: 0, spawnIn: 0,
        readyAt: { meteor: 0, freeze: 0 }, freezeUntil: 0,
        bannerUntil: 0, toastUntil: 0, hudDirty: true,
      };
      accumulator = 0;
      previousTime = undefined;
      get("result").hidden = true;
      get("pause-overlay").hidden = true;
      announce("守护噜噜温泉", "先建塔，或立即召唤第 1 波", "clear", 3.2);
      updateHud();
    }

    function announce(title, subtitle, tone, duration = 3) {
      write("banner-title", title);
      write("banner-sub", subtitle);
      get("banner").dataset.tone = tone;
      game.bannerUntil = game.time + duration;
    }

    function toast(message) {
      write("toast", message);
      game.toastUntil = game.time + 2.1;
    }

    function deny(message) {
      sound.deny();
      toast(message);
    }

    function canPlay() {
      return !destroyed && !game.paused && game.phase !== "ended";
    }

    function cellAt(event) {
      const rect = canvas.getBoundingClientRect();
      const gx = Math.floor((event.clientX - rect.left) * COLS / rect.width);
      const gy = Math.floor((event.clientY - rect.top) * ROWS / rect.height);
      if (gx >= 0 && gx < COLS && gy >= 0 && gy < ROWS) return gy * COLS + gx;
      return null;
    }

    function cellCenter(cell) {
      return { x: (cell % COLS + 0.5) * CELL, y: (Math.floor(cell / COLS) + 0.5) * CELL };
    }

    function chooseBuild(type) {
      if (!canPlay()) return;
      game.build = type;
      game.selected = null;
      sound.click();
      updateHud();
    }

    function onMapClick(event) {
      if (!canPlay()) return;
      const cell = cellAt(event);
      if (cell === null) return;
      const tower = game.towers.get(cell);
      if (tower) {
        game.selected = tower;
        game.build = null;
        sound.click();
      } else {
        if (!CELL_MASK[cell]) return deny("这里是道路或温泉区域，请选一块可建造的草地。");
        const def = TOWER_DEFS[game.build || "orange"];
        if (game.gold < def.cost) return deny("金币不足，击退怪物后再来建塔。");
        const { x, y } = cellCenter(cell);
        game.selected = { cell, x, y, def, level: 0, invested: def.cost, cooldown: 0, angle: -Math.PI / 2 };
        game.towers.set(cell, game.selected);
        game.build = null;
        game.gold -= def.cost;
        ring(x, y, 36, def.glow);
        burst(x, y, def.color, 13, 95);
        sound.build();
      }
      updateHud();
    }

    function saleValue(tower) {
      return Math.floor(tower.invested * 0.75);
    }

    function upgrade() {
      if (!canPlay() || !game.selected) return;
      const tower = game.selected;
      const cost = tower.def.upgrades[tower.level];
      if (cost === undefined || game.gold < cost) return;
      game.gold -= cost;
      tower.level += 1;
      tower.invested += cost;
      tower.cooldown = Math.min(tower.cooldown, tower.def.levels[tower.level].interval);
      ring(tower.x, tower.y, 58, tower.def.glow);
      burst(tower.x, tower.y, tower.def.glow, 22, 110);
      floatingText(tower.x, tower.y - 18, "Lv." + (tower.level + 1), "#fff1a6", 23);
      sound.upgrade();
      updateHud();
    }

    function sell() {
      if (!canPlay() || !game.selected) return;
      const tower = game.selected;
      const refund = saleValue(tower);
      game.gold += refund;
      game.towers.delete(tower.cell);
      game.selected = null;
      floatingText(tower.x, tower.y, "+" + refund, "#ffe089", 22);
      burst(tower.x, tower.y, tower.def.glow, 12, 85);
      sound.sell();
      updateHud();
    }

    function startWave() {
      if (!canPlay() || game.phase !== "prep" || game.wave >= MAX_WAVES) return;
      game.wave += 1;
      game.phase = "wave";
      game.queue = Object.entries(WAVE_GROUPS[game.wave - 1]).flatMap(([type, count]) => Array(count).fill(type));
      game.spawnIndex = 0;
      game.spawnIn = 0;
      const boss = game.wave % 5 === 0;
      if (boss) {
        const index = game.wave / 5 - 1;
        announce("第 " + game.wave + " 波 · " + BOSS_NAMES[index], BOSS_TITLES[index], "boss", 4);
        sound.boss();
      } else {
        announce("第 " + game.wave + " 波来袭", game.queue.length + " 只怪物正在接近温泉", "wave");
        sound.wave();
      }
      updateHud();
    }

    function spawn(type) {
      const def = ENEMY_DEFS[type];
      const hpScale = def.boss ? Math.pow(1.095, game.wave - 5) : Math.pow(1.09, game.wave - 1);
      const maxHp = Math.round(def.hp * hpScale);
      game.enemies.push({
        ...PATH.at(0), def, type, hp: maxHp, maxHp, progress: 0,
        name: def.boss ? BOSS_NAMES[game.wave / 5 - 1] : def.name,
        speed: def.speed * (1 + 0.009 * (game.wave - 1)),
        slow: 0, slowUntil: 0, healIn: 1, hit: 0,
      });
    }

    function hurtEnemy(enemy, amount, color, pierce = false) {
      if (enemy.hp <= 0) return;
      const damage = Math.max(1, Math.round(amount * (pierce ? 1 : 1 - (enemy.def.armor || 0))));
      enemy.hp = Math.max(0, enemy.hp - damage);
      enemy.hit = 0.11;
      floatingText(enemy.x, enemy.y - enemy.def.radius, String(damage), color, damage >= 80 ? 23 : 16);
      if (enemy.hp > 0) return;
      const reward = enemy.def.reward + Math.floor((game.wave - 1) / 4);
      game.kills += 1;
      game.gold += reward;
      game.score += reward * 4;
      game.hudDirty = true;
      burst(enemy.x, enemy.y, enemy.def.color, enemy.def.boss ? 35 : 8, enemy.def.boss ? 190 : 75);
      if (enemy.def.boss) {
        toast(enemy.name + " 已被击退！");
        ring(enemy.x, enemy.y, 115, "#ffd27a", 0.75);
        sound.coin();
      } else {
        sound.kill();
      }
    }

    function escape(enemy) {
      enemy.hp = 0;
      game.lives = Math.max(0, game.lives - enemy.def.damage);
      game.hudDirty = true;
      ring(BASE.x, BASE.y, BASE.r + 24, "#e98777");
      burst(BASE.x, BASE.y, "#ff9c86", 10, 75);
      floatingText(BASE.x - 16, BASE.y - 57, "−" + enemy.def.damage + " ❤️", "#ffcabd", 23);
      sound.hurt();
    }

    function moveEnemies(dt) {
      const frozen = game.time < game.freezeUntil;
      for (const enemy of game.enemies) {
        if (enemy.hp <= 0) continue;
        enemy.hit = Math.max(0, enemy.hit - dt);
        if (frozen) continue;
        const slow = game.time < enemy.slowUntil ? enemy.slow : 0;
        enemy.progress += enemy.speed * (1 - slow) * dt;
        if (enemy.progress >= PATH.total) {
          escape(enemy);
          if (!game.lives) return;
          continue;
        }
        Object.assign(enemy, PATH.at(enemy.progress));
        if (!enemy.def.heal) continue;
        enemy.healIn -= dt;
        if (enemy.healIn > 0) continue;
        enemy.healIn += 1;
        let healed = false;
        for (const ally of game.enemies) {
          if (ally.hp <= 0 || ally.hp === ally.maxHp ||
              dist2(enemy.x, enemy.y, ally.x, ally.y) > enemy.def.healRange ** 2) continue;
          ally.hp = Math.min(ally.maxHp, ally.hp + enemy.def.heal);
          healed = true;
        }
        if (healed) ring(enemy.x, enemy.y, enemy.def.healRange, "#a9ffc9");
      }
    }

    function frontTargets(x, y, range, limit = 1) {
      const inRange = game.enemies.filter((enemy) => enemy.hp > 0 &&
        dist2(x, y, enemy.x, enemy.y) <= range ** 2);
      inRange.sort((a, b) => b.progress - a.progress);
      return inRange.slice(0, limit);
    }

    function applySlow(enemy, stats) {
      if (game.time >= enemy.slowUntil || stats.slow >= enemy.slow) {
        enemy.slow = stats.slow;
        enemy.slowUntil = game.time + stats.slowDur;
      }
    }

    function fire(tower, stats, targets) {
      const { x, y, def } = tower;
      const target = targets[0];
      const muzzle = { x: x + Math.cos(tower.angle) * 18, y: y + Math.sin(tower.angle) * 18 };
      switch (def.id) {
        case "orange": {
          const count = tower.level === 2 ? 2 : 1;
          for (let i = 0; i < count; i += 1) {
            const victim = targets[i] || target;
            game.shots.push({
              kind: "arrow", ...muzzle, target: victim, damage: stats.damage, speed: stats.speed,
              color: def.glow, delay: i * 0.075,
            });
          }
          sound.arrow();
          break;
        }
        case "ice":
          for (const victim of targets) {
            beam(muzzle, victim, def.glow, false);
            applySlow(victim, stats);
            hurtEnemy(victim, stats.damage, def.glow, true);
            ring(victim.x, victim.y, 25, def.glow);
          }
          ring(x, y, stats.range, def.glow, 0.5);
          sound.ice();
          break;
        case "lava": {
          const duration = Math.max(0.18, Math.hypot(target.x - x, target.y - y) / stats.speed);
          const slow = game.time < target.slowUntil ? target.slow : 0;
          const travel = Math.max(0, duration - Math.max(0, game.freezeUntil - game.time));
          const end = PATH.at(target.progress + target.speed * (1 - slow) * travel);
          game.shots.push({
            kind: "shell", ...muzzle, from: muzzle, end, age: 0, duration,
            damage: stats.damage, splash: stats.splash, color: def.glow,
          });
          break;
        }
        case "thunder": {
          const hit = new Set();
          let from = muzzle;
          let victim = target;
          for (let jump = 0; jump < stats.chains && victim; jump += 1) {
            beam(from, victim, def.glow, true);
            hurtEnemy(victim, stats.damage * Math.pow(0.84, jump), def.glow, true);
            hit.add(victim);
            from = victim;
            victim = null;
            let nearest = stats.chainRange ** 2;
            for (const candidate of game.enemies) {
              if (candidate.hp <= 0 || hit.has(candidate)) continue;
              const distance = dist2(from.x, from.y, candidate.x, candidate.y);
              if (distance > nearest) continue;
              nearest = distance;
              victim = candidate;
            }
          }
          sound.thunder();
          break;
        }
      }
    }

    function updateTowers(dt) {
      for (const tower of game.towers.values()) {
        tower.cooldown = Math.max(0, tower.cooldown - dt);
        const stats = tower.def.levels[tower.level];
        const limit = stats.targets || (tower.def.id === "orange" && tower.level === 2 ? 2 : 1);
        const targets = frontTargets(tower.x, tower.y, stats.range, limit);
        if (!targets.length) continue;
        const target = targets[0];
        const angle = Math.atan2(target.y - tower.y, target.x - tower.x);
        tower.angle = angleLerp(tower.angle, angle, dt * 15);
        if (tower.cooldown > 0) continue;
        tower.angle = angle;
        tower.cooldown = stats.interval;
        fire(tower, stats, targets);
      }
    }

    function updateShots(dt) {
      game.shots = game.shots.filter((shot) => {
        if (shot.delay > 0) {
          shot.delay -= dt;
          return true;
        }
        if (shot.kind === "arrow") {
          const { target } = shot;
          if (target.hp <= 0) return false;
          const dx = target.x - shot.x;
          const dy = target.y - shot.y;
          const distance = Math.hypot(dx, dy);
          const step = shot.speed * dt;
          if (distance <= step + target.def.radius * 0.55) {
            hurtEnemy(target, shot.damage, shot.color);
            burst(target.x, target.y, shot.color, 3, 55);
            return false;
          }
          shot.angle = Math.atan2(dy, dx);
          shot.x += dx / distance * step;
          shot.y += dy / distance * step;
          return true;
        }
        shot.age += dt;
        if (shot.age < shot.duration) return true;
        const { x, y } = shot.end;
        ring(x, y, shot.splash, shot.color, 0.55);
        burst(x, y, shot.color, shot.kind === "meteor" ? 16 : 11, 150);
        if (shot.kind === "meteor") {
          if (shot.target?.hp > 0) {
            hurtEnemy(shot.target, shot.damage, shot.color, true);
            ring(shot.target.x, shot.target.y, 33, shot.color);
          }
          sound.meteorHit();
        } else {
          for (const enemy of game.enemies) {
            const distance = Math.hypot(x - enemy.x, y - enemy.y);
            if (distance <= shot.splash + enemy.def.radius * 0.5) {
              hurtEnemy(enemy, shot.damage * (1 - 0.46 * clamp(distance / shot.splash, 0, 1)), shot.color, true);
            }
          }
          sound.cannon();
        }
        return false;
      });
    }

    function castUlt(type) {
      if (!canPlay() || !Object.hasOwn(ULT_COOLDOWNS, type) || game.time < game.readyAt[type]) return;
      const enemies = game.enemies.filter((enemy) => enemy.hp > 0);
      if (!enemies.length) return deny("等怪物出现后再释放大招。");
      game.readyAt[type] = game.time + ULT_COOLDOWNS[type];
      if (type === "freeze") {
        game.freezeUntil = game.time + 3.5;
        ring(WORLD_W / 2, WORLD_H / 2, 640, "#b6f2ff", 0.85);
        toast("极寒冻结风暴 · 冰封 3.5 秒");
        sound.freeze();
      } else {
        function addMeteor(end, duration, target) {
          const from = { x: end.x + 130, y: end.y - 350 };
          game.shots.push({
            kind: "meteor", from, end, duration, age: 0, target,
            splash: 74, damage: 140 + 12 * game.wave, color: "#ffd166",
          });
        }
        for (const [index, enemy] of enemies.entries()) {
          const duration = 0.28 + (index % 8) * 0.065;
          const travel = Math.max(0, duration - Math.max(0, game.freezeUntil - game.time));
          const slow = game.time < enemy.slowUntil ? enemy.slow : 0;
          addMeteor(PATH.at(enemy.progress + enemy.speed * (1 - slow) * travel), duration, enemy);
        }
        for (let i = 0; i < 12; i += 1) {
          addMeteor({
            x: (i % 4) * 245 + 45 + Math.random() * 135,
            y: Math.floor(i / 4) * 200 + 45 + Math.random() * 125,
          }, 0.24 + Math.random() * 0.72);
        }
        toast("金橘流星雨 · 全屏轰炸");
        sound.meteor();
      }
      updateHud();
    }

    function finish(victory) {
      const run = game;
      if (run.phase === "ended") return;
      run.phase = "ended";
      run.score += victory ? run.lives * 100 + 2000 : 0;
      const { wave, kills, score } = run;
      write("result-icon", victory ? "🎉" : "💔");
      write("result-title", victory ? "温泉守住了！" : "温泉失守了");
      write("result-sub", victory ? "20 波怪物全数退去，噜噜等你来泡温泉！" : "换个布阵，再和噜噜守一次温泉吧。");
      write("result-score", formatNumber(score));
      write("result-wave", wave + "/" + MAX_WAVES);
      write("result-kills", formatNumber(kills));
      write("report", "正在记录战绩…");
      get("result").hidden = false;
      if (victory) sound.victory();
      else sound.defeat();
      updateHud();

      const report = (message) => {
        if (!destroyed && game === run) write("report", message);
      };
      try {
        Promise.resolve(hostApi.reportScore(Math.max(0, Math.round(score)), { wave, kills, victory }))
          .then((row) => report(row?.offline ? "战绩已保存到本机" :
            row?.is_new_record ? "刷新最高纪录！" : row === null ? "本局战绩未记录" : "战绩已记录"))
          .catch(() => report("战绩记录失败"));
      } catch {
        report("战绩记录失败");
      }
    }

    function step(dt) {
      game.time += dt;
      updateEffects(dt);
      if (game.phase === "ended") return;
      if (game.phase === "prep") {
        updateShots(dt);
        game.prep -= dt;
        if (game.prep <= 0) startWave();
        return;
      }

      game.spawnIn -= dt;
      if (game.spawnIndex < game.queue.length && game.spawnIn <= 0) {
        const type = game.queue[game.spawnIndex++];
        spawn(type);
        game.spawnIn += Math.max(0.34, 0.94 - (game.wave - 1) * 0.029);
        game.hudDirty = true;
      }

      updateShots(dt);
      moveEnemies(dt);
      if (game.lives === 0) return finish(false);
      updateTowers(dt);
      game.enemies = game.enemies.filter((enemy) => enemy.hp > 0);
      if (game.spawnIndex < game.queue.length || game.enemies.length) return;

      const bonus = 32 + game.wave * 5;
      game.gold += bonus;
      game.score += bonus * 2;
      game.shots = game.shots.filter((shot) => shot.kind === "meteor");
      if (game.wave === MAX_WAVES) return finish(true);
      game.phase = "prep";
      game.prep = PREP_TIME;
      game.hudDirty = true;
      announce("第 " + game.wave + " 波已击退", "守波奖励 +" + bonus + " 金币 · 准备下一波", "clear");
      sound.coin();
    }

    function pulse(kind, options, life) {
      if (game.effects.length >= MAX_PARTICLES) game.effects.shift();
      game.effects.push({ kind, ...options, age: 0, life });
    }

    function ring(x, y, radius, color, life = 0.42) {
      pulse("ring", { x, y, radius, color }, life);
    }

    function floatingText(x, y, text, color, size) {
      pulse("text", { x, y, text, color, size }, 0.72);
    }

    function burst(x, y, color, count, speed) {
      const limit = Math.min(count, MAX_PARTICLES - game.particles.length);
      for (let i = 0; i < limit; i += 1) {
        const angle = Math.random() * TAU;
        const velocity = speed * (0.3 + Math.random() * 0.7);
        const life = 0.22 + Math.random() * 0.42;
        game.particles.push({
          x, y, color, life, age: 0,
          vx: Math.cos(angle) * velocity, vy: Math.sin(angle) * velocity,
          size: 1.5 + Math.random() * 3.5,
        });
      }
    }

    function beam(from, to, color, lightning) {
      const points = [{ x: from.x, y: from.y }];
      if (lightning) {
        const angle = Math.atan2(to.y - from.y, to.x - from.x) + Math.PI / 2;
        for (let i = 1; i < 7; i += 1) {
          const offset = (Math.random() - 0.5) * 27;
          points.push({
            x: lerp(from.x, to.x, i / 7) + Math.cos(angle) * offset,
            y: lerp(from.y, to.y, i / 7) + Math.sin(angle) * offset,
          });
        }
      }
      points.push({ x: to.x, y: to.y });
      pulse("beam", { points, color }, lightning ? 0.24 : 0.2);
    }

    function updateEffects(dt) {
      game.effects = game.effects.filter((effect) => (effect.age += dt) < effect.life);
      game.particles = game.particles.filter((particle) => {
        particle.age += dt;
        particle.x += particle.vx * dt;
        particle.y += particle.vy * dt;
        particle.vy += 170 * dt;
        return particle.age < particle.life;
      });
    }

    function updateHud() {
      const active = canPlay();
      const { selected, build, phase, wave } = game;
      write("gold", formatNumber(game.gold));
      write("lives", game.lives);
      write("wave", Math.max(1, wave) + "/" + MAX_WAVES);
      write("kills", formatNumber(game.kills));
      write("score", formatNumber(game.score));
      write("speed", game.speed + "×");
      write("mute", muted ? "🔇" : "🔊");
      get("mute").setAttribute("aria-pressed", String(muted));
      write("pause", game.paused ? "▶" : "⏸");
      get("pause").setAttribute("aria-pressed", String(game.paused));
      get("pause").disabled = phase === "ended";
      get("speed").disabled = phase === "ended";
      root.dataset.building = String(active && !selected);
      get("sel-empty").hidden = Boolean(selected);
      get("sel-body").hidden = !selected;
      if (selected) {
        const { def, level } = selected;
        const stats = def.levels[level];
        const extra = {
          orange: ["攻速", (1 / stats.interval).toFixed(1) + "/s" + (level === 2 ? " ×2" : "")],
          ice: ["减速", Math.round(stats.slow * 100) + "%"],
          lava: ["爆炸半径", stats.splash],
          thunder: ["连锁目标", stats.chains],
        }[def.id];
        write("sel-icon", def.icon);
        write("sel-name", def.name);
        write("sel-lv", "Lv." + (level + 1));
        write("sel-dmg", stats.damage);
        write("sel-range", stats.range);
        write("sel-extra-label", extra[0]);
        write("sel-extra", extra[1]);
        const cost = def.upgrades[level];
        write("upgrade-cost", cost === undefined ? "满级" : "🍊 " + cost);
        get("upgrade").disabled = !active || cost === undefined || game.gold < cost;
        get("sell").disabled = !active;
        write("sell-value", "+🍊 " + saleValue(selected));
      } else {
        write("sel-empty", build
          ? TOWER_DEFS[build].desc + " 点击可建造的草地放置。"
          : "点击草地建造橘子速射塔，或选择 1–4 切换塔型。");
      }
      for (const type of TOWER_ORDER) {
        const button = get("tower=" + type);
        button.setAttribute("aria-pressed", String(!selected && (build || "orange") === type));
        button.classList.toggle("is-poor", game.gold < TOWER_DEFS[type].cost);
        button.disabled = !active;
      }
      get("next").disabled = !active || phase !== "prep";
      game.hudDirty = false;
      updateTimedHud();
    }

    function updateTimedHud() {
      get("banner").classList.toggle("show", game.time < game.bannerUntil && game.phase !== "ended");
      get("toast").classList.toggle("show", game.time < game.toastUntil && game.phase !== "ended");
      if (game.phase === "prep") {
        write("next", "⚡ 召唤第 " + (game.wave + 1) + " 波 · " + Math.ceil(game.prep) + " 秒");
      } else if (game.phase === "wave") {
        write("next", "🌊 第 " + game.wave + " 波进行中 · 待入场 " + (game.queue.length - game.spawnIndex));
      } else {
        write("next", "本局结束");
      }
      for (const [type, duration] of Object.entries(ULT_COOLDOWNS)) {
        const left = Math.max(0, game.readyAt[type] - game.time);
        const ready = left === 0;
        const button = get("ult=" + type);
        button.dataset.ready = String(ready);
        button.disabled = !canPlay() || !ready;
        write("ult-cd=" + type, ready ? "就绪" : Math.ceil(left) + "秒");
        get("ult-bar=" + type).style.width = Math.floor(100 * (1 - left / duration)) + "%";
      }
    }

    function ellipse(context, x, y, rx, ry, color, angle = 0) {
      context.fillStyle = color;
      context.beginPath();
      context.ellipse(x, y, rx, ry, angle, 0, TAU);
      context.fill();
    }

    function line(context, points, color, width) {
      context.beginPath();
      context.moveTo(points[0].x, points[0].y);
      for (let i = 1; i < points.length; i += 1) context.lineTo(points[i].x, points[i].y);
      context.strokeStyle = color;
      context.lineWidth = width;
      context.stroke();
    }

    function renderTerrain() {
      const ground = terrainCtx;
      ground.setTransform(terrain.width / WORLD_W, 0, 0, terrain.height / WORLD_H, 0, 0);
      const grass = ground.createLinearGradient(0, 0, 0, WORLD_H);
      grass.addColorStop(0, theme.grassTop);
      grass.addColorStop(0.53, theme.grassMid);
      grass.addColorStop(1, theme.grassBottom);
      ground.fillStyle = grass;
      ground.fillRect(0, 0, WORLD_W, WORLD_H);

      for (const patch of SCENE.patches) {
        ellipse(ground, patch.x, patch.y, patch.rx, patch.ry,
          rgba(patch.tone > 0 ? theme.grassTop : theme.outer, patch.alpha));
      }
      for (let cell = 0; cell < CELL_MASK.length; cell += 1) {
        if (!CELL_MASK[cell]) continue;
        const { x, y } = cellCenter(cell);
        ground.strokeStyle = theme.gridLine;
        ground.lineWidth = 1;
        ground.strokeRect(x - CELL / 2 + 0.5, y - CELL / 2 + 0.5, CELL, CELL);
      }
      for (const tuft of SCENE.tufts) {
        for (let i = 0; i < tuft.blades; i += 1) {
          const x = tuft.x + (i - 1) * 2.8;
          line(ground, [{ x, y: tuft.y }, { x: x + tuft.tilt * tuft.size, y: tuft.y - tuft.size * 0.7 }],
            rgba(theme.shadow, 0.18 + tuft.shade * 0.18), 1.7);
        }
      }
      for (const flower of SCENE.flowers) {
        for (let i = 0; i < flower.petals; i += 1) {
          const angle = flower.rot + i * TAU / flower.petals;
          ellipse(ground, flower.x + Math.cos(angle) * flower.size * 0.7,
            flower.y + Math.sin(angle) * flower.size * 0.7, flower.size * 0.52,
            flower.size * 0.52, theme.flowers[flower.color]);
        }
        ellipse(ground, flower.x, flower.y, flower.size * 0.35, flower.size * 0.35, theme.accent);
      }
      for (const rock of SCENE.rocks) {
        ellipse(ground, rock.x, rock.y + 2, rock.rx + 1, rock.ry, rgba(theme.shadow, 0.2), rock.rot);
        ellipse(ground, rock.x, rock.y, rock.rx, rock.ry,
          rock.tone > 0.5 ? theme.stone : theme.stoneLight, rock.rot);
      }

      ground.lineCap = "round";
      ground.lineJoin = "round";
      line(ground, PATH.samples, rgba(theme.shadow, 0.22), ROAD_HALF * 2 + 14);
      line(ground, PATH.samples, theme.stoneDark, ROAD_HALF * 2 + 5);
      line(ground, PATH.samples, theme.stone, ROAD_HALF * 2);
      line(ground, PATH.samples, theme.stoneLight, ROAD_HALF * 2 - 10);
      const boardwalk = PATH.samples.filter((sample) => sample.dist >= 520 && sample.dist <= 910);
      line(ground, boardwalk, theme.woodDark, ROAD_HALF * 2 + 5);
      line(ground, boardwalk, theme.wood, ROAD_HALF * 2);
      for (let distance = 30; distance < PATH.total - 18; distance += 24) {
        const { x, y, angle } = PATH.at(distance);
        const dx = Math.sin(angle) * (ROAD_HALF - 4);
        const dy = -Math.cos(angle) * (ROAD_HALF - 4);
        const wood = distance >= 520 && distance <= 910;
        line(ground, [{ x: x - dx, y: y - dy }, { x: x + dx, y: y + dy }],
          rgba(wood ? theme.woodDark : theme.stoneDark, 0.42), wood ? 2.5 : 1.25);
        if (wood) {
          ellipse(ground, x + dx, y + dy, 2, 2, theme.woodLight);
          ellipse(ground, x - dx, y - dy, 2, 2, theme.woodLight);
        }
      }
      for (const moss of SCENE.pathMoss) {
        const { x, y, angle } = PATH.at(moss.d);
        const side = moss.side * (ROAD_HALF + 2);
        ellipse(ground, x - Math.sin(angle) * side, y + Math.cos(angle) * side,
          moss.size, moss.size * 0.46, theme.moss, angle);
      }
      ground.textAlign = "center";
      ground.fillStyle = theme.label;
      ground.font = "bold 15px system-ui";
      ground.fillText("怪物入口", 44, 77);
      terrainDirty = false;
    }

    function drawBase() {
      const { x, y, r } = BASE;
      ellipse(ctx, x, y + 13, r + 5, r * 0.72, rgba(theme.shadow, 0.32));
      ellipse(ctx, x, y + 9, r, r * 0.65, theme.stoneDark);
      ellipse(ctx, x, y + 3, r, r * 0.65, theme.stoneLight);
      ellipse(ctx, x, y + 3, r - 7, r * 0.52, theme.waterDeep);
      ellipse(ctx, x, y, r - 10, r * 0.45, theme.water);
      for (let i = 0; i < 3; i += 1) {
        const phase = (game.time * 0.37 + i / 3) % 1;
        ctx.beginPath();
        ctx.ellipse(x, y + 4, 12 + phase * 28, 4 + phase * 15, 0, 0, TAU);
        ctx.strokeStyle = rgba("#ffffff", (1 - phase) * 0.48);
        ctx.lineWidth = 1.8;
        ctx.stroke();
        const drift = (game.time * 0.65 + i / 3) % 1;
        ellipse(ctx, x - 28 + i * 28 + Math.sin(drift * TAU) * 6, y - 15 - drift * 29,
          5 + drift * 5, 4 + drift * 6, rgba("#ffffff", (1 - drift) * 0.33));
      }
      ctx.save();
      ctx.beginPath();
      ctx.arc(x, y - 19, 18, 0, TAU);
      ctx.clip();
      if (lulu?.complete && lulu.naturalWidth) {
        const size = Math.min(lulu.naturalWidth, lulu.naturalHeight);
        ctx.drawImage(lulu, (lulu.naturalWidth - size) / 2, (lulu.naturalHeight - size) / 2,
          size, size, x - 18, y - 37, 36, 36);
      } else {
        ellipse(ctx, x, y - 19, 18, 18, "#ffe8af");
        ctx.font = "25px system-ui";
        ctx.textAlign = "center";
        ctx.fillText("♨️", x, y - 9);
      }
      ctx.restore();
      ctx.fillStyle = theme.label;
      ctx.font = "bold 15px system-ui";
      ctx.textAlign = "center";
      ctx.fillText("噜噜温泉", x, y + 54);
      roundRectPath(ctx, x - 31, y + 32, 62, 7, 4);
      ctx.fillStyle = "#51342e";
      ctx.fill();
      if (game.lives > 0) {
        roundRectPath(ctx, x - 30, y + 33, 60 * game.lives / START_LIVES, 5, 3);
        ctx.fillStyle = game.lives <= 5 ? "#ff705b" : "#8de295";
        ctx.fill();
      }
    }

    function drawRange(x, y, range, color) {
      ellipse(ctx, x, y, range, range, rgba(color, 0.15));
      ctx.strokeStyle = rgba(color, 0.86);
      ctx.lineWidth = 1.6;
      ctx.setLineDash([6, 5]);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    function drawBuildOverlay() {
      if (game.selected) {
        const { x, y, level, def } = game.selected;
        drawRange(x, y, def.levels[level].range, def.glow);
      }
      if (game.hover === null || !canPlay()) return;
      const { x, y } = cellCenter(game.hover);
      const tower = game.towers.get(game.hover);
      const def = TOWER_DEFS[game.build || "orange"];
      const allowed = CELL_MASK[game.hover] && game.gold >= def.cost;
      const color = tower || allowed ? def.glow : "#f67567";
      ctx.fillStyle = rgba(color, 0.28);
      ctx.strokeStyle = rgba(color, 0.95);
      ctx.lineWidth = 2;
      roundRectPath(ctx, x - 19, y - 19, 38, 38, 7);
      ctx.fill();
      ctx.stroke();
      if (!tower && allowed) drawRange(x, y, def.levels[0].range, color);
    }

    function drawTower(tower) {
      const { x, y, def, level, angle } = tower;
      const size = 16 + level * 2;
      ellipse(ctx, x + 2, y + 8, size + 5, size * 0.68, rgba(theme.shadow, 0.34));
      ellipse(ctx, x, y + 3, size + 3, size * 0.86, theme.stoneDark);
      ellipse(ctx, x, y, size + 3, size * 0.86, theme.stoneLight);
      ellipse(ctx, x, y - 3, size, size * 0.84, def.color);
      const tip = { x: x + Math.cos(angle) * (size + 9), y: y + Math.sin(angle) * (size + 9) };
      line(ctx, [{ x, y }, tip], rgba(theme.shadow, 0.75), def.id === "lava" ? 12 : 7);
      line(ctx, [{ x, y }, tip], def.glow, def.id === "lava" ? 7 : 3);
      ctx.font = (21 + level * 2) + "px system-ui";
      ctx.textAlign = "center";
      ctx.fillText(def.icon, x, y + 6);
      for (let i = 0; i <= level; i += 1) {
        ellipse(ctx, x + (i - level / 2) * 7, y + size + 2, 3, 3, def.glow);
      }
    }

    function drawEnemy(enemy) {
      const { def, x, y } = enemy;
      const frozen = game.time < game.freezeUntil;
      const chilled = !frozen && game.time < enemy.slowUntil;
      const bob = frozen || reducedMotion ? 0 : Math.sin(enemy.progress * 0.13) * 2.4;
      const r = def.radius;
      if (x < -r || x > WORLD_W + r) return;
      if (frozen || chilled) {
        ellipse(ctx, x, y + 3, r + 9, r * 0.76 + 6, rgba("#8feaff", frozen ? 0.65 : 0.33));
        ctx.strokeStyle = "#d4f7ff";
        ctx.lineWidth = 1.7;
        ctx.stroke();
      }
      ellipse(ctx, x + 1, y + r * 0.55, r, r * 0.46, rgba("#29273b", 0.28));
      const bodyY = y + bob;
      ellipse(ctx, x, bodyY, r, r * 0.85, def.dark);
      ellipse(ctx, x, bodyY - 2, r - 2, r * 0.77, enemy.hit > 0 ? "#fff1d9" : def.color);
      ellipse(ctx, x - r * 0.28, bodyY - r * 0.35, r * 0.33, r * 0.13, rgba(def.accent, 0.74), -0.3);
      const facing = Math.cos(enemy.angle) * r * 0.21;
      for (const side of [-1, 1]) {
        ellipse(ctx, x + facing + side * r * 0.31, bodyY, r * 0.13, r * 0.18, "#38272b");
        if (def.boss || enemy.type === "armored") {
          ctx.beginPath();
          ctx.moveTo(x + side * r * 0.44, bodyY - r * 0.54);
          ctx.lineTo(x + side * r * 0.81, bodyY - r * 1.2);
          ctx.lineTo(x + side * r * 0.94, bodyY - r * 0.41);
          ctx.fillStyle = def.accent;
          ctx.fill();
        }
      }
      if (enemy.type === "healer") {
        line(ctx, [{ x: x - 5, y: bodyY - r }, { x: x + 5, y: bodyY - r }], def.accent, 3);
        line(ctx, [{ x, y: bodyY - r - 5 }, { x, y: bodyY - r + 5 }], def.accent, 3);
      }
      if (frozen) {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(Math.PI / 4);
        ctx.strokeStyle = "#dffaff";
        ctx.strokeRect(-r * 0.79, -r * 0.79, r * 1.58, r * 1.58);
        ctx.restore();
      }
      const width = def.boss ? 80 : r * 2;
      const barY = bodyY - r - (def.boss ? 18 : 10);
      ctx.fillStyle = "#422b36";
      ctx.fillRect(x - width / 2, barY, width, 5);
      ctx.fillStyle = def.boss ? "#ff7956" : "#a6ed83";
      ctx.fillRect(x - width / 2 + 1, barY + 1, (width - 2) * enemy.hp / enemy.maxHp, 3);
      if (def.boss) {
        ctx.textAlign = "center";
        ctx.font = "bold 17px system-ui";
        ctx.lineWidth = 4;
        ctx.strokeStyle = "#492634";
        ctx.strokeText(enemy.name, x, barY - 5);
        ctx.fillStyle = "#ffedb9";
        ctx.fillText(enemy.name, x, barY - 5);
      }
    }

    function drawShot(shot) {
      if (shot.delay > 0) return;
      if (shot.kind === "arrow") {
        const angle = shot.angle ?? Math.atan2(shot.target.y - shot.y, shot.target.x - shot.x);
        line(ctx, [{ x: shot.x - Math.cos(angle) * 18, y: shot.y - Math.sin(angle) * 18 }, shot],
          rgba(shot.color, 0.8), 4);
        ellipse(ctx, shot.x, shot.y, 4.2, 3.1, "#fff5c9", angle);
        return;
      }
      const t = clamp(shot.age / shot.duration, 0, 1);
      const meteor = shot.kind === "meteor";
      const k = meteor ? easeInQuad(t) : t;
      const x = lerp(shot.from.x, shot.end.x, k);
      const y = lerp(shot.from.y, shot.end.y, k) - (meteor ? 0 : Math.sin(t * Math.PI) * 67);
      if (meteor) line(ctx, [{ x: x + 25, y: y - 70 }, { x, y }], "rgba(255,127,48,0.7)", 12);
      ellipse(ctx, x, y, meteor ? 19 : 13, meteor ? 19 : 13, rgba(shot.color, 0.25));
      ellipse(ctx, x, y, meteor ? 11 : 8, meteor ? 11 : 8, "#f77937");
      ellipse(ctx, x, y, meteor ? 6 : 4, meteor ? 6 : 4, "#fff0a6");
    }

    function drawEffects() {
      for (const particle of game.particles) {
        ctx.globalAlpha = 1 - particle.age / particle.life;
        ctx.fillStyle = particle.color;
        ctx.fillRect(particle.x, particle.y, particle.size, particle.size);
      }
      for (const effect of game.effects) {
        const t = effect.age / effect.life;
        ctx.globalAlpha = 1 - t;
        if (effect.kind === "ring") {
          const radius = effect.radius * (0.18 + 0.82 * easeOutCubic(t));
          ellipse(ctx, effect.x, effect.y, radius, radius, rgba(effect.color, 0.2));
          ctx.strokeStyle = effect.color;
          ctx.lineWidth = 2 + 4 * (1 - t);
          ctx.stroke();
        } else if (effect.kind === "beam") {
          line(ctx, effect.points, rgba(effect.color, 0.34), 13);
          line(ctx, effect.points, effect.color, 5);
          line(ctx, effect.points, "#ffffff", 2);
        } else {
          ctx.font = "900 " + effect.size + "px system-ui";
          ctx.textAlign = "center";
          const y = effect.y - easeOutCubic(t) * 34;
          ctx.lineWidth = 3;
          ctx.strokeStyle = "#55313b";
          ctx.strokeText(effect.text, effect.x, y);
          ctx.fillStyle = effect.color;
          ctx.fillText(effect.text, effect.x, y);
        }
      }
      ctx.globalAlpha = 1;
    }

    function render() {
      const dpr = clamp(global.devicePixelRatio || 1, 1, 2);
      const width = Math.max(1, Math.round(canvas.clientWidth * dpr));
      const height = Math.max(1, Math.round(canvas.clientHeight * dpr));
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
        terrainDirty = true;
      }
      if (terrainDirty) {
        terrain.width = width;
        terrain.height = height;
        renderTerrain();
      }
      ctx.setTransform(width / WORLD_W, 0, 0, height / WORLD_H, 0, 0);
      ctx.fillStyle = theme.grassBottom;
      ctx.fillRect(0, 0, WORLD_W, WORLD_H);
      ctx.save();
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.drawImage(terrain, 0, 0, WORLD_W, WORLD_H);
      drawBuildOverlay();
      drawBase();
      for (const tower of game.towers.values()) drawTower(tower);
      for (const enemy of game.enemies) drawEnemy(enemy);
      for (const shot of game.shots) drawShot(shot);

      if (!reducedMotion) {
        for (const petal of SCENE.petals) {
          const phase = game.time * petal.speed + petal.phase;
          ellipse(ctx, petal.x + Math.sin(phase) * 20, petal.y + Math.cos(phase * 0.8) * 11,
            petal.size, petal.size * 0.56, rgba(theme.flowers[petal.color], 0.62), phase);
        }
        for (const fly of SCENE.fireflies) {
          const phase = game.time * fly.speed + fly.phase;
          ellipse(ctx, fly.x + Math.sin(phase) * fly.radius, fly.y + Math.cos(phase) * fly.radius,
            fly.size, fly.size, rgba(theme.firefly, 0.22 + 0.5 * Math.sin(phase) ** 2));
        }
      }
      drawEffects();
      ctx.restore();

      if (game.time < game.freezeUntil) {
        const veil = ctx.createLinearGradient(0, 0, 0, WORLD_H);
        veil.addColorStop(0, "rgba(163,232,255,0.35)");
        veil.addColorStop(0.48, "rgba(113,209,255,0.1)");
        veil.addColorStop(1, "rgba(159,228,255,0.3)");
        ctx.fillStyle = veil;
        ctx.fillRect(0, 0, WORLD_W, WORLD_H);
      }
    }

    function setTheme(name) {
      const key = Object.hasOwn(THEME_PRESETS, name) ? name : "onsen";
      root.dataset.tdTheme = key;
      theme = THEME_PRESETS[key];
      terrainDirty = true;
    }

    function frame(now) {
      if (destroyed) return;
      const elapsed = previousTime === undefined ? 0 : clamp((now - previousTime) / 1000, 0, 0.1);
      previousTime = now;
      if (!game.paused) {
        accumulator += elapsed * game.speed;
        while (accumulator >= STEP_DT && !destroyed) {
          accumulator -= STEP_DT;
          step(STEP_DT);
        }
      }
      if (destroyed) return;
      if (game.hudDirty) updateHud();
      else updateTimedHud();
      render();
      frameId = global.requestAnimationFrame(frame);
    }

    function togglePause() {
      if (game.phase === "ended") return;
      game.paused = !game.paused;
      get("pause-overlay").hidden = !game.paused;
      updateHud();
      (game.paused ? get("resume") : canvas).focus({ preventScroll: true });
    }

    function restart() {
      sound.click();
      reset();
      canvas.focus({ preventScroll: true });
    }

    function clearSelection() {
      game.selected = null;
      game.build = null;
      updateHud();
      canvas.focus({ preventScroll: true });
    }

    function toggleMute() {
      muted = !muted;
      saveMuted(muted);
      sound.setMuted(muted);
      updateHud();
    }

    for (const type of ["pointerdown", "pointerup", "click", "contextmenu"]) {
      listen(root, type, () => sound.unlockFromGesture(), true);
    }

    function click(key, action) {
      listen(get(key), "click", action);
    }

    click("speed", () => {
      if (!canPlay()) return;
      game.speed = game.speed === 1 ? 2 : 1;
      sound.click();
      updateHud();
    });
    click("mute", toggleMute);
    click("pause", togglePause);
    click("resume", togglePause);
    click("restart", restart);
    click("again", restart);
    click("next", startWave);
    click("upgrade", upgrade);
    click("sell", () => {
      sell();
      canvas.focus({ preventScroll: true });
    });
    click("sel-close", clearSelection);
    for (const type of TOWER_ORDER) click("tower=" + type, () => chooseBuild(type));
    for (const type of Object.keys(ULT_COOLDOWNS)) click("ult=" + type, () => castUlt(type));

    listen(canvas, "click", onMapClick);
    listen(canvas, "pointermove", (event) => {
      game.hover = event.pointerType === "touch" ? null : cellAt(event);
    });
    listen(canvas, "pointerleave", () => { game.hover = null; });
    listen(doc, "visibilitychange", () => {
      previousTime = undefined;
      accumulator = 0;
    });
    listen(global, "keydown", (event) => {
      if (event.defaultPrevented || event.repeat || event.isComposing || event.ctrlKey ||
          event.altKey || event.metaKey) return;
      const target = event.target;
      if (!(root.contains(target) || target === doc.body) ||
          target.closest?.("input, textarea, select, [contenteditable]")) return;
      const key = event.key.toLowerCase();
      if (key === " " && target.closest?.("button")) return;
      const type = TOWER_ORDER.find((id) => TOWER_DEFS[id].hotkey === key);
      if (!type && !["q", "e", " ", "escape"].includes(key)) return;
      event.preventDefault();
      sound.unlockFromGesture();
      if (type) chooseBuild(type);
      else if (key === " ") togglePause();
      else if (key === "escape" && canPlay()) clearSelection();
      else if (key === "q") castUlt("meteor");
      else if (key === "e") castUlt("freeze");
    });

    if (global.Image) {
      lulu = new global.Image();
      let triedFallback = false;
      listen(lulu, "error", () => {
        if (triedFallback) return;
        triedFallback = true;
        lulu.src = LULU_ART.fallback;
      });
      lulu.src = LULU_ART.primary;
    }
    setTheme(doc.body?.dataset.theme);
    reset();
    render();
    frameId = global.requestAnimationFrame(frame);

    return {
      onThemeChange: setTheme,
      destroy() {
        if (destroyed) return;
        destroyed = true;
        global.cancelAnimationFrame(frameId);
        for (const remove of listeners) remove();
        listeners.length = 0;
        sound.close();
        lulu = null;
        root.remove();
      },
    };
  }

  global.CapybaraGames?.register({
    id: GAME_ID,
    name: "温泉保卫战",
    icon: "🏰",
    subtitle: "布置四种防御塔，守护噜噜温泉的 20 波防线",
    controlsHint: "点击草地建塔，点击已建塔升级或出售，Q / E 释放大招",
    mount,
  });
})(typeof window !== "undefined" ? window : globalThis);
