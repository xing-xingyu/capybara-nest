/* 合成大橘子（Canvas 物理合成小游戏 + 6 件噜噜内联 SVG 装扮联动 + 离线降级与待补记重放） */
"use strict";

(function initFruitGameScope(global) {
  const FRUIT_CACHE_KEY = "capybara_fruit_cache";
  const FRUIT_PENDING_KEY = "capybara_fruit_pending";
  const FRUIT_MUTE_KEY = "capybara_fruit_muted";

  const FRUIT_TIERS = [
    { tier: 1, name: "小金桔", r: 16, score: 0, dropOnly: true, c1: "#FFF4A8", c2: "#FFB932", c3: "#E37A00", stroke: "#C06000", leaf: "#4CA84E" },
    { tier: 2, name: "砂糖橘", r: 21, score: 10, c1: "#FFE59E", c2: "#FF9F2E", c3: "#DF6210", stroke: "#B54A09", leaf: "#479E48" },
    { tier: 3, name: "蜜橘", r: 27, score: 20, c1: "#FFD994", c2: "#FF8522", c3: "#D84D0C", stroke: "#A83806", leaf: "#409A4B" },
    { tier: 4, name: "甜橙", r: 34, score: 35, c1: "#FFCE85", c2: "#FA7319", c3: "#CB3E0A", stroke: "#9B2C05", leaf: "#3A9347" },
    { tier: 5, name: "脐橙", r: 42, score: 55, c1: "#FFC278", c2: "#F26018", c3: "#BC310A", stroke: "#8C2105", leaf: "#368D45" },
    { tier: 6, name: "柚子", r: 52, score: 80, c1: "#F4FFB0", c2: "#C7DF44", c3: "#8DAE1B", stroke: "#668211", leaf: "#3C9144" },
    { tier: 7, name: "蜜柚", r: 62, score: 120, c1: "#FFD3CB", c2: "#F47C73", c3: "#C84449", stroke: "#9B2E35", leaf: "#43994B", capyFace: true },
    { tier: 8, name: "温泉巨橘", r: 74, score: 180, c1: "#FFE1A0", c2: "#F5862A", c3: "#C34A0E", stroke: "#933406", leaf: "#3D9648", capyFace: true },
    { tier: 9, name: "黄金橘王", r: 88, score: 260, c1: "#FFF8C7", c2: "#F7BE2C", c3: "#CB8108", stroke: "#965B03", leaf: "#39964B", capyFace: true, crownHint: true },
    { tier: 10, name: "水豚金橘之神", r: 104, score: 400, c1: "#FFFCE2", c2: "#FFD342", c3: "#E38E08", stroke: "#A35E00", leaf: "#3DA352", capyFace: true, divineAura: true },
  ];

  const ACCESSORY_WHITELIST = ["towel", "orange_hat", "sunglasses", "sakura_clip", "glasses", "crown"];

  const DEFAULT_ACCESSORIES = [
    { id: "towel", name: "温泉毛巾", price: 40, desc: "右下角暖呼呼折叠温泉毛巾贴纸", placement: "右下角贴纸" },
    { id: "orange_hat", name: "头顶小橘子", price: 60, desc: "经典水豚头顶多汁小橘子", placement: "头顶居中" },
    { id: "sunglasses", name: "酷酷墨镜", price: 100, desc: "温泉度假防晒墨镜，酷感拉满", placement: "眼部居中" },
    { id: "sakura_clip", name: "樱花发卡", price: 120, desc: "右上角粉嫩五瓣樱花小发卡", placement: "右上角贴纸" },
    { id: "glasses", name: "学霸眼镜", price: 150, desc: "圆框金边学霸眼镜，期末稳过", placement: "眼部居中" },
    { id: "crown", name: "金橘小皇冠", price: 240, desc: "嵌满橘色宝石的荣耀小皇冠", placement: "头顶居中" },
  ];

  function buildAccessorySvg(accessoryId, prefix = "") {
    const p = prefix ? `${String(prefix).replace(/[^a-zA-Z0-9_-]/g, "")}_` : "";
    switch (accessoryId) {
      case "towel":
        return `<svg viewBox="0 0 64 52" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <defs>
        <linearGradient id="${p}fgTowelGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#FFFDF8"/>
          <stop offset="100%" stop-color="#F1DFC6"/>
        </linearGradient>
      </defs>
      <path d="M18 11 C17 6, 21 5, 20 2 M32 10 C31 5, 35 4, 34 1 M46 11 C45 6, 49 5, 48 2" fill="none" stroke="#FFF4E6" stroke-width="2.4" stroke-linecap="round" opacity="0.85"/>
      <rect x="6" y="16" width="52" height="30" rx="9" fill="url(#${p}fgTowelGrad)" stroke="#B78355" stroke-width="2.5"/>
      <path d="M10 26 H54 M10 35 H54" stroke="#E87A35" stroke-width="2.6" stroke-linecap="round" opacity="0.72"/>
      <path d="M14 21 H48" stroke="#FFFFFF" stroke-width="2.2" stroke-linecap="round" opacity="0.85"/>
      <circle cx="48" cy="39" r="3" fill="#E87A35" opacity="0.65"/>
    </svg>`;
      case "orange_hat":
        return `<svg viewBox="0 0 64 56" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <defs>
        <radialGradient id="${p}fgOrangeHat" cx="38%" cy="32%" r="65%">
          <stop offset="0%" stop-color="#FFE694"/>
          <stop offset="52%" stop-color="#FF9624"/>
          <stop offset="100%" stop-color="#D4530B"/>
        </radialGradient>
      </defs>
      <ellipse cx="32" cy="49" rx="18" ry="4.5" fill="rgba(70,42,25,0.22)"/>
      <circle cx="32" cy="32" r="18" fill="url(#${p}fgOrangeHat)" stroke="#A84208" stroke-width="2.2"/>
      <path d="M22 25 C24 19, 30 17, 35 18" fill="none" stroke="#FFF7D6" stroke-width="3" stroke-linecap="round" opacity="0.78"/>
      <path d="M32 14 C32 10, 34 8, 36 7" fill="none" stroke="#6E441E" stroke-width="2.6" stroke-linecap="round"/>
      <path d="M34 12 C42 7, 49 10, 47 16 C43 18, 37 17, 34 12 Z" fill="#4EB052" stroke="#2D7532" stroke-width="1.6"/>
      <circle cx="40" cy="36" r="1.4" fill="#B84908" opacity="0.45"/>
      <circle cx="43" cy="31" r="1.2" fill="#B84908" opacity="0.4"/>
    </svg>`;
      case "sunglasses":
        return `<svg viewBox="0 0 110 42" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <defs>
        <linearGradient id="${p}fgSunLens" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#3E3247"/>
          <stop offset="55%" stop-color="#1E1826"/>
          <stop offset="100%" stop-color="#100D17"/>
        </linearGradient>
      </defs>
      <path d="M4 14 H14 M96 14 H106" stroke="#231A2B" stroke-width="4" stroke-linecap="round"/>
      <path d="M46 15 Q55 10 64 15" fill="none" stroke="#231A2B" stroke-width="4" stroke-linecap="round"/>
      <rect x="11" y="7" width="38" height="27" rx="11" fill="url(#${p}fgSunLens)" stroke="#F4B259" stroke-width="2.6"/>
      <rect x="61" y="7" width="38" height="27" rx="11" fill="url(#${p}fgSunLens)" stroke="#F4B259" stroke-width="2.6"/>
      <path d="M18 14 L29 27 M26 12 L34 21" stroke="#FFFFFF" stroke-width="2.6" stroke-linecap="round" opacity="0.34"/>
      <path d="M68 14 L79 27 M76 12 L84 21" stroke="#FFFFFF" stroke-width="2.6" stroke-linecap="round" opacity="0.34"/>
    </svg>`;
      case "sakura_clip":
        return `<svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <path d="M10 40 L52 24" stroke="#E5A93B" stroke-width="4.5" stroke-linecap="round"/>
      <g transform="translate(34 30)">
        <path d="M0 -20 C8 -20, 12 -10, 0 -2 C-12 -10, -8 -20, 0 -20 Z" fill="#FFB7CE" stroke="#D9658B" stroke-width="1.6"/>
        <path d="M0 -20 C8 -20, 12 -10, 0 -2 C-12 -10, -8 -20, 0 -20 Z" fill="#FFA6C3" stroke="#D9658B" stroke-width="1.6" transform="rotate(72)"/>
        <path d="M0 -20 C8 -20, 12 -10, 0 -2 C-12 -10, -8 -20, 0 -20 Z" fill="#FFC2D6" stroke="#D9658B" stroke-width="1.6" transform="rotate(144)"/>
        <path d="M0 -20 C8 -20, 12 -10, 0 -2 C-12 -10, -8 -20, 0 -20 Z" fill="#FFA6C3" stroke="#D9658B" stroke-width="1.6" transform="rotate(216)"/>
        <path d="M0 -20 C8 -20, 12 -10, 0 -2 C-12 -10, -8 -20, 0 -20 Z" fill="#FFB7CE" stroke="#D9658B" stroke-width="1.6" transform="rotate(288)"/>
        <circle cx="0" cy="0" r="5" fill="#FFE071" stroke="#D98916" stroke-width="1.4"/>
      </g>
    </svg>`;
      case "glasses":
        return `<svg viewBox="0 0 112 44" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <path d="M4 19 H14 M98 19 H108" stroke="#C88B2E" stroke-width="3.2" stroke-linecap="round"/>
      <path d="M47 19 Q56 14 65 19" fill="none" stroke="#C88B2E" stroke-width="3.2" stroke-linecap="round"/>
      <circle cx="31" cy="22" r="16" fill="rgba(255,252,245,0.24)" stroke="#C88B2E" stroke-width="3.4"/>
      <circle cx="81" cy="22" r="16" fill="rgba(255,252,245,0.24)" stroke="#C88B2E" stroke-width="3.4"/>
      <path d="M21 15 C24 12, 29 11, 33 12" fill="none" stroke="#FFFFFF" stroke-width="2.4" stroke-linecap="round" opacity="0.72"/>
      <path d="M71 15 C74 12, 79 11, 83 12" fill="none" stroke="#FFFFFF" stroke-width="2.4" stroke-linecap="round" opacity="0.72"/>
    </svg>`;
      case "crown":
        return `<svg viewBox="0 0 80 56" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <defs>
        <linearGradient id="${p}fgCrownGold" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#FFF29C"/>
          <stop offset="55%" stop-color="#F7BA2A"/>
          <stop offset="100%" stop-color="#C97C0A"/>
        </linearGradient>
      </defs>
      <path d="M12 45 L8 18 L26 29 L40 11 L54 29 L72 18 L68 45 Z" fill="url(#${p}fgCrownGold)" stroke="#9C5B05" stroke-width="2.6" stroke-linejoin="round"/>
      <rect x="12" y="42" width="56" height="8" rx="4" fill="#F09A1F" stroke="#9C5B05" stroke-width="2.2"/>
      <circle cx="8" cy="16" r="3.8" fill="#FFE680" stroke="#9C5B05" stroke-width="1.6"/>
      <circle cx="40" cy="9" r="4.5" fill="#FF8624" stroke="#9C5B05" stroke-width="1.6"/>
      <circle cx="72" cy="16" r="3.8" fill="#FFE680" stroke="#9C5B05" stroke-width="1.6"/>
      <circle cx="40" cy="34" r="4.2" fill="#FF6B24" stroke="#FFF4C2" stroke-width="1.5"/>
      <circle cx="24" cy="36" r="2.6" fill="#FFE8A3"/>
      <circle cx="56" cy="36" r="2.6" fill="#FFE8A3"/>
    </svg>`;
      default:
        return "";
    }
  }

  const cfg = {
    worldWidth: 400,
    worldHeight: 600,
    dangerLineY: 88,
    dropY: 48,
    fixedDt: 1 / 120,
    maxSteps: 5,
    solverIterations: 4,
    gravity: 980,
    baumgartePercent: 0.6,
    baumgarteSlop: 0.5,
    restitution: 0.12,
    friction: 0.06,
    maxSpeed: 950,
    dropCooldownSec: 0.35,
    overflowLimitSec: 2.0,
    comboWindowMs: 1200,
    maxParticles: 120,
    dropPoolWeights: [
      { tier: 1, weight: 28 },
      { tier: 2, weight: 25 },
      { tier: 3, weight: 22 },
      { tier: 4, weight: 15 },
      { tier: 5, weight: 10 },
    ],
    tiers: FRUIT_TIERS,
    accessories: DEFAULT_ACCESSORIES,
    accessoryWhitelist: ACCESSORY_WHITELIST,
  };

  function createDefaultCache() {
    return {
      best_score: 0,
      best_tier: 0,
      total_games: 0,
      total_merges: 0,
      coins: 0,
      daily_intimacy_gained: 0,
      daily_intimacy_cap: 20,
      equipped_accessory: "",
      unlocked_accessories: [],
      recent: [],
      updated_at: "",
    };
  }

  const state = {
    phase: "idle", // idle | aiming | dropping | overflow-warning | gameover | settle
    gameId: "",
    startedAtMs: 0,
    score: 0,
    maxTier: 1,
    mergeCount: 0,
    combo: 0,
    maxCombo: 0,
    lastMergeAtMs: 0,
    currentTier: 1,
    nextTier: 2,
    aimX: 200,
    dropCooldown: 0,
    overflowTimer: 0,
    reachedTiers: { 1: true },
    paused: false,
    muted: false,
    reducedMotion: false,
    offline: false,
    canvasSupported: true,
    initialized: false,
    replayingPending: false,
    settling: false,
    bestScore: 0,
    bestTier: 0,
    totalGames: 0,
    totalMerges: 0,
    coins: 0,
    dailyIntimacyGained: 0,
    dailyIntimacyCap: 20,
    equippedAccessory: "",
    unlockedAccessories: [],
    accessoriesCatalog: DEFAULT_ACCESSORIES.map((it) => ({ ...it, unlocked: false, equipped: false })),
    recent: [],
    pendingCount: 0,
    activePointerId: null,
  };

  const world = {
    nextBodyId: 1,
    bodies: [],
    particles: [],
    floats: [],
    accumulator: 0,
    lastFrameMs: 0,
    rafId: null,
    timeSec: 0,
  };

  const view = {
    canvas: null,
    ctx: null,
    nextCanvas: null,
    nextCtx: null,
    wrapEl: null,
    dpr: 1,
    cssWidth: 400,
    cssHeight: 600,
    scale: 1,
    resizeObserver: null,
    themeObserver: null,
    pageObserver: null,
    audioCtx: null,
    audioMaster: null,
    theme: {
      name: "onsen",
      accent: "#E87A35",
      accentDeep: "#C95B1C",
      surfaceStrong: "rgba(255, 252, 247, 0.96)",
      border: "#E7C9A5",
      text: "#462A19",
    },
  };

  const ui = {};

  // ==================== 通用辅助 ====================

  function getEl(id) {
    if (typeof global.$ === "function") return global.$(id);
    if (typeof document !== "undefined") return document.getElementById(id);
    return null;
  }

  function safeEscape(str) {
    if (typeof global.escapeHtml === "function") return global.escapeHtml(str);
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function notifyToast(msg) {
    if (typeof global.showToast === "function") {
      global.showToast(msg);
    }
  }

  function toNum(val, fallback = 0) {
    const n = Number(val);
    return Number.isFinite(n) ? n : fallback;
  }

  function clamp(v, min, max) {
    return Math.max(min, Math.min(max, v));
  }

  function generateGameId() {
    try {
      if (global.crypto && typeof global.crypto.randomUUID === "function") {
        return global.crypto.randomUUID();
      }
    } catch {
      // 兜底生成 UUID-like 字符串
    }
    const rnd = () => Math.floor((1 + Math.random()) * 0x10000).toString(16).slice(1);
    return `fg-${Date.now().toString(16)}-${rnd()}-${rnd()}-${rnd()}${rnd()}`;
  }

  function getTierDef(tier) {
    const idx = clamp(Math.floor(toNum(tier, 1)), 1, FRUIT_TIERS.length) - 1;
    return FRUIT_TIERS[idx];
  }

  function pickDropTier(randFn = Math.random) {
    let total = 0;
    for (const item of cfg.dropPoolWeights) total += item.weight;
    let r = randFn() * total;
    for (const item of cfg.dropPoolWeights) {
      r -= item.weight;
      if (r <= 0) return item.tier;
    }
    return 1;
  }

  function isValidAccessoryId(id) {
    return typeof id === "string" && ACCESSORY_WHITELIST.includes(id);
  }

  function checkReducedMotion() {
    try {
      return Boolean(global.matchMedia && global.matchMedia("(prefers-reduced-motion: reduce)").matches);
    } catch {
      return false;
    }
  }

  // ==================== 本地存储与待补记队列 ====================

  function readFruitCache() {
    try {
      const raw = global.localStorage && global.localStorage.getItem(FRUIT_CACHE_KEY);
      if (!raw) return createDefaultCache();
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return createDefaultCache();
      const unlocked = Array.isArray(parsed.unlocked_accessories)
        ? parsed.unlocked_accessories.filter(isValidAccessoryId)
        : [];
      const equipped = isValidAccessoryId(parsed.equipped_accessory) ? parsed.equipped_accessory : "";
      const recent = Array.isArray(parsed.recent) ? parsed.recent.slice(0, 10) : [];
      return {
        best_score: Math.max(0, Math.floor(toNum(parsed.best_score, 0))),
        best_tier: clamp(Math.floor(toNum(parsed.best_tier, 0)), 0, 10),
        total_games: Math.max(0, Math.floor(toNum(parsed.total_games, 0))),
        total_merges: Math.max(0, Math.floor(toNum(parsed.total_merges, 0))),
        coins: Math.max(0, Math.floor(toNum(parsed.coins, 0))),
        daily_intimacy_gained: Math.max(0, Math.floor(toNum(parsed.daily_intimacy_gained, 0))),
        daily_intimacy_cap: Math.max(1, Math.floor(toNum(parsed.daily_intimacy_cap, 20))),
        equipped_accessory: equipped,
        unlocked_accessories: Array.from(new Set(unlocked)),
        recent,
        updated_at: typeof parsed.updated_at === "string" ? parsed.updated_at : "",
      };
    } catch {
      return createDefaultCache();
    }
  }

  function writeFruitCache(partial) {
    const prev = readFruitCache();
    const merged = {
      ...prev,
      ...partial,
      updated_at: new Date().toISOString(),
    };
    if (Array.isArray(merged.unlocked_accessories)) {
      merged.unlocked_accessories = Array.from(new Set(merged.unlocked_accessories.filter(isValidAccessoryId)));
    }
    if (!isValidAccessoryId(merged.equipped_accessory)) {
      merged.equipped_accessory = "";
    }
    if (Array.isArray(merged.recent)) {
      merged.recent = merged.recent.slice(0, 10);
    }
    try {
      if (global.localStorage) {
        global.localStorage.setItem(FRUIT_CACHE_KEY, JSON.stringify(merged));
      }
    } catch {
      // 存储受限时静默忽略
    }
    return merged;
  }

  function readPendingQueue() {
    try {
      const raw = global.localStorage && global.localStorage.getItem(FRUIT_PENDING_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];
      return parsed.filter((it) => it && typeof it === "object" && typeof it.game_id === "string" && it.game_id.length > 0);
    } catch {
      return [];
    }
  }

  function writePendingQueue(list) {
    const clean = Array.isArray(list) ? list.slice(-30) : [];
    state.pendingCount = clean.length;
    try {
      if (global.localStorage) {
        global.localStorage.setItem(FRUIT_PENDING_KEY, JSON.stringify(clean));
      }
    } catch {
      // 忽略存储异常
    }
    return clean;
  }

  function enqueuePendingGame(payload) {
    const list = readPendingQueue();
    if (!list.some((it) => it.game_id === payload.game_id)) {
      list.push({
        game_id: payload.game_id,
        score: Math.max(0, Math.floor(toNum(payload.score, 0))),
        max_tier: clamp(Math.floor(toNum(payload.max_tier, 1)), 1, 10),
        merge_count: Math.max(0, Math.floor(toNum(payload.merge_count, 0))),
        max_combo: Math.max(0, Math.floor(toNum(payload.max_combo, 0))),
        duration_sec: Math.max(1, Math.floor(toNum(payload.duration_sec, 1))),
        created_at: new Date().toISOString(),
      });
    }
    return writePendingQueue(list);
  }

  function readMutedSetting() {
    try {
      return global.localStorage && global.localStorage.getItem(FRUIT_MUTE_KEY) === "1";
    } catch {
      return false;
    }
  }

  function writeMutedSetting(muted) {
    try {
      if (global.localStorage) {
        global.localStorage.setItem(FRUIT_MUTE_KEY, muted ? "1" : "0");
      }
    } catch {
      // 忽略
    }
  }

  // ==================== 后端字段防御性规范化 ====================

  function normalizeAccessoriesList(rawAccessories, unlockedIds, equippedId) {
    const unlockedSet = new Set((Array.isArray(unlockedIds) ? unlockedIds : []).filter(isValidAccessoryId));
    const remoteMap = {};

    if (Array.isArray(rawAccessories)) {
      for (const item of rawAccessories) {
        if (!item || typeof item !== "object") continue;
        const id = item.id ?? item.accessory_id;
        if (!isValidAccessoryId(id)) continue;
        remoteMap[id] = item;
        if (item.unlocked || item.owned) unlockedSet.add(id);
      }
    }

    const eq = isValidAccessoryId(equippedId) ? equippedId : "";
    if (eq) unlockedSet.add(eq);

    return DEFAULT_ACCESSORIES.map((def) => {
      const r = remoteMap[def.id];
      const unlocked = unlockedSet.has(def.id);
      return {
        id: def.id,
        name: (r && r.name) || def.name,
        price: Math.max(0, Math.floor(toNum(r ? (r.price ?? r.cost) : def.price, def.price))),
        desc: (r && (r.desc ?? r.description)) || def.desc,
        placement: def.placement,
        unlocked,
        equipped: eq === def.id,
      };
    });
  }

  function normalizeStatePayload(raw) {
    const data = raw && typeof raw === "object" ? raw : {};
    const stats = data.stats && typeof data.stats === "object" ? data.stats : {};
    const wallet = data.wallet && typeof data.wallet === "object" ? data.wallet : {};

    const bestScore = Math.max(0, Math.floor(toNum(data.best_score ?? data.high_score ?? stats.best_score, 0)));
    const bestTier = clamp(Math.floor(toNum(data.best_tier ?? data.max_tier ?? stats.best_tier ?? stats.max_tier, 0)), 0, 10);
    const totalGames = Math.max(0, Math.floor(toNum(data.total_games ?? data.games_played ?? stats.total_games, 0)));
    const totalMerges = Math.max(0, Math.floor(toNum(data.total_merges ?? data.merge_count ?? stats.total_merges, 0)));
    const coins = Math.max(0, Math.floor(toNum(data.coins ?? data.orange_coins ?? wallet.coins, 0)));
    const dailyIntimacyGained = Math.max(
      0,
      Math.floor(toNum(data.daily_intimacy_gained ?? data.today_intimacy ?? data.intimacy_today, 0))
    );
    const dailyIntimacyCap = Math.max(
      1,
      Math.floor(toNum(data.daily_intimacy_cap ?? data.intimacy_daily_cap, 20))
    );

    const rawEquipped = data.equipped_accessory ?? data.equipped ?? data.current_accessory ?? "";
    const equippedAccessory = isValidAccessoryId(rawEquipped) ? rawEquipped : "";

    const rawUnlocked = data.unlocked_accessories ?? data.owned_accessories ?? [];
    const accessories = normalizeAccessoriesList(data.accessories, rawUnlocked, equippedAccessory);
    const unlockedAccessories = accessories.filter((a) => a.unlocked).map((a) => a.id);

    const recentSource = data.recent ?? data.recent_top10 ?? data.recent_games ?? data.records ?? [];
    const recent = Array.isArray(recentSource)
      ? recentSource.slice(0, 10).map((r) => ({
          score: Math.max(0, Math.floor(toNum(r?.score, 0))),
          max_tier: clamp(Math.floor(toNum(r?.max_tier ?? r?.best_tier, 1)), 1, 10),
          merge_count: Math.max(0, Math.floor(toNum(r?.merge_count, 0))),
          max_combo: Math.max(0, Math.floor(toNum(r?.max_combo, 0))),
          duration_sec: Math.max(0, Math.floor(toNum(r?.duration_sec, 0))),
          created_at: r?.created_at ?? r?.played_at ?? r?.finished_at ?? "",
          pending: Boolean(r?.pending),
        }))
      : [];

    const profile = data.profile ?? data.lulu ?? data.state?.profile ?? null;

    return {
      best_score: bestScore,
      best_tier: bestTier,
      total_games: totalGames,
      total_merges: totalMerges,
      coins,
      daily_intimacy_gained: dailyIntimacyGained,
      daily_intimacy_cap: dailyIntimacyCap,
      equipped_accessory: equippedAccessory,
      unlocked_accessories: unlockedAccessories,
      accessories,
      recent,
      profile,
    };
  }

  function normalizeFinishPayload(raw) {
    const res = raw && typeof raw === "object" ? raw : {};
    const nestedState = res.state && typeof res.state === "object" ? res.state : null;
    return {
      coins_earned: Math.max(0, Math.floor(toNum(res.coins_earned ?? res.coins_awarded ?? res.reward_coins, 0))),
      intimacy_earned: Math.max(0, Math.floor(toNum(res.intimacy_earned ?? res.intimacy_awarded ?? res.reward_intimacy, 0))),
      is_new_best: Boolean(res.is_new_best ?? res.new_record ?? false),
      daily_intimacy_gained: res.daily_intimacy_gained ?? res.today_intimacy ?? nestedState?.daily_intimacy_gained ?? null,
      coins: res.coins ?? res.orange_coins ?? nestedState?.coins ?? null,
      best_score: res.best_score ?? nestedState?.best_score ?? null,
      best_tier: res.best_tier ?? res.max_tier ?? nestedState?.best_tier ?? nestedState?.max_tier ?? null,
      profile: res.profile ?? res.lulu ?? nestedState?.profile ?? null,
      state: nestedState,
    };
  }

  function applyNormalizedState(norm, opts = {}) {
    const { persistCache = true, applyAcc = true } = opts;
    state.bestScore = norm.best_score;
    state.bestTier = norm.best_tier;
    state.totalGames = norm.total_games;
    state.totalMerges = norm.total_merges;
    state.coins = norm.coins;
    state.dailyIntimacyGained = norm.daily_intimacy_gained;
    state.dailyIntimacyCap = norm.daily_intimacy_cap;
    state.equippedAccessory = norm.equipped_accessory;
    state.unlockedAccessories = norm.unlocked_accessories.slice();
    state.accessoriesCatalog = norm.accessories;
    state.recent = norm.recent;

    if (persistCache) {
      writeFruitCache({
        best_score: state.bestScore,
        best_tier: state.bestTier,
        total_games: state.totalGames,
        total_merges: state.totalMerges,
        coins: state.coins,
        daily_intimacy_gained: state.dailyIntimacyGained,
        daily_intimacy_cap: state.dailyIntimacyCap,
        equipped_accessory: state.equippedAccessory,
        unlocked_accessories: state.unlockedAccessories,
        recent: state.recent,
      });
    }

    if (applyAcc) {
      FruitGameAccessory.apply(state.equippedAccessory);
    }

    syncHudUI();
    FruitGameAccessory.renderShop();
    renderRecentTable();
  }

  function loadStateFromCache() {
    const cache = readFruitCache();
    const norm = normalizeStatePayload(cache);
    applyNormalizedState(norm, { persistCache: false, applyAcc: true });
    state.pendingCount = readPendingQueue().length;
    syncHudUI();
  }

  // ==================== 柔和 Web Audio 合成音效 ====================

  function isSfxEnabled() {
    return !state.muted && global.CapybaraArcadeAudio?.isSfxEnabled?.() !== false;
  }

  function syncAudioGain() {
    if (view.audioMaster) view.audioMaster.gain.value = isSfxEnabled() ? 0.88 : 0;
  }

  function unlockAudio() {
    global.CapybaraArcadeAudio?.unlock?.();
    getAudioContext();
  }

  function getAudioContext() {
    try {
      const AudioCtx = global.AudioContext || global.webkitAudioContext;
      if (!AudioCtx) return null;
      if (!view.audioCtx || view.audioCtx.state === "closed") {
        view.audioCtx = new AudioCtx();
        view.audioMaster = view.audioCtx.createGain();
        syncAudioGain();
        const compressor = view.audioCtx.createDynamicsCompressor();
        compressor.threshold.value = -10;
        compressor.knee.value = 12;
        compressor.ratio.value = 12;
        compressor.attack.value = 0.003;
        compressor.release.value = 0.09;
        view.audioMaster.connect(compressor);
        const peakGuard = view.audioCtx.createWaveShaper();
        peakGuard.curve = Float32Array.from({ length: 257 }, (_, i) =>
          0.72 * Math.tanh((i / 128 - 1) / 0.72)
        );
        compressor.connect(peakGuard);
        peakGuard.connect(view.audioCtx.destination);
      }
      if (view.audioCtx.state === "suspended" || view.audioCtx.state === "interrupted") {
        view.audioCtx.resume().catch(() => {});
      }
      return view.audioCtx;
    } catch {
      return null;
    }
  }

  function playTone(freq, duration, opts = {}) {
    if (!isSfxEnabled()) return;
    const ctx = getAudioContext();
    if (!ctx) return;
    try {
      const { type = "sine", gainPeak = 0.32, endFreq = freq, delay = 0 } = opts;
      const t0 = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t0);
      if (endFreq !== freq) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), t0 + duration);
      }
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.exponentialRampToValueAtTime(gainPeak, t0 + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
      osc.connect(gain);
      gain.connect(view.audioMaster);
      osc.start(t0);
      osc.stop(t0 + duration + 0.02);
    } catch {
      // 音频受限时静默兜底
    }
  }

  function playDropSfx() {
    playTone(310, 0.11, { type: "sine", gainPeak: 0.30, endFreq: 175 });
  }

  function playMergeSfx(tier, combo) {
    const scale = [392.0, 440.0, 493.88, 523.25, 587.33, 659.25, 783.99, 880.0, 987.77, 1046.5];
    const baseFreq = scale[clamp(tier - 1, 0, scale.length - 1)] || 523.25;
    const comboLift = 1 + Math.min(combo - 1, 5) * 0.04;
    playTone(baseFreq * comboLift, 0.18, { type: "triangle", gainPeak: 0.36 });
    playTone(baseFreq * comboLift * 1.25, 0.22, { type: "sine", gainPeak: 0.28, delay: 0.04 });
    if (tier >= 10) {
      [523.25, 659.25, 783.99, 1046.5].forEach((f, idx) => {
        playTone(f, 0.42, { type: "sine", gainPeak: 0.30, delay: idx * 0.07 });
      });
    }
  }

  function playGameOverSfx() {
    [440, 392, 329.63].forEach((f, idx) => {
      playTone(f, 0.28, { type: "sine", gainPeak: 0.28, delay: idx * 0.11 });
    });
  }

  // ==================== 物理引擎（固定步长 + Baumgarte + 合成 + 连击） ====================

  function spawnParticles(x, y, color, count, opts = {}) {
    const { golden = false } = opts;
    const actualCount = state.reducedMotion ? Math.max(2, Math.floor(count * 0.35)) : count;
    for (let i = 0; i < actualCount; i += 1) {
      const angle = (Math.PI * 2 * i) / actualCount + (Math.random() - 0.5) * 0.5;
      const speed = (golden ? 110 : 65) + Math.random() * (golden ? 170 : 120);
      const p = {
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - (golden ? 55 : 25),
        r: (golden ? 3.2 : 2.2) + Math.random() * (golden ? 3.5 : 2.8),
        color: golden ? (i % 2 === 0 ? "#FFD84D" : "#FFF6B8") : color,
        life: 0,
        maxLife: (golden ? 0.85 : 0.48) + Math.random() * 0.28,
        star: golden && i % 3 === 0,
      };
      if (world.particles.length >= cfg.maxParticles) {
        world.particles.shift();
      }
      world.particles.push(p);
    }
  }

  function spawnFloatText(x, y, text, color, scale = 1) {
    world.floats.push({
      x: clamp(x, 56, cfg.worldWidth - 56),
      y: clamp(y, 44, cfg.worldHeight - 40),
      text,
      color,
      scale,
      life: 0,
      maxLife: 1.05,
    });
    if (world.floats.length > 24) {
      world.floats.shift();
    }
  }

  function createFruitBody(tier, x, y, vx = 0, vy = 0, opts = {}) {
    const def = getTierDef(tier);
    const r = def.r;
    const cx = clamp(x, r + 1, cfg.worldWidth - r - 1);
    const cy = clamp(y, r + 1, cfg.worldHeight - r - 1);
    const mass = r * r;
    return {
      id: world.nextBodyId++,
      tier: def.tier,
      r,
      x: cx,
      y: cy,
      vx: clamp(vx, -cfg.maxSpeed, cfg.maxSpeed),
      vy: clamp(vy, -cfg.maxSpeed, cfg.maxSpeed),
      angle: opts.angle || 0,
      omega: opts.omega || 0,
      invMass: 1 / mass,
      age: 0,
      settled: Boolean(opts.settled),
      spawnGrace: opts.spawnGrace != null ? Math.max(0, Number(opts.spawnGrace) || 0) : 0,
      scalePop: opts.scalePop != null ? opts.scalePop : 1,
      merged: false,
      overLine: false,
    };
  }

  function resolveWalls(body) {
    const W = cfg.worldWidth;
    const H = cfg.worldHeight;
    const r = body.r;
    const e = cfg.restitution;

    if (body.x - r < 0) {
      body.x = r;
      if (body.vx < 0) {
        body.vx = Math.abs(body.vx) < 22 ? 0 : -body.vx * e;
      }
      body.settled = true;
    } else if (body.x + r > W) {
      body.x = W - r;
      if (body.vx > 0) {
        body.vx = Math.abs(body.vx) < 22 ? 0 : -body.vx * e;
      }
      body.settled = true;
    }

    if (body.y + r > H) {
      body.y = H - r;
      if (body.vy > 0) {
        body.vy = Math.abs(body.vy) < 26 ? 0 : -body.vy * e;
      }
      // 底墙摩擦与滚动阻尼
      body.vx *= 1 - cfg.friction;
      if (Math.abs(body.vx) < 1.5) body.vx = 0;
      body.omega = body.vx / Math.max(12, r);
      body.settled = true;
    }
  }

  function resolvePairCollision(a, b) {
    let dx = b.x - a.x;
    let dy = b.y - a.y;
    let distSq = dx * dx + dy * dy;
    const minDist = a.r + b.r;
    if (distSq >= minDist * minDist) return false;

    let dist = Math.sqrt(distSq);
    let nx = 1;
    let ny = 0;
    if (dist > 1e-5) {
      nx = dx / dist;
      ny = dy / dist;
    } else {
      dist = 0;
      nx = (a.id % 2 === 0 ? 1 : -1) * 0.7071;
      ny = -0.7071;
    }

    const penetration = minDist - dist;
    const invMassSum = a.invMass + b.invMass;
    if (invMassSum <= 0) return true;

    // Baumgarte 位置修正 + 深穿透保护
    if (penetration > cfg.baumgarteSlop) {
      const pct = penetration > minDist * 0.25 ? 0.85 : cfg.baumgartePercent;
      const corr = ((penetration - cfg.baumgarteSlop) / invMassSum) * pct;
      a.x -= nx * corr * a.invMass;
      a.y -= ny * corr * a.invMass;
      b.x += nx * corr * b.invMass;
      b.y += ny * corr * b.invMass;
    }

    // 相对速度与法向冲量
    const rvx = b.vx - a.vx;
    const rvy = b.vy - a.vy;
    const velAlongNormal = rvx * nx + rvy * ny;

    if (velAlongNormal < 0) {
      const e = Math.abs(velAlongNormal) < 28 ? 0 : cfg.restitution;
      const j = (-(1 + e) * velAlongNormal) / invMassSum;
      const impX = j * nx;
      const impY = j * ny;

      a.vx -= impX * a.invMass;
      a.vy -= impY * a.invMass;
      b.vx += impX * b.invMass;
      b.vy += impY * b.invMass;

      // 切向摩擦冲量
      let tx = rvx - velAlongNormal * nx;
      let ty = rvy - velAlongNormal * ny;
      const tLen = Math.hypot(tx, ty);
      if (tLen > 1e-5) {
        tx /= tLen;
        ty /= tLen;
        let jt = -(rvx * tx + rvy * ty) / invMassSum;
        const maxJt = j * cfg.friction;
        jt = clamp(jt, -maxJt, maxJt);
        a.vx -= jt * tx * a.invMass;
        a.vy -= jt * ty * a.invMass;
        b.vx += jt * tx * b.invMass;
        b.vy += jt * ty * b.invMass;
        a.omega -= (jt * a.invMass) / Math.max(12, a.r) * 0.45;
        b.omega += (jt * b.invMass) / Math.max(12, b.r) * 0.45;
      }
    }

    a.settled = true;
    b.settled = true;
    return true;
  }

  function processSameTierMerges(nowMs) {
    const bodies = world.bodies;
    const pairs = [];

    for (let i = 0; i < bodies.length; i += 1) {
      const a = bodies[i];
      if (a.merged) continue;
      for (let j = i + 1; j < bodies.length; j += 1) {
        const b = bodies[j];
        if (b.merged || a.tier !== b.tier) continue;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const touchDist = a.r + b.r + 1.8;
        if (dx * dx + dy * dy <= touchDist * touchDist) {
          pairs.push([a, b]);
          a.merged = true;
          b.merged = true;
          break;
        }
      }
    }

    if (!pairs.length) return false;

    const spawned = [];
    for (const [a, b] of pairs) {
      const mx = (a.x + b.x) * 0.5;
      const my = (a.y + b.y) * 0.5;

      // 连击判定（1.2s 内连续合成）
      if (state.lastMergeAtMs > 0 && nowMs - state.lastMergeAtMs <= cfg.comboWindowMs) {
        state.combo += 1;
      } else {
        state.combo = 1;
      }
      state.lastMergeAtMs = nowMs;
      if (state.combo > state.maxCombo) {
        state.maxCombo = state.combo;
      }
      state.mergeCount += 1;

      if (a.tier >= FRUIT_TIERS.length) {
        // 两个 10 级「水豚金橘之神」碰触：额外高分爆发并安全消除，不越界
        const bonus = 800;
        state.score += bonus;
        state.maxTier = 10;
        state.reachedTiers[10] = true;
        spawnParticles(mx, my, "#FFD342", 42, { golden: true });
        spawnFloatText(mx, my - 12, `🌟 双神共鸣 +${bonus}`, "#FFD23F", 1.25);
        playMergeSfx(10, state.combo);
      } else {
        const nextTier = a.tier + 1;
        const nextDef = getTierDef(nextTier);
        const avgVx = (a.vx + b.vx) * 0.5;
        const avgVy = Math.min((a.vy + b.vy) * 0.5, -38);
        const child = createFruitBody(nextTier, mx, my, avgVx, avgVy, {
          settled: true,
          spawnGrace: 0.15,
          scalePop: 0.76,
          angle: (a.angle + b.angle) * 0.5,
        });
        spawned.push(child);

        state.score += nextDef.score;
        if (nextTier > state.maxTier) state.maxTier = nextTier;
        state.reachedTiers[nextTier] = true;

        if (nextTier === 10) {
          spawnParticles(child.x, child.y, nextDef.c2, 48, { golden: true });
          spawnFloatText(child.x, child.y - 18, `👑 水豚金橘之神 +${nextDef.score}`, "#FFD23F", 1.25);
        } else {
          spawnParticles(child.x, child.y, nextDef.c2, 10 + nextTier * 2, { golden: nextTier >= 9 });
          spawnFloatText(child.x, child.y - 10, `+${nextDef.score}`, nextDef.c3, 1);
        }
        playMergeSfx(nextTier, state.combo);
      }

      if (state.combo >= 3) {
        spawnFloatText(mx, my - 36, `连击 x${state.combo}`, "#FF6B24", 1.18);
      }
    }

    world.bodies = bodies.filter((b) => !b.merged).concat(spawned);
    syncHudUI();
    renderTierStrip();
    return true;
  }

  function stepPhysics(dt, nowMs = Date.now()) {
    world.timeSec += dt;

    // 更新粒子与飘字（即使 gameover 后也可优雅消散）
    for (let i = world.particles.length - 1; i >= 0; i -= 1) {
      const p = world.particles[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        world.particles.splice(i, 1);
        continue;
      }
      p.vy += 320 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.985;
    }

    for (let i = world.floats.length - 1; i >= 0; i -= 1) {
      const f = world.floats[i];
      f.life += dt;
      if (f.life >= f.maxLife) {
        world.floats.splice(i, 1);
        continue;
      }
      f.y -= 42 * dt;
    }

    if (state.phase === "gameover" || state.phase === "settle" || state.phase === "idle") {
      return;
    }

    // 投放冷却倒计时
    if (state.dropCooldown > 0) {
      state.dropCooldown = Math.max(0, state.dropCooldown - dt);
      if (state.dropCooldown === 0 && state.phase === "dropping") {
        state.phase = state.overflowTimer > 0 ? "overflow-warning" : "aiming";
      }
    }

    // 连击超时归零显示
    if (state.combo > 0 && state.lastMergeAtMs > 0 && nowMs - state.lastMergeAtMs > cfg.comboWindowMs) {
      state.combo = 0;
    }

    // 半隐式欧拉积分
    const bodies = world.bodies;
    for (let i = 0; i < bodies.length; i += 1) {
      const b = bodies[i];
      b.age += dt;
      if (b.spawnGrace > 0) {
        b.spawnGrace = Math.max(0, b.spawnGrace - dt);
      }
      if (b.age >= 0.75) b.settled = true;
      if (b.scalePop < 1) {
        b.scalePop = Math.min(1, b.scalePop + dt * 3.6);
      }

      b.vy += cfg.gravity * dt;
      b.vx *= 0.999;
      b.vy *= 0.999;

      const speed = Math.hypot(b.vx, b.vy);
      if (speed > cfg.maxSpeed) {
        const ratio = cfg.maxSpeed / speed;
        b.vx *= ratio;
        b.vy *= ratio;
      }

      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.angle += b.omega * dt;
      b.omega *= 0.992;
    }

    // 多次迭代求解圆-圆碰撞与墙体约束
    for (let iter = 0; iter < cfg.solverIterations; iter += 1) {
      for (let i = 0; i < bodies.length; i += 1) {
        for (let j = i + 1; j < bodies.length; j += 1) {
          resolvePairCollision(bodies[i], bodies[j]);
        }
      }
      for (let i = 0; i < bodies.length; i += 1) {
        resolveWalls(bodies[i]);
      }
    }

    // 物理求解后做同级合成判定
    processSameTierMerges(nowMs);

    // 警戒线溢出检测（y=88，已落稳且已过合成宽限期的球体顶点越线累计 2s）
    let anyOverLine = false;
    for (let i = 0; i < world.bodies.length; i += 1) {
      const b = world.bodies[i];
      const over = b.settled && !(b.spawnGrace > 0) && b.y - b.r < cfg.dangerLineY;
      b.overLine = over;
      if (over) anyOverLine = true;
    }

    if (anyOverLine) {
      state.overflowTimer += dt;
      if (state.phase !== "gameover" && state.phase !== "settle") {
        state.phase = "overflow-warning";
      }
      if (state.overflowTimer >= cfg.overflowLimitSec) {
        state.overflowTimer = cfg.overflowLimitSec;
        triggerGameOver();
      }
    } else {
      state.overflowTimer = 0;
      if (state.phase === "overflow-warning") {
        state.phase = state.dropCooldown > 0 ? "dropping" : "aiming";
      }
    }
  }

  function predictLandingY(dropX, r) {
    let bestY = cfg.worldHeight - r;
    for (let i = 0; i < world.bodies.length; i += 1) {
      const b = world.bodies[i];
      const dx = dropX - b.x;
      const sumR = r + b.r;
      if (Math.abs(dx) < sumR) {
        const dy = Math.sqrt(Math.max(0, sumR * sumR - dx * dx));
        const contactY = b.y - dy;
        if (contactY < bestY && contactY >= cfg.dropY) {
          bestY = contactY;
        }
      }
    }
    return bestY;
  }

  function dropCurrentFruit() {
    if (state.paused || state.phase === "gameover" || state.phase === "settle" || state.phase === "idle") {
      return false;
    }
    if (state.dropCooldown > 0) return false;

    const def = getTierDef(state.currentTier);
    const x = clamp(state.aimX, def.r + 2, cfg.worldWidth - def.r - 2);
    const body = createFruitBody(def.tier, x, cfg.dropY, 0, 20, { settled: false, scalePop: 0.92 });
    world.bodies.push(body);

    state.reachedTiers[def.tier] = true;
    if (def.tier > state.maxTier) state.maxTier = def.tier;

    state.currentTier = state.nextTier;
    state.nextTier = pickDropTier();
    state.dropCooldown = cfg.dropCooldownSec;
    if (state.overflowTimer <= 0) {
      state.phase = "dropping";
    }

    playDropSfx();
    FruitGameRender.drawNextPreview();
    syncHudUI();
    renderTierStrip();
    return true;
  }

  function triggerGameOver() {
    if (state.phase === "gameover" || state.phase === "settle") return;
    state.phase = "gameover";
    playGameOverSfx();
    syncHudUI();
    settleCurrentGame();
  }

  // ==================== 结算、API 联调与离线待补记 ====================

  async function postFinishToServer(payload) {
    if (typeof global.apiJson !== "function") {
      throw new Error("apiJson unavailable");
    }
    return global.apiJson("/api/game/fruit/finish", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
  }

  function applyLinkedProfileUpdate(profile) {
    if (!profile || typeof profile !== "object") return;
    if (typeof global.renderSecretProfile === "function") {
      try {
        global.renderSecretProfile(profile);
      } catch {
        // 静默防御
      }
    }
    if (typeof global.syncLuluProfile === "function") {
      try {
        global.syncLuluProfile(profile, { markInteracted: true, applyVisual: true });
      } catch {
        // 静默防御
      }
    }
  }

  async function settleCurrentGame() {
    if (state.settling) return;
    state.settling = true;
    state.phase = "settle";

    const durationSec = Math.max(1, Math.round((Date.now() - (state.startedAtMs || Date.now())) / 1000));
    const payload = {
      game_id: state.gameId || generateGameId(),
      score: Math.max(0, Math.floor(state.score)),
      max_tier: clamp(Math.floor(state.maxTier), 1, 10),
      merge_count: Math.max(0, Math.floor(state.mergeCount)),
      max_combo: Math.max(0, Math.floor(state.maxCombo)),
      duration_sec: durationSec,
    };

    const prevBest = state.bestScore;
    let isNewBest = payload.score > prevBest;
    let coinsEarned = 0;
    let intimacyEarned = 0;
    let offlineSaved = false;

    try {
      const rawRes = await postFinishToServer(payload);
      const norm = normalizeFinishPayload(rawRes);
      state.offline = false;
      coinsEarned = norm.coins_earned;
      intimacyEarned = norm.intimacy_earned;
      if (norm.is_new_best) isNewBest = true;

      if (norm.state) {
        applyNormalizedState(normalizeStatePayload(norm.state), { persistCache: true, applyAcc: true });
      } else {
        const nextCoins = norm.coins != null ? Math.max(0, Math.floor(toNum(norm.coins, state.coins))) : state.coins + coinsEarned;
        const nextBest = norm.best_score != null ? Math.max(state.bestScore, Math.floor(toNum(norm.best_score, 0))) : Math.max(state.bestScore, payload.score);
        const nextBestTier = norm.best_tier != null ? Math.max(state.bestTier, Math.floor(toNum(norm.best_tier, 1))) : Math.max(state.bestTier, payload.max_tier);
        const nextDaily = norm.daily_intimacy_gained != null
          ? Math.max(0, Math.floor(toNum(norm.daily_intimacy_gained, state.dailyIntimacyGained)))
          : state.dailyIntimacyGained + intimacyEarned;

        const updatedRecent = [
          { ...payload, created_at: new Date().toISOString(), pending: false },
          ...state.recent,
        ].slice(0, 10);

        state.bestScore = nextBest;
        state.bestTier = nextBestTier;
        state.totalGames += 1;
        state.totalMerges += payload.merge_count;
        state.coins = nextCoins;
        state.dailyIntimacyGained = nextDaily;
        state.recent = updatedRecent;

        writeFruitCache({
          best_score: state.bestScore,
          best_tier: state.bestTier,
          total_games: state.totalGames,
          total_merges: state.totalMerges,
          coins: state.coins,
          daily_intimacy_gained: state.dailyIntimacyGained,
          equipped_accessory: state.equippedAccessory,
          unlocked_accessories: state.unlockedAccessories,
          recent: state.recent,
        });
        syncHudUI();
        FruitGameAccessory.renderShop();
        renderRecentTable();
      }

      if (norm.profile) {
        applyLinkedProfileUpdate(norm.profile);
      }

      if (typeof global.loadBadges === "function") {
        global.loadBadges();
      }
    } catch {
      // 离线降级：成绩写入待补记队列并更新本地缓存
      offlineSaved = true;
      state.offline = true;
      enqueuePendingGame(payload);

      state.bestScore = Math.max(state.bestScore, payload.score);
      state.bestTier = Math.max(state.bestTier, payload.max_tier);
      state.totalGames += 1;
      state.totalMerges += payload.merge_count;
      state.recent = [
        { ...payload, created_at: new Date().toISOString(), pending: true },
        ...state.recent,
      ].slice(0, 10);

      writeFruitCache({
        best_score: state.bestScore,
        best_tier: state.bestTier,
        total_games: state.totalGames,
        total_merges: state.totalMerges,
        coins: state.coins,
        daily_intimacy_gained: state.dailyIntimacyGained,
        equipped_accessory: state.equippedAccessory,
        unlocked_accessories: state.unlockedAccessories,
        recent: state.recent,
      });

      syncHudUI();
      FruitGameAccessory.renderShop();
      renderRecentTable();
      notifyToast("成绩已暂存本地，连接新版后端后自动补记");

      if (typeof global.loadBadges === "function") {
        global.loadBadges();
      }
    } finally {
      state.settling = false;
      openSettleModal({
        ...payload,
        isNewBest,
        coinsEarned,
        intimacyEarned,
        offlineSaved,
      });
    }
  }

  async function replayPendingGames() {
    if (state.replayingPending) return 0;
    const queue = readPendingQueue();
    if (!queue.length) {
      state.pendingCount = 0;
      return 0;
    }

    state.replayingPending = true;
    let syncedCount = 0;
    let latestProfile = null;
    const remaining = [];

    try {
      for (let i = 0; i < queue.length; i += 1) {
        const item = queue[i];
        const body = {
          game_id: item.game_id,
          score: item.score,
          max_tier: item.max_tier,
          merge_count: item.merge_count,
          max_combo: item.max_combo,
          duration_sec: item.duration_sec,
        };
        try {
          const rawRes = await postFinishToServer(body);
          const norm = normalizeFinishPayload(rawRes);
          if (norm.profile) latestProfile = norm.profile;
          syncedCount += 1;
        } catch (err) {
          const msg = String(err && err.message ? err.message : "");
          // 若后端提示重复幂等（409），视为已补记并跳过；否则保留队列等待下次联网
          if (msg.includes("409") || msg.includes("duplicate")) {
            syncedCount += 1;
          } else {
            remaining.push(...queue.slice(i));
            break;
          }
        }
      }

      writePendingQueue(remaining);

      if (syncedCount > 0) {
        if (latestProfile) applyLinkedProfileUpdate(latestProfile);
        notifyToast(`已自动补记 ${syncedCount} 局离线成绩 🍊`);
        if (typeof global.loadBadges === "function") {
          global.loadBadges();
        }
      }
    } finally {
      state.replayingPending = false;
    }
    return syncedCount;
  }

  let serverStateInFlight = null;
  let serverStateReqSeq = 0;

  function fetchServerState(opts = {}) {
    const { replayPending = true } = opts;
    if (serverStateInFlight) {
      return serverStateInFlight;
    }

    const reqId = ++serverStateReqSeq;
    const task = (async () => {
      if (typeof global.apiJson !== "function") {
        state.offline = true;
        loadStateFromCache();
        return false;
      }
      try {
        const raw = await global.apiJson("/api/game/fruit/state");
        if (reqId !== serverStateReqSeq) return false;
        state.offline = false;
        const norm = normalizeStatePayload(raw);
        applyNormalizedState(norm, { persistCache: true, applyAcc: true });
        if (norm.profile) {
          applyLinkedProfileUpdate(norm.profile);
        }

        if (replayPending && readPendingQueue().length > 0) {
          const synced = await replayPendingGames();
          if (synced > 0 && reqId === serverStateReqSeq) {
            const refreshed = await global.apiJson("/api/game/fruit/state").catch(() => null);
            if (refreshed && reqId === serverStateReqSeq) {
              const refreshedNorm = normalizeStatePayload(refreshed);
              applyNormalizedState(refreshedNorm, { persistCache: true, applyAcc: true });
            }
          }
        }
        return true;
      } catch {
        if (reqId === serverStateReqSeq) {
          state.offline = true;
          loadStateFromCache();
        }
        return false;
      } finally {
        if (serverStateInFlight === task) {
          serverStateInFlight = null;
        }
      }
    })();

    serverStateInFlight = task;
    return task;
  }

  // ==================== 主题读取与 Canvas 2D 渲染 ====================

  function readThemeTokens() {
    if (typeof document === "undefined" || !document.body || typeof global.getComputedStyle !== "function") {
      return view.theme;
    }
    const name = document.body.getAttribute("data-theme") || "onsen";
    const cs = global.getComputedStyle(document.body);
    const pick = (v, fb) => {
      const val = cs.getPropertyValue(v);
      return val && val.trim() ? val.trim() : fb;
    };
    view.theme = {
      name,
      accent: pick("--accent", "#E87A35"),
      accentDeep: pick("--accent-deep", "#C95B1C"),
      surfaceStrong: pick("--surface-strong", "rgba(255, 252, 247, 0.96)"),
      border: pick("--border", "#E7C9A5"),
      text: pick("--text", "#462A19"),
    };
    return view.theme;
  }

  function drawFruit(ctx, x, y, r, tier, opts = {}) {
    const def = getTierDef(tier);
    const { angle = 0, scale = 1, alpha = 1, overLine = false, nightMode = false } = opts;
    const drawR = r * scale;
    if (drawR <= 0.5) return;

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(x, y);
    ctx.rotate(angle);

    // 10 级神圣金光环
    if (def.divineAura) {
      const aura = ctx.createRadialGradient(0, 0, drawR * 0.72, 0, 0, drawR * 1.18);
      aura.addColorStop(0, "rgba(255, 224, 102, 0.48)");
      aura.addColorStop(1, "rgba(255, 210, 64, 0)");
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(0, 0, drawR * 1.18, 0, Math.PI * 2);
      ctx.fill();
    }

    // 深夜汤池模式柔和发光
    if (nightMode) {
      ctx.shadowColor = "rgba(255, 198, 120, 0.36)";
      ctx.shadowBlur = Math.min(18, drawR * 0.32);
    }

    // 果肉径向渐变主体
    const grad = ctx.createRadialGradient(-drawR * 0.28, -drawR * 0.32, drawR * 0.1, 0, 0, drawR);
    grad.addColorStop(0, def.c1);
    grad.addColorStop(0.55, def.c2);
    grad.addColorStop(1, def.c3);

    ctx.beginPath();
    ctx.arc(0, 0, drawR, 0, Math.PI * 2);
    ctx.fillStyle = grad;
    ctx.fill();

    ctx.shadowBlur = 0;

    // 外轮廓线
    ctx.lineWidth = Math.max(1.4, drawR * 0.045);
    ctx.strokeStyle = def.stroke;
    ctx.stroke();

    // 深夜模式柔和内发光高光环
    if (nightMode) {
      ctx.beginPath();
      ctx.arc(0, 0, Math.max(1, drawR - 2.2), 0, Math.PI * 2);
      ctx.strokeStyle = "rgba(255, 245, 214, 0.28)";
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    // 左上角圆润高光弧
    ctx.beginPath();
    ctx.arc(0, 0, drawR * 0.78, Math.PI * 1.12, Math.PI * 1.48);
    ctx.strokeStyle = "rgba(255, 255, 255, 0.56)";
    ctx.lineWidth = Math.max(2, drawR * 0.11);
    ctx.lineCap = "round";
    ctx.stroke();

    // 柑橘果皮微孔点缀
    if (drawR >= 24) {
      ctx.fillStyle = "rgba(130, 52, 8, 0.18)";
      ctx.beginPath();
      ctx.arc(drawR * 0.36, drawR * 0.24, Math.max(1.2, drawR * 0.032), 0, Math.PI * 2);
      ctx.arc(drawR * 0.46, drawR * 0.08, Math.max(1.0, drawR * 0.026), 0, Math.PI * 2);
      ctx.arc(drawR * 0.24, drawR * 0.42, Math.max(1.1, drawR * 0.028), 0, Math.PI * 2);
      ctx.fill();
    }

    // 顶部小叶枝
    const stemTop = -drawR * 0.96;
    ctx.beginPath();
    ctx.moveTo(0, -drawR * 0.78);
    ctx.quadraticCurveTo(drawR * 0.04, stemTop - drawR * 0.14, drawR * 0.1, stemTop - drawR * 0.18);
    ctx.strokeStyle = "#6B421D";
    ctx.lineWidth = Math.max(1.6, drawR * 0.065);
    ctx.lineCap = "round";
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(drawR * 0.04, stemTop - drawR * 0.05);
    ctx.quadraticCurveTo(drawR * 0.34, stemTop - drawR * 0.26, drawR * 0.38, stemTop + drawR * 0.04);
    ctx.quadraticCurveTo(drawR * 0.2, stemTop + drawR * 0.1, drawR * 0.04, stemTop - drawR * 0.05);
    ctx.fillStyle = def.leaf;
    ctx.fill();

    // 7 级及以上叠加水豚小耳朵与治愈表情细节
    if (def.capyFace) {
      // 两只圆圆的水豚小耳朵（收在果径轮廓边缘，视觉辨识度高）
      const earR = drawR * 0.15;
      const earY = -drawR * 0.62;
      const earX = drawR * 0.46;
      [-1, 1].forEach((dir) => {
        ctx.beginPath();
        ctx.arc(dir * earX, earY, earR, 0, Math.PI * 2);
        ctx.fillStyle = "#B67339";
        ctx.fill();
        ctx.lineWidth = Math.max(1.2, drawR * 0.025);
        ctx.strokeStyle = "#7D481D";
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(dir * earX, earY + earR * 0.08, earR * 0.5, 0, Math.PI * 2);
        ctx.fillStyle = "#F5C29B";
        ctx.fill();
      });

      // 治愈松弛感半眯眼 / 弯弯笑眼
      const eyeY = -drawR * 0.06;
      const eyeX = drawR * 0.27;
      ctx.strokeStyle = "#4A2712";
      ctx.lineWidth = Math.max(2, drawR * 0.042);
      ctx.lineCap = "round";
      [-1, 1].forEach((dir) => {
        ctx.beginPath();
        if (def.tier >= 9) {
          ctx.arc(dir * eyeX, eyeY + drawR * 0.03, drawR * 0.085, Math.PI * 1.15, Math.PI * 1.85);
        } else {
          ctx.moveTo(dir * eyeX - drawR * 0.08, eyeY);
          ctx.quadraticCurveTo(dir * eyeX, eyeY - drawR * 0.045, dir * eyeX + drawR * 0.08, eyeY);
        }
        ctx.stroke();
      });

      // 腮红
      ctx.fillStyle = "rgba(255, 118, 128, 0.34)";
      ctx.beginPath();
      ctx.ellipse(-drawR * 0.42, drawR * 0.1, drawR * 0.11, drawR * 0.065, 0, 0, Math.PI * 2);
      ctx.ellipse(drawR * 0.42, drawR * 0.1, drawR * 0.11, drawR * 0.065, 0, 0, Math.PI * 2);
      ctx.fill();

      // 水豚淡定小鼻嘴（Y/w 形状）
      ctx.beginPath();
      ctx.ellipse(0, drawR * 0.08, drawR * 0.07, drawR * 0.045, 0, 0, Math.PI * 2);
      ctx.fillStyle = "#5B321A";
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(0, drawR * 0.12);
      ctx.lineTo(0, drawR * 0.18);
      ctx.moveTo(0, drawR * 0.18);
      ctx.quadraticCurveTo(-drawR * 0.08, drawR * 0.25, -drawR * 0.13, drawR * 0.2);
      ctx.moveTo(0, drawR * 0.18);
      ctx.quadraticCurveTo(drawR * 0.08, drawR * 0.25, drawR * 0.13, drawR * 0.2);
      ctx.strokeStyle = "#4A2712";
      ctx.lineWidth = Math.max(1.8, drawR * 0.032);
      ctx.stroke();

      // 9 级/10 级额头小金冠印记
      if (def.crownHint || def.divineAura) {
        const cw = drawR * 0.3;
        const cy = -drawR * 0.42;
        ctx.beginPath();
        ctx.moveTo(-cw, cy + drawR * 0.08);
        ctx.lineTo(-cw * 0.72, cy - drawR * 0.12);
        ctx.lineTo(-cw * 0.22, cy);
        ctx.lineTo(0, cy - drawR * 0.18);
        ctx.lineTo(cw * 0.22, cy);
        ctx.lineTo(cw * 0.72, cy - drawR * 0.12);
        ctx.lineTo(cw, cy + drawR * 0.08);
        ctx.closePath();
        ctx.fillStyle = "#FFF199";
        ctx.strokeStyle = "#A36200";
        ctx.lineWidth = 1.6;
        ctx.fill();
        ctx.stroke();
      }
    }

    // 越线脉冲红描边
    if (overLine) {
      const pulse = 0.55 + 0.45 * Math.sin(world.timeSec * 12);
      ctx.beginPath();
      ctx.arc(0, 0, drawR + 2.5, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(229, 62, 62, ${pulse.toFixed(2)})`;
      ctx.lineWidth = 3.5;
      ctx.stroke();
    }

    ctx.restore();
  }

  function drawScene() {
    if (!view.ctx || !view.canvas) return;
    const ctx = view.ctx;
    const W = cfg.worldWidth;
    const H = cfg.worldHeight;
    const theme = view.theme;
    const isNight = theme.name === "night";

    ctx.save();
    ctx.setTransform(view.scale * view.dpr, 0, 0, view.scale * view.dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);

    // 1. 温泉玻璃木桶背景
    if (isNight) {
      ctx.fillStyle = "rgba(45, 36, 59, 0.55)";
    } else if (theme.name === "sakura") {
      ctx.fillStyle = "rgba(255, 246, 250, 0.78)";
    } else if (theme.name === "milk") {
      ctx.fillStyle = "rgba(255, 251, 243, 0.84)";
    } else {
      ctx.fillStyle = "rgba(255, 249, 238, 0.80)";
    }
    ctx.fillRect(0, 0, W, H);

    // 温和的底部水波/蒸汽层次感
    const bottomGrad = ctx.createLinearGradient(0, H - 120, 0, H);
    bottomGrad.addColorStop(0, "rgba(255, 255, 255, 0)");
    bottomGrad.addColorStop(1, isNight ? "rgba(255, 156, 84, 0.12)" : "rgba(232, 122, 53, 0.10)");
    ctx.fillStyle = bottomGrad;
    ctx.fillRect(0, H - 120, W, 120);

    // 2. 警戒线 (y = 88)
    const isWarn = state.overflowTimer > 0;
    const warnPulse = isWarn ? 0.55 + 0.45 * Math.sin(world.timeSec * 12) : 0.42;
    ctx.save();
    ctx.beginPath();
    ctx.setLineDash([8, 6]);
    ctx.moveTo(8, cfg.dangerLineY);
    ctx.lineTo(W - 8, cfg.dangerLineY);
    ctx.strokeStyle = isWarn
      ? `rgba(229, 62, 62, ${warnPulse.toFixed(2)})`
      : isNight
      ? "rgba(255, 176, 114, 0.35)"
      : "rgba(201, 91, 28, 0.32)";
    ctx.lineWidth = isWarn ? 2.6 : 1.6;
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.font = "600 11px 'Microsoft YaHei', system-ui, sans-serif";
    ctx.fillStyle = isWarn ? "#E53E3E" : isNight ? "rgba(255, 224, 198, 0.58)" : "rgba(134, 96, 69, 0.65)";
    ctx.textAlign = "right";
    ctx.fillText(isWarn ? "⚠️ 即将溢出！" : "警戒线", W - 12, cfg.dangerLineY - 6);
    ctx.restore();

    // 3. 瞄准虚线 + 落点预判圆 + 待投放水果
    if (state.phase === "aiming" || state.phase === "overflow-warning") {
      const def = getTierDef(state.currentTier);
      const ax = clamp(state.aimX, def.r + 2, W - def.r - 2);
      const landY = predictLandingY(ax, def.r);

      // 瞄准虚线
      ctx.save();
      ctx.beginPath();
      ctx.setLineDash([5, 5]);
      ctx.moveTo(ax, cfg.dropY + def.r * 0.5);
      ctx.lineTo(ax, landY);
      ctx.strokeStyle = isNight ? "rgba(255, 186, 120, 0.42)" : "rgba(201, 91, 28, 0.34)";
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.setLineDash([]);

      // 落点预判圆
      ctx.beginPath();
      ctx.arc(ax, landY, def.r, 0, Math.PI * 2);
      ctx.strokeStyle = isNight ? "rgba(255, 186, 120, 0.45)" : "rgba(232, 122, 53, 0.36)";
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.fillStyle = isNight ? "rgba(255, 186, 120, 0.08)" : "rgba(232, 122, 53, 0.07)";
      ctx.fill();
      ctx.restore();

      if (state.dropCooldown <= 0) {
        drawFruit(ctx, ax, cfg.dropY, def.r, def.tier, {
          alpha: 0.96,
          nightMode: isNight,
        });
      }
    }

    // 4. 场内水果刚体
    for (let i = 0; i < world.bodies.length; i += 1) {
      const b = world.bodies[i];
      drawFruit(ctx, b.x, b.y, b.r, b.tier, {
        angle: b.angle,
        scale: b.scalePop,
        overLine: b.overLine,
        nightMode: isNight,
      });
    }

    // 5. 粒子爆发
    for (let i = 0; i < world.particles.length; i += 1) {
      const p = world.particles[i];
      const alpha = clamp(1 - p.life / p.maxLife, 0, 1);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      if (p.star) {
        ctx.translate(p.x, p.y);
        ctx.rotate(p.life * 6);
        ctx.fillRect(-p.r, -p.r * 0.35, p.r * 2, p.r * 0.7);
        ctx.fillRect(-p.r * 0.35, -p.r, p.r * 0.7, p.r * 2);
      } else {
        ctx.arc(p.x, p.y, p.r * (0.4 + 0.6 * alpha), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 6. 飘字提示（得分与连击 xN）
    for (let i = 0; i < world.floats.length; i += 1) {
      const f = world.floats[i];
      const prog = f.life / f.maxLife;
      const alpha = prog < 0.7 ? 1 : clamp((1 - prog) / 0.3, 0, 1);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = `800 ${Math.round(16 * f.scale)}px 'Microsoft YaHei', system-ui, sans-serif`;
      ctx.textAlign = "center";
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = isNight ? "rgba(28, 20, 38, 0.85)" : "rgba(255, 252, 247, 0.92)";
      ctx.strokeText(f.text, f.x, f.y);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, f.y);
      ctx.restore();
    }

    // 7. 2 秒溢出倒计时环
    if (state.overflowTimer > 0 && state.phase !== "gameover" && state.phase !== "settle") {
      const remain = Math.max(0, cfg.overflowLimitSec - state.overflowTimer);
      const frac = clamp(remain / cfg.overflowLimitSec, 0, 1);
      const cx = W * 0.5;
      const cy = cfg.dangerLineY + 34;
      const rr = 22;

      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, rr + 4, 0, Math.PI * 2);
      ctx.fillStyle = isNight ? "rgba(33, 24, 44, 0.82)" : "rgba(255, 250, 244, 0.88)";
      ctx.fill();

      ctx.beginPath();
      ctx.arc(cx, cy, rr, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * frac);
      ctx.strokeStyle = "#E53E3E";
      ctx.lineWidth = 4.5;
      ctx.lineCap = "round";
      ctx.stroke();

      ctx.font = "800 13px 'Microsoft YaHei', system-ui, sans-serif";
      ctx.fillStyle = "#E53E3E";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(`${remain.toFixed(1)}s`, cx, cy);
      ctx.restore();
    }

    ctx.restore();
  }

  function drawNextPreview() {
    const canvas = view.nextCanvas || getEl("fruitNextCanvas");
    if (!canvas) return;
    view.nextCanvas = canvas;
    const ctx = view.nextCtx || (canvas.getContext && canvas.getContext("2d"));
    if (!ctx) return;
    view.nextCtx = ctx;

    const dpr = Math.min(global.devicePixelRatio || 1, 2);
    const size = 76;
    if (canvas.width !== size * dpr || canvas.height !== size * dpr) {
      canvas.width = size * dpr;
      canvas.height = size * dpr;
    }

    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, size, size);

    const def = getTierDef(state.nextTier);
    const drawR = Math.min(26, Math.max(14, def.r * 0.65));
    drawFruit(ctx, size / 2, size / 2 + 4, drawR, def.tier, {
      nightMode: view.theme.name === "night",
    });
    ctx.restore();

    const nameEl = getEl("fruitNextName");
    if (nameEl) {
      nameEl.textContent = `Lv.${def.tier} ${def.name}`;
    }
  }

  function resizeCanvas() {
    const canvas = view.canvas;
    const wrap = view.wrapEl;
    if (!canvas || !wrap) return;

    const rect = wrap.getBoundingClientRect();
    if (!rect || rect.width <= 0) return;

    const targetW = Math.min(440, Math.max(240, rect.width));
    const targetH = targetW * (cfg.worldHeight / cfg.worldWidth);

    // >= 1px 抖动阈值防止 ResizeObserver 死循环
    if (Math.abs(targetW - view.cssWidth) < 1 && Math.abs(targetH - view.cssHeight) < 1 && canvas.width > 0) {
      return;
    }

    view.cssWidth = targetW;
    view.cssHeight = targetH;
    view.scale = targetW / cfg.worldWidth;
    view.dpr = Math.min(global.devicePixelRatio || 1, 2);

    canvas.style.width = `${Math.round(targetW)}px`;
    canvas.style.height = `${Math.round(targetH)}px`;
    canvas.width = Math.max(1, Math.round(targetW * view.dpr));
    canvas.height = Math.max(1, Math.round(targetH * view.dpr));

    drawScene();
  }

  // ==================== 主循环控制 ====================

  function isGamePageActive() {
    const sec = getEl("page-game");
    return Boolean(sec && sec.classList.contains("active"));
  }

  function shouldRunLoop() {
    if (!state.canvasSupported || state.paused) return false;
    if (typeof document !== "undefined" && document.hidden) return false;
    if (!isGamePageActive()) return false;
    return true;
  }

  function frameTick(ts) {
    world.rafId = null;
    if (!shouldRunLoop()) return;

    if (!world.lastFrameMs) {
      world.lastFrameMs = ts;
    }
    const rawDeltaSec = Math.min(0.1, Math.max(0, (ts - world.lastFrameMs) / 1000));
    world.lastFrameMs = ts;
    world.accumulator += rawDeltaSec;

    let steps = 0;
    const nowMs = Date.now();
    while (world.accumulator >= cfg.fixedDt && steps < cfg.maxSteps) {
      stepPhysics(cfg.fixedDt, nowMs);
      world.accumulator -= cfg.fixedDt;
      steps += 1;
    }
    if (steps >= cfg.maxSteps) {
      world.accumulator = 0;
    }

    drawScene();
    updateOverflowBanner();
    world.rafId = global.requestAnimationFrame(frameTick);
  }

  function startLoop() {
    if (world.rafId != null || !shouldRunLoop()) return;
    world.lastFrameMs = 0;
    world.rafId = global.requestAnimationFrame(frameTick);
  }

  function stopLoop() {
    if (world.rafId != null && typeof global.cancelAnimationFrame === "function") {
      global.cancelAnimationFrame(world.rafId);
    }
    world.rafId = null;
    world.lastFrameMs = 0;
  }

  // ==================== UI 渲染与联动 ====================

  function updateOverflowBanner() {
    const banner = getEl("fruitOverflowBanner");
    if (!banner) return;
    if (state.overflowTimer > 0 && state.phase === "overflow-warning") {
      const remain = Math.max(0, cfg.overflowLimitSec - state.overflowTimer);
      banner.style.display = "inline-flex";
      banner.textContent = `⚠️ 警戒线倒计时 ${remain.toFixed(1)}s`;
    } else {
      banner.style.display = "none";
    }
  }

  function syncHudUI() {
    const scoreEl = getEl("fruitScoreVal");
    const bestEl = getEl("fruitBestScoreVal");
    const comboEl = getEl("fruitMaxComboVal");
    const tierEl = getEl("fruitMaxTierVal");
    const coinsPill = getEl("fruitCoinsPill");
    const shopCoins = getEl("fruitShopCoins");
    const intimacyPill = getEl("fruitDailyIntimacyPill");
    const offlinePill = getEl("fruitOfflinePill");
    const muteBtn = getEl("fruitMuteBtn");
    const currentLabel = getEl("fruitCurrentLabel");
    const comboBadge = getEl("fruitComboBadge");

    if (scoreEl) scoreEl.textContent = String(state.score);
    if (bestEl) bestEl.textContent = String(Math.max(state.bestScore, state.score));
    if (comboEl) comboEl.textContent = state.maxCombo > 0 ? `${state.maxCombo} 连击` : "0";
    if (tierEl) {
      const td = getTierDef(state.maxTier);
      tierEl.textContent = `Lv.${td.tier} ${td.name}`;
    }
    if (coinsPill) coinsPill.textContent = `🪙 橘子币 ${state.coins}`;
    if (shopCoins) shopCoins.textContent = `余额 ${state.coins} 币`;
    if (intimacyPill) {
      intimacyPill.textContent = `💛 今日亲密度 +${state.dailyIntimacyGained} / ${state.dailyIntimacyCap}`;
    }
    if (offlinePill) {
      offlinePill.style.display = state.offline ? "inline-flex" : "none";
      offlinePill.textContent = state.pendingCount > 0
        ? `🌙 离线模式 · 待补记 ${state.pendingCount} 局`
        : "🌙 离线模式 · 本局成绩仅本地记录";
    }
    if (muteBtn) {
      muteBtn.textContent = state.muted ? "🔇 音效：关" : "🔊 音效：开";
      muteBtn.setAttribute("aria-pressed", state.muted ? "true" : "false");
    }
    if (currentLabel) {
      const curDef = getTierDef(state.currentTier);
      currentLabel.textContent = `当前手持：Lv.${curDef.tier} ${curDef.name}`;
    }
    if (comboBadge) {
      if (state.combo >= 2) {
        comboBadge.style.display = "inline-flex";
        comboBadge.textContent = `🔥 连击 x${state.combo}`;
      } else {
        comboBadge.style.display = "none";
      }
    }
    updateOverflowBanner();
  }

  function renderTierStrip() {
    const strip = getEl("fruitTierStrip");
    if (!strip) return;
    strip.innerHTML = FRUIT_TIERS.map((t) => {
      const reached = Boolean(state.reachedTiers[t.tier]) || state.bestTier >= t.tier;
      const isCurrentMax = state.maxTier === t.tier;
      const cls = `fruit-tier-chip${reached ? " is-reached" : ""}${isCurrentMax ? " is-current" : ""}`;
      const scoreLabel = t.dropOnly ? "仅投放" : `+${t.score}`;
      return `
        <div class="${cls}" title="Lv.${t.tier} ${safeEscape(t.name)}（半径 ${t.r}，${scoreLabel}）">
          <span class="fruit-tier-dot" style="background:radial-gradient(circle at 35% 32%, ${t.c1}, ${t.c2} 58%, ${t.c3});border-color:${t.stroke};"></span>
          <span class="fruit-tier-lv">Lv.${t.tier}</span>
          <span class="fruit-tier-name">${safeEscape(t.name)}</span>
          <span class="fruit-tier-score">${scoreLabel}</span>
        </div>`;
    }).join("");
  }

  function formatShortTime(iso) {
    if (!iso) return "--";
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return String(iso).slice(0, 16);
    const mm = String(d.getMonth() + 1).padStart(2, "0");
    const dd = String(d.getDate()).padStart(2, "0");
    const hh = String(d.getHours()).padStart(2, "0");
    const mi = String(d.getMinutes()).padStart(2, "0");
    return `${mm}-${dd} ${hh}:${mi}`;
  }

  function renderRecentTable() {
    const box = getEl("fruitRecentList");
    if (!box) return;
    if (!state.recent.length) {
      box.innerHTML = `<div class="fruit-recent-empty muted-text">还没有开局记录，快来投放第一颗小金桔吧 🍊</div>`;
      return;
    }
    box.innerHTML = `
      <table class="fruit-recent-table">
        <thead>
          <tr>
            <th>#</th>
            <th>得分</th>
            <th>最高果</th>
            <th>合成</th>
            <th>时间</th>
          </tr>
        </thead>
        <tbody>
          ${state.recent
            .slice(0, 10)
            .map((r, idx) => {
              const td = getTierDef(r.max_tier || 1);
              const pendingTag = r.pending ? ` <span class="fruit-pending-dot" title="离线暂存，联网后自动补记">离线</span>` : "";
              return `
                <tr>
                  <td>${idx + 1}</td>
                  <td><strong>${toNum(r.score, 0)}</strong>${pendingTag}</td>
                  <td>Lv.${td.tier} ${safeEscape(td.name)}</td>
                  <td>${toNum(r.merge_count, 0)} 次</td>
                  <td class="muted-text">${safeEscape(formatShortTime(r.created_at))}</td>
                </tr>`;
            })
            .join("")}
        </tbody>
      </table>`;
  }

  function openSettleModal(summary) {
    const overlay = getEl("fruitSettleOverlay");
    if (!overlay) return;

    const badgeEl = getEl("fruitSettleBadge");
    const scoreEl = getEl("fruitSettleScore");
    const tierEl = getEl("fruitSettleMaxTier");
    const mergesEl = getEl("fruitSettleMerges");
    const comboEl = getEl("fruitSettleMaxCombo");
    const rewardsEl = getEl("fruitSettleRewards");
    const offlineNote = getEl("fruitSettleOfflineNote");

    const td = getTierDef(summary.max_tier);
    if (badgeEl) {
      badgeEl.textContent = summary.isNewBest ? "🎉 刷新个人最高分！" : "🍊 本局温泉泡汤结算";
    }
    if (scoreEl) scoreEl.textContent = String(summary.score);
    if (tierEl) tierEl.textContent = `Lv.${td.tier} ${td.name}`;
    if (mergesEl) mergesEl.textContent = `${summary.merge_count} 次`;
    if (comboEl) comboEl.textContent = `${summary.max_combo} 连击`;

    if (rewardsEl) {
      if (summary.offlineSaved) {
        rewardsEl.innerHTML = `<span class="pill pill-soft">🌙 离线暂存 · 待联网后自动补记橘子币与亲密度</span>`;
      } else {
        rewardsEl.innerHTML = `
          <span class="pill pill-accent">🪙 橘子币 +${summary.coinsEarned}</span>
          <span class="pill pill-soft">💛 噜噜亲密度 +${summary.intimacyEarned}</span>`;
      }
    }
    if (offlineNote) {
      offlineNote.style.display = summary.offlineSaved ? "block" : "none";
    }

    overlay.classList.add("open");
    overlay.setAttribute("aria-hidden", "false");
  }

  function closeSettleModal() {
    const overlay = getEl("fruitSettleOverlay");
    if (!overlay) return;
    overlay.classList.remove("open");
    overlay.setAttribute("aria-hidden", "true");
  }

  // ==================== 6 件噜噜内联 SVG 装扮联动 ====================

  const FruitGameAccessory = {
    getSvg(accessoryId, prefix = "") {
      if (!isValidAccessoryId(accessoryId)) return "";
      return buildAccessorySvg(accessoryId, prefix);
    },

    getCatalog() {
      return state.accessoriesCatalog.slice();
    },

    apply(accessoryId) {
      const validId = isValidAccessoryId(accessoryId) ? accessoryId : "";
      const layerTargets = [
        { layerId: "petAccLayer", prefix: "pet" },
        { layerId: "secretAccLayer", prefix: "secret" },
      ];

      layerTargets.forEach(({ layerId, prefix }) => {
        const el = getEl(layerId);
        if (!el) return;
        const svg = validId ? buildAccessorySvg(validId, prefix) : "";
        el.innerHTML = validId
          ? `<span class="lulu-acc-item acc-${validId}" data-acc-id="${validId}">${svg}</span>`
          : "";
        el.dataset.acc = validId;
      });

      const labelEl = getEl("fruitEquippedLabel");
      if (labelEl) {
        const found = DEFAULT_ACCESSORIES.find((a) => a.id === validId);
        labelEl.textContent = found ? `当前佩戴：${found.name}` : "当前佩戴：无装扮";
      }

      const unequipBtn = getEl("fruitUnequipBtn");
      if (unequipBtn) {
        unequipBtn.disabled = !validId;
        if (state.offline) {
          unequipBtn.title = "离线模式：仅取消本地装扮预览";
        } else {
          unequipBtn.title = "卸下噜噜当前装扮";
        }
      }

      return validId;
    },

    renderShop() {
      const grid = getEl("fruitAccessoryGrid");
      if (!grid) return;

      const offline = state.offline;
      grid.innerHTML = state.accessoriesCatalog
        .map((acc) => {
          const svg = FruitGameAccessory.getSvg(acc.id, "shop");
          const isEquipped = state.equippedAccessory === acc.id;
          let btnHtml = "";

          if (acc.unlocked) {
            if (offline) {
              const btnText = isEquipped ? "预览中（取消）" : "本地预览";
              btnHtml = `<button class="btn-mini fruit-acc-btn is-offline-muted${isEquipped ? " is-equipped" : ""}" type="button" data-acc-action="preview" data-acc-id="${acc.id}" title="离线模式：已缓存解锁装扮仅支持本地预览，连接新版后端后自动同步">${btnText}</button>`;
            } else {
              const btnText = isEquipped ? "✨ 已佩戴（卸下）" : "给噜噜戴上";
              btnHtml = `<button class="btn-mini fruit-acc-btn${isEquipped ? " is-equipped" : ""}" type="button" data-acc-action="equip" data-acc-id="${acc.id}">${btnText}</button>`;
            }
          } else {
            const canAfford = state.coins >= acc.price;
            if (offline) {
              btnHtml = `<button class="btn-mini fruit-acc-btn is-offline-muted" type="button" disabled title="离线模式暂无法购买，启动新版后端后即可使用橘子币解锁">🪙 ${acc.price} 币（离线）</button>`;
            } else {
              btnHtml = `<button class="btn-mini fruit-acc-btn${canAfford ? " is-buyable" : ""}" type="button" data-acc-action="buy" data-acc-id="${acc.id}" ${canAfford ? "" : `title="橘子币不足，还差 ${acc.price - state.coins} 币"`}>🪙 ${acc.price} 币解锁</button>`;
            }
          }

          return `
            <article class="fruit-acc-card${acc.unlocked ? " is-unlocked" : ""}${isEquipped ? " is-equipped" : ""}">
              <div class="fruit-acc-preview" aria-hidden="true">${svg}</div>
              <div class="fruit-acc-info">
                <div class="fruit-acc-head">
                  <strong>${safeEscape(acc.name)}</strong>
                  <span class="fruit-acc-pos">${safeEscape(acc.placement)}</span>
                </div>
                <p class="fruit-acc-desc muted-text">${safeEscape(acc.desc)}</p>
                <div class="fruit-acc-foot">${btnHtml}</div>
              </div>
            </article>`;
        })
        .join("");

      FruitGameAccessory.apply(state.equippedAccessory);
    },

    async buy(accessoryId) {
      if (!isValidAccessoryId(accessoryId)) return false;
      if (state.offline) {
        notifyToast("当前为离线模式，连接新版后端后即可解锁装扮 🌙");
        return false;
      }
      const item = state.accessoriesCatalog.find((a) => a.id === accessoryId);
      if (!item || item.unlocked) return false;
      if (state.coins < item.price) {
        notifyToast(`橘子币还差 ${item.price - state.coins} 枚，再来一局合成大橘子吧 🍊`);
        return false;
      }

      try {
        const res = await global.apiJson("/api/game/fruit/accessory/buy", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ accessory_id: accessoryId }),
        });

        if (res && res.state) {
          applyNormalizedState(normalizeStatePayload(res.state), { persistCache: true, applyAcc: true });
        } else {
          state.coins = Math.max(0, toNum(res?.coins, state.coins - item.price));
          if (!state.unlockedAccessories.includes(accessoryId)) {
            state.unlockedAccessories.push(accessoryId);
          }
          state.equippedAccessory = isValidAccessoryId(res?.equipped_accessory)
            ? res.equipped_accessory
            : accessoryId;
          state.accessoriesCatalog = normalizeAccessoriesList(
            res?.accessories,
            state.unlockedAccessories,
            state.equippedAccessory
          );
          writeFruitCache({
            coins: state.coins,
            unlocked_accessories: state.unlockedAccessories,
            equipped_accessory: state.equippedAccessory,
          });
          syncHudUI();
          FruitGameAccessory.renderShop();
        }

        notifyToast(`成功解锁「${item.name}」并已为噜噜装扮上啦 ✨`);
        if (typeof global.loadBadges === "function") {
          global.loadBadges();
        }
        return true;
      } catch (err) {
        notifyToast(err && err.message ? err.message : "购买装扮失败，请稍后重试");
        return false;
      }
    },

    async equip(accessoryId) {
      const targetId = accessoryId === "" ? "" : isValidAccessoryId(accessoryId) ? accessoryId : null;
      if (targetId === null) return false;

      if (state.offline) {
        // 离线模式仅允许已缓存解锁项做本地预览
        if (targetId !== "" && !state.unlockedAccessories.includes(targetId)) {
          notifyToast("离线模式下仅已解锁装扮可本地预览 🌙");
          return false;
        }
        state.equippedAccessory = targetId;
        FruitGameAccessory.renderShop();
        const item = DEFAULT_ACCESSORIES.find((a) => a.id === targetId);
        notifyToast(item ? `离线模式：已本地预览「${item.name}」` : "已取消本地装扮预览");
        return true;
      }

      try {
        const res = await global.apiJson("/api/game/fruit/accessory/equip", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ accessory_id: targetId }),
        });
        if (res && res.state) {
          applyNormalizedState(normalizeStatePayload(res.state), { persistCache: true, applyAcc: true });
        } else {
          state.equippedAccessory = targetId;
          state.accessoriesCatalog = normalizeAccessoriesList(
            res?.accessories,
            state.unlockedAccessories,
            state.equippedAccessory
          );
          writeFruitCache({ equipped_accessory: state.equippedAccessory });
          FruitGameAccessory.renderShop();
        }
        const item = DEFAULT_ACCESSORIES.find((a) => a.id === targetId);
        notifyToast(item ? `噜噜已换上「${item.name}」啦 💛` : "已卸下噜噜当前装扮");
        return true;
      } catch (err) {
        notifyToast(err && err.message ? err.message : "切换装扮失败，请稍后重试");
        return false;
      }
    },

    boot() {
      state.muted = readMutedSetting();
      state.reducedMotion = checkReducedMotion();
      readThemeTokens();

      // 启动时先读本地缓存秒挂装扮，零闪烁
      const cache = readFruitCache();
      state.equippedAccessory = cache.equipped_accessory;
      state.unlockedAccessories = cache.unlocked_accessories.slice();
      state.bestScore = cache.best_score;
      state.bestTier = cache.best_tier;
      state.totalGames = cache.total_games;
      state.totalMerges = cache.total_merges;
      state.coins = cache.coins;
      state.dailyIntimacyGained = cache.daily_intimacy_gained;
      state.dailyIntimacyCap = cache.daily_intimacy_cap;
      state.recent = cache.recent;
      state.accessoriesCatalog = normalizeAccessoriesList(null, cache.unlocked_accessories, cache.equipped_accessory);
      state.pendingCount = readPendingQueue().length;

      FruitGameAccessory.apply(state.equippedAccessory);
      bindGlobalObservers();

      // 异步拉取后端状态同步装扮与待补记成绩
      fetchServerState({ replayPending: true }).catch(() => {});
    },
  };

  // ==================== 事件绑定与观察器 ====================

  function bindGlobalObservers() {
    if (typeof document === "undefined" || typeof MutationObserver === "undefined") return;

    if (!view.themeObserver && document.body) {
      view.themeObserver = new MutationObserver(() => {
        readThemeTokens();
        drawScene();
        drawNextPreview();
      });
      view.themeObserver.observe(document.body, {
        attributes: true,
        attributeFilter: ["data-theme"],
      });
    }

    const pageEl = getEl("page-game");
    if (!view.pageObserver && pageEl) {
      view.pageObserver = new MutationObserver(() => {
        if (!pageEl.classList.contains("active")) {
          FruitGameAPI.close();
        }
      });
      view.pageObserver.observe(pageEl, {
        attributes: true,
        attributeFilter: ["class"],
      });
    }
  }

  function pointerEventToWorldX(e) {
    if (!view.canvas) return cfg.worldWidth * 0.5;
    const rect = view.canvas.getBoundingClientRect();
    if (!rect || rect.width <= 0) return cfg.worldWidth * 0.5;
    const normX = (e.clientX - rect.left) / rect.width;
    const def = getTierDef(state.currentTier);
    return clamp(normX * cfg.worldWidth, def.r + 2, cfg.worldWidth - def.r - 2);
  }

  function ensureUIInitialized() {
    if (state.initialized) return;
    state.initialized = true;
    bindGlobalObservers();

    const stage = getEl("fruitGameStageWrap");
    const settle = getEl("fruitSettleOverlay");
    global.CapybaraArcadeAudio?.subscribe?.(syncAudioGain);
    for (const type of ["pointerdown", "pointerup", "click", "contextmenu"]) {
      stage?.addEventListener(type, unlockAudio, true);
      settle?.addEventListener(type, unlockAudio, true);
    }

    const canvas = getEl("fruitGameCanvas");
    const wrap = getEl("fruitCanvasWrap");
    const fallback = getEl("fruitCanvasFallback");

    view.canvas = canvas;
    view.wrapEl = wrap;
    view.ctx = canvas && typeof canvas.getContext === "function" ? canvas.getContext("2d") : null;
    state.canvasSupported = Boolean(view.ctx);

    if (!state.canvasSupported) {
      if (canvas) canvas.style.display = "none";
      if (fallback) fallback.hidden = false;
    } else {
      if (canvas) canvas.style.display = "block";
      if (fallback) fallback.hidden = true;
    }

    const fallbackBtn = getEl("fruitFallbackSecretBtn");
    if (fallbackBtn) {
      fallbackBtn.addEventListener("click", () => {
        if (typeof global.switchPage === "function") {
          global.switchPage("secret");
        }
      });
    }

    if (canvas && state.canvasSupported) {
      canvas.addEventListener("pointerdown", (e) => {
        if (e.button != null && e.button !== 0 && e.pointerType === "mouse") return;
        if (state.phase === "gameover" || state.phase === "settle") return;
        state.activePointerId = e.pointerId;
        state.aimX = pointerEventToWorldX(e);
        if (typeof canvas.setPointerCapture === "function") {
          try {
            canvas.setPointerCapture(e.pointerId);
          } catch {
            // 忽略
          }
        }
        drawScene();
      });

      canvas.addEventListener("pointermove", (e) => {
        if (state.phase === "gameover" || state.phase === "settle") return;
        if (state.activePointerId != null && e.pointerId !== state.activePointerId) return;
        if (e.pointerType === "mouse" || state.activePointerId === e.pointerId) {
          state.aimX = pointerEventToWorldX(e);
        }
      });

      canvas.addEventListener("pointerup", (e) => {
        if (state.activePointerId !== e.pointerId) return;
        state.aimX = pointerEventToWorldX(e);
        state.activePointerId = null;
        if (typeof canvas.releasePointerCapture === "function") {
          try {
            canvas.releasePointerCapture(e.pointerId);
          } catch {
            // 忽略
          }
        }
        dropCurrentFruit();
      });

      canvas.addEventListener("pointercancel", (e) => {
        if (state.activePointerId === e.pointerId) {
          state.activePointerId = null;
        }
      });
    }

    if (wrap && typeof ResizeObserver === "function") {
      view.resizeObserver = new ResizeObserver(() => {
        if (isGamePageActive()) resizeCanvas();
      });
      view.resizeObserver.observe(wrap);
    }

    // 按钮绑定
    const restartBtn = getEl("fruitRestartBtn");
    if (restartBtn) restartBtn.addEventListener("click", () => FruitGameAPI.restart());

    const muteBtn = getEl("fruitMuteBtn");
    if (muteBtn) {
      muteBtn.addEventListener("click", () => {
        state.muted = !state.muted;
        syncAudioGain();
        writeMutedSetting(state.muted);
        syncHudUI();
      });
    }

    const settleRestartBtn = getEl("fruitSettleRestartBtn");
    if (settleRestartBtn) {
      settleRestartBtn.addEventListener("click", () => {
        closeSettleModal();
        FruitGameAPI.restart();
      });
    }

    const settleCloseBtn = getEl("fruitSettleCloseBtn");
    if (settleCloseBtn) {
      settleCloseBtn.addEventListener("click", closeSettleModal);
    }

    const settleOverlay = getEl("fruitSettleOverlay");
    if (settleOverlay) {
      settleOverlay.addEventListener("click", (e) => {
        if (e.target === settleOverlay) closeSettleModal();
      });
    }

    const unequipBtn = getEl("fruitUnequipBtn");
    if (unequipBtn) {
      unequipBtn.addEventListener("click", () => {
        FruitGameAccessory.equip("");
      });
    }

    const shopGrid = getEl("fruitAccessoryGrid");
    if (shopGrid) {
      shopGrid.addEventListener("click", (e) => {
        const btn = e.target.closest("[data-acc-action]");
        if (!btn || btn.disabled) return;
        const action = btn.dataset.accAction;
        const accId = btn.dataset.accId;
        if (!isValidAccessoryId(accId)) return;

        if (action === "buy") {
          FruitGameAccessory.buy(accId);
        } else if (action === "equip" || action === "preview") {
          const nextId = state.equippedAccessory === accId ? "" : accId;
          FruitGameAccessory.equip(nextId);
        }
      });
    }

    function hasBlockingModalOpen() {
      if (typeof document === "undefined") return false;
      if (typeof document.querySelector === "function") {
        if (document.querySelector(".modal.open, .badge-unlock-overlay.open, .badge-unlock-overlay.show")) {
          return true;
        }
      }
      const badgeOverlay = getEl("badgeUnlockOverlay");
      if (badgeOverlay && !badgeOverlay.hidden) {
        const hasOpenClass = Boolean(
          badgeOverlay.classList &&
            (badgeOverlay.classList.contains("open") || badgeOverlay.classList.contains("show"))
        );
        const ariaHidden =
          typeof badgeOverlay.getAttribute === "function" ? badgeOverlay.getAttribute("aria-hidden") : null;
        if (hasOpenClass || ariaHidden === "false") {
          return true;
        }
      }
      return false;
    }

    // 键盘操控（仅游戏页激活、无通用弹窗打开且非交互控件聚焦时生效）
    document.addEventListener("keydown", (e) => {
      if (!isGamePageActive() || stage?.hidden || state.paused) return;
      if (hasBlockingModalOpen()) return;

      const target = e.target;
      const tag = (target && target.tagName ? target.tagName : "").toLowerCase();
      if (tag === "input" || tag === "textarea" || tag === "select" || tag === "button" || tag === "a") return;
      if (target && target.isContentEditable) return;
      const role = target && typeof target.getAttribute === "function" ? target.getAttribute("role") : "";
      if (role === "button") return;
      if (
        target &&
        typeof target.closest === "function" &&
        target.closest("button, a, [role='button'], .modal, .badge-unlock-overlay")
      ) {
        return;
      }

      if (!e.repeat && ["ArrowLeft", "ArrowRight", " ", "Spacebar", "Enter"].includes(e.key)) {
        unlockAudio();
      }
      const settleOverlay = getEl("fruitSettleOverlay");
      const settleOpen = Boolean(
        settleOverlay && settleOverlay.classList && settleOverlay.classList.contains("open")
      );
      if (settleOpen) {
        if (e.key === "Enter") {
          e.preventDefault();
          closeSettleModal();
          FruitGameAPI.restart();
        } else if (e.key === "Escape") {
          closeSettleModal();
        } else if (e.key === " " || e.key === "Spacebar" || e.key === "ArrowLeft" || e.key === "ArrowRight") {
          e.preventDefault();
        }
        return;
      }

      const def = getTierDef(state.currentTier);
      if (e.key === "ArrowLeft") {
        e.preventDefault();
        const step = e.shiftKey ? 5 : 14;
        state.aimX = clamp(state.aimX - step, def.r + 2, cfg.worldWidth - def.r - 2);
        drawScene();
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        const step = e.shiftKey ? 5 : 14;
        state.aimX = clamp(state.aimX + step, def.r + 2, cfg.worldWidth - def.r - 2);
        drawScene();
      } else if (e.key === " " || e.key === "Spacebar") {
        e.preventDefault();
        dropCurrentFruit();
      } else if (e.key === "Enter") {
        if (state.phase === "gameover" || state.phase === "settle") {
          e.preventDefault();
          closeSettleModal();
          FruitGameAPI.restart();
        }
      }
    });

    // 页面切后台自动暂停，回到前台自动恢复
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) {
        stopLoop();
      } else if (isGamePageActive() && !state.paused) {
        startLoop();
      }
    });
  }

  // ==================== 对外 API ====================

  const FruitGameRender = {
    draw: drawScene,
    drawFruit,
    drawNextPreview,
    updateThemeColors: readThemeTokens,
    resize: resizeCanvas,
  };

  const FruitGameAPI = {
    open() {
      ensureUIInitialized();
      state.reducedMotion = checkReducedMotion();
      readThemeTokens();

      if (state.phase === "idle") {
        FruitGameAPI.restart({ silent: true });
      } else {
        state.paused = false;
      }

      resizeCanvas();
      drawNextPreview();
      syncHudUI();
      renderTierStrip();
      FruitGameAccessory.renderShop();
      renderRecentTable();
      startLoop();

      // 每次进入游戏页时刷新后端状态并自动重放离线待补记队列
      fetchServerState({ replayPending: true }).catch(() => {});
    },

    close() {
      state.activePointerId = null;
      stopLoop();
      closeSettleModal();
    },

    pause() {
      state.paused = true;
      stopLoop();
    },

    resume() {
      state.paused = false;
      if (isGamePageActive()) {
        startLoop();
      }
    },

    restart(opts = {}) {
      ensureUIInitialized();
      closeSettleModal();

      world.bodies = [];
      world.particles = [];
      world.floats = [];
      world.accumulator = 0;
      world.nextBodyId = 1;

      state.gameId = generateGameId();
      state.startedAtMs = Date.now();
      state.phase = "aiming";
      state.paused = false;
      state.settling = false;
      state.score = 0;
      state.mergeCount = 0;
      state.combo = 0;
      state.maxCombo = 0;
      state.lastMergeAtMs = 0;
      state.dropCooldown = 0;
      state.overflowTimer = 0;
      state.currentTier = pickDropTier();
      state.nextTier = pickDropTier();
      state.maxTier = state.currentTier;
      state.reachedTiers = { [state.currentTier]: true };
      state.aimX = cfg.worldWidth * 0.5;
      state.activePointerId = null;

      drawNextPreview();
      syncHudUI();
      renderTierStrip();
      drawScene();

      if (isGamePageActive()) {
        startLoop();
      }
      if (!opts.silent) {
        notifyToast("新的一局开始啦！瞄准投放小金桔吧 🍊");
      }
    },
  };

  // ==================== 全局导出与模块注册 ====================

  global.FruitGameRuntime = {
    cfg,
    state,
    world,
    view,
    ui,
    // 导出纯逻辑钩子便于自查与调试
    stepPhysics,
    createFruitBody,
    dropCurrentFruit,
    predictLandingY,
    normalizeStatePayload,
    normalizeFinishPayload,
    readFruitCache,
    writeFruitCache,
    readPendingQueue,
    writePendingQueue,
    enqueuePendingGame,
    replayPendingGames,
    fetchServerState,
    pickDropTier,
    getTierDef,
    generateGameId,
  };
  global.FruitGameAPI = FruitGameAPI;
  global.FruitGameRender = FruitGameRender;
  global.FruitGameAccessory = FruitGameAccessory;

  // core.js 以 const 声明 CapybaraRegistry，不会挂到 window 上；
  // 必须同时兼容词法全局与 window 属性，否则游戏页加载器与启动钩子永远不会注册。
  const registry =
    global.CapybaraRegistry || (typeof CapybaraRegistry !== "undefined" ? CapybaraRegistry : null);
  if (registry && typeof registry.registerPage === "function") {
    registry.registerPage("game", FruitGameAPI.open);
    registry.registerInit(FruitGameAccessory.boot);
  }
})(typeof window !== "undefined" ? window : globalThis);
