/* 🐟 大鱼吃小鱼 · 终极典藏珊瑚海版（7k7k 1:1 卡通绘本 + 4 自选主角 + 20 种 × 多体型档位 + 生态奇观 + 20 鱼图鉴 + 宇诺真人语音） */
(function () {
  "use strict";

  const W = 1060;
  const H = 640;
  const SURFACE = 96;
  const FLOOR = 594;
  const TAU = Math.PI * 2;
  const MIN_RADIUS = 16.5;
  const MAX_RADIUS = 132.0;
  const SOVEREIGN_RADIUS = 126.0;

  const VOICE_BASE = "/static/audio/fish_yunuo/";
  const HIT_VOICE_KEYS = [
    "hit_01", "hit_02", "hit_03", "hit_04", "hit_05",
    "hit_06", "hit_07", "hit_08", "hit_09", "hit_10",
  ];
  const RECORD_KEY = "capybara_fish_vip_records_v1";

  const BLOCKED_KEYS = new Set([
    "KeyA", "KeyD", "KeyW", "KeyS",
    "ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown",
    "Space",
  ]);

  const LULU_IMG_PRIMARY = "/static/img/lulu/lulu3d_extra_08.webp";
  const LULU_IMG_FALLBACK = "/static/img/lulu/lulu3d_03_laugh.jpg";

  const DIFFICULTIES = {
    chill: { id: "chill", name: "🌿 休闲养老", lives: 5, predatorSpd: 0.84, chaseChance: 0.35, scoreMul: 1.0, hint: "5 命 · 慢鲨鱼" },
    normal: { id: "normal", name: "🌊 经典标准", lives: 4, predatorSpd: 1.0, chaseChance: 0.65, scoreMul: 1.0, hint: "4 命 · 均衡生态" },
    hard: { id: "hard", name: "🔥 深海硬核", lives: 3, predatorSpd: 1.18, chaseChance: 0.92, scoreMul: 1.5, hint: "3 命 · 分数×1.5" },
  };

  // 7 款专属 3D 卡通主角（全程保持所选外形，随体型解锁专属色系 5 阶渐进华丽饰品，绝不与 NPC 撞脸！）
  const HERO_SKINS = [
    { id: "ribbon", name: "3D 喷水小萌鲸", sprite: "fl_spouting_whale.webp", icon: "🐳", main: "#38bdf8", belly: "#e0f2fe", fin: "#0284c7", eye: "#0f172a", desc: "蔚蓝水韵 · 喷水蓝鲸" },
    { id: "clown", name: "3D 亮橙小丑鱼", sprite: "clownfish.webp", icon: "🐠", main: "#ff7e26", belly: "#fff4dc", fin: "#ffb84d", eye: "#1b2c4a", desc: "珊瑚暖阳 · 橙白条纹" },
    { id: "betta", name: "3D 软萌小海豹", sprite: "fl_seal.webp", icon: "🦭", main: "#cbd5e1", belly: "#f8fafc", fin: "#94a3b8", eye: "#1e293b", desc: "极光冰晶 · 微笑海豹" },
    { id: "capy", name: "3D 潜水小水豚", sprite: null, renderKind: "hero_capy", icon: "🦫", main: "#d99b52", belly: "#fce5be", fin: "#ff9b3d", eye: "#2b1c10", desc: "温泉橘韵 · 头顶小橘" },
    { id: "dolphin", name: "3D 精灵小海豚", sprite: "fl_dolphin.webp", icon: "🐬", main: "#38bdf8", belly: "#e0f2fe", fin: "#0284c7", eye: "#0f172a", desc: "星海碧波 · 跃浪海豚" },
    { id: "koi", name: "3D 锦鲤小福星", sprite: "golden_koi.webp", icon: "🎏", main: "#fb923c", belly: "#fff7ed", fin: "#ea580c", eye: "#1e293b", desc: "祥云锦绣 · 好运锦鲤" },
    { id: "turtle", name: "3D 巡游小海龟", sprite: "fl_sea_turtle.webp", icon: "🐢", main: "#34d399", belly: "#d1fae5", fin: "#059669", eye: "#064e3b", desc: "翡翠秘境 · 碧波海龟" },
  ];

  // 45 种电影级 3D 卡通超级海洋大百科（全员立体 3D 造型，涵盖 5 大概率性物种特性！）
  const NPC_SPECIES = [
    // 小型浅海生态（r: 9.4 ~ 18.8）
    { id: "shrimp", name: "珊瑚小虾", sprite: "fl_shrimp.webp", r: 9.4, ratio: 0.44, main: "#ff8873", belly: "#ffe8de", dark: "#c94032", accent: "#ffd266", pts: 10, growth: 0.30, spd: 74, shape: "shrimp" },
    { id: "tetra", name: "霓虹灯鱼", sprite: "neon_tetra.webp", r: 10.6, ratio: 0.48, main: "#42d8ff", belly: "#e4fcff", dark: "#176cb0", accent: "#a8ffea", pts: 13, growth: 0.33, spd: 84, shape: "tetra" },
    { id: "seahorse", name: "黄金小海马", sprite: "seahorse.webp", r: 11.8, ratio: 0.72, main: "#ffd452", belly: "#fff8d6", dark: "#c97d14", accent: "#ff8e53", pts: 16, growth: 0.36, spd: 60, shape: "seahorse" },
    { id: "sakuraseahorse", name: "樱花小海马", sprite: "seahorse.webp", tint: "hue-rotate(-55deg) saturate(1.45)", r: 12.6, ratio: 0.72, main: "#f472b6", belly: "#fce7f3", dark: "#be185d", accent: "#fbcfe8", pts: 18, growth: 0.38, spd: 62, shape: "seahorse" },
    { id: "sawshark", name: "银鳞沙丁鱼", sprite: "sardine.webp", r: 13.4, ratio: 0.46, main: "#7dd3fc", belly: "#f0f9ff", dark: "#0369a1", accent: "#bae6fd", pts: 20, growth: 0.40, spd: 90, shape: "sawshark" },
    { id: "redcrab", name: "珊瑚红螃蟹", sprite: "fl_crab.webp", r: 14.4, ratio: 0.68, main: "#fb7185", belly: "#ffe4e6", dark: "#be123c", accent: "#fda4af", pts: 23, growth: 0.43, spd: 70, shape: "round" },
    { id: "flyingfish", name: "银翼飞鱼", sprite: null, renderKind: "flying_fish", r: 15.4, ratio: 0.48, main: "#38bdf8", belly: "#e0f2fe", dark: "#0369a1", accent: "#bae6fd", pts: 26, growth: 0.46, spd: 102, shape: "tetra" },
    { id: "damselfish", name: "黄金蝴蝶鱼", sprite: "butterflyfish.webp", r: 16.5, ratio: 0.70, main: "#ffe347", belly: "#fffbe0", dark: "#b57d00", accent: "#2a2b42", pts: 29, growth: 0.49, spd: 82, shape: "striped" },
    { id: "limefish", name: "寄居小蟹", sprite: "hermit_crab.webp", r: 17.6, ratio: 0.66, main: "#fb7185", belly: "#ffe4e6", dark: "#be123c", accent: "#fde68a", pts: 32, growth: 0.52, spd: 74, shape: "round" },
    { id: "jadecrab", name: "翡翠寄居蟹", sprite: "hermit_crab.webp", tint: "hue-rotate(110deg) saturate(1.25)", r: 18.6, ratio: 0.66, main: "#34d399", belly: "#d1fae5", dark: "#047857", accent: "#a7f3d0", pts: 35, growth: 0.55, spd: 76, shape: "round" },

    // 中小型珊瑚礁生态（r: 19.6 ~ 31.5）
    { id: "bluechubby", name: "皇家蓝倒吊", sprite: "blue_tang.webp", r: 19.8, ratio: 0.74, main: "#368cff", belly: "#d6ebff", dark: "#163f9e", accent: "#fde047", pts: 38, growth: 0.58, spd: 80, shape: "chubby" },
    { id: "amethysttang", name: "紫晶蓝倒吊", sprite: "blue_tang.webp", tint: "hue-rotate(55deg) saturate(1.3)", r: 20.8, ratio: 0.74, main: "#a78bfa", belly: "#ede9fe", dark: "#5b21b6", accent: "#fde047", pts: 42, growth: 0.61, spd: 82, shape: "chubby" },
    { id: "coralfish", name: "蓝宝珊瑚鱼", sprite: "fl_coral_fish.webp", r: 21.8, ratio: 0.70, main: "#38bdf8", belly: "#e0f2fe", dark: "#0369a1", accent: "#7dd3fc", pts: 45, growth: 0.64, spd: 82, shape: "round" },
    { id: "rosebutterfly", name: "玫瑰珊瑚蝶", sprite: "butterflyfish.webp", tint: "hue-rotate(-48deg) saturate(1.35)", r: 22.8, ratio: 0.72, main: "#f472b6", belly: "#fce7f3", dark: "#be185d", accent: "#fbcfe8", pts: 49, growth: 0.68, spd: 84, shape: "butterfly" },
    { id: "moorishidol", name: "钻石神仙鱼", sprite: null, renderKind: "moorish_idol", r: 23.8, ratio: 0.80, main: "#fde047", belly: "#fef9c3", dark: "#1e293b", accent: "#ffffff", pts: 53, growth: 0.71, spd: 82, shape: "butterfly" },
    { id: "redsnapper", name: "紫金双色鲷", sprite: "royal_gramma.webp", r: 24.8, ratio: 0.68, main: "#a855f7", belly: "#fef08a", dark: "#6b21a8", accent: "#facc15", pts: 57, growth: 0.74, spd: 84, shape: "round" },
    { id: "parrotfish", name: "虹彩蓝鹦鹉", sprite: null, renderKind: "parrotfish", r: 25.8, ratio: 0.64, main: "#06b6d4", belly: "#cffafe", dark: "#1d4ed8", accent: "#fb7185", pts: 61, growth: 0.78, spd: 86, shape: "round" },
    { id: "puffer", name: "圆滚滚河豚", sprite: "pufferfish.webp", r: 27.0, ratio: 0.88, main: "#ffca64", belly: "#fff7dc", dark: "#a85c18", accent: "#c77424", pts: 66, growth: 0.82, spd: 66, shape: "puffer", trait: "puff_spikes" },
    { id: "crimsonpuffer", name: "绯红刺河豚", sprite: "pufferfish.webp", tint: "hue-rotate(-38deg) saturate(1.45)", r: 28.4, ratio: 0.88, main: "#fb7185", belly: "#ffe4e6", dark: "#9f1239", accent: "#fda4af", pts: 72, growth: 0.86, spd: 66, shape: "puffer", trait: "puff_spikes" },
    { id: "lionfish", name: "火焰狮子鱼", sprite: null, renderKind: "lionfish", r: 29.8, ratio: 0.74, main: "#ef4444", belly: "#fff1f2", dark: "#881337", accent: "#ffffff", pts: 78, growth: 0.90, spd: 74, shape: "butterfly" },
    { id: "butterfly", name: "霓彩热带鱼", sprite: "fl_tropical_reef.webp", r: 31.2, ratio: 0.80, main: "#60a5fa", belly: "#fef08a", dark: "#1d4ed8", accent: "#f97316", pts: 84, growth: 0.94, spd: 84, shape: "butterfly" },

    // 中大型奇幻生态（r: 32.6 ~ 50.5）
    { id: "penguin", name: "潜水小企鹅", sprite: "fl_penguin.webp", r: 32.6, ratio: 0.72, main: "#6366f1", belly: "#f8fafc", dark: "#312e81", accent: "#fb923c", pts: 90, growth: 0.98, spd: 82, shape: "round" },
    { id: "dolphin", name: "精灵小海豚", sprite: "fl_dolphin.webp", r: 34.2, ratio: 0.60, main: "#38bdf8", belly: "#e0f2fe", dark: "#0284c7", accent: "#7dd3fc", pts: 98, growth: 1.04, spd: 92, shape: "dolphin" },
    { id: "trumpet", name: "发光蓝水母", sprite: "fl_jellyfish.webp", r: 35.8, ratio: 0.76, main: "#818cf8", belly: "#e0e7ff", dark: "#4338ca", accent: "#c4b5fd", pts: 106, growth: 1.10, spd: 68, shape: "trumpet", trait: "jelly_magnet" },
    { id: "aurorajelly", name: "极光霓虹水母", sprite: "fl_jellyfish.webp", tint: "hue-rotate(85deg) saturate(1.5) brightness(1.08)", r: 37.4, ratio: 0.76, main: "#e879f9", belly: "#fae8ff", dark: "#86198f", accent: "#67e8f9", pts: 115, growth: 1.16, spd: 70, shape: "trumpet", trait: "jelly_magnet" },
    { id: "octopus_npc", name: "八爪粉章鱼", sprite: "fl_octopus.webp", r: 39.0, ratio: 0.76, main: "#f472b6", belly: "#fce7f3", dark: "#be185d", accent: "#fb923c", pts: 124, growth: 1.22, spd: 74, shape: "round", trait: "ink_escape" },
    { id: "blueringocto", name: "蓝环毒章鱼", sprite: null, renderKind: "blue_ring_octopus", r: 40.6, ratio: 0.76, main: "#f59e0b", belly: "#fef08a", dark: "#78350f", accent: "#38bdf8", pts: 134, growth: 1.28, spd: 78, shape: "round", trait: "ink_escape" },
    { id: "grouper", name: "珊瑚大龙虾", sprite: "fl_lobster.webp", r: 42.2, ratio: 0.66, main: "#f43f5e", belly: "#ffe4e6", dark: "#9f1239", accent: "#fb923c", pts: 144, growth: 1.34, spd: 74, shape: "striped" },
    { id: "amberlobster", name: "琥珀大龙虾", sprite: "fl_lobster.webp", tint: "hue-rotate(42deg) saturate(1.3)", r: 43.8, ratio: 0.66, main: "#f59e0b", belly: "#fef3c7", dark: "#92400e", accent: "#fde047", pts: 154, growth: 1.38, spd: 76, shape: "striped" },
    { id: "seaturtle_npc", name: "翡翠大海龟", sprite: "fl_sea_turtle.webp", r: 45.4, ratio: 0.66, main: "#34d399", belly: "#d1fae5", dark: "#047857", accent: "#fde047", pts: 165, growth: 1.44, spd: 64, shape: "round" },
    { id: "anglerfish", name: "深海灯笼鱼", sprite: null, renderKind: "anglerfish", r: 47.0, ratio: 0.78, main: "#6d28d9", belly: "#ede9fe", dark: "#2e1065", accent: "#fef08a", pts: 176, growth: 1.50, spd: 70, shape: "round" },
    { id: "electriceel", name: "荧光深海电鳗", sprite: null, renderKind: "electric_eel", r: 48.6, ratio: 0.42, main: "#38bdf8", belly: "#e0f2fe", dark: "#1d4ed8", accent: "#fde047", pts: 188, growth: 1.56, spd: 94, shape: "eel" },
    { id: "eel", name: "深海大王乌贼", sprite: "giant_squid.webp", r: 50.4, ratio: 0.56, main: "#e11d48", belly: "#ffe4e6", dark: "#881337", accent: "#fb7185", pts: 202, growth: 1.62, spd: 86, shape: "eel", trait: "ink_escape" },

    // 大型与深海巨兽霸主（r: 52.4 ~ 92.0）
    { id: "realswordfish", name: "长枪旗剑鱼", sprite: null, renderKind: "swordfish", r: 52.4, ratio: 0.44, main: "#2e78cf", belly: "#e0f2fe", dark: "#133163", accent: "#7dd3fc", pts: 218, growth: 1.70, spd: 122, shape: "sword", trait: "speed_burst" },
    { id: "swordfish", name: "冰雪独角鲸", sprite: "narwhal.webp", r: 54.6, ratio: 0.54, main: "#7dd3fc", belly: "#f0f9ff", dark: "#0284c7", accent: "#fde047", pts: 235, growth: 1.78, spd: 88, shape: "sword", trait: "speed_burst" },
    { id: "sunfish", name: "呆萌翻车鱼", sprite: null, renderKind: "sunfish", r: 56.8, ratio: 0.92, main: "#79a8d8", belly: "#e0f2fe", dark: "#1e3a5f", accent: "#bae6fd", pts: 252, growth: 1.86, spd: 58, shape: "round" },
    { id: "realmanta", name: "深海紫翼蝠鲼", sprite: null, renderKind: "manta_ray", r: 59.0, ratio: 0.70, main: "#3b82f6", belly: "#eff6ff", dark: "#1e3a8a", accent: "#93c5fd", pts: 270, growth: 1.94, spd: 76, shape: "manta" },
    { id: "manta", name: "星空鲸鲨", sprite: "whale_shark.webp", r: 61.6, ratio: 0.58, main: "#3b82f6", belly: "#dbeafe", dark: "#1e3a8a", accent: "#bfdbfe", pts: 292, growth: 2.04, spd: 68, shape: "manta" },
    { id: "hammerhead", name: "深海锤头鲨", sprite: "hammerhead.webp", r: 64.5, ratio: 0.48, main: "#6f96b8", belly: "#ebf3fa", dark: "#2b4561", accent: "#426685", pts: 318, growth: 2.16, spd: 68, shape: "shark", predator: true, trait: "shark_lunge" },
    { id: "goldhammer", name: "黄金双髻鲨", sprite: "hammerhead.webp", tint: "sepia(0.65) saturate(2.4) hue-rotate(-10deg) brightness(1.08)", r: 68.0, ratio: 0.48, main: "#f59e0b", belly: "#fef3c7", dark: "#92400e", accent: "#fde047", pts: 348, growth: 2.28, spd: 70, shape: "shark", predator: true, trait: "shark_lunge" },
    { id: "whiteshark", name: "虎纹大白鲨", sprite: "great_white.webp", r: 72.0, ratio: 0.50, main: "#7894ad", belly: "#f2f7fc", dark: "#273b4f", accent: "#223447", pts: 385, growth: 2.42, spd: 66, shape: "shark", predator: true, trait: "shark_lunge" },
    { id: "humpback", name: "喷水座头鲸", sprite: "humpback_whale.webp", r: 76.5, ratio: 0.54, main: "#2563eb", belly: "#dbeafe", dark: "#1e3a8a", accent: "#93c5fd", pts: 430, growth: 2.60, spd: 56, shape: "whale", predator: true },
    { id: "belugawhale", name: "极地白玉鲸", sprite: "humpback_whale.webp", tint: "saturate(0.18) brightness(1.38) contrast(0.95)", r: 81.0, ratio: 0.54, main: "#e2e8f0", belly: "#ffffff", dark: "#64748b", accent: "#bae6fd", pts: 480, growth: 2.78, spd: 56, shape: "whale", predator: true },
    { id: "orca", name: "深海霸王虎鲸", sprite: "orca.webp", r: 86.0, ratio: 0.54, main: "#2c374a", belly: "#ffffff", dark: "#121824", accent: "#ffffff", pts: 540, growth: 3.00, spd: 58, shape: "orca", predator: true, trait: "shark_lunge" },
    { id: "bluewhale", name: "远古蓝鲸王", sprite: "blue_whale.webp", r: 92.0, ratio: 0.58, main: "#2b6eb8", belly: "#dceeff", dark: "#12386b", accent: "#78c8ff", pts: 640, growth: 3.30, spd: 48, shape: "whale", predator: true },
  ];

  // 3D 透明精灵资源库（借用 fish_renderer.js 实现 8 分段正弦实时摆尾游泳形变）
  const fishRenderer = window.CapybaraFishRenderer || null;
  const spriteBank = fishRenderer ? fishRenderer.createSpriteBank() : null;
  if (spriteBank) {
    [
      ...HERO_SKINS.map((h) => h.sprite),
      ...NPC_SPECIES.map((s) => s.sprite),
      "golden_koi.webp",
      "fl_sea_turtle.webp",
      "fl_oyster_pearl.webp",
      "fl_octopus.webp",
      "fl_crown.webp",
    ].filter(Boolean).forEach((f) => spriteBank.get(f));
  }

  const SIZE_MILESTONES = [
    { minR: 16.5, label: "浅海小萌新" },
    { minR: 25.0, label: "珊瑚小机灵" },
    { minR: 36.0, label: "礁石游侠" },
    { minR: 50.0, label: "深海小霸王" },
    { minR: 66.0, label: "碧海领主" },
    { minR: 85.0, label: "深渊巨兽" },
    { minR: 106.0, label: "海洋传说" },
    { minR: SOVEREIGN_RADIUS, label: "👑 水域最强存在" },
  ];

  // 昼夜海域流转调色盘（清晨碧蓝 → 午后金阳 → 黄昏紫霞 → 荧光星海）
  const DAY_PHASES = [
    { top: [76, 228, 255], mid: [34, 184, 236], deep: [19, 116, 196], floor: [11, 66, 128], ray: "rgba(232,255,255,0.23)" },
    { top: [108, 225, 240], mid: [44, 174, 214], deep: [20, 108, 178], floor: [13, 62, 114], ray: "rgba(255,244,186,0.25)" },
    { top: [196, 134, 222], mid: [82, 114, 196], deep: [35, 68, 152], floor: [20, 38, 98], ray: "rgba(255,196,154,0.20)" },
    { top: [34, 96, 168], mid: [20, 68, 136], deep: [11, 42, 98], floor: [7, 24, 66], ray: "rgba(130,248,255,0.16)" },
  ];

  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const rand = (lo, hi) => lo + Math.random() * (hi - lo);
  const randInt = (lo, hi) => Math.floor(rand(lo, hi + 1));
  const lerp = (a, b, t) => a + (b - a) * t;

  function lerpRgb(c1, c2, t) {
    return `rgb(${Math.round(lerp(c1[0], c2[0], t))},${Math.round(lerp(c1[1], c2[1], t))},${Math.round(lerp(c1[2], c2[2], t))})`;
  }

  function getSizeRank(radius) {
    let rank = SIZE_MILESTONES[0];
    for (const m of SIZE_MILESTONES) {
      if (radius >= m.minR) rank = m;
    }
    return rank.label;
  }

  function loadRecords() {
    try {
      const raw = JSON.parse(window.localStorage.getItem(RECORD_KEY) || "{}");
      return {
        maxRadius: Number(raw.maxRadius) || 17,
        bestStreak: Number(raw.bestStreak) || 0,
        totalEaten: Number(raw.totalEaten) || 0,
        dex: Array.isArray(raw.dex) ? raw.dex.filter((id) => typeof id === "string") : [],
      };
    } catch {
      return { maxRadius: 17, bestStreak: 0, totalEaten: 0, dex: [] };
    }
  }

  function saveRecords(rec) {
    try {
      window.localStorage.setItem(RECORD_KEY, JSON.stringify(rec));
    } catch {}
  }

  /* ---------- 主角鱼绘制（渐进华丽饰品 + 吞食咕嘟弹跳，零文字！） ---------- */
  function drawHeroFish(ctx, x, y, skinId, radius, facing, phase, opt) {
    const skin = HERO_SKINS.find((s) => s.id === skinId) || HERO_SKINS[0];
    const wag = Math.sin(phase);
    const fin = Math.cos(phase * 1.15);
    const ink = "#2a1626";

    ctx.save();
    ctx.translate(x, y);

    // 渐进华丽光晕：中期尾光 / 后期背鳍星辉 / 狂热金光
    if (opt?.frenzy || radius >= 48) {
      const aura = ctx.createRadialGradient(0, 0, radius * 0.35, 0, 0, radius * 1.52);
      aura.addColorStop(0, opt?.frenzy ? "rgba(255, 224, 96, 0.38)" : "rgba(155, 245, 255, 0.22)");
      aura.addColorStop(1, "rgba(255, 210, 60, 0)");
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(0, 0, radius * 1.52, 0, TAU);
      ctx.fill();
    }

    if (opt?.shield) {
      ctx.strokeStyle = "rgba(170, 246, 255, 0.92)";
      ctx.lineWidth = 3;
      ctx.fillStyle = "rgba(170, 246, 255, 0.16)";
      ctx.beginPath();
      ctx.arc(0, 0, radius * 1.24, 0, TAU);
      ctx.fill();
      ctx.stroke();
    }

    // 优先使用 3D 卡通透明立绘 + 8 分段正弦实时摆尾渲染（无立绘时再回退原绘制）
    if (fishRenderer && spriteBank) {
      const chomp = opt?.chomp || 0;
      const sx = chomp > 0 ? 1 + Math.sin(chomp * Math.PI) * 0.14 : 1;
      const sy = chomp > 0 ? 1 + Math.sin(chomp * Math.PI) * 0.10 : 1;
      ctx.save();
      ctx.scale(facing * sx, sy);
      const tNow = phase * 0.16;
      if (skin.sprite) {
        const img = spriteBank.get(skin.sprite);
        if (img) {
          fishRenderer.drawAnimated3DSprite(ctx, img, radius, tNow, 0.3, {
            scaleX: 2.45,
            scaleY: 2.45,
            wagAmp: radius * 0.1,
          });
          // 5 阶纯装饰成长饰品（无论选哪位主角，长大都会依次长出好看的饰品！）
          if (window.CapybaraFishCosmetics?.drawGrowthOrnaments) {
            window.CapybaraFishCosmetics.drawGrowthOrnaments(ctx, skinId, radius, phase, tNow, spriteBank, {
              sovereign: radius >= SOVEREIGN_RADIUS - 2 || Boolean(opt?.sovereign),
            });
          } else if (radius >= SOVEREIGN_RADIUS - 2 || opt?.sovereign) {
            const crown = spriteBank.get("fl_crown.webp");
            if (crown) {
              const cw = Math.max(24, radius * 0.72);
              ctx.drawImage(crown, -cw * 0.45, -radius * 1.38 + Math.sin(phase) * 3, cw, cw * 0.82);
            }
          }
          ctx.restore();
          ctx.restore();
          return;
        }
      } else if (skin.renderKind === "hero_capy") {
        fishRenderer.drawProcedural3DCreature(ctx, "hero_capy", radius, tNow, 0.3, spriteBank);
        if (window.CapybaraFishCosmetics?.drawGrowthOrnaments) {
          window.CapybaraFishCosmetics.drawGrowthOrnaments(ctx, skinId, radius, phase, tNow, spriteBank, {
            sovereign: radius >= SOVEREIGN_RADIUS - 2 || Boolean(opt?.sovereign),
          });
        } else if (radius >= SOVEREIGN_RADIUS - 2 || opt?.sovereign) {
          const crown = spriteBank.get("fl_crown.webp");
          if (crown) {
            const cw = Math.max(24, radius * 0.72);
            ctx.drawImage(crown, -cw * 0.45, -radius * 1.56 + Math.sin(phase) * 3, cw, cw * 0.82);
          }
        }
        ctx.restore();
        ctx.restore();
        return;
      }
      ctx.restore();
    }

    // 咕嘟膨胀回弹动效
    const chomp = opt?.chomp || 0;
    const sx = chomp > 0 ? 1 + Math.sin(chomp * Math.PI) * 0.14 : 1;
    const sy = chomp > 0 ? 1 + Math.sin(chomp * Math.PI) * 0.10 : 1;
    ctx.scale(radius * facing * sx, radius * sy);
    ctx.lineJoin = "round";
    ctx.lineCap = "round";

    if (skin.id === "capy") {
      ctx.fillStyle = "#b57435";
      ctx.strokeStyle = ink;
      ctx.lineWidth = 0.08;
      ctx.beginPath();
      ctx.ellipse(-0.88, 0.34 + wag * 0.12, 0.28, 0.14, 0.25, 0, TAU);
      ctx.fill();
      ctx.stroke();

      const bg = ctx.createLinearGradient(0, -0.78, 0, 0.78);
      bg.addColorStop(0, "#e5ab62");
      bg.addColorStop(0.65, "#cf8b42");
      bg.addColorStop(1, "#a66729");
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.ellipse(0, 0.04, 0.96, 0.68, 0, 0, TAU);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#fce5be";
      ctx.beginPath();
      ctx.ellipse(0.06, 0.34, 0.56, 0.24, 0, 0, TAU);
      ctx.fill();

      ctx.fillStyle = "#c47e36";
      ctx.beginPath();
      ctx.ellipse(0.24, -0.58, 0.16, 0.14, -0.3, 0, TAU);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#ff9124";
      ctx.beginPath();
      ctx.arc(0.46, -0.78 + fin * 0.03, 0.23, 0, TAU);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#4cd964";
      ctx.beginPath();
      ctx.ellipse(0.56, -1.0, 0.14, 0.07, -0.45, 0, TAU);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(0.56, -0.10, 0.22, 0, TAU);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#1c1410";
      ctx.beginPath();
      ctx.arc(0.62, -0.10, 0.11, 0, TAU);
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(0.65, -0.15, 0.048, 0, TAU);
      ctx.fill();

      ctx.fillStyle = "rgba(255, 130, 145, 0.65)";
      ctx.beginPath();
      ctx.ellipse(0.44, 0.16, 0.14, 0.08, 0, 0, TAU);
      ctx.fill();
    } else if (skin.id === "ribbon") {
      ctx.fillStyle = "#ffffff";
      ctx.strokeStyle = "#7a1d42";
      ctx.lineWidth = 0.075;
      ctx.beginPath();
      ctx.moveTo(-0.56, 0);
      ctx.quadraticCurveTo(-1.12, -0.58 + wag * 0.18, -1.56 + wag * 0.16, -0.18);
      ctx.quadraticCurveTo(-1.16, 0.05, -1.52 + wag * 0.16, 0.42);
      ctx.quadraticCurveTo(-1.02, 0.50 + wag * 0.14, -0.56, 0.10);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.strokeStyle = "#ff5c93";
      ctx.lineWidth = 0.10;
      ctx.beginPath();
      ctx.moveTo(0.24, -0.42);
      ctx.bezierCurveTo(0.06, -1.08 + fin * 0.12, -0.34, -1.16, -0.52, -0.82);
      ctx.stroke();

      const g = ctx.createLinearGradient(0, -0.62, 0, 0.62);
      g.addColorStop(0, "#ff4d88");
      g.addColorStop(0.50, "#ffd4e4");
      g.addColorStop(1, "#ffffff");
      ctx.fillStyle = g;
      ctx.strokeStyle = "#7a1d42";
      ctx.lineWidth = 0.08;
      ctx.beginPath();
      ctx.moveTo(-0.88, 0.02);
      ctx.bezierCurveTo(-0.52, -0.76, 0.68, -0.74, 1.04, 0.04);
      ctx.bezierCurveTo(0.76, 0.68, -0.44, 0.72, -0.88, 0.02);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      const fg = ctx.createLinearGradient(0, -0.5, 0, 0.3);
      fg.addColorStop(0, "#6ef2ff");
      fg.addColorStop(1, "#3aa8ff");
      ctx.fillStyle = fg;
      ctx.beginPath();
      ctx.moveTo(-0.08, 0.05);
      ctx.quadraticCurveTo(-0.34, -0.64 + fin * 0.12, 0.24, -0.50);
      ctx.quadraticCurveTo(0.32, -0.05, -0.08, 0.05);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(0.56, -0.04, 0.24, 0, TAU);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#3ad43a";
      ctx.beginPath();
      ctx.arc(0.61, -0.04, 0.15, 0, TAU);
      ctx.fill();
      ctx.fillStyle = "#102810";
      ctx.beginPath();
      ctx.arc(0.64, -0.04, 0.085, 0, TAU);
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(0.68, -0.10, 0.048, 0, TAU);
      ctx.fill();
    } else {
      const isBetta = skin.id === "betta";
      ctx.strokeStyle = ink;
      ctx.lineWidth = 0.085;

      ctx.fillStyle = skin.fin;
      ctx.beginPath();
      ctx.moveTo(-0.66, -0.08);
      if (isBetta) {
        ctx.bezierCurveTo(-1.12, -0.96 + wag * 0.22, -1.68, -0.62, -1.52 + wag * 0.18, 0);
        ctx.bezierCurveTo(-1.68, 0.62, -1.12, 0.96 + wag * 0.22, -0.66, 0.08);
      } else {
        ctx.quadraticCurveTo(-1.12, -0.58 + wag * 0.16, -1.42 + wag * 0.14, -0.48);
        ctx.quadraticCurveTo(-1.22, 0, -1.42 + wag * 0.14, 0.48);
        ctx.quadraticCurveTo(-1.12, 0.56 + wag * 0.16, -0.66, 0.08);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = skin.fin;
      ctx.beginPath();
      ctx.moveTo(-0.42, -0.52);
      ctx.quadraticCurveTo(-0.08, isBetta ? -1.18 + fin * 0.1 : -0.98 + fin * 0.06, 0.36, -0.54);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      const bg = ctx.createLinearGradient(0, -0.72, 0, 0.72);
      bg.addColorStop(0, skin.main);
      bg.addColorStop(0.7, skin.main);
      bg.addColorStop(1, skin.belly);
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.moveTo(-0.92, 0);
      ctx.bezierCurveTo(-0.68, -0.86, 0.68, -0.88, 1.0, -0.02);
      ctx.bezierCurveTo(1.02, 0.68, -0.26, 0.92, -0.92, 0);
      ctx.closePath();
      ctx.fill();

      ctx.save();
      ctx.clip();
      if (!isBetta) {
        for (const bx of [-0.42, 0.08]) {
          ctx.strokeStyle = ink;
          ctx.lineWidth = 0.26;
          ctx.beginPath();
          ctx.moveTo(bx, -0.9);
          ctx.quadraticCurveTo(bx + 0.18, 0, bx - 0.02, 0.9);
          ctx.stroke();
          ctx.strokeStyle = "#fff9ee";
          ctx.lineWidth = 0.18;
          ctx.stroke();
        }
      } else {
        ctx.strokeStyle = "rgba(255, 224, 102, 0.65)";
        ctx.lineWidth = 0.09;
        for (const bx of [-0.36, -0.06, 0.22]) {
          ctx.beginPath();
          ctx.arc(bx, 0, 0.44, -0.6, 0.6);
          ctx.stroke();
        }
      }
      ctx.restore();
      ctx.stroke();

      ctx.fillStyle = skin.fin;
      ctx.beginPath();
      ctx.ellipse(-0.08, 0.28, 0.28, 0.14, 0.35 + fin * 0.2, 0, TAU);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(0.56, -0.14, 0.22, 0, TAU);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = skin.eye;
      ctx.beginPath();
      ctx.arc(0.62, -0.14, 0.12, 0, TAU);
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(0.66, -0.19, 0.048, 0, TAU);
      ctx.fill();
    }

    // 后期背鳍星辉饰品（>= 80cm）与称霸金皇冠（>= 126cm）
    if (radius >= 80 && radius < SOVEREIGN_RADIUS) {
      ctx.fillStyle = "#fff3a6";
      ctx.beginPath();
      ctx.arc(-0.08, -0.82 + fin * 0.05, 0.10, 0, TAU);
      ctx.arc(0.20, -0.74 - fin * 0.05, 0.075, 0, TAU);
      ctx.fill();
    }
    if (radius >= SOVEREIGN_RADIUS) {
      ctx.fillStyle = "#ffd94a";
      ctx.strokeStyle = "#8a5200";
      ctx.lineWidth = 0.05;
      ctx.beginPath();
      ctx.moveTo(-0.14, -0.78);
      ctx.lineTo(-0.22, -1.20);
      ctx.lineTo(0.02, -0.96);
      ctx.lineTo(0.16, -1.26);
      ctx.lineTo(0.30, -0.96);
      ctx.lineTo(0.46, -1.18);
      ctx.lineTo(0.34, -0.76);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    ctx.restore();
  }

  /* ---------- 45 种 3D 卡通 NPC 海洋生物绘制（零文字、带概率特性视觉光效！） ---------- */
  function drawNpcCreature(ctx, x, y, sp, size, facing, phase, isGolden, isChasing, fxOpt) {
    const wag = Math.sin(phase);
    const fin = Math.cos(phase * 1.1);
    const main = isGolden ? "#ffd842" : sp.main;
    const belly = isGolden ? "#fffbe0" : sp.belly;
    const dark = isGolden ? "#b87400" : sp.dark;
    const accent = isGolden ? "#fff08a" : sp.accent;
    const ratio = sp.ratio;
    const ink = "#1e162e";

    ctx.save();
    ctx.translate(x, y);

    if (isGolden) {
      const glow = ctx.createRadialGradient(0, 0, size * 0.3, 0, 0, size * 1.7);
      glow.addColorStop(0, "rgba(255, 232, 92, 0.52)");
      glow.addColorStop(1, "rgba(255, 210, 60, 0)");
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, 0, size * 1.7, 0, TAU);
      ctx.fill();
    }

    // 鲨鱼红光猛扑前摇预警环
    if (fxOpt?.telegraph) {
      const rg = ctx.createRadialGradient(0, 0, size * 0.4, 0, 0, size * 1.55);
      rg.addColorStop(0, "rgba(255, 72, 92, 0.42)");
      rg.addColorStop(1, "rgba(255, 72, 92, 0)");
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.arc(0, 0, size * 1.55, 0, TAU);
      ctx.fill();
    }

    // 剑鱼流线冲刺银光尾痕
    if (fxOpt?.burst) {
      ctx.strokeStyle = "rgba(186, 244, 255, 0.72)";
      ctx.lineWidth = Math.max(2, size * 0.12);
      ctx.beginPath();
      ctx.moveTo(-facing * size * 0.6, -size * 0.25);
      ctx.lineTo(-facing * size * 2.1, -size * 0.25);
      ctx.moveTo(-facing * size * 0.5, size * 0.22);
      ctx.lineTo(-facing * size * 1.85, size * 0.22);
      ctx.stroke();
    }

    // 优先使用 3D 卡通透明立绘或 3D 立体解剖绘制（黄金鱼用 3D 皇冠金鲤！）
    if (fishRenderer && spriteBank) {
      const spriteName = isGolden ? "golden_koi.webp" : sp.sprite;
      const img = spriteName ? spriteBank.get(spriteName) : null;
      if (img) {
        ctx.save();
        ctx.scale(facing, 1);
        fishRenderer.drawAnimated3DSprite(ctx, img, size, phase * 0.16, sp.r * 0.15, {
          scaleX: 2.48,
          scaleY: 2.48,
          wagAmp: size * 0.105,
          tintFilter: isGolden ? null : (sp.tint || null),
        });
        ctx.restore();
      } else if (sp.renderKind) {
        ctx.save();
        ctx.scale(facing, 1);
        fishRenderer.drawProcedural3DCreature(ctx, sp.renderKind, size, phase * 0.16, sp.r * 0.15, spriteBank, sp);
        ctx.restore();
      }

      if (img || sp.renderKind) {
        // 河豚鼓刺球光环
        if (fxOpt?.puffed) {
          ctx.strokeStyle = "rgba(255, 224, 96, 0.92)";
          ctx.lineWidth = Math.max(2, size * 0.08);
          ctx.setLineDash([5, 4]);
          ctx.beginPath();
          ctx.arc(0, 0, size * 1.18, 0, TAU);
          ctx.stroke();
          ctx.setLineDash([]);
        }
        // 水母受惊微弱电光环
        if (fxOpt?.spark) {
          ctx.strokeStyle = "rgba(125, 249, 255, 0.88)";
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.arc(0, 0, size * 1.32, 0, TAU);
          ctx.stroke();
        }
        ctx.restore();
        return;
      }
    }

    ctx.scale(size * facing, size);
    ctx.strokeStyle = ink;
    ctx.lineWidth = Math.max(0.05, Math.min(0.10, 1.8 / size));
    ctx.lineJoin = "round";
    ctx.lineCap = "round";

    // 尾鳍
    ctx.fillStyle = sp.shape === "dolphin" ? main : dark;
    ctx.beginPath();
    ctx.moveTo(-0.68, -0.06);
    ctx.quadraticCurveTo(-1.08, -0.52 + wag * 0.16, -1.42 + wag * 0.15, -0.46);
    ctx.quadraticCurveTo(-1.20, 0, -1.42 + wag * 0.15, 0.46);
    ctx.quadraticCurveTo(-1.06, 0.48 + wag * 0.15, -0.68, 0.08);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 背鳍
    if (sp.shape !== "puffer" && sp.shape !== "shrimp") {
      ctx.fillStyle = sp.shape === "orca" ? "#1b2433" : dark;
      ctx.beginPath();
      ctx.moveTo(-0.36, -ratio * 0.72);
      const peak = (sp.shape === "shark" || sp.shape === "orca") ? -ratio * 1.62 : -ratio * 1.28;
      ctx.quadraticCurveTo(-0.08, peak + fin * 0.06, 0.28, -ratio * 0.72);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    if (sp.shape === "sawshark" || sp.shape === "sword" || sp.shape === "trumpet") {
      ctx.fillStyle = sp.shape === "sawshark" ? accent : main;
      ctx.beginPath();
      ctx.moveTo(0.76, -0.12);
      ctx.lineTo(sp.shape === "sword" ? 1.66 : 1.48, -0.02);
      ctx.lineTo(0.80, 0.12);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    const grad = ctx.createLinearGradient(0, -ratio, 0, ratio);
    grad.addColorStop(0, dark);
    grad.addColorStop(0.36, main);
    grad.addColorStop(0.82, belly);
    grad.addColorStop(1, belly);

    ctx.fillStyle = grad;
    ctx.beginPath();
    if (sp.shape === "manta") {
      ctx.moveTo(-0.96, 0);
      ctx.quadraticCurveTo(-0.18, -0.34, -0.36, -1.16 + wag * 0.16);
      ctx.quadraticCurveTo(0.56, -0.66, 1.02, 0);
      ctx.quadraticCurveTo(0.56, 0.56, -0.36, 1.08 + wag * 0.16);
      ctx.quadraticCurveTo(-0.22, 0.36, -0.96, 0);
    } else if (sp.shape === "dolphin") {
      ctx.moveTo(-0.94, 0.04);
      ctx.bezierCurveTo(-0.70, -0.82, 0.56, -0.96, 0.86, -0.18);
      ctx.quadraticCurveTo(1.12, -0.02, 1.04, 0.18);
      ctx.bezierCurveTo(0.82, 0.64, -0.30, 0.78, -0.94, 0.04);
    } else if (sp.shape === "chubby" || sp.shape === "puffer") {
      ctx.ellipse(0.02, 0, 0.96, ratio * 0.96, 0, 0, TAU);
    } else if (sp.shape === "seahorse") {
      ctx.moveTo(-0.42, 0.68);
      ctx.bezierCurveTo(-0.78, 0.12, -0.44, -0.88, 0.34, -0.72);
      ctx.bezierCurveTo(0.92, -0.58, 0.88, 0.36, 0.24, 0.68);
      ctx.quadraticCurveTo(-0.12, 0.90, -0.42, 0.68);
    } else {
      ctx.moveTo(-0.96, 0);
      ctx.bezierCurveTo(-0.72, -ratio * 1.12, 0.70, -ratio * 1.24, 1.0, -0.05);
      ctx.bezierCurveTo(1.06, ratio * 0.76, -0.22, ratio * 1.22, -0.96, 0);
    }
    ctx.closePath();
    ctx.fill();

    ctx.save();
    ctx.clip();
    if (sp.shape === "striped" || sp.shape === "butterfly" || sp.shape === "shark") {
      ctx.strokeStyle = accent;
      ctx.lineWidth = sp.shape === "striped" ? 0.16 : 0.12;
      for (const bx of [-0.46, -0.08, 0.30]) {
        ctx.beginPath();
        ctx.moveTo(bx, -1.1);
        ctx.quadraticCurveTo(bx + 0.18, 0, bx - 0.04, 1.1);
        ctx.stroke();
      }
    } else if (sp.shape === "orca") {
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.ellipse(0.32, -0.20, 0.22, 0.10, -0.2, 0, TAU);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(0.05, 0.34, 0.78, 0.26, 0, 0, TAU);
      ctx.fill();
    } else if (sp.shape === "puffer") {
      ctx.fillStyle = accent;
      for (let i = 0; i < 8; i += 1) {
        ctx.beginPath();
        ctx.arc(-0.48 + (i % 4) * 0.30, -0.34 + Math.floor(i / 4) * 0.42, 0.075, 0, TAU);
        ctx.fill();
      }
    } else if (sp.shape === "chubby" || sp.shape === "whale") {
      ctx.strokeStyle = "rgba(255, 255, 255, 0.45)";
      ctx.lineWidth = 0.08;
      for (const by of [-0.20, 0.04, 0.26]) {
        ctx.beginPath();
        ctx.moveTo(-0.55, by);
        ctx.quadraticCurveTo(0.0, by - 0.08, 0.42, by);
        ctx.stroke();
      }
    }
    ctx.fillStyle = "rgba(255, 255, 255, 0.28)";
    ctx.beginPath();
    ctx.ellipse(0.04, -ratio * 0.44, 0.50, ratio * 0.20, -0.08, 0, TAU);
    ctx.fill();
    ctx.restore();
    ctx.stroke();

    ctx.fillStyle = sp.shape === "orca" ? "#1d2636" : main;
    ctx.beginPath();
    ctx.ellipse(-0.08, ratio * 0.28, 0.26, 0.12, 0.32 + fin * 0.18, 0, TAU);
    ctx.fill();
    ctx.stroke();

    // 大白鲨/虎鲸追逐时张嘴露牙！
    if (sp.shape === "shark" || sp.shape === "sawshark" || (isChasing && sp.predator)) {
      ctx.fillStyle = isChasing ? "#ff5268" : "#ffffff";
      ctx.beginPath();
      ctx.moveTo(0.36, 0.14);
      ctx.lineTo(0.88, 0.14);
      ctx.lineTo(0.76, isChasing ? 0.38 : 0.28);
      ctx.lineTo(0.62, 0.22);
      ctx.lineTo(0.52, isChasing ? 0.38 : 0.28);
      ctx.lineTo(0.42, 0.20);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(0.56, -ratio * 0.18, 0.20, 0, TAU);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#0e1d36";
    ctx.beginPath();
    ctx.arc(0.61, -ratio * 0.18, 0.11, 0, TAU);
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(0.65, -ratio * 0.23, 0.046, 0, TAU);
    ctx.fill();

    if (isGolden) {
      ctx.fillStyle = "#ffe047";
      ctx.strokeStyle = "#8a5200";
      ctx.beginPath();
      ctx.moveTo(-0.14, -ratio * 0.90);
      ctx.lineTo(-0.22, -ratio * 1.44);
      ctx.lineTo(0.02, -ratio * 1.14);
      ctx.lineTo(0.16, -ratio * 1.48);
      ctx.lineTo(0.30, -ratio * 1.14);
      ctx.lineTo(0.44, -ratio * 1.38);
      ctx.lineTo(0.32, -ratio * 0.88);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    ctx.restore();
  }

  function mount(container, hostApi) {
    const records = loadRecords();
    const dexSet = new Set(records.dex);
    const motionPreference = window.matchMedia?.("(prefers-reduced-motion: reduce)");

    const root = document.createElement("section");
    root.className = "fish-4399-stage";
    root.innerHTML = `
      <style>
        .fish-4399-stage{
          position:relative;display:grid;justify-items:center;isolation:isolate;overflow:hidden;
          border:2px solid #d49a47;border-radius:24px;
          background:linear-gradient(180deg,#1eb8e8,#0c5a99);color:#fffdf6;
          box-shadow:0 18px 42px rgba(8,48,88,.30);font-family:"Microsoft YaHei UI",system-ui,sans-serif;
        }
        .fish-4399-stage canvas{display:block;width:100%;max-width:1060px;height:auto;outline:none}
        .fish-4399-stage [hidden]{display:none !important}
        .fish-4399-stage .f4-menu,.fish-4399-stage .f4-modal{
          position:absolute;inset:0;display:grid;place-items:center;padding:14px;z-index:18;
          background:radial-gradient(ellipse at 50% 35%,rgba(14,132,184,.76),rgba(6,38,72,.90));
          backdrop-filter:blur(7px);overflow:auto;
        }
        .fish-4399-stage .f4-card{
          width:min(100%,680px);max-height:min(94%,650px);overflow-y:auto;padding:20px 24px;border-radius:24px;text-align:center;
          background:linear-gradient(165deg,rgba(255,248,232,.96),rgba(247,225,184,.95));
          color:#3d220a;border:3px solid #c98632;box-shadow:0 24px 56px rgba(4,28,54,.45);
        }
        .fish-4399-stage .f4-head{display:flex;align-items:center;justify-content:center;gap:12px;margin-bottom:6px}
        .fish-4399-stage .f4-avatar{
          width:58px;height:58px;border-radius:50%;object-fit:cover;
          border:3px solid #e0912d;box-shadow:0 4px 14px rgba(176,102,20,.35);
        }
        .fish-4399-stage h2{margin:0;font-size:clamp(22px,3.2vw,31px);font-weight:900;color:#5a2808}
        .fish-4399-stage .f4-sub{margin:4px 0 10px;font-size:13px;line-height:1.55;color:#6e4320}
        .fish-4399-stage .f4-title-badge{
          display:inline-block;padding:4px 14px;border-radius:999px;margin-bottom:8px;
          background:linear-gradient(135deg,#f59e0b,#ea580c);color:#fff;font-size:12.5px;font-weight:800;
        }
        .fish-4399-stage .f4-records-strip{
          display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;margin-bottom:12px;
        }
        .fish-4399-stage .f4-rec-box{
          padding:6px 8px;border-radius:12px;background:rgba(255,255,255,.72);border:1px solid #e3be84;
          font-size:11.5px;color:#7a4b1f;
        }
        .fish-4399-stage .f4-rec-box b{display:block;font-size:15px;color:#5a2808;margin-top:1px}
        .fish-4399-stage .f4-sec-title{font-size:12px;font-weight:800;color:#8c4b14;margin:8px 0 6px}
        .fish-4399-stage .f4-skins{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;margin-bottom:10px}
        .fish-4399-stage .f4-skin{
          position:relative;cursor:pointer;padding:8px 6px;border-radius:14px;border:2px solid #dfb67c;
          background:#fffaf0;color:#4a260a;font:700 12.5px inherit;
          display:flex;flex-direction:column;align-items:center;gap:2px;
          transition:transform .14s ease,border-color .16s ease,background .16s ease;
        }
        .fish-4399-stage .f4-skin small{font-size:10.5px;font-weight:600;color:#8c5e35}
        .fish-4399-stage .f4-skin[aria-pressed="true"]{
          border-color:#e86a17;background:linear-gradient(160deg,#fff3d4,#ffdca1);
          box-shadow:0 5px 14px rgba(232,106,23,.26);transform:translateY(-2px);
        }
        .fish-4399-stage .f4-skin-tags{
          position:absolute;top:5px;right:5px;display:flex;gap:3px;pointer-events:none;
        }
        .fish-4399-stage .f4-skin-tag{
          padding:1px 5px;border-radius:999px;font-size:9.5px;font-weight:900;color:#fff;
          box-shadow:0 2px 5px rgba(0,0,0,.18);
        }
        .fish-4399-stage .f4-skin-tag.is-p1{background:#ea580c}
        .fish-4399-stage .f4-skin-tag.is-p2{background:#0284c7}
        .fish-4399-stage .f4-coop-bar{
          display:flex;justify-content:center;gap:10px;flex-wrap:wrap;margin:4px 0 9px;
          padding:8px 10px;border-radius:14px;background:rgba(255,244,224,.88);border:1.5px solid #ebca99;
        }
        .fish-4399-stage .f4-coop-tab{
          cursor:pointer;display:inline-flex;align-items:center;gap:6px;
          padding:6px 13px;border-radius:999px;border:2px solid #dfc192;background:#fff;
          color:#5d3411;font:800 12px inherit;transition:all .14s ease;
        }
        .fish-4399-stage .f4-coop-tab[data-slot="0"][aria-pressed="true"]{
          background:linear-gradient(135deg,#ff9438,#ea580c);color:#fff;border-color:transparent;
          box-shadow:0 4px 12px rgba(234,88,12,.26);
        }
        .fish-4399-stage .f4-coop-tab[data-slot="1"][aria-pressed="true"]{
          background:linear-gradient(135deg,#22b8cf,#0284c7);color:#fff;border-color:transparent;
          box-shadow:0 4px 12px rgba(2,132,199,.26);
        }
        .fish-4399-stage .f4-row-picks{display:flex;justify-content:center;gap:8px;flex-wrap:wrap;margin-bottom:10px}
        .fish-4399-stage .f4-pill{
          cursor:pointer;padding:7px 13px;border-radius:999px;font:700 12.5px inherit;
          border:2px solid #d49f59;background:#fff8eb;color:#5c2f0c;
        }
        .fish-4399-stage .f4-pill[aria-pressed="true"]{
          background:linear-gradient(135deg,#2bb8e8,#1982c4);color:#fff;border-color:#0e5c94;
          box-shadow:0 4px 12px rgba(25,130,196,.30);
        }
        .fish-4399-stage .f4-start{
          cursor:pointer;padding:11px 36px;border-radius:999px;border:none;font:900 16px inherit;
          background:linear-gradient(135deg,#ffaa3b,#ef5b25);color:#fffdf6;
          box-shadow:0 8px 22px rgba(239,91,37,.42);transition:transform .15s ease,filter .18s ease;
        }
        .fish-4399-stage .f4-start:hover{filter:brightness(1.07);transform:translateY(-1px)}
        .fish-4399-stage .f4-foot{
          width:100%;max-width:1060px;display:flex;align-items:center;justify-content:space-between;
          gap:10px;padding:8px 16px;box-sizing:border-box;
          background:linear-gradient(90deg,#5b3314,#78451b);border-top:2px solid #d49a47;font-size:12.5px;color:#fff0d4;
        }
        .fish-4399-stage .f4-foot-btns{display:flex;gap:8px}
        .fish-4399-stage .f4-fbtn{
          cursor:pointer;padding:5px 13px;border-radius:999px;font:700 12.5px inherit;
          border:1px solid #ffd89b;background:rgba(255,220,160,.18);color:#fff8eb;
        }
        .fish-4399-stage .f4-dex-grid{
          display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:7px;margin:12px 0 16px;text-align:center;max-height:295px;overflow-y:auto;padding-right:2px;
        }
        .fish-4399-stage .f4-dex-item{
          padding:7px 4px;border-radius:12px;border:1.5px solid #e2be86;background:#fffbf2;font-size:11.5px;color:#4a260a;
        }
        .fish-4399-stage .f4-dex-item.is-locked{opacity:.48;filter:grayscale(.9);background:#f3e6cf}
        .fish-4399-stage .f4-dex-dot{display:inline-block;width:12px;height:12px;border-radius:50%;margin-bottom:3px;border:1.5px solid #2b1a2e}
        .fish-4399-stage .f4-crown-card{
          width:min(100%,540px);padding:26px 28px;border-radius:26px;text-align:center;
          background:linear-gradient(160deg,#fff9e6,#ffe3a3);color:#4d2306;
          border:3px solid #f59e0b;box-shadow:0 24px 64px rgba(245,158,11,.45);
        }
        .fish-4399-stage .f4-crown-btns{display:flex;justify-content:center;gap:12px;flex-wrap:wrap;margin-top:16px}
        .fish-4399-stage .f4-btn-continue{
          cursor:pointer;padding:10px 22px;border-radius:999px;border:2px solid #0e7490;
          background:linear-gradient(135deg,#22d3ee,#0284c7);color:#fff;font:800 14.5px inherit;
        }
        .fish-4399-stage .f4-btn-victory{
          cursor:pointer;padding:10px 22px;border-radius:999px;border:none;
          background:linear-gradient(135deg,#f59e0b,#ea580c);color:#fff;font:800 14.5px inherit;
        }
      </style>
      <canvas tabindex="0" aria-label="大鱼吃小鱼终极典藏珊瑚海画面"></canvas>

      <div class="f4-menu">
        <div class="f4-card">
          <div class="f4-head">
            <img class="f4-avatar" src="${LULU_IMG_PRIMARY}" alt="噜噜">
            <h2>🐟 大鱼吃小鱼 · 珊瑚海典藏版</h2>
          </div>
          <div class="f4-title-badge" data-run-title hidden></div>
          <p class="f4-sub" data-msg>1:1 复刻 7k7k 慢享成长！45 种全员 3D 卡通海洋生物 · 5 大概率物种特性 · 上升气泡洋流 · 宇诺真人配音！</p>
          <div class="f4-records-strip" data-records></div>

          <div class="f4-sec-title">1. 模式与难度档位</div>
          <div class="f4-row-picks">
            <button type="button" class="f4-pill" data-mode="solo" aria-pressed="true">单人畅游（↑↓←→ / WASD）</button>
            <button type="button" class="f4-pill" data-mode="coop" aria-pressed="false">经典双人合作（P1 WASD / P2 方向键）</button>
          </div>
          <div class="f4-row-picks">
            ${Object.values(DIFFICULTIES).map((d) => `
              <button type="button" class="f4-pill" data-diff="${d.id}" aria-pressed="${d.id === "normal"}">${d.name}（${d.hint}）</button>
            `).join("")}
          </div>

          <div class="f4-sec-title" data-skin-title>2. 选择你的专属主角鱼（7 款可选，绝不与海里其他鱼撞脸）</div>
          <div class="f4-coop-bar" data-coop-bar hidden>
            <button type="button" class="f4-coop-tab" data-pick-slot="0" aria-pressed="true">
              <span>🟠 正在为 P1 选鱼（WASD）·</span>
              <b data-p1-name>3D 喷水小萌鲸</b>
            </button>
            <button type="button" class="f4-coop-tab" data-pick-slot="1" aria-pressed="false">
              <span>🔵 正在为 P2 选鱼（方向键）·</span>
              <b data-p2-name>3D 亮橙小丑鱼</b>
            </button>
          </div>
          <div class="f4-skins">
            ${HERO_SKINS.map((s, idx) => `
              <button type="button" class="f4-skin" data-skin="${s.id}" aria-pressed="${idx === 0}">
                <span class="f4-skin-tags" data-skin-tags="${s.id}"></span>
                ${s.sprite
                  ? `<img src="/static/img/fish3d/${s.sprite}" alt="${s.name}" style="width:44px;height:44px;object-fit:contain;" />`
                  : `<canvas data-capy-preview width="58" height="44" style="width:58px;height:44px;"></canvas>`}
                <span>${s.name}</span>
                <small>${s.desc}</small>
              </button>
            `).join("")}
          </div>

          <button type="button" class="f4-start" data-start>潜入珊瑚海</button>
        </div>
      </div>

      <div class="f4-modal" data-pause-modal hidden>
        <div class="f4-card">
          <h2>⏸️ 暂停休息 · 45 种 3D 超级海洋生物图鉴</h2>
          <p class="f4-sub" data-pause-summary></p>
          <div class="f4-dex-grid" data-dex-grid></div>
          <div class="f4-crown-btns">
            <button type="button" class="f4-btn-continue" data-resume>▶ 继续畅游（P）</button>
            <button type="button" class="f4-btn-victory" data-pause-end>结束本局结算</button>
          </div>
        </div>
      </div>

      <div class="f4-modal" data-crown-modal hidden>
        <div class="f4-crown-card">
          <div class="f4-title-badge">👑 OCEAN SOVEREIGN · 终极加冕</div>
          <h2 style="margin:4px 0 8px">你已经成为这片水域最强大的存在了！</h2>
          <p class="f4-sub" data-crown-desc></p>
          <div class="f4-crown-btns">
            <button type="button" class="f4-btn-continue" data-crown-continue>🌊 继续无尽称霸巡游</button>
            <button type="button" class="f4-btn-victory" data-crown-victory>🏆 荣耀大通关结算</button>
          </div>
        </div>
      </div>

      <div class="f4-foot">
        <span>按体型吃小躲大 · 🐟沙丁鱼风暴 · 💎沉船宝箱 · 🐢背橘海龟 · 🦪吐珠巨蚌 · 🐙害羞章鱼 · 按 P 看图鉴</span>
        <div class="f4-foot-btns">
          <button type="button" class="f4-fbtn" data-pause-btn hidden>⏸️ 图鉴/暂停</button>
          <button type="button" class="f4-fbtn" data-finish hidden>结束本局</button>
        </div>
      </div>
    `;
    container.append(root);

    const canvas = root.querySelector("canvas");
    const ctx = canvas.getContext("2d");
    const menu = root.querySelector(".f4-menu");
    const msgEl = root.querySelector("[data-msg]");
    const runTitleEl = root.querySelector("[data-run-title]");
    const recordsStrip = root.querySelector("[data-records]");
    const startBtn = root.querySelector("[data-start]");
    const pauseBtn = root.querySelector("[data-pause-btn]");
    const finishBtn = root.querySelector("[data-finish]");
    const pauseModal = root.querySelector("[data-pause-modal]");
    const pauseSummary = root.querySelector("[data-pause-summary]");
    const dexGrid = root.querySelector("[data-dex-grid]");
    const resumeBtn = root.querySelector("[data-resume]");
    const pauseEndBtn = root.querySelector("[data-pause-end]");
    const crownModal = root.querySelector("[data-crown-modal]");
    const crownDesc = root.querySelector("[data-crown-desc]");
    const crownContinueBtn = root.querySelector("[data-crown-continue]");
    const crownVictoryBtn = root.querySelector("[data-crown-victory]");
    const modeBtns = Array.from(root.querySelectorAll("[data-mode]"));
    const skinBtns = Array.from(root.querySelectorAll("[data-skin]"));
    const diffBtns = Array.from(root.querySelectorAll("[data-diff]"));
    const coopBar = root.querySelector("[data-coop-bar]");
    const skinTitleEl = root.querySelector("[data-skin-title]");
    const pickSlotBtns = Array.from(root.querySelectorAll("[data-pick-slot]"));
    const p1NameEl = root.querySelector("[data-p1-name]");
    const p2NameEl = root.querySelector("[data-p2-name]");
    const avatarEl = root.querySelector(".f4-avatar");
    avatarEl.addEventListener("error", () => { avatarEl.src = LULU_IMG_FALLBACK; }, { once: true });

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);

    const luluImg = new Image();
    let luluReady = false;
    luluImg.onload = () => { luluReady = true; };
    luluImg.onerror = () => { if (!luluImg.src.endsWith(LULU_IMG_FALLBACK)) luluImg.src = LULU_IMG_FALLBACK; };
    luluImg.src = LULU_IMG_PRIMARY;

    function renderRecordStrip() {
      recordsStrip.innerHTML = `
        <div class="f4-rec-box">历史最大体型<b>${Math.round(records.maxRadius)} cm</b></div>
        <div class="f4-rec-box">最高连吃纪录<b>${records.bestStreak} 连吃</b></div>
        <div class="f4-rec-box">累计吞噬鱼数<b>${records.totalEaten} 条</b></div>
        <div class="f4-rec-box">海洋生物图鉴<b>${dexSet.size} / ${NPC_SPECIES.length}</b></div>
      `;
    }
    renderRecordStrip();

    // 在开局选角卡片中实时绘制「全身 3D 划水小水豚」缩略预览（彻底告别圆头像！）
    const capyPreview = root.querySelector("[data-capy-preview]");
    if (capyPreview && fishRenderer && spriteBank) {
      const pctx = capyPreview.getContext("2d");
      if (pctx) {
        pctx.clearRect(0, 0, capyPreview.width, capyPreview.height);
        pctx.save();
        pctx.translate(capyPreview.width * 0.46, capyPreview.height * 0.56);
        fishRenderer.drawProcedural3DCreature(pctx, "hero_capy", 17.5, 0.6, 0, spriteBank);
        pctx.restore();
      }
    }

    function renderDexModal() {
      const biggest = Math.round(Math.max(...players.map((p) => p.radius), MIN_RADIUS));
      const pct = Math.min(100, Math.round(((biggest - MIN_RADIUS) / (SOVEREIGN_RADIUS - MIN_RADIUS)) * 100));
      pauseSummary.textContent = `当前体型 ${biggest}cm（称霸进度 ${pct}%）· 已点亮海洋图鉴 ${dexSet.size} / ${NPC_SPECIES.length} 种`;
      dexGrid.innerHTML = NPC_SPECIES.map((sp) => {
        const unlocked = dexSet.has(sp.id);
        return `
          <div class="f4-dex-item${unlocked ? "" : " is-locked"}">
            ${unlocked && sp.sprite
              ? `<img src="/static/img/fish3d/${sp.sprite}" alt="${sp.name}" style="width:36px;height:36px;object-fit:contain;filter:${sp.tint || "none"};" />`
              : `<span class="f4-dex-dot" style="background:${sp.main}"></span>`}
            <div>${unlocked ? sp.name : "？？？"}</div>
          </div>
        `;
      }).join("");
    }

    // Web Audio（0.88 响亮增益）+ 14 条宇诺真人语音引擎
    let audioCtx = null;
    let audioMaster = null;

    function syncAudioGain() {
      if (audioMaster && audioCtx) {
        const on = window.CapybaraArcadeAudio?.isSfxEnabled?.() !== false;
        audioMaster.gain.setValueAtTime(on ? 0.88 : 0, audioCtx.currentTime);
      }
    }
    function ensureAudio() {
      window.CapybaraArcadeAudio?.unlock?.();
      if (window.CapybaraArcadeAudio?.isSfxEnabled?.() === false) return null;
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      if (!audioCtx || audioCtx.state === "closed") {
        audioCtx = new AC();
        const comp = audioCtx.createDynamicsCompressor();
        comp.threshold.value = -10;
        comp.ratio.value = 4;
        comp.connect(audioCtx.destination);
        audioMaster = audioCtx.createGain();
        audioMaster.gain.value = 0.88;
        audioMaster.connect(comp);
      }
      if (audioCtx.state === "suspended") audioCtx.resume().catch(() => {});
      syncAudioGain();
      return audioCtx;
    }
    function playTone(f1, f2, dur, wave, vol, delay = 0) {
      const ac = ensureAudio();
      if (!ac || !audioMaster) return;
      const t = ac.currentTime + delay;
      const osc = ac.createOscillator();
      const g = ac.createGain();
      osc.type = wave;
      osc.frequency.setValueAtTime(f1, t);
      if (f2 && f2 !== f1) osc.frequency.exponentialRampToValueAtTime(Math.max(40, f2), t + dur);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(vol, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
      osc.connect(g);
      g.connect(audioMaster);
      osc.start(t);
      osc.stop(t + dur + 0.02);
    }
    function sfxEat(streak, bigMeal) {
      const b = 390 + Math.min(streak, 10) * 30;
      playTone(b, b * 1.48, 0.10, "triangle", bigMeal ? 0.44 : 0.34, 0);
      playTone(b * 1.5, b * 1.85, 0.09, "sine", 0.24, 0.04);
      if (bigMeal) playTone(165, 92, 0.14, "triangle", 0.38, 0.01);
    }
    function sfxRankUp() {
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => playTone(f, f * 1.03, 0.18, "triangle", 0.36, i * 0.065));
    }
    function sfxGolden() {
      [659.25, 880, 1046.5, 1318.5].forEach((f, i) => playTone(f, f * 1.04, 0.18, "sine", 0.38, i * 0.055));
    }
    function sfxItem() {
      playTone(587.33, 880, 0.13, "sine", 0.34, 0);
      playTone(880, 1174.66, 0.15, "triangle", 0.32, 0.07);
    }
    function sfxHit() {
      playTone(220, 78, 0.26, "sawtooth", 0.36, 0);
      playTone(148, 60, 0.22, "triangle", 0.30, 0.05);
    }

    const voiceCache = new Map();
    let activeVoiceAudio = null;
    let hitBag = [];
    [...HIT_VOICE_KEYS, "sovereign", "golden", "rankup", "gameover"].forEach((key) => {
      try {
        const a = new Audio(`${VOICE_BASE}${key}.mp3`);
        a.preload = "auto";
        voiceCache.set(key, a);
      } catch {}
    });

    function stopYunuoVoice() {
      if (activeVoiceAudio) {
        try { activeVoiceAudio.pause(); activeVoiceAudio.currentTime = 0; } catch {}
        activeVoiceAudio = null;
      }
    }
    function playYunuoVoice(key) {
      if (window.CapybaraArcadeAudio?.isSfxEnabled?.() === false) return;
      stopYunuoVoice();
      try {
        const a = voiceCache.get(key) || new Audio(`${VOICE_BASE}${key}.mp3`);
        a.currentTime = 0;
        a.volume = 0.98;
        activeVoiceAudio = a;
        a.play().catch(() => {});
      } catch {}
    }
    function playRandomHitVoice() {
      if (hitBag.length === 0) {
        hitBag = HIT_VOICE_KEYS.slice();
        for (let i = hitBag.length - 1; i > 0; i -= 1) {
          const j = Math.floor(Math.random() * (i + 1));
          [hitBag[i], hitBag[j]] = [hitBag[j], hitBag[i]];
        }
      }
      playYunuoVoice(hitBag.pop());
    }
    const unsubAudio = window.CapybaraArcadeAudio?.subscribe?.(() => {
      syncAudioGain();
      if (window.CapybaraArcadeAudio?.isSfxEnabled?.() === false) stopYunuoVoice();
    }) || (() => {});

    // 珊瑚海固定场景装饰
    const kelp = Array.from({ length: 16 }, (_, i) => ({
      x: 26 + i * 67 + rand(-10, 10),
      h: rand(80, 170),
      phase: rand(0, TAU),
      color: i % 2 === 0 ? "#24b55b" : "#1c9966",
      width: rand(10, 15),
    }));
    const tubeCorals = [
      { x: 145, color: "#8e7cf0", top: "#c6b8ff", tubes: [[0, 62], [-18, 44], [18, 50]] },
      { x: 258, color: "#ff729f", top: "#ffc2d6", tubes: [[0, 48], [-15, 34], [16, 38]] },
      { x: 840, color: "#4aa6ff", top: "#b5dcff", tubes: [[0, 56], [-16, 40], [17, 45]] },
      { x: 960, color: "#ff8ab8", top: "#ffd6e6", tubes: [[0, 52], [-17, 38], [16, 42]] },
    ];
    const floorStars = [
      { x: 420, y: FLOOR + 18, color: "#ff6b6b", r: 15 },
      { x: 730, y: FLOOR + 22, color: "#4dabf7", r: 13 },
    ];
    const bubbles = Array.from({ length: 28 }, () => ({
      x: rand(24, W - 24),
      y: rand(SURFACE + 10, FLOOR),
      r: rand(2.5, 6.5),
      spd: rand(16, 38),
      sway: rand(0, TAU),
    }));

    const pressed = new Set();
    let mode = "solo";
    let diffId = "normal";
    let selectedSkin = HERO_SKINS[0].id;
    let selectedSkinP2 = HERO_SKINS[1].id;
    let activePickSlot = 0;
    let running = false;
    let paused = false;
    let pausedByCrown = false;
    let disposed = false;
    let rafId = 0;
    let lastTs = 0;
    let worldTime = 0;

    let players = [];
    let fishes = [];
    let items = [];
    let particles = [];
    let floatTexts = [];
    let waveQueue = [];
    let bubbleStreams = [];
    let inkClouds = [];
    let chests = [];
    let clam = { x: 560, open: 0, timer: 5, hasPearl: true };
    let turtle = null;
    let octopus = null;

    let nextWaveTimer = 0.5;
    let nextItemTimer = 15;
    let nextGoldenTimer = 28;
    let nextWonderTimer = 42;
    let wonderIndex = 0;
    let nextCameoTimer = 18;
    let shake = 0;
    let totalEaten = 0;
    let runMaxStreak = 0;
    let sharksEaten = 0;
    let sardinesEaten = 0;
    let goldensEaten = 0;
    let sovereignAwarded = false;

    function curDiff() {
      return DIFFICULTIES[diffId] || DIFFICULTIES.normal;
    }

    function createPlayer(slot) {
      const skinId = slot === 0 ? selectedSkin : selectedSkinP2;
      return {
        slot,
        skinId,
        alive: true,
        reviveProgress: 0,
        reviveCount: 0,
        x: mode === "coop" ? (slot === 0 ? W * 0.36 : W * 0.64) : W * 0.5,
        y: H * 0.52,
        vx: 0,
        vy: 0,
        facing: slot === 0 ? 1 : -1,
        radius: MIN_RADIUS,
        targetRadius: MIN_RADIUS,
        rankLabel: getSizeRank(MIN_RADIUS),
        score: 0,
        lives: curDiff().lives,
        invuln: 2.2,
        shield: false,
        boostTimer: 0,
        magnetTimer: 0,
        frenzyTimer: 0,
        frenzyStreak: 0,
        phase: rand(0, TAU),
        growFlash: 0,
        chomp: 0,
        trail: [],
      };
    }

    function getReviveTarget(p) {
      return ((p.reviveCount || 0) + 1) * 10;
    }

    function spawnParticles(x, y, color, count, speed = 130) {
      for (let i = 0; i < count; i += 1) {
        const a = rand(0, TAU);
        const s = rand(speed * 0.35, speed);
        particles.push({
          x, y,
          vx: Math.cos(a) * s,
          vy: Math.sin(a) * s,
          r: rand(2.5, 6.2),
          color,
          life: rand(0.35, 0.78),
          maxLife: 0.78,
        });
      }
    }

    function addFloatText(x, y, text, color = "#fff4a8", big = false) {
      floatTexts.push({ x, y, text, color, big, life: big ? 1.1 : 0.85, maxLife: big ? 1.1 : 0.85 });
    }

    function maxAliveRadius() {
      let r = MIN_RADIUS;
      for (const p of players) if (p.alive && p.radius > r) r = p.radius;
      return r;
    }

    function minAliveRadius() {
      let r = Infinity;
      for (const p of players) if (p.alive && p.radius < r) r = p.radius;
      return r === Infinity ? MIN_RADIUS : r;
    }

    function sizeTiersForSpecies(sp) {
      if (sp.r <= 24.5) return [0.84, 1.14];
      if (sp.r <= 38.0) return [0.76, 1.00, 1.24];
      return [0.62, 0.82, 1.04, 1.26];
    }

    function pickNpcSpecies(playerR, forceEdible) {
      const edible = [];
      const mid = [];
      const giant = [];
      for (let i = 0; i < NPC_SPECIES.length; i += 1) {
        const sp = NPC_SPECIES[i];
        for (const scale of sizeTiersForSpecies(sp)) {
          const r = sp.r * scale;
          if (r < playerR * 0.95) edible.push({ kind: i, scale, r });
          else if (r <= playerR * 1.95) mid.push({ kind: i, scale, r });
          else giant.push({ kind: i, scale, r });
        }
      }
      if (forceEdible && edible.length > 0) {
        edible.sort((a, b) => a.r - b.r);
        const start = Math.max(0, edible.length - 10);
        return edible[randInt(start, edible.length - 1)];
      }
      const roll = Math.random();
      if (roll < 0.56 && edible.length > 0) return edible[randInt(0, edible.length - 1)];
      if (roll < 0.84 && mid.length > 0) return mid[randInt(0, mid.length - 1)];
      if (giant.length > 0) return giant[randInt(0, giant.length - 1)];
      const idx = randInt(0, NPC_SPECIES.length - 1);
      return { kind: idx, scale: 1, r: NPC_SPECIES[idx].r };
    }

    function scheduleNaturalWave() {
      const activeCount = fishes.filter((f) => !f.golden && !f.sardine).length;
      const coop = mode === "coop";
      if (activeCount >= (coop ? 28 : 18)) {
        nextWaveTimer = 1.4;
        return;
      }
      const maxR = maxAliveRadius();
      const minR = coop ? minAliveRadius() : maxR;
      const batchSize = coop ? randInt(5, 8) : randInt(3, 6);
      const usedY = [];
      let delayAcc = 0;

      for (let i = 0; i < batchSize; i += 1) {
        const forSmaller = coop && i % 2 === 1;
        const forceEdible = forSmaller || i < Math.ceil(batchSize * 0.62);
        const pick = pickNpcSpecies(forSmaller ? minR : maxR, forceEdible);
        const isGiant = pick.r >= 55;
        let laneY;
        if (isGiant) {
          laneY = Math.random() < 0.5 ? rand(SURFACE + pick.r + 10, SURFACE + pick.r + 58) : rand(FLOOR - pick.r - 58, FLOOR - pick.r - 12);
        } else {
          laneY = rand(SURFACE + pick.r + 18, FLOOR - pick.r - 18);
          for (let t = 0; t < 8; t += 1) {
            if (usedY.every((y) => Math.abs(y - laneY) >= 56)) break;
            laneY = rand(SURFACE + pick.r + 18, FLOOR - pick.r - 18);
          }
        }
        usedY.push(laneY);
        waveQueue.push({
          delay: delayAcc,
          kind: pick.kind,
          scale: pick.scale,
          y: clamp(laneY, SURFACE + pick.r + 8, FLOOR - pick.r - 8),
          fromLeft: Math.random() < 0.5,
        });
        delayAcc += rand(0.45, 0.95);
      }
      nextWaveTimer = delayAcc + (coop ? rand(1.4, 2.4) : rand(2.0, 3.2));
    }

    function spawnNpcNow(spec) {
      const sp = NPC_SPECIES[spec.kind];
      const scale = spec.scale || 1.0;
      const r = sp.r * scale;
      const dir = spec.fromLeft ? 1 : -1;
      const diffMul = sp.predator ? curDiff().predatorSpd : 1.0;
      const speedScale = clamp(1.12 - scale * 0.14, 0.82, 1.15) * diffMul;
      fishes.push({
        kind: spec.kind,
        sp,
        scale,
        r,
        pts: Math.round(sp.pts * scale),
        growth: sp.growth * scale,
        x: spec.fromLeft ? -r * 2.0 : W + r * 2.0,
        y: spec.y,
        vx: dir * sp.spd * speedScale * rand(0.86, 1.12),
        vy: 0,
        baseSpeed: sp.spd * speedScale,
        baseY: spec.y,
        bobAmp: r >= 55 ? rand(4, 10) : rand(7, 15),
        bobFreq: rand(0.9, 1.7),
        phase: rand(0, TAU),
        golden: false,
        sardine: false,
        chaseTimer: 0,
        chaseCooldown: 0,
      });
    }

    // 奇观 1：🐟 沙丁鱼风暴
    function triggerSardineStorm() {
      const fromLeft = Math.random() < 0.5;
      const centerY = rand(SURFACE + 110, FLOOR - 130);
      const sp = NPC_SPECIES[1];
      hostApi?.showToast?.("🐟 海洋奇观：沙丁鱼风暴来袭！快冲进去连吞！");
      for (let i = 0; i < 16; i += 1) {
        const y = clamp(centerY + rand(-68, 68), SURFACE + 30, FLOOR - 30);
        fishes.push({
          kind: 1,
          sp,
          scale: 0.72,
          r: 9.2,
          pts: 14,
          growth: 0.22,
          x: fromLeft ? -30 - i * 24 - rand(0, 14) : W + 30 + i * 24 + rand(0, 14),
          y,
          vx: (fromLeft ? 1 : -1) * 142,
          vy: 0,
          baseSpeed: 142,
          baseY: y,
          bobAmp: 12,
          bobFreq: 2.8,
          phase: rand(0, TAU),
          golden: false,
          sardine: true,
          chaseTimer: 0,
          chaseCooldown: 0,
        });
      }
    }

    // 奇观 2：💎 沉船宝箱
    function triggerSunkenChest() {
      if (chests.length >= 1) return;
      chests.push({ x: rand(170, W - 170), y: FLOOR - 10, life: 22, phase: 0 });
      hostApi?.showToast?.("💎 海底冒出金色沉船宝箱！快游过去顶开它！");
    }

    // 奇观 3：🫧 气泡上升洋流
    function triggerBubbleStream() {
      bubbleStreams.push({ x: rand(180, W - 180), w: 96, life: 14, phase: 0 });
      hostApi?.showToast?.("🫧 海底涌出上升气泡洋流，游进去轻松漂浮加速！");
    }

    function spawnGoldenFish() {
      const fromLeft = Math.random() < 0.5;
      const sp = NPC_SPECIES[1];
      fishes.push({
        kind: 1,
        sp,
        scale: 1,
        r: 15.5,
        pts: 260,
        growth: 1.8,
        x: fromLeft ? -40 : W + 40,
        y: rand(SURFACE + 70, FLOOR - 90),
        vx: (fromLeft ? 1 : -1) * 182,
        vy: 0,
        baseSpeed: 182,
        baseY: rand(SURFACE + 75, FLOOR - 95),
        bobAmp: 22,
        bobFreq: 2.5,
        phase: rand(0, TAU),
        golden: true,
        sardine: false,
        chaseTimer: 0,
        chaseCooldown: 0,
      });
    }

    function spawnPowerup(xOpt, yOpt) {
      if (items.length >= 3 && xOpt === undefined) return;
      const pool = ["star", "pearl", "orange"];
      const kind = pool[randInt(0, pool.length - 1)];
      items.push({
        kind,
        x: xOpt ?? rand(120, W - 120),
        y: yOpt ?? (SURFACE - 16),
        vy: xOpt !== undefined ? -26 : rand(32, 46),
        phase: rand(0, TAU),
        r: 17,
      });
    }

    function spawnCameo() {
      if (!turtle && Math.random() < 0.55) {
        const fromLeft = Math.random() < 0.5;
        turtle = {
          x: fromLeft ? -60 : W + 60,
          y: rand(SURFACE + 90, FLOOR - 140),
          vx: (fromLeft ? 1 : -1) * 34,
          phase: 0,
          heartCd: 0,
        };
      } else if (!octopus) {
        const fromLeft = Math.random() < 0.5;
        octopus = {
          x: fromLeft ? -42 : W + 42,
          y: rand(SURFACE + 140, FLOOR - 90),
          vx: (fromLeft ? 1 : -1) * 46,
          vy: 0,
          spooked: false,
          phase: 0,
        };
      }
    }

    function resetGame() {
      players = mode === "coop" ? [createPlayer(0), createPlayer(1)] : [createPlayer(0)];
      fishes = [];
      items = [];
      particles = [];
      floatTexts = [];
      waveQueue = [];
      bubbleStreams = [];
      inkClouds = [];
      chests = [];
      turtle = null;
      octopus = null;
      clam = { x: 540, open: 0, timer: 4, hasPearl: true };
      worldTime = 0;
      shake = 0;
      totalEaten = 0;
      runMaxStreak = 0;
      sharksEaten = 0;
      sardinesEaten = 0;
      goldensEaten = 0;
      sovereignAwarded = false;
      paused = false;
      pausedByCrown = false;
      pauseModal.hidden = true;
      crownModal.hidden = true;
      nextWaveTimer = 0.4;
      nextItemTimer = rand(15, 21);
      nextGoldenTimer = rand(26, 36);
      nextWonderTimer = rand(36, 46);
      nextCameoTimer = rand(14, 22);

      for (let i = 0; i < 4; i += 1) {
        spawnNpcNow({ kind: i % 4, scale: 0.9, y: SURFACE + 82 + i * 104 + rand(-14, 14), fromLeft: i % 2 === 0 });
      }
      scheduleNaturalWave();
    }

    function computeRunTitle() {
      if (sovereignAwarded) return "👑 水域最强存在";
      if (sharksEaten >= 3) return "🦈 深海巨鲨克星";
      if (sardinesEaten >= 12) return "🐟 沙丁鱼风暴清道夫";
      if (goldensEaten >= 2) return "✨ 黄金鱼大赢家";
      if (runMaxStreak >= 10) return "🌈 珊瑚海连击收割机";
      if (totalEaten >= 40) return "🌊 珊瑚海资深猎手";
      return "🐠 珊瑚海探险新星";
    }

    function persistProgress() {
      const biggest = Math.max(...players.map((p) => p.radius), MIN_RADIUS);
      records.maxRadius = Math.max(records.maxRadius, Math.round(biggest));
      records.bestStreak = Math.max(records.bestStreak, runMaxStreak);
      records.dex = Array.from(dexSet);
      saveRecords(records);
      renderRecordStrip();

    // 在开局选角卡片中实时绘制「全身 3D 划水小水豚」缩略预览（彻底告别圆头像！）
    const capyPreview = root.querySelector("[data-capy-preview]");
    if (capyPreview && fishRenderer && spriteBank) {
      const pctx = capyPreview.getContext("2d");
      if (pctx) {
        pctx.clearRect(0, 0, capyPreview.width, capyPreview.height);
        pctx.save();
        pctx.translate(capyPreview.width * 0.46, capyPreview.height * 0.56);
        fishRenderer.drawProcedural3DCreature(pctx, "hero_capy", 17.5, 0.6, 0, spriteBank);
        pctx.restore();
      }
    }
    }

    function endGame(isVictory = false) {
      if (!running && !paused && !pausedByCrown) return;
      running = false;
      paused = false;
      pausedByCrown = false;
      pauseModal.hidden = true;
      crownModal.hidden = true;
      pauseBtn.hidden = true;
      finishBtn.hidden = true;
      persistProgress();

      const finalScore = Math.max(0, Math.round(players.reduce((s, p) => s + p.score, 0)));
      const biggest = Math.round(Math.max(...players.map((p) => p.radius)));
      const title = computeRunTitle();
      runTitleEl.textContent = `🏅 本局称号：${title}`;
      runTitleEl.hidden = false;

      if (isVictory) {
        msgEl.textContent = `👑 荣耀大通关！总分 ${finalScore} 分 · 终极体型 ${biggest}cm · 本局吞噬 ${totalEaten} 条 · 图鉴 ${dexSet.size}/${NPC_SPECIES.length}`;
      } else {
        playYunuoVoice("gameover");
        msgEl.textContent = `本局总分 ${finalScore} 分 · 最大体型 ${biggest}cm · 最高 ${runMaxStreak} 连吃 · 图鉴 ${dexSet.size}/${NPC_SPECIES.length}`;
      }
      startBtn.textContent = "再来一局";
      menu.hidden = false;
      hostApi?.reportScore?.(finalScore, { mode, difficulty: diffId, maxRadius: biggest, fishEaten: totalEaten, sovereign: sovereignAwarded });
    }

    function togglePause() {
      if (!running && !paused) return;
      if (pausedByCrown) return;
      paused = !paused;
      if (paused) {
        running = false;
        pressed.clear();
        renderDexModal();
        pauseModal.hidden = false;
      } else {
        pauseModal.hidden = true;
        running = true;
        canvas.focus();
      }
    }

    function updatePlayerInput(p, dt) {
      let ax = 0;
      let ay = 0;
      const useWASD = mode === "solo" || p.slot === 0;
      const useArrows = mode === "solo" || p.slot === 1;
      if (useWASD) {
        if (pressed.has("KeyA")) ax -= 1;
        if (pressed.has("KeyD")) ax += 1;
        if (pressed.has("KeyW")) ay -= 1;
        if (pressed.has("KeyS")) ay += 1;
      }
      if (useArrows) {
        if (pressed.has("ArrowLeft")) ax -= 1;
        if (pressed.has("ArrowRight")) ax += 1;
        if (pressed.has("ArrowUp")) ay -= 1;
        if (pressed.has("ArrowDown")) ay += 1;
      }
      const mag = Math.hypot(ax, ay);
      if (mag > 0) { ax /= mag; ay /= mag; }

      const maxSpeed = (254 - (p.radius - MIN_RADIUS) * 0.38) * (p.boostTimer > 0 ? 1.28 : 1);
      p.vx += ax * 1140 * dt;
      p.vy += ay * 1140 * dt;

      // 气泡洋流温柔托浮 + 踩中洋流顺势加速躲避大鱼！
      for (const bs of bubbleStreams) {
        if (Math.abs(p.x - bs.x) < bs.w * 0.62) {
          p.vy -= 360 * dt;
          p.boostTimer = Math.max(p.boostTimer, 0.35);
          if (Math.random() < 0.35) {
            particles.push({ x: p.x + rand(-10, 10), y: p.y + 8, vx: rand(-18, 18), vy: rand(-90, -40), r: rand(2.5, 5), color: "#bae6fd", life: 0.45, maxLife: 0.45 });
          }
        }
      }

      const drag = Math.exp(-5.6 * dt);
      p.vx *= drag;
      p.vy *= drag;

      const sp = Math.hypot(p.vx, p.vy);
      if (sp > maxSpeed) { p.vx = (p.vx / sp) * maxSpeed; p.vy = (p.vy / sp) * maxSpeed; }

      if (ax !== 0) p.facing = ax > 0 ? 1 : -1;
      else if (Math.abs(p.vx) > 20) p.facing = p.vx > 0 ? 1 : -1;

      p.radius += (p.targetRadius - p.radius) * Math.min(1, dt * 4.5);
      p.x = clamp(p.x + p.vx * dt, p.radius * 0.9, W - p.radius * 0.9);
      p.y = clamp(p.y + p.vy * dt, SURFACE + p.radius * 0.65, FLOOR - p.radius * 0.65);
      p.phase += (4.8 + sp * 0.03) * dt;
      if (p.invuln > 0) p.invuln = Math.max(0, p.invuln - dt);
      if (p.boostTimer > 0) p.boostTimer = Math.max(0, p.boostTimer - dt);
      if (p.magnetTimer > 0) p.magnetTimer = Math.max(0, p.magnetTimer - dt);
      if (p.growFlash > 0) p.growFlash = Math.max(0, p.growFlash - dt * 1.4);
      if (p.chomp > 0) p.chomp = Math.max(0, p.chomp - dt * 4.5);
      if (p.frenzyTimer > 0) {
        p.frenzyTimer = Math.max(0, p.frenzyTimer - dt);
        if (p.frenzyTimer === 0) p.frenzyStreak = 0;
      }

      // 5 连吃彩虹星尘尾迹
      if (p.frenzyStreak >= 5 && Math.random() < 0.55) {
        const hue = (worldTime * 180 + rand(0, 50)) % 360;
        particles.push({
          x: p.x - p.facing * p.radius * 0.95,
          y: p.y + rand(-p.radius * 0.25, p.radius * 0.25),
          vx: -p.facing * rand(18, 45),
          vy: rand(-16, 16),
          r: rand(2.5, 5.2),
          color: `hsl(${hue}, 95%, 72%)`,
          life: 0.45,
          maxLife: 0.45,
        });
      }
    }

    function applySlowGrowth(p, baseGrowth) {
      const progress = clamp((p.targetRadius - MIN_RADIUS) / (MAX_RADIUS - MIN_RADIUS), 0, 1);
      const damp = 1 / (1 + progress * 2.3);
      const delta = baseGrowth * 0.34 * damp;
      const prevRank = p.rankLabel;
      p.targetRadius = clamp(p.targetRadius + delta, MIN_RADIUS, MAX_RADIUS);
      const nextRank = getSizeRank(p.targetRadius);
      if (nextRank !== prevRank) {
        p.rankLabel = nextRank;
        p.growFlash = 1.0;
        sfxRankUp();
        spawnParticles(p.x, p.y, "#ffe26a", 24, 185);
        if (p.targetRadius >= SOVEREIGN_RADIUS && !sovereignAwarded) {
          sovereignAwarded = true;
          pausedByCrown = true;
          running = false;
          pressed.clear();
          persistProgress();
          const totalScore = Math.round(players.reduce((s, pl) => s + pl.score, 0));
          crownDesc.textContent = `当前总分 ${totalScore} 分 · 已吞噬 ${totalEaten} 条海洋生物 · 图鉴 ${dexSet.size}/${NPC_SPECIES.length}！整片珊瑚海已由你主宰！`;
          crownModal.hidden = false;
          for (let k = 0; k < 5; k += 1) {
            spawnParticles(rand(160, W - 160), rand(150, H - 150), k % 2 === 0 ? "#ffe066" : "#ff8fab", 24, 210);
          }
          playYunuoVoice("sovereign");
        } else {
          playYunuoVoice("rankup");
          hostApi?.showToast?.(`🌊 体型突破！晋升「${nextRank}」`);
        }
      }
    }

    function step(dt) {
      worldTime += dt;
      if (shake > 0) shake = Math.max(0, shake - dt * 8);

      for (const b of bubbles) {
        b.y -= b.spd * dt;
        b.x += Math.sin(worldTime * 1.5 + b.sway) * 8 * dt;
        if (b.y < SURFACE - 6) { b.y = FLOOR + rand(2, 16); b.x = rand(24, W - 24); }
      }
      for (let i = particles.length - 1; i >= 0; i -= 1) {
        const pt = particles[i];
        pt.x += pt.vx * dt; pt.y += pt.vy * dt;
        pt.vx *= Math.exp(-3 * dt); pt.vy *= Math.exp(-3 * dt);
        pt.life -= dt;
        if (pt.life <= 0) particles.splice(i, 1);
      }
      for (let i = floatTexts.length - 1; i >= 0; i -= 1) {
        const ft = floatTexts[i];
        ft.y -= 36 * dt;
        ft.life -= dt;
        if (ft.life <= 0) floatTexts.splice(i, 1);
      }

      if (!running) return;

      // 波次、奇观与彩蛋生物调度
      for (let i = waveQueue.length - 1; i >= 0; i -= 1) {
        waveQueue[i].delay -= dt;
        if (waveQueue[i].delay <= 0) { spawnNpcNow(waveQueue[i]); waveQueue.splice(i, 1); }
      }
      nextWaveTimer -= dt;
      if (nextWaveTimer <= 0) scheduleNaturalWave();

      nextItemTimer -= dt;
      if (nextItemTimer <= 0) { spawnPowerup(); nextItemTimer = rand(16, 23); }

      nextGoldenTimer -= dt;
      if (nextGoldenTimer <= 0) { spawnGoldenFish(); nextGoldenTimer = rand(30, 42); }

      nextWonderTimer -= dt;
      if (nextWonderTimer <= 0) {
        const which = wonderIndex % 3;
        wonderIndex += 1;
        if (which === 0) triggerBubbleStream();
        else if (which === 1) triggerSardineStorm();
        else triggerBubbleStream();
        nextWonderTimer = rand(24, 34);
      }

      nextCameoTimer -= dt;
      if (nextCameoTimer <= 0) { spawnCameo(); nextCameoTimer = rand(24, 34); }

      // 墨雾局部挡视野粒子云倒计时
      for (let i = inkClouds.length - 1; i >= 0; i -= 1) {
        const ic = inkClouds[i];
        ic.life -= dt;
        ic.r += dt * 16;
        if (ic.life <= 0) inkClouds.splice(i, 1);
      }

      // 气泡洋流更新（定时多发一缕柔和上升洋流，方便走位躲大鲨鱼）
      for (let i = bubbleStreams.length - 1; i >= 0; i -= 1) {
        const bs = bubbleStreams[i];
        bs.life -= dt;
        bs.phase += dt * 4;
        if (Math.random() < 0.5) {
          particles.push({ x: bs.x + rand(-bs.w * 0.4, bs.w * 0.4), y: FLOOR - 8, vx: rand(-8, 8), vy: rand(-140, -90), r: rand(3, 6), color: "rgba(220,252,255,0.8)", life: 0.9, maxLife: 0.9 });
        }
        if (bs.life <= 0) bubbleStreams.splice(i, 1);
      }

      // 巨型海蚌张合吐珍珠
      clam.timer -= dt;
      if (clam.timer <= 0) {
        clam.open = clam.open > 0 ? 0 : 1;
        clam.timer = clam.open ? 6.5 : 8.5;
        if (clam.open) clam.hasPearl = true;
      }

      for (const p of players) if (p.alive) updatePlayerInput(p, dt);

      // 巨型海蚌珍珠交互
      if (clam.open && clam.hasPearl) {
        for (const p of players) {
          if (!p.alive) continue;
          if (Math.hypot(p.x - clam.x, p.y - (FLOOR - 14)) < p.radius + 26) {
            clam.hasPearl = false;
            sfxItem();
            if (!p.shield) {
              p.shield = true;
              addFloatText(clam.x, FLOOR - 42, "🦪 珍珠护盾!", "#a8f3ff", true);
            } else {
              const pts = Math.round(120 * curDiff().scoreMul);
              p.score += pts;
              addFloatText(clam.x, FLOOR - 42, `🦪 +${pts}`, "#ffe885", true);
            }
            spawnParticles(clam.x, FLOOR - 20, "#bff5ff", 18, 160);
            break;
          }
        }
      }

      // 沉船宝箱交互
      for (let i = chests.length - 1; i >= 0; i -= 1) {
        const ch = chests[i];
        ch.life -= dt;
        ch.phase += dt * 3;
        if (ch.life <= 0) { chests.splice(i, 1); continue; }
        for (const p of players) {
          if (!p.alive) continue;
          if (Math.hypot(p.x - ch.x, p.y - ch.y) < p.radius + 28) {
            sfxGolden();
            const pts = Math.round(180 * curDiff().scoreMul);
            p.score += pts;
            addFloatText(ch.x, ch.y - 30, `💎 宝箱 +${pts}!`, "#ffe466", true);
            spawnParticles(ch.x, ch.y - 10, "#ffd84d", 24, 190);
            spawnPowerup(ch.x, ch.y - 24);
            chests.splice(i, 1);
            break;
          }
        }
      }

      // 彩蛋生物：🐢 背橘大海龟（无害爱心） & 🐙 害羞小章鱼（靠近喷紫墨泡泡溜走）
      if (turtle) {
        turtle.x += turtle.vx * dt;
        turtle.phase += dt * 2.4;
        if (turtle.heartCd > 0) turtle.heartCd -= dt;
        for (const p of players) {
          if (p.alive && turtle.heartCd <= 0 && Math.hypot(p.x - turtle.x, p.y - turtle.y) < p.radius + 36) {
            turtle.heartCd = 1.6;
            addFloatText(turtle.x, turtle.y - 28, "💛 贴贴海龟!", "#ffd6e7", false);
            spawnParticles(turtle.x, turtle.y - 10, "#ff8fb1", 10, 95);
          }
        }
        if ((turtle.vx > 0 && turtle.x > W + 90) || (turtle.vx < 0 && turtle.x < -90)) turtle = null;
      }
      if (octopus) {
        octopus.phase += dt * 4.5;
        if (!octopus.spooked) {
          for (const p of players) {
            if (p.alive && Math.hypot(p.x - octopus.x, p.y - octopus.y) < p.radius + 78) {
              octopus.spooked = true;
              octopus.vx = (octopus.x >= p.x ? 1 : -1) * 195;
              octopus.vy = -65;
              sfxEat(2, false);
              spawnParticles(octopus.x, octopus.y, "#9d5cff", 18, 120);
              addFloatText(octopus.x, octopus.y - 24, "🐙 噗叽逃走!", "#d8b4fe", false);
              break;
            }
          }
        }
        octopus.x += octopus.vx * dt;
        octopus.y = clamp(octopus.y + octopus.vy * dt, SURFACE + 30, FLOOR - 30);
        if (octopus.x > W + 90 || octopus.x < -90) octopus = null;
      }

      // 海洋道具拾取
      for (let i = items.length - 1; i >= 0; i -= 1) {
        const it = items[i];
        it.vy = Math.min(44, it.vy + 30 * dt);
        it.y += it.vy * dt;
        it.phase += dt * 3;
        it.x += Math.sin(it.phase) * 14 * dt;
        if (it.y > FLOOR + 24) { items.splice(i, 1); continue; }
        for (const p of players) {
          if (!p.alive) continue;
          if (Math.hypot(p.x - it.x, p.y - it.y) < p.radius + it.r) {
            sfxItem();
            if (it.kind === "star") {
              p.lives = Math.min(6, p.lives + 1);
              addFloatText(it.x, it.y - 18, "♥ +1 生命", "#ff8ca8", false);
              spawnParticles(it.x, it.y, "#ff8ca8", 16, 150);
            } else if (it.kind === "pearl") {
              p.shield = true;
              addFloatText(it.x, it.y - 18, "💎 珍珠护盾", "#9bf0ff", false);
              spawnParticles(it.x, it.y, "#9bf0ff", 16, 150);
            } else {
              p.boostTimer = 6.0;
              p.frenzyTimer = Math.max(p.frenzyTimer, 5.5);
              addFloatText(it.x, it.y - 18, "🍊 畅游加速", "#ffd25a", false);
              spawnParticles(it.x, it.y, "#ffd25a", 16, 150);
            }
            items.splice(i, 1);
            break;
          }
        }
      }

      // 45 种海洋生物 AI（含 5 大概率性物种特性：章鱼喷墨、剑鱼冲刺、河豚鼓刺、水母电光+吸鱼磁铁、大鲨红光猛扑！）
      const eatenNpcIdx = new Set();
      for (let i = fishes.length - 1; i >= 0; i -= 1) {
        if (eatenNpcIdx.has(i)) continue;
        const f = fishes[i];
        if (f.origR == null) f.origR = f.r;
        if (f.traitCd == null) f.traitCd = rand(0.6, 1.8);
        f.phase += dt * (f.golden ? 9.2 : f.chaseTimer > 0 || f.burstTimer > 0 ? 8.2 : 5.2);
        if (f.chaseCooldown > 0) f.chaseCooldown -= dt;
        if (f.traitCd > 0) f.traitCd -= dt;
        if (f.burstTimer > 0) f.burstTimer = Math.max(0, f.burstTimer - dt);
        if (f.sparkTimer > 0) f.sparkTimer = Math.max(0, f.sparkTimer - dt);
        if (f.telegraphTimer > 0) {
          f.telegraphTimer = Math.max(0, f.telegraphTimer - dt);
          if (f.telegraphTimer === 0 && f.lungeDir) {
            f.vx = f.lungeDir.x * f.baseSpeed * 2.15;
            f.vy = f.lungeDir.y * f.baseSpeed * 1.45;
            f.chaseTimer = 0.85;
            f.lungeDir = null;
          }
        }
        if (f.puffTimer > 0) {
          f.puffTimer = Math.max(0, f.puffTimer - dt);
          const targetR = f.puffTimer > 0 ? f.origR * 1.32 : f.origR;
          f.r += (targetR - f.r) * Math.min(1, dt * 8);
        }

        // 玩家水母磁铁（4 秒吸鱼小磁铁）：温柔把附近可吃小鱼吸向玩家
        for (const p of players) {
          if (!p.alive || p.magnetTimer <= 0) continue;
          if (p.radius > f.r * 1.02) {
            const md = Math.hypot(p.x - f.x, p.y - f.y);
            if (md > 12 && md < 220) {
              f.vx += ((p.x - f.x) / md) * 320 * dt;
              f.vy += ((p.y - f.y) / md) * 320 * dt;
            }
          }
        }

        // 5 大概率性物种特性触发（自然、公平、不烦人！）
        if (f.sp.trait && !f.golden && f.traitCd <= 0) {
          const pNear = players.find((p) => p.alive && Math.hypot(p.x - f.x, p.y - f.y) < p.radius + f.r + 115);
          if (pNear) {
            f.traitCd = rand(4.5, 7.0);
            if (f.sp.trait === "ink_escape" && pNear.radius > f.r * 0.95 && Math.random() < 0.30) {
              // 🐙 章鱼 30% 概率喷半透明墨雾局部挡视野 2.5 秒并反向喷射逃跑
              inkClouds.push({ x: f.x, y: f.y, r: Math.max(46, f.r * 1.45), life: 2.5, maxLife: 2.5 });
              const away = Math.atan2(f.y - pNear.y, f.x - pNear.x);
              f.vx = Math.cos(away) * f.baseSpeed * 2.1;
              f.vy = Math.sin(away) * f.baseSpeed * 1.5;
              spawnParticles(f.x, f.y, "#4c1d95", 14, 110);
              addFloatText(f.x, f.y - f.r - 8, "🐙 喷墨溜了!", "#d8b4fe", false);
            } else if (f.sp.trait === "speed_burst" && Math.random() < 0.35) {
              // 🗡️ 剑鱼 35% 概率流线高速冲刺
              f.burstTimer = 1.25;
              f.vx = (f.vx >= 0 ? 1 : -1) * f.baseSpeed * 2.05;
            } else if (f.sp.trait === "puff_spikes" && Math.random() < 0.35) {
              // 🐡 河豚 35% 概率突然鼓成大刺球 2.5 秒
              f.puffTimer = 2.5;
              spawnParticles(f.x, f.y, "#fde047", 10, 95);
            } else if (f.sp.trait === "jelly_magnet" && Math.random() < 0.25) {
              // 🪼 水母 25% 概率闪一下微弱电光环
              f.sparkTimer = 0.9;
              spawnParticles(f.x, f.y, "#7dd3fc", 10, 90);
            } else if (f.sp.trait === "shark_lunge" && f.r > pNear.radius * 1.04 && pNear.invuln <= 0 && Math.random() < 0.25) {
              // 🦈 大白鲨/锤头鲨 25% 概率红光前摇 0.55 秒短猛扑
              const dx = pNear.x - f.x;
              const dy = pNear.y - f.y;
              const dd = Math.max(1, Math.hypot(dx, dy));
              f.telegraphTimer = 0.55;
              f.lungeDir = { x: dx / dd, y: dy / dd };
              f.vx *= 0.35;
              f.vy *= 0.35;
            }
          }
        }

        // 仅大型掠食者（比玩家大）靠近时触发短暂 1.5 秒小追逐
        if (f.sp.predator && !f.golden) {
          let targetP = null;
          let bestD = 225;
          for (const p of players) {
            if (!p.alive || p.invuln > 0 || f.r <= p.radius * 1.04) continue;
            const d = Math.hypot(p.x - f.x, p.y - f.y);
            if (d < bestD) { bestD = d; targetP = p; }
          }
          if (targetP && f.chaseTimer <= 0 && f.chaseCooldown <= 0 && Math.random() < curDiff().chaseChance * dt * 2.5) {
            f.chaseTimer = 1.5;
            f.chaseCooldown = 5.5;
          }
          if (f.chaseTimer > 0 && targetP) {
            f.chaseTimer -= dt;
            const dx = targetP.x - f.x;
            const dy = targetP.y - f.y;
            const dist = Math.max(1, Math.hypot(dx, dy));
            const chaseSpd = f.baseSpeed * 1.48;
            f.vx += ((dx / dist) * chaseSpd - f.vx) * Math.min(1, dt * 3.5);
            f.vy += ((dy / dist) * chaseSpd - f.vy) * Math.min(1, dt * 3.5);
          } else {
            f.chaseTimer = 0;
            f.vy *= Math.exp(-3 * dt);
            const cruiseDir = f.vx >= 0 ? 1 : -1;
            f.vx += (cruiseDir * f.baseSpeed - f.vx) * Math.min(1, dt * 2.2);
          }
        }

        f.x += f.vx * dt;
        f.baseY = clamp(f.baseY + f.vy * dt, SURFACE + f.r + 8, FLOOR - f.r - 8);
        f.y = clamp(f.baseY + Math.sin(worldTime * f.bobFreq + f.phase * 0.22) * f.bobAmp, SURFACE + f.r * 0.7, FLOOR - f.r * 0.7);

        if (f.golden && Math.random() < 0.45) {
          particles.push({ x: f.x, y: f.y, vx: rand(-24, 24), vy: rand(-24, 24), r: rand(2, 4), color: "#ffe577", life: 0.4, maxLife: 0.4 });
        }
        if ((f.vx > 0 && f.x > W + f.r * 2.6) || (f.vx < 0 && f.x < -f.r * 2.6)) {
          eatenNpcIdx.add(i);
          continue;
        }

        // 真实生态弱肉强食：巨鲨/虎鲸顺口吞掉撞到嘴边的迷你 NPC 鱼
        if (f.sp.predator && f.r >= 52) {
          for (let j = 0; j < fishes.length; j += 1) {
            if (j === i || eatenNpcIdx.has(j)) continue;
            const prey = fishes[j];
            if (prey.golden || prey.r >= f.r * 0.55) continue;
            if (Math.hypot(f.x + (f.vx >= 0 ? f.r * 0.5 : -f.r * 0.5) - prey.x, f.y - prey.y) < f.r * 0.55 + prey.r) {
              eatenNpcIdx.add(j);
              spawnParticles(prey.x, prey.y, prey.sp.main, 6, 85);
            }
          }
        }

        // 玩家碰撞与严格物理体型吞噬
        for (const p of players) {
          if (!p.alive || eatenNpcIdx.has(i)) continue;
          const dist = Math.hypot(p.x - f.x, p.y - f.y);
          if (dist >= (p.radius + f.r) * 0.72) continue;

          const canEat = f.golden || p.radius >= SOVEREIGN_RADIUS || p.radius > f.r * 1.02;
          if (canEat) {
            eatenNpcIdx.add(i);
            totalEaten += 1;
            records.totalEaten += 1;
            if (!f.golden && !f.sardine) {
              if (!dexSet.has(f.sp.id)) {
                dexSet.add(f.sp.id);
                addFloatText(f.x, f.y - 34, `📖 新图鉴：${f.sp.name}`, "#9bf6ff", true);
              }
              if (f.sp.predator) sharksEaten += 1;
            }
            if (f.sardine) sardinesEaten += 1;
            if (f.golden) goldensEaten += 1;

            p.chomp = 1.0;
            p.frenzyStreak = Math.min(20, p.frenzyStreak + 1);
            if (p.frenzyStreak > runMaxStreak) runMaxStreak = p.frenzyStreak;
            p.frenzyTimer = 3.6;

            const bigMeal = !f.golden && !f.sardine && f.r >= p.radius * 0.76;
            const scoreMult = (p.frenzyStreak >= 8 ? 3 : p.frenzyStreak >= 4 ? 2 : 1) * curDiff().scoreMul * (bigMeal ? 1.35 : 1);
            const pts = Math.round((f.golden ? 260 : (f.pts || f.sp.pts)) * scoreMult);
            p.score += pts;
            // 因刷鱼更热闹，微调成长倍率至 0.86× 以保持原汁原味的舒服慢成长节奏
            applySlowGrowth(p, (f.golden ? 1.8 : (f.growth || f.sp.growth)) * 0.86);

            // 🪼 吃掉水母赠送 4 秒吸鱼小磁铁！
            if (f.sp.trait === "jelly_magnet") {
              p.magnetTimer = Math.max(p.magnetTimer || 0, 4.0);
              addFloatText(f.x, f.y - 30, "🧲 水母磁铁 4s!", "#7dd3fc", false);
            }

            if (f.golden) {
              sfxGolden();
              playYunuoVoice("golden");
              spawnParticles(f.x, f.y, "#ffe46b", 26, 200);
              addFloatText(f.x, f.y - 16, `👑 +${pts}`, "#ffe066", true);
            } else {
              sfxEat(p.frenzyStreak, bigMeal);
              spawnParticles(f.x, f.y, f.sp.main, bigMeal ? 18 : 10, bigMeal ? 165 : 120);
              if (bigMeal) {
                shake = Math.max(shake, 0.6);
                addFloatText(f.x, f.y - 18, `💥 极限大餐 +${pts}`, "#ffd166", true);
              } else {
                addFloatText(f.x, f.y - 12, `+${pts}`, "#fff7cc", false);
              }
            }

            if (mode === "coop") {
              const mate = players[1 - p.slot];
              if (mate && !mate.alive) {
                mate.reviveProgress += 1;
                if (mate.reviveProgress >= getReviveTarget(mate)) {
                  mate.alive = true;
                  mate.lives = 2;
                  mate.invuln = 3.0;
                  mate.reviveProgress = 0;
                  mate.reviveCount = (mate.reviveCount || 0) + 1;
                  mate.x = clamp(p.x + 64, 60, W - 60);
                  mate.y = p.y;
                  sfxRankUp();
                  spawnParticles(mate.x, mate.y, "#ff99cc", 22, 160);
                  hostApi?.showToast?.(`💞 合作救援成功！小伙伴第 ${mate.reviveCount} 次温暖复活啦！`);
                }
              }
            }
          } else if (f.r > p.radius * 1.02 && p.invuln <= 0) {
            if (p.shield) {
              p.shield = false;
              p.invuln = 1.8;
              p.boostTimer = Math.max(p.boostTimer, 1.5);
              shake = Math.max(shake, 0.85);
              sfxItem();
              addFloatText(p.x, p.y - 24, "💎 护盾抵挡!", "#a8f3ff", true);
              spawnParticles(p.x, p.y, "#a8f3ff", 20, 180);
            } else {
              // 原地弹开 + 2.5 秒无敌闪烁护圈 + 短暂移速提升 + 宇诺真人搞笑掉血语音！
              p.lives -= 1;
              p.frenzyStreak = 0;
              p.frenzyTimer = 0;
              shake = 1.5;
              sfxHit();
              const awayX = p.x - f.x;
              const awayY = p.y - f.y;
              const d = Math.max(1, Math.hypot(awayX, awayY));
              p.vx = (awayX / d) * 320;
              p.vy = (awayY / d) * 260;
              spawnParticles(p.x, p.y, "#ff7c8a", 22, 180);
              if (p.lives <= 0) {
                p.alive = false;
                p.reviveProgress = 0;
              } else {
                p.invuln = 2.5;
                p.boostTimer = Math.max(p.boostTimer, 2.0);
                playRandomHitVoice();
              }
            }
          }
        }
      }

      if (eatenNpcIdx.size > 0) {
        fishes = fishes.filter((_, idx) => !eatenNpcIdx.has(idx));
      }

      if (players.every((p) => !p.alive)) endGame(false);
    }

    function drawBackground() {
      // 昼夜海域光影缓缓流转（每 75 秒切换一个时段，平滑过渡！）
      const cycle = (worldTime / 75) % DAY_PHASES.length;
      const idxA = Math.floor(cycle);
      const idxB = (idxA + 1) % DAY_PHASES.length;
      const t = cycle - idxA;
      const pA = DAY_PHASES[idxA];
      const pB = DAY_PHASES[idxB];

      const skySea = ctx.createLinearGradient(0, 0, 0, H);
      skySea.addColorStop(0, lerpRgb(pA.top, pB.top, t));
      skySea.addColorStop(0.18, lerpRgb(pA.mid, pB.mid, t));
      skySea.addColorStop(0.62, lerpRgb(pA.deep, pB.deep, t));
      skySea.addColorStop(1, lerpRgb(pA.floor, pB.floor, t));
      ctx.fillStyle = skySea;
      ctx.fillRect(0, 0, W, H);

      ctx.fillStyle = "rgba(12, 56, 118, 0.42)";
      ctx.beginPath();
      ctx.moveTo(0, FLOOR);
      ctx.quadraticCurveTo(130, 260, 280, 460);
      ctx.quadraticCurveTo(460, 530, 660, 470);
      ctx.quadraticCurveTo(880, 320, W, 380);
      ctx.lineTo(W, FLOOR);
      ctx.closePath();
      ctx.fill();

      for (let i = 0; i < 6; i += 1) {
        const bx = 80 + i * 185 + Math.sin(worldTime * 0.45 + i) * 22;
        const g = ctx.createLinearGradient(bx, 0, bx + 120, FLOOR);
        g.addColorStop(0, pA.ray);
        g.addColorStop(1, "rgba(180,246,255,0)");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(bx - 34, 0);
        ctx.lineTo(bx + 44, 0);
        ctx.lineTo(bx + 158, FLOOR);
        ctx.lineTo(bx + 32, FLOOR);
        ctx.closePath();
        ctx.fill();
      }

      // 气泡上升洋流柱
      for (const bs of bubbleStreams) {
        const sg = ctx.createLinearGradient(bs.x - bs.w * 0.5, 0, bs.x + bs.w * 0.5, 0);
        sg.addColorStop(0, "rgba(180,250,255,0)");
        sg.addColorStop(0.5, "rgba(180,250,255,0.22)");
        sg.addColorStop(1, "rgba(180,250,255,0)");
        ctx.fillStyle = sg;
        ctx.fillRect(bs.x - bs.w * 0.5, SURFACE, bs.w, FLOOR - SURFACE);
      }

      for (const k of kelp) {
        ctx.strokeStyle = k.color;
        ctx.lineWidth = k.width;
        ctx.lineCap = "round";
        ctx.globalAlpha = 0.85;
        ctx.beginPath();
        ctx.moveTo(k.x, FLOOR + 18);
        const s1 = Math.sin(worldTime * 1.45 + k.phase) * 18;
        const s2 = Math.cos(worldTime * 1.15 + k.phase) * 22;
        ctx.bezierCurveTo(k.x + s1, FLOOR - k.h * 0.4, k.x - s2, FLOOR - k.h * 0.72, k.x + s2 * 0.65, FLOOR - k.h);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;

      for (const tc of tubeCorals) {
        for (const [dx, th] of tc.tubes) {
          const cx = tc.x + dx;
          ctx.fillStyle = tc.color;
          ctx.strokeStyle = "#221a38";
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.roundRect(cx - 11, FLOOR - th + 10, 22, th + 6, 10);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = tc.top;
          ctx.beginPath();
          ctx.ellipse(cx, FLOOR - th + 14, 9, 4.5, 0, 0, TAU);
          ctx.fill();
          ctx.stroke();
        }
      }

      // 暖金沙滩海床
      const sand = ctx.createLinearGradient(0, FLOOR - 8, 0, H);
      sand.addColorStop(0, "#f2db99");
      sand.addColorStop(1, "#cfa962");
      ctx.fillStyle = sand;
      ctx.beginPath();
      ctx.moveTo(0, FLOOR);
      for (let x = 0; x <= W; x += 65) ctx.lineTo(x, FLOOR + Math.sin(x * 0.015) * 6);
      ctx.lineTo(W, H);
      ctx.lineTo(0, H);
      ctx.closePath();
      ctx.fill();

      // 🦪 3D 巨型珍珠海蚌
      ctx.save();
      ctx.translate(clam.x, FLOOR - 4);
      const clamImg = spriteBank ? spriteBank.get("fl_oyster_pearl.webp") : null;
      if (clamImg) {
        const sc = clam.open ? 1.12 : 0.94;
        ctx.scale(sc, sc);
        ctx.drawImage(clamImg, -30, -30, 60, 60);
      } else {
        ctx.fillStyle = "#b58cff";
        ctx.strokeStyle = "#2e1b4d";
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.ellipse(0, 8, 28, 13, 0, 0, Math.PI);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();

      // 💎 沉船宝箱
      for (const ch of chests) {
        ctx.save();
        ctx.translate(ch.x, ch.y + Math.sin(ch.phase) * 2);
        ctx.fillStyle = "#c97a26";
        ctx.strokeStyle = "#4d2305";
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.roundRect(-22, -16, 44, 28, 6);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#ffd84d";
        ctx.fillRect(-22, -4, 44, 6);
        ctx.fillRect(-5, -8, 10, 12);
        ctx.restore();
      }

      for (const st of floorStars) {
        ctx.save();
        ctx.translate(st.x, st.y);
        ctx.fillStyle = st.color;
        ctx.strokeStyle = "#4d2318";
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        for (let k = 0; k < 5; k += 1) {
          const a1 = -Math.PI / 2 + (k * TAU) / 5;
          const a2 = a1 + TAU / 10;
          ctx[k === 0 ? "moveTo" : "lineTo"](Math.cos(a1) * st.r, Math.sin(a1) * st.r * 0.65);
          ctx.lineTo(Math.cos(a2) * st.r * 0.45, Math.sin(a2) * st.r * 0.30);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      for (const b of bubbles) {
        ctx.strokeStyle = "rgba(235, 253, 255, 0.62)";
        ctx.lineWidth = 1.4;
        ctx.fillStyle = "rgba(235, 253, 255, 0.16)";
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.r, 0, TAU);
        ctx.fill();
        ctx.stroke();
      }
    }

    function drawCameos() {
      // 🐢 背着小橘子的 3D 悠闲大海龟
      if (turtle) {
        const dir = turtle.vx >= 0 ? 1 : -1;
        ctx.save();
        ctx.translate(turtle.x, turtle.y + Math.sin(turtle.phase) * 6);
        ctx.scale(dir, 1);
        const tImg = spriteBank ? spriteBank.get("fl_sea_turtle.webp") : null;
        if (tImg && fishRenderer) {
          fishRenderer.drawAnimated3DSprite(ctx, tImg, 30, turtle.phase * 0.2, 0.2, { scaleX: 2.35, scaleY: 2.35, wagAmp: 3 });
          // 背上顶着一颗闪亮小橘子
          ctx.fillStyle = "#ff962e";
          ctx.strokeStyle = "#7c2d12";
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(-2, -22, 8.5, 0, TAU);
          ctx.fill();
          ctx.stroke();
        }
        ctx.restore();
      }

      // 🐙 3D 害羞小章鱼
      if (octopus) {
        ctx.save();
        ctx.translate(octopus.x, octopus.y + Math.sin(octopus.phase) * 5);
        const oImg = spriteBank ? spriteBank.get("fl_octopus.webp") : null;
        if (oImg && fishRenderer) {
          fishRenderer.drawAnimated3DSprite(ctx, oImg, 24, octopus.phase * 0.2, 0.4, { scaleX: 2.3, scaleY: 2.3, wagAmp: 3.5 });
        }
        ctx.restore();
      }
    }

    function drawPowerups() {
      for (const it of items) {
        ctx.save();
        ctx.translate(it.x, it.y);
        ctx.strokeStyle = "rgba(255,255,255,.85)";
        ctx.lineWidth = 2;
        ctx.fillStyle = "rgba(255,255,255,.22)";
        ctx.beginPath();
        ctx.arc(0, 0, it.r, 0, TAU);
        ctx.fill();
        ctx.stroke();

        if (it.kind === "star") {
          ctx.fillStyle = "#ff6b8b";
          ctx.beginPath();
          for (let k = 0; k < 5; k += 1) {
            const a1 = -Math.PI / 2 + (k * TAU) / 5;
            const a2 = a1 + TAU / 10;
            ctx[k === 0 ? "moveTo" : "lineTo"](Math.cos(a1) * 10, Math.sin(a1) * 10);
            ctx.lineTo(Math.cos(a2) * 4.5, Math.sin(a2) * 4.5);
          }
          ctx.closePath();
          ctx.fill();
        } else if (it.kind === "pearl") {
          const pg = ctx.createRadialGradient(-3, -3, 1, 0, 0, 9);
          pg.addColorStop(0, "#ffffff");
          pg.addColorStop(0.55, "#b6f2ff");
          pg.addColorStop(1, "#42c2e8");
          ctx.fillStyle = pg;
          ctx.beginPath();
          ctx.arc(0, 0, 9, 0, TAU);
          ctx.fill();
        } else {
          ctx.fillStyle = "#ff9d2e";
          ctx.beginPath();
          ctx.arc(0, 1, 9, 0, TAU);
          ctx.fill();
          ctx.fillStyle = "#4dd46d";
          ctx.beginPath();
          ctx.ellipse(3, -8, 4.5, 2.4, -0.4, 0, TAU);
          ctx.fill();
        }
        ctx.restore();
      }
    }

    function drawWoodenTopBar() {
      const bx = 18;
      const by = 10;
      const bw = W - 36;
      const bh = 72;

      const wood = ctx.createLinearGradient(0, by, 0, by + bh);
      wood.addColorStop(0, "#f3c97a");
      wood.addColorStop(0.5, "#dfa34d");
      wood.addColorStop(1, "#c4802c");
      ctx.save();
      ctx.fillStyle = wood;
      ctx.strokeStyle = "#7a440c";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(bx, by, bw, bh, 16);
      ctx.fill();
      ctx.stroke();

      ctx.strokeStyle = "rgba(122, 68, 12, 0.16)";
      ctx.lineWidth = 1.5;
      for (const dy of [18, 36, 54]) {
        ctx.beginPath();
        ctx.moveTo(bx + 12, by + dy);
        ctx.lineTo(bx + bw - 12, by + dy);
        ctx.stroke();
      }

      const panelW = mode === "coop" ? 450 : 680;
      players.forEach((p, idx) => {
        const px = bx + 16 + idx * (panelW + 16);
        drawHeroFish(ctx, px + 26, by + 36, p.skinId, 14, 1, worldTime * 3, null);

        ctx.fillStyle = "#5c3310";
        ctx.beginPath();
        ctx.roundRect(px + 52, by + 10, 152, 26, 10);
        ctx.fill();
        ctx.fillStyle = "#ffe599";
        ctx.font = "900 13.5px 'Microsoft YaHei UI', sans-serif";
        const pLabel = mode === "coop" ? `P${p.slot + 1}` : "玩家1";
        ctx.fillText(`${pLabel} ${p.alive ? "♥".repeat(p.lives) : `救${p.reviveProgress}/${getReviveTarget(p)}`}`, px + 62, by + 28);

        ctx.fillStyle = "#5c3310";
        ctx.beginPath();
        ctx.roundRect(px + 212, by + 10, 130, 26, 10);
        ctx.fill();
        ctx.fillStyle = "#fff8dc";
        ctx.fillText(`总分 ${p.score}`, px + 224, by + 28);

        if (mode === "solo") {
          ctx.fillStyle = "#5c3310";
          ctx.beginPath();
          ctx.roundRect(px + 350, by + 10, 128, 26, 10);
          ctx.fill();
          ctx.fillStyle = "#9bf6ff";
          ctx.fillText(`📖 图鉴 ${dexSet.size}/${NPC_SPECIES.length}`, px + 362, by + 28);
        }

        const ratio = clamp((p.radius - MIN_RADIUS) / (SOVEREIGN_RADIUS - MIN_RADIUS), 0, 1);
        const pct = Math.min(100, Math.round(ratio * 100));
        const barX = px + 52;
        const barY = by + 46;
        const barW = panelW - 224;
        ctx.fillStyle = "rgba(68, 34, 8, 0.55)";
        ctx.beginPath();
        ctx.roundRect(barX, barY, barW, 13, 999);
        ctx.fill();

        const pg = ctx.createLinearGradient(barX, 0, barX + barW, 0);
        pg.addColorStop(0, "#70f5b5");
        pg.addColorStop(1, "#ffbe3b");
        ctx.fillStyle = pg;
        ctx.beginPath();
        ctx.roundRect(barX, barY, Math.max(10, barW * ratio), 13, 999);
        ctx.fill();

        ctx.fillStyle = "#4d2305";
        ctx.font = "800 12.5px 'Microsoft YaHei UI', sans-serif";
        ctx.fillText(`称霸 ${pct}% · ${p.rankLabel}`, barX + barW + 10, by + 57);
      });

      if (luluReady) {
        const cx = bx + bw - 38;
        const cy = by + 36;
        const r = 26;
        ctx.save();
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, TAU);
        ctx.clip();
        ctx.drawImage(luluImg, cx - r, cy - r, r * 2, r * 2);
        ctx.restore();
        ctx.strokeStyle = "#fff2c2";
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, TAU);
        ctx.stroke();
      }
      ctx.restore();
    }

    function render() {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      drawBackground();
      ctx.save();
      if (shake > 0 && !motionPreference?.matches) {
        ctx.translate(Math.sin(worldTime * 32) * shake, 0);
      }

      drawCameos();
      drawPowerups();

      for (const f of fishes) {
        drawNpcCreature(ctx, f.x, f.y, f.sp, f.r, f.vx >= 0 ? 1 : -1, f.phase, f.golden, f.chaseTimer > 0, {
          puffed: f.puffTimer > 0,
          spark: f.sparkTimer > 0,
          burst: f.burstTimer > 0,
          telegraph: f.telegraphTimer > 0,
        });
      }

      // 🐙 章鱼喷出的半透明墨雾局部遮挡视野
      for (const ic of inkClouds) {
        const a = clamp(ic.life / ic.maxLife, 0, 1) * 0.72;
        const ig = ctx.createRadialGradient(ic.x, ic.y, ic.r * 0.15, ic.x, ic.y, ic.r);
        ig.addColorStop(0, `rgba(28, 14, 52, ${a})`);
        ig.addColorStop(0.65, `rgba(48, 22, 86, ${a * 0.72})`);
        ig.addColorStop(1, "rgba(48, 22, 86, 0)");
        ctx.fillStyle = ig;
        ctx.beginPath();
        ctx.arc(ic.x, ic.y, ic.r, 0, TAU);
        ctx.fill();
      }

      for (const p of players) {
        if (!p.alive) continue;
        if (p.invuln > 0) {
          // 柔和无敌保护护圈（绝不让人看不见自己）
          ctx.strokeStyle = "rgba(255, 250, 175, 0.72)";
          ctx.lineWidth = 2.5;
          ctx.setLineDash([7, 5]);
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.radius * 1.25, 0, TAU);
          ctx.stroke();
          ctx.setLineDash([]);
          if (Math.floor(p.invuln * 12) % 2 === 0) ctx.globalAlpha = 0.52;
        }
        if (p.growFlash > 0) {
          const expand = 1 - p.growFlash;
          ctx.strokeStyle = `rgba(255, 232, 110, ${p.growFlash * 0.90})`;
          ctx.lineWidth = 3.5;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.radius * (1.18 + expand * 1.35), 0, TAU);
          ctx.stroke();

          ctx.strokeStyle = `rgba(125, 249, 255, ${p.growFlash * 0.72})`;
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.radius * (1.04 + expand * 0.95), 0, TAU);
          ctx.stroke();
        }
        if (p.magnetTimer > 0) {
          ctx.strokeStyle = "rgba(125, 249, 255, 0.75)";
          ctx.lineWidth = 2;
          ctx.setLineDash([6, 6]);
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.radius * 1.42, worldTime * 3, worldTime * 3 + TAU);
          ctx.stroke();
          ctx.setLineDash([]);
        }
        drawHeroFish(ctx, p.x, p.y, p.skinId, p.radius, p.facing, p.phase, {
          shield: p.shield,
          frenzy: p.frenzyStreak >= 4 || p.boostTimer > 0,
          chomp: p.chomp,
        });
        ctx.globalAlpha = 1;
      }

      for (const pt of particles) {
        ctx.globalAlpha = clamp(pt.life / pt.maxLife, 0, 1);
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.r, 0, TAU);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // 短暂飘字（仅吞食/奇观瞬间出现，绝不常驻鱼身！）
      for (const ft of floatTexts) {
        ctx.globalAlpha = clamp(ft.life / ft.maxLife, 0, 1);
        ctx.font = ft.big ? "900 18px 'Microsoft YaHei UI', sans-serif" : "800 14px 'Microsoft YaHei UI', sans-serif";
        ctx.textAlign = "center";
        ctx.strokeStyle = "rgba(24, 16, 36, 0.72)";
        ctx.lineWidth = 3.2;
        ctx.strokeText(ft.text, ft.x, ft.y);
        ctx.fillStyle = ft.color;
        ctx.fillText(ft.text, ft.x, ft.y);
      }
      ctx.textAlign = "left";
      ctx.globalAlpha = 1;

      ctx.restore();
      drawWoodenTopBar();
    }

    function loop(ts) {
      if (disposed) return;
      const dt = lastTs ? Math.min(0.05, (ts - lastTs) / 1000) : 0.016;
      lastTs = ts;
      step(dt);
      render();
      rafId = requestAnimationFrame(loop);
    }

    const onKeyDown = (e) => {
      if (e.code === "KeyP" && (running || paused)) {
        e.preventDefault();
        togglePause();
        return;
      }
      if (!running) return;
      if (BLOCKED_KEYS.has(e.code)) e.preventDefault();
      ensureAudio();
      pressed.add(e.code);
    };
    const onKeyUp = (e) => pressed.delete(e.code);
    const onBlur = () => pressed.clear();

    window.addEventListener("keydown", onKeyDown, { passive: false });
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", onBlur);

    function syncSkinPickerUI() {
      const isCoop = mode === "coop";
      if (coopBar) coopBar.hidden = !isCoop;
      if (skinTitleEl) {
        skinTitleEl.textContent = isCoop
          ? "2. 请分别为 P1、P2 选择专属主角鱼（7 款可选，支持同款或搭档）"
          : "2. 选择你的专属主角鱼（7 款可选，绝不与海里其他鱼撞脸）";
      }
      const p1Obj = HERO_SKINS.find((s) => s.id === selectedSkin) || HERO_SKINS[0];
      const p2Obj = HERO_SKINS.find((s) => s.id === selectedSkinP2) || HERO_SKINS[1];
      if (p1NameEl) p1NameEl.textContent = `${p1Obj.icon} ${p1Obj.name}`;
      if (p2NameEl) p2NameEl.textContent = `${p2Obj.icon} ${p2Obj.name}`;

      pickSlotBtns.forEach((b) => {
        b.setAttribute("aria-pressed", String(Number(b.dataset.pickSlot) === activePickSlot));
      });

      const currentTargetSkin = isCoop && activePickSlot === 1 ? selectedSkinP2 : selectedSkin;
      skinBtns.forEach((b) => {
        const sid = b.dataset.skin;
        b.setAttribute("aria-pressed", String(sid === currentTargetSkin));
        const tagBox = b.querySelector("[data-skin-tags]");
        if (tagBox) {
          if (!isCoop) {
            tagBox.innerHTML = "";
          } else {
            const tags = [];
            if (sid === selectedSkin) tags.push('<span class="f4-skin-tag is-p1">P1</span>');
            if (sid === selectedSkinP2) tags.push('<span class="f4-skin-tag is-p2">P2</span>');
            tagBox.innerHTML = tags.join("");
          }
        }
      });
    }

    pickSlotBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        ensureAudio();
        activePickSlot = Number(btn.dataset.pickSlot) === 1 ? 1 : 0;
        syncSkinPickerUI();
      });
    });

    skinBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        ensureAudio();
        const picked = btn.dataset.skin || HERO_SKINS[0].id;
        if (mode === "coop" && activePickSlot === 1) {
          selectedSkinP2 = picked;
        } else {
          selectedSkin = picked;
        }
        syncSkinPickerUI();
      });
    });
    modeBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        ensureAudio();
        mode = btn.dataset.mode === "coop" ? "coop" : "solo";
        modeBtns.forEach((b) => b.setAttribute("aria-pressed", String(b === btn)));
        syncSkinPickerUI();
      });
    });
    syncSkinPickerUI();
    diffBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        ensureAudio();
        diffId = btn.dataset.diff && DIFFICULTIES[btn.dataset.diff] ? btn.dataset.diff : "normal";
        diffBtns.forEach((b) => b.setAttribute("aria-pressed", String(b === btn)));
      });
    });

    startBtn.addEventListener("click", () => {
      ensureAudio();
      menu.hidden = true;
      pauseBtn.hidden = false;
      finishBtn.hidden = false;
      resetGame();
      running = true;
      canvas.focus();
    });
    pauseBtn.addEventListener("click", () => togglePause());
    resumeBtn.addEventListener("click", () => togglePause());
    pauseEndBtn.addEventListener("click", () => endGame(false));
    finishBtn.addEventListener("click", () => endGame(false));
    crownContinueBtn.addEventListener("click", () => {
      ensureAudio();
      crownModal.hidden = true;
      pausedByCrown = false;
      running = true;
      canvas.focus();
      hostApi?.showToast?.("👑 水域霸主无尽巡游开始！全场海洋任你驰骋！");
    });
    crownVictoryBtn.addEventListener("click", () => endGame(true));

    resetGame();
    running = false;
    rafId = requestAnimationFrame(loop);

    return {
      destroy() {
        disposed = true;
        running = false;
        paused = false;
        pausedByCrown = false;
        stopYunuoVoice();
        cancelAnimationFrame(rafId);
        unsubAudio();
        window.removeEventListener("keydown", onKeyDown);
        window.removeEventListener("keyup", onKeyUp);
        window.removeEventListener("blur", onBlur);
        if (audioCtx && audioCtx.state !== "closed") audioCtx.close().catch(() => {});
        root.remove();
      },
      onThemeChange() {},
    };
  }

  window.CapybaraGames?.register?.({
    id: "fish",
    name: "大鱼吃小鱼",
    icon: "🐟",
    subtitle: "7k7k 慢享成长 · 45 种 3D 海洋生物 · 5 大概率特性 · 宇诺真人配音",
    controlsHint: "方向键 / WASD 畅游；P 键随时暂停看海洋图鉴",
    mount,
  });
})();
