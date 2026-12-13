/* 成就徽章墙模块（纯前端新模块：聚合现有 /api/* 数据 + localStorage 持久化 + 3D 徽章解锁动效） */
"use strict";

const BADGE_STORAGE_KEY = "capybara_badges";

/**
 * 成就徽章配置清单：共 13 枚（含合成大橘子 3 枚），覆盖亲密度、打卡、记账、学委作业、量化归档、树洞日记、跑步、专注与合成大橘子
 */
const BADGE_CATALOG = [
  {
    id: "first_feed",
    icon: "🍊",
    name: "初次投喂",
    tier: "启程",
    category: "噜噜羁绊",
    conditionText: "噜噜亲密度 > 0 分",
    unlockQuote: "第一颗甜甜的小橘子递到噜噜手心，暖烘烘的羁绊就从此刻开始啦 ✨",
    hintText: "去秘密基地和噜噜聊聊天，或者投喂一颗小橘子就能点亮哦～",
    targetPage: "secret",
    targetPageLabel: "去秘密基地",
    unit: "分",
    target: 1,
    getValue: (m) => m.intimacy,
    isMet: (m) => m.intimacy > 0,
    formatProgress: (v) => `亲密度 ${Math.floor(v)} 分（需 > 0）`,
  },
  {
    id: "checkin_rookie",
    icon: "💪",
    name: "打卡新秀",
    tier: "启程",
    category: "自律成长",
    conditionText: "累计打卡 ≥ 1 次",
    unlockQuote: "万事开头最闪光！你已经迈出了元气自律的第一小步 🌿",
    hintText: "完成任意一次学习专注或阳光跑步打卡即可解锁～",
    targetPage: "checkins",
    targetPageLabel: "去打卡",
    unit: "次",
    target: 1,
    getValue: (m) => m.totalCheckins,
    isMet: (m) => m.totalCheckins >= 1,
  },
  {
    id: "checkin_master",
    icon: "🔥",
    name: "打卡达人",
    tier: "荣耀",
    category: "自律成长",
    conditionText: "累计打卡 ≥ 30 次",
    unlockQuote: "三十次热气腾腾的坚持，把平凡的每一天都泡成了发光的温泉日 ♨️",
    hintText: "继续累积学习或跑步打卡，满 30 次即可收入囊中！",
    targetPage: "checkins",
    targetPageLabel: "去打卡",
    unit: "次",
    target: 30,
    getValue: (m) => m.totalCheckins,
    isMet: (m) => m.totalCheckins >= 30,
  },
  {
    id: "expense_pro",
    icon: "💳",
    name: "记账小能手",
    tier: "进阶",
    category: "生活管家",
    conditionText: "累计支出记账 ≥ 50 笔",
    unlockQuote: "每一笔柴米油盐都被认真安放，生活也因此变得井井有条 🧾",
    hintText: "手动记账或拖入微信/支付宝截图 OCR 识别，满 50 笔解锁～",
    targetPage: "expenses",
    targetPageLabel: "去记账",
    unit: "笔",
    target: 50,
    getValue: (m) => m.expenseCount,
    isMet: (m) => m.expenseCount >= 50,
  },
  {
    id: "hw_leader",
    icon: "🎓",
    name: "学委担当",
    tier: "进阶",
    category: "班级守护",
    conditionText: "收缴作业 ≥ 5 次",
    unlockQuote: "靠谱又细心的学委大人！因为有你，25 软工二班每次交作业都稳稳的 📘",
    hintText: "在作业收缴模块创建并收缴满 5 次作业任务即可解锁～",
    targetPage: "homework",
    targetPageLabel: "去作业收缴",
    unit: "次",
    target: 5,
    getValue: (m) => m.homeworkCount,
    isMet: (m) => m.homeworkCount >= 5,
  },
  {
    id: "quant_collector",
    icon: "🏅",
    name: "量化收藏家",
    tier: "荣耀",
    category: "文体归档",
    conditionText: "量化归档 ≥ 20 条",
    unlockQuote: "二十段青春活动的原图记忆都被温柔收藏，岁月有迹可循 📸",
    hintText: "在量化条照片墙归档满 20 条活动记录即可点亮！",
    targetPage: "quant",
    targetPageLabel: "去照片墙",
    unit: "条",
    target: 20,
    getValue: (m) => m.quantCount,
    isMet: (m) => m.quantCount >= 20,
  },
  {
    id: "diary_regular",
    icon: "💌",
    name: "树洞常客",
    tier: "进阶",
    category: "心情治愈",
    conditionText: "树洞日记 ≥ 5 篇",
    unlockQuote: "开心也好、小委屈也罢，噜噜的树洞永远为你亮着一盏暖橘灯 🕯️",
    hintText: "在秘密基地写下满 5 篇树洞心情日记即可解锁～",
    targetPage: "secret",
    targetPageLabel: "去写日记",
    unit: "篇",
    target: 5,
    getValue: (m) => m.diaryCount,
    isMet: (m) => m.diaryCount >= 5,
  },
  {
    id: "lulu_bestie",
    icon: "🦫",
    name: "噜噜挚友",
    tier: "荣耀",
    category: "噜噜羁绊",
    conditionText: "噜噜亲密度 ≥ 100 分",
    unlockQuote: "头顶的小橘子永远向着你倾斜——你已经是噜噜最信赖的头号挚友啦 💛",
    hintText: "常来和噜噜聊天、投喂、互动，亲密度达到 100 分即可解锁！",
    targetPage: "secret",
    targetPageLabel: "去找噜噜",
    unit: "分",
    target: 100,
    getValue: (m) => m.intimacy,
    isMet: (m) => m.intimacy >= 100,
  },
  {
    id: "run_explorer",
    icon: "🏃",
    name: "操场追风者",
    tier: "进阶",
    category: "阳光运动",
    conditionText: "累计跑步 ≥ 20 km",
    unlockQuote: "晚风拂过操场跑道，每一步汗水都在悄悄把你酿成更好的自己 🌬️",
    hintText: "在打卡页记录阳光跑步，累计里程满 20 km 即可点亮～",
    targetPage: "checkins",
    targetPageLabel: "去记跑步",
    unit: "km",
    target: 20,
    getValue: (m) => m.runKm,
    isMet: (m) => m.runKm >= 20,
    formatNumber: (v) => Number(v).toFixed(1),
  },
  {
    id: "study_spark",
    icon: "📚",
    name: "专注星火",
    tier: "进阶",
    category: "学业沉淀",
    conditionText: "累计学习专注 ≥ 10 小时",
    unlockQuote: "点点微光汇成星河，安静沉浸在知识里的你闪闪发光 🌟",
    hintText: "开启番茄钟或记录学习打卡，累计专注满 10 小时即可解锁～",
    targetPage: "checkins",
    targetPageLabel: "去专注学习",
    unit: "小时",
    target: 10,
    getValue: (m) => m.studyHours,
    isMet: (m) => m.studyHours >= 10,
    formatNumber: (v) => Number(v).toFixed(1),
  },
  {
    id: "fruit_first_merge",
    icon: "🍊",
    name: "初次合成",
    tier: "启程",
    category: "合成大橘子",
    conditionText: "完成 1 次水果合成或游玩 1 局",
    unlockQuote: "两颗水灵灵的小金桔碰出第一朵金色火花，噜噜在温泉边为你鼓掌啦 ✨",
    hintText: "去「合成大橘子」玩一局并完成首次同级水果合成即可点亮～",
    targetPage: "game",
    targetPageLabel: "去合成大橘子",
    unit: "次",
    target: 1,
    getValue: (m) =>
      m.fruitMergeCount >= 1 || m.fruitMaxTier >= 2 || m.fruitTotalGames >= 1
        ? Math.max(1, m.fruitMergeCount)
        : 0,
    isMet: (m) => m.fruitMergeCount >= 1 || m.fruitMaxTier >= 2 || m.fruitTotalGames >= 1,
  },
  {
    id: "fruit_golden_orange",
    icon: "👑",
    name: "水豚金橘之神",
    tier: "荣耀",
    category: "合成大橘子",
    conditionText: "合成至 10 级「水豚金橘之神」",
    unlockQuote: "十级圆满，金光漫天！你和噜噜一起召唤出了传说中的水豚金橘之神 🌟",
    hintText: "在「合成大橘子」中一路合成到终极 10 级水豚金橘之神即可解锁！",
    targetPage: "game",
    targetPageLabel: "去冲击 10 级",
    unit: "级",
    target: 10,
    // 上限型目标（10 级已是终极形态）：品阶按「合成次数 / 已达等级」继续成长
    levels: [10, 25, 50, 100],
    levelUnit: "次合成",
    levelValue: (m) => Math.max(m.fruitMergeCount, m.fruitMaxTier),
    getValue: (m) => m.fruitMaxTier,
    isMet: (m) => m.fruitMaxTier >= 10,
  },
  {
    id: "fruit_accessory",
    icon: "🎀",
    name: "噜噜换新装",
    tier: "进阶",
    category: "合成大橘子",
    conditionText: "为噜噜解锁 ≥ 1 件专属装扮",
    unlockQuote: "戴上新装扮的噜噜照了好久镜子，头顶的小橘子都跟着晃出了开心节奏 💛",
    hintText: "玩「合成大橘子」攒橘子币，在装扮商店为噜噜解锁任意 1 件装扮即可点亮～",
    targetPage: "game",
    targetPageLabel: "去换新装",
    unit: "件",
    target: 1,
    getValue: (m) => m.fruitAccessoryCount,
    isMet: (m) => m.fruitAccessoryCount >= 1,
  },
  {
    id: "arcade_jump_ace",
    icon: "♨️",
    name: "温泉弹跳王",
    tier: "进阶",
    category: "水豚游乐场",
    conditionText: "水豚跳一跳最高分 ≥ 30 分",
    unlockQuote: "每一次蓄力都稳稳落在木盆中心，噜噜为你鼓掌到小爪子发红 ✨",
    hintText: "前往「水豚游乐场」玩一局水豚跳一跳，单局拿到 30 分即可解锁！",
    targetPage: "game",
    targetPageLabel: "去跳一跳",
    unit: "分",
    target: 30,
    getValue: (m) => m.arcadeJumpBest,
    isMet: (m) => m.arcadeJumpBest >= 30,
  },
  {
    id: "arcade_tower_master",
    icon: "🏯",
    name: "温泉客栈大匠",
    tier: "进阶",
    category: "水豚游乐场",
    conditionText: "水豚叠木楼最高分 ≥ 300 分",
    unlockQuote: "一层层叠上云端的温泉客栈，稳得连山风都吹不歪 🏯",
    hintText: "前往「水豚游乐场」挑战水豚叠木楼，单局达到 300 分即可点亮！",
    targetPage: "game",
    targetPageLabel: "去叠木楼",
    unit: "分",
    target: 300,
    getValue: (m) => m.arcadeTowerBest,
    isMet: (m) => m.arcadeTowerBest >= 300,
  },
  {
    id: "arcade_slither_king",
    icon: "🐍",
    name: "汤池游龙霸主",
    tier: "荣耀",
    category: "水豚游乐场",
    conditionText: "水豚游池大作战最高分 ≥ 200 分",
    unlockQuote: "流光溢彩穿梭汤池，连 AI 对手都甘拜下风的游池王者 👑",
    hintText: "在「水豚游池大作战」中冲刺抢光球，单局突破 200 分即可解锁！",
    targetPage: "game",
    targetPageLabel: "去大作战",
    unit: "分",
    target: 200,
    getValue: (m) => m.arcadeSlitherBest,
    isMet: (m) => m.arcadeSlitherBest >= 200,
  },
  {
    id: "arcade_allstar",
    icon: "🎮",
    name: "游乐场全勤王",
    tier: "荣耀",
    category: "水豚游乐场",
    conditionText: "水豚游乐场累计游玩 ≥ 10 局",
    unlockQuote: "学习要认真，放松也要尽兴！你是水豚游乐场的头号 VIP 玩家 🎉",
    hintText: "在「水豚游乐场」畅玩任意小游戏累计满 10 局即可点亮～",
    targetPage: "game",
    targetPageLabel: "去游乐场",
    unit: "局",
    target: 10,
    getValue: (m) => m.arcadeTotalPlays,
    isMet: (m) => m.arcadeTotalPlays >= 10,
  },
  {
    id: "arcade_fish_lord",
    icon: "🐟",
    name: "深海吞噬王",
    category: "水豚游乐场",
    tier: "荣耀",
    conditionText: "大鱼吃小鱼最高分 ≥ 300 分",
    unlockQuote: "从小鱼一路吃到称霸深海，噜噜想跟你学潜水！",
    hintText: "在游乐场挑战大鱼吃小鱼，刷新单局最高分即可升级。",
    targetPage: "game",
    targetPageLabel: "去游乐场",
    target: 300,
    levels: [300, 1200, 3000, 6000],
    unit: "分",
    getValue: (m) => m.arcadeFishBest,
    isMet: (m) => m.arcadeFishBest >= 300,
  },
  {
    id: "arcade_survivor_god",
    icon: "⚔️",
    name: "温泉无双战神",
    category: "水豚游乐场",
    tier: "荣耀",
    conditionText: "噜噜幸存者最高分 ≥ 400 分",
    unlockQuote: "妖怪退散，噜噜给守住温泉的战神留了个汤池！",
    hintText: "在游乐场挑战噜噜幸存者，刷新单局最高分即可升级。",
    targetPage: "game",
    targetPageLabel: "去游乐场",
    target: 400,
    levels: [400, 1500, 4000, 8000],
    unit: "分",
    getValue: (m) => m.arcadeSurvivorBest,
    isMet: (m) => m.arcadeSurvivorBest >= 400,
  },
  {
    id: "arcade_bubble_master",
    icon: "🫧",
    name: "泡泡爆破大师",
    category: "水豚游乐场",
    tier: "进阶",
    conditionText: "橘子泡泡龙最高分 ≥ 500 分",
    unlockQuote: "一串泡泡全落下来了，噜噜还没数完呢！",
    hintText: "在游乐场挑战橘子泡泡龙，刷新单局最高分即可升级。",
    targetPage: "game",
    targetPageLabel: "去游乐场",
    target: 500,
    levels: [500, 1800, 4500, 9000],
    unit: "分",
    getValue: (m) => m.arcadeBubbleBest,
    isMet: (m) => m.arcadeBubbleBest >= 500,
  },
  {
    id: "arcade_raiden_ace",
    icon: "🚀",
    name: "星际王牌机师",
    category: "水豚游乐场",
    tier: "荣耀",
    conditionText: "星际水豚雷电最高分 ≥ 600 分",
    unlockQuote: "你穿过了整片弹幕，噜噜在地面都看见了！",
    hintText: "在游乐场挑战星际水豚雷电，刷新单局最高分即可升级。",
    targetPage: "game",
    targetPageLabel: "去游乐场",
    target: 600,
    levels: [600, 2000, 5000, 10000],
    unit: "分",
    getValue: (m) => m.arcadeRaidenBest,
    isMet: (m) => m.arcadeRaidenBest >= 600,
  },
];

const BADGE_FETCH_TIMEOUT_MS = 4000;
const BADGE_MAX_LEVEL = 4;
const BADGE_TILT_MAX_DEG = 7.5;
const BADGE_REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";
const BADGE_FINE_POINTER_QUERY = "(hover: hover) and (pointer: fine)";

/** 4 阶勋章品阶定义：0 未解锁 / 1 青铜 / 2 白银 / 3 黄金 / 4 幻彩钻石 */
const BADGE_LEVEL_META = [
  {
    level: 0,
    key: "locked",
    name: "未解锁",
    shortLabel: "Lv.0 未解锁",
    icon: "🔒",
    medalClass: "medal-locked",
  },
  {
    level: 1,
    key: "bronze",
    name: "青铜",
    shortLabel: "Lv.1 青铜",
    icon: "🥉",
    medalClass: "medal-bronze",
  },
  {
    level: 2,
    key: "silver",
    name: "白银",
    shortLabel: "Lv.2 白银",
    icon: "🥈",
    medalClass: "medal-silver",
  },
  {
    level: 3,
    key: "gold",
    name: "黄金",
    shortLabel: "Lv.3 黄金",
    icon: "🥇",
    medalClass: "medal-gold",
  },
  {
    level: 4,
    key: "diamond",
    name: "幻彩钻石",
    shortLabel: "Lv.4 幻彩MAX",
    icon: "💎",
    medalClass: "medal-diamond",
  },
];
const BADGE_MEDAL_CLASSES = BADGE_LEVEL_META.map((meta) => meta.medalClass);

const badgeRuntime = {
  filter: "all", // all | unlocked | locked
  metrics: {
    totalCheckins: 0,
    studyCount: 0,
    runCount: 0,
    runKm: 0,
    studyHours: 0,
    expenseCount: 0,
    homeworkCount: 0,
    quantCount: 0,
    diaryCount: 0,
    intimacy: 0,
    oranges: 0,
    fruitMergeCount: 0,
    fruitMaxTier: 0,
    fruitTotalGames: 0,
    fruitAccessoryCount: 0,
    arcadeJumpBest: 0,
    arcadeTowerBest: 0,
    arcadeSlitherBest: 0,
    arcadeFishBest: 0,
    arcadeSurvivorBest: 0,
    arcadeBubbleBest: 0,
    arcadeRaidenBest: 0,
    arcadeTotalPlays: 0,
  },
  store: { unlocked: {} },
  modalQueue: [],
  modalMode: "unlock", // unlock | upgrade | showcase
  modalIndex: 0,
  isLoading: false,
  lastSyncedAt: null,
  failedCount: 0,
  syncSeq: 0,
  activeControllers: new Set(),
  tiltEnabled: false,
  tiltCard: null,
  tiltFrame: 0,
  pendingTilt: null,
};

// ==================== 本地持久化工具 ====================

function readBadgeStore() {
  try {
    const raw = localStorage.getItem(BADGE_STORAGE_KEY);
    if (!raw) return { unlocked: {} };
    const parsed = JSON.parse(raw);
    if (
      parsed &&
      typeof parsed === "object" &&
      !Array.isArray(parsed) &&
      parsed.unlocked &&
      typeof parsed.unlocked === "object" &&
      !Array.isArray(parsed.unlocked)
    ) {
      const cleaned = {};
      for (const [id, entry] of Object.entries(parsed.unlocked)) {
        if (id === "__proto__" || id === "constructor" || id === "prototype") continue;
        if (entry && typeof entry === "object" && !Array.isArray(entry)) {
          cleaned[id] = {
            unlockedAt: typeof entry.unlockedAt === "string" ? entry.unlockedAt : "",
            // 旧版本记录没有 level 字段：先记 0，同步时按实时数据补登并触发升级庆祝
            level: normalizeBadgeLevel(entry.level),
            levelUpdatedAt: typeof entry.levelUpdatedAt === "string" ? entry.levelUpdatedAt : "",
          };
        }
      }
      return { unlocked: cleaned };
    }
    return { unlocked: {} };
  } catch {
    return { unlocked: {} };
  }
}

function writeBadgeStore(store) {
  try {
    localStorage.setItem(BADGE_STORAGE_KEY, JSON.stringify({ unlocked: store.unlocked || {} }));
  } catch {
    // 隐私模式或存储受限时静默忽略
  }
}

function formatUnlockDate(isoStr) {
  if (!isoStr) return "已珍藏";
  const d = new Date(isoStr);
  if (Number.isNaN(d.getTime())) return "已珍藏";
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day} 点亮`;
}

function formatSyncTime(dateObj) {
  if (!dateObj) return "等待同步";
  const hh = String(dateObj.getHours()).padStart(2, "0");
  const mm = String(dateObj.getMinutes()).padStart(2, "0");
  const ss = String(dateObj.getSeconds()).padStart(2, "0");
  return `${hh}:${mm}:${ss}`;
}

// ==================== 静默数据拉取（带超时保护，单接口失败用 0 兜底） ====================

function abortActiveBadgeFetches() {
  badgeRuntime.activeControllers.forEach((ctrl) => {
    try {
      ctrl.abort();
    } catch {
      // 忽略重复 abort
    }
  });
  badgeRuntime.activeControllers.clear();
}

async function safeGetJson(url, timeoutMs = BADGE_FETCH_TIMEOUT_MS) {
  const controller = typeof AbortController === "function" ? new AbortController() : null;
  let timerId = null;
  if (controller) {
    badgeRuntime.activeControllers.add(controller);
  }
  try {
    if (controller) {
      timerId = setTimeout(() => controller.abort(), timeoutMs);
    }
    const fetchOpts = controller ? { signal: controller.signal } : {};
    return await apiJson(url, fetchOpts);
  } catch {
    return null;
  } finally {
    if (timerId !== null) clearTimeout(timerId);
    if (controller) {
      badgeRuntime.activeControllers.delete(controller);
    }
  }
}

function toSafeNum(val) {
  const n = Number(val);
  return Number.isFinite(n) && n > 0 ? n : 0;
}

// ==================== 4 阶勋章成长体系 ====================

function normalizeBadgeLevel(value) {
  const n = Number(value);
  if (!Number.isFinite(n)) return 0;
  return Math.max(0, Math.min(BADGE_MAX_LEVEL, Math.floor(n)));
}

function getBadgeLevelMeta(level) {
  return BADGE_LEVEL_META[normalizeBadgeLevel(level)] || BADGE_LEVEL_META[0];
}

/**
 * 自动成长阶梯：
 * - target = 1 的入门徽章使用 [1, 3, 10, 25]
 * - 其余按 [target, ceil(target*2.5), ceil(target*5), ceil(target*10)] 递增
 * 上限型（target=10）会自然得到 [10, 25, 50, 100]，再配合 levelValue 按次数继续成长。
 */
function getDefaultBadgeLevelLadder(target) {
  const base = Math.max(1, Math.ceil(toSafeNum(target) || 1));
  if (base <= 1) return [1, 3, 10, 25];
  return [base, Math.ceil(base * 2.5), Math.ceil(base * 5), Math.ceil(base * 10)];
}

function getBadgeLevelLadder(def) {
  const fallback = getDefaultBadgeLevelLadder(def.target);
  if (!Array.isArray(def.levels)) return fallback;
  const ladder = [];
  def.levels
    .map((v) => toSafeNum(v))
    .filter((v) => v > 0)
    .sort((a, b) => a - b)
    .forEach((v) => {
      if (ladder.length >= BADGE_MAX_LEVEL) return;
      if (!ladder.length || v > ladder[ladder.length - 1]) ladder.push(v);
    });
  return ladder.length ? ladder : fallback;
}

function getBadgeLevelValue(def, metrics) {
  const getter = typeof def.levelValue === "function" ? def.levelValue : def.getValue;
  if (typeof getter !== "function") return 0;
  return toSafeNum(getter(metrics));
}

function computeBadgeLevelInfo(def, metrics) {
  const ladder = getBadgeLevelLadder(def);
  const maxLevel = Math.min(BADGE_MAX_LEVEL, ladder.length);
  const value = getBadgeLevelValue(def, metrics);
  let level = 0;
  for (let i = 0; i < ladder.length; i += 1) {
    if (value >= ladder[i]) level = i + 1;
  }
  return { value, ladder, maxLevel, level: Math.min(maxLevel, level) };
}

function formatBadgeLevelAmount(def, value) {
  const n = Math.max(0, Number(value) || 0);
  if (typeof def.formatNumber === "function") return def.formatNumber(n);
  if (Number.isInteger(n)) return String(n);
  return n.toFixed(1).replace(/\.0$/, "");
}

/**
 * 计算卡片底部进度：显示「距离下一阶还差多少」，满级则展示传世珍藏文案。
 */
function buildBadgeLevelProgress(def, level, value, ladder) {
  const maxLevel = Math.min(BADGE_MAX_LEVEL, ladder.length || 1);
  const unit = def.levelUnit || def.unit || "";
  const meta = getBadgeLevelMeta(level);

  if (level <= 0) {
    const first = ladder[0] || 1;
    const diff = Math.max(0, first - value);
    const pct = Math.min(99, Math.max(0, Math.round((value / first) * 100)));
    return {
      level,
      maxLevel,
      pct,
      maxed: false,
      label: "解锁进度",
      valueText: `还差 ${formatBadgeLevelAmount(def, diff)} ${unit} 解锁`,
      progressText: `距解锁还差 ${formatBadgeLevelAmount(def, diff)} ${unit}`,
    };
  }

  if (level >= maxLevel) {
    return {
      level,
      maxLevel,
      pct: 100,
      maxed: true,
      label: meta.shortLabel,
      valueText: "✨ 已满级 · 传世珍藏",
      progressText: `${meta.shortLabel}，已满级，传世珍藏`,
    };
  }

  const prev = ladder[level - 1] || 0;
  const next = ladder[level] || prev + 1;
  const span = Math.max(1, next - prev);
  const rawPct = Math.round(((value - prev) / span) * 100);
  const pct = Math.min(99, Math.max(0, rawPct));
  const diff = Math.max(0, next - value);
  const nextMeta = getBadgeLevelMeta(level + 1);
  const diffText = formatBadgeLevelAmount(def, diff);

  return {
    level,
    maxLevel,
    pct,
    maxed: false,
    label: `${meta.shortLabel} → ${nextMeta.shortLabel}`,
    valueText: `还差 ${diffText} ${unit}`,
    progressText: `距离 ${nextMeta.shortLabel} 还差 ${diffText} ${unit}`,
  };
}

function formatBadgeRecordDate(record) {
  if (!record) return "已珍藏";
  const stamp = record.levelUpdatedAt || record.unlockedAt;
  if (!stamp) return "已珍藏";
  const d = new Date(stamp);
  if (Number.isNaN(d.getTime())) return "已珍藏";
  const dateText = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
    d.getDate()
  ).padStart(2, "0")}`;
  return `${dateText} ${record.levelUpdatedAt ? "升级" : "点亮"}`;
}

function buildBadgeLevelPips(level) {
  return [1, 2, 3, 4]
    .map((i) => `<i class="${i <= normalizeBadgeLevel(level) ? "is-on" : ""}"></i>`)
    .join("");
}

function readFruitCacheForBadges() {
  try {
    const raw = localStorage.getItem("capybara_fruit_cache");
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

function extractFruitMetrics(raw) {
  if (!raw || typeof raw !== "object") {
    return { fruitMergeCount: 0, fruitMaxTier: 0, fruitTotalGames: 0, fruitAccessoryCount: 0 };
  }
  const stats = raw.stats && typeof raw.stats === "object" ? raw.stats : {};
  const recent = Array.isArray(raw.recent ?? raw.recent_top10) ? (raw.recent ?? raw.recent_top10) : [];

  const fruitMergeCount = toSafeNum(
    raw.total_merges ?? raw.merge_count ?? stats.total_merges ?? stats.merge_count
  );
  const fruitMaxTier = toSafeNum(
    raw.best_tier ?? raw.max_tier ?? stats.best_tier ?? stats.max_tier
  );
  const fruitTotalGames = Math.max(
    toSafeNum(raw.total_games ?? raw.games_played ?? stats.total_games),
    recent.length
  );

  let fruitAccessoryCount = 0;
  if (Array.isArray(raw.unlocked_accessories)) {
    fruitAccessoryCount = raw.unlocked_accessories.filter(Boolean).length;
  } else if (Array.isArray(raw.owned_accessories)) {
    fruitAccessoryCount = raw.owned_accessories.filter(Boolean).length;
  } else if (Array.isArray(raw.accessories)) {
    fruitAccessoryCount = raw.accessories.filter((a) => a && (a.unlocked || a.owned)).length;
  }

  return { fruitMergeCount, fruitMaxTier, fruitTotalGames, fruitAccessoryCount };
}

async function fetchBadgeMetrics() {
  const results = await Promise.all([
    safeGetJson("/api/checkins"),
    safeGetJson(`/api/expenses?month=${encodeURIComponent("全部")}`),
    safeGetJson("/api/homework/tasks"),
    safeGetJson("/api/quant/records"),
    safeGetJson("/api/diaries"),
    safeGetJson("/api/lulu/chat"),
    safeGetJson("/api/game/fruit/state"),
    safeGetJson("/api/arcade/summary"),
  ]);
  const [checkins, expenses, homework, quant, diaries, lulu, fruitState, arcadeSummary] = results;
  // 仅统计原有 6 路核心接口失败数；旧版 exe 无 /api/game/fruit/state 时优雅降级本地缓存，不触发误报
  const failedCount = [checkins, expenses, homework, quant, diaries, lulu].filter(
    (res) => res === null
  ).length;

  const studyCount = Array.isArray(checkins?.study_items)
    ? checkins.study_items.length
    : toSafeNum(checkins?.stats?.study?.count);
  const runCount = Array.isArray(checkins?.run_items)
    ? checkins.run_items.length
    : toSafeNum(checkins?.stats?.run?.count);
  const runKm = toSafeNum(checkins?.stats?.run?.total_km);
  const studyHours = toSafeNum(checkins?.stats?.study?.total_hours);

  const expenseCount =
    expenses?.analytics?.spend_count != null
      ? toSafeNum(expenses.analytics.spend_count)
      : Array.isArray(expenses?.items)
      ? expenses.items.filter((it) => it?.tx_type !== "收入").length
      : 0;

  const homeworkCount = Array.isArray(homework?.tasks)
    ? homework.tasks.filter((t) => toSafeNum(t?.matched_count) > 0).length
    : 0;
  const quantCount = Array.isArray(quant?.items) ? quant.items.length : 0;
  const diaryCount = Array.isArray(diaries?.items) ? diaries.items.length : 0;

  let intimacy = toSafeNum(lulu?.profile?.intimacy);
  let oranges = toSafeNum(lulu?.profile?.oranges);
  if (lulu && lulu.profile) {
    if (typeof saveCachedLuluProfile === "function") {
      saveCachedLuluProfile(lulu.profile);
    }
  } else if (state?.luluProfile) {
    // 接口偶发失败时静默复用本地已缓存的亲密度（仍受 >= 0 保护）
    intimacy = toSafeNum(state.luluProfile.intimacy);
    oranges = toSafeNum(state.luluProfile.oranges);
  }

  const remoteFruit = extractFruitMetrics(fruitState);
  const localFruit = extractFruitMetrics(readFruitCacheForBadges());
  const fruitMergeCount = fruitState ? remoteFruit.fruitMergeCount : localFruit.fruitMergeCount;
  const fruitMaxTier = fruitState ? remoteFruit.fruitMaxTier : localFruit.fruitMaxTier;
  const fruitTotalGames = fruitState ? remoteFruit.fruitTotalGames : localFruit.fruitTotalGames;
  const fruitAccessoryCount = fruitState ? remoteFruit.fruitAccessoryCount : localFruit.fruitAccessoryCount;

  const arcadeGames = Array.isArray(arcadeSummary?.games) ? arcadeSummary.games : [];
  const arcadeMap = Object.fromEntries(arcadeGames.map((g) => [g.game_id, g]));
  const arcadeJumpBest = toSafeNum(arcadeMap.jump?.best_score);
  const arcadeTowerBest = toSafeNum(arcadeMap.tower?.best_score);
  const arcadeSlitherBest = toSafeNum(arcadeMap.slither?.best_score);
  const arcadeFishBest = toSafeNum(arcadeMap.fish?.best_score);
  const arcadeSurvivorBest = toSafeNum(arcadeMap.survivor?.best_score);
  const arcadeBubbleBest = toSafeNum(arcadeMap.bubble?.best_score);
  const arcadeRaidenBest = toSafeNum(arcadeMap.raiden?.best_score);
  // 水果合成有独立计分接口，与游乐场汇总中的 fruit 成绩取较大值。
  const fruitPlays = Math.max(fruitTotalGames, toSafeNum(arcadeMap.fruit?.play_count));
  const arcadeTotalPlays = arcadeGames.reduce((total, game) => (
    game.game_id === "fruit" ? total : total + toSafeNum(game.play_count)
  ), fruitPlays);

  return {
    failedCount,
    metrics: {
      totalCheckins: studyCount + runCount,
      studyCount,
      runCount,
      runKm,
      studyHours,
      expenseCount,
      homeworkCount,
      quantCount,
      diaryCount,
      intimacy,
      oranges,
      fruitMergeCount,
      fruitMaxTier,
      fruitTotalGames,
      fruitAccessoryCount,
      arcadeJumpBest,
      arcadeTowerBest,
      arcadeSlitherBest,
      arcadeFishBest,
      arcadeSurvivorBest,
      arcadeBubbleBest,
      arcadeRaidenBest,
      arcadeTotalPlays,
    },
  };
}

// ==================== 判定与渲染 ====================

function getCollectorRank(unlockedCount, totalCount) {
  if (unlockedCount >= totalCount) {
    return {
      pill: "👑 水豚大满贯",
      title: "全部成就已点亮！你把小窝过成了闪闪发光的童话 ✨",
      desc: "每一枚亮起的徽章，都是你认真生活、专注学习与温柔守护班级的温暖注脚。",
    };
  }
  if (unlockedCount >= 6) {
    return {
      pill: "🍊 暖窝收藏家",
      title: `已经收集到 ${unlockedCount} 枚闪光徽章啦，超厉害！`,
      desc: "噜噜把你的努力一颗颗装进了橘子宝箱里，离大满贯只差最后几步咯～",
    };
  }
  if (unlockedCount >= 3) {
    return {
      pill: "✨ 闪光旅人",
      title: `正在稳步点亮属于你的第 ${unlockedCount + 1} 枚徽章～`,
      desc: "打卡、记账、写树洞、忙学委……日常里的每一次微小坚持都值得被温柔纪念。",
    };
  }
  if (unlockedCount >= 1) {
    return {
      pill: "🌱 温泉萌新",
      title: `已点亮 ${unlockedCount} 枚徽章，温暖旅程刚刚启航 ♨️`,
      desc: "不急不躁，跟着水豚噜噜的节奏慢慢攒下每一份闪光回忆吧。",
    };
  }
  return {
    pill: "🌱 初入暖窝",
    title: "徽章陈列架已经擦得亮晶晶，静候你的第一枚闪光成就 ✨",
    desc: "去秘密基地投喂噜噜，或者记下一笔账、打一次卡，马上就能点亮第一枚徽章哦！",
  };
}

function buildBadgeViewModels() {
  const m = badgeRuntime.metrics;
  const unlockedMap = badgeRuntime.store.unlocked || {};

  return BADGE_CATALOG.map((def) => {
    const record = unlockedMap[def.id];
    const unlocked = Boolean(record);
    const rawVal = toSafeNum(def.getValue(m));
    const levelInfo = computeBadgeLevelInfo(def, m);
    const storedLevel = unlocked ? Math.max(1, normalizeBadgeLevel(record.level)) : 0;
    // 已解锁徽章至少 Lv.1；localStorage 中的历史品阶只升不降，避免接口偶发失败时掉级
    const level = unlocked
      ? Math.min(levelInfo.maxLevel || 1, Math.max(storedLevel, levelInfo.level, 1))
      : 0;
    const levelMeta = getBadgeLevelMeta(level);
    const nextLevelMeta = getBadgeLevelMeta(Math.min(BADGE_MAX_LEVEL, level + 1));
    const levelProgress = buildBadgeLevelProgress(def, level, levelInfo.value, levelInfo.ladder);
    const firstThreshold = levelInfo.ladder[0] || Math.max(1, toSafeNum(def.target) || 1);
    const unlockPct = unlocked
      ? 100
      : Math.min(99, Math.max(0, Math.round((levelInfo.value / firstThreshold) * 100)));

    return {
      ...def,
      rawVal,
      levelValue: levelInfo.value,
      unlocked,
      unlockedAt: record?.unlockedAt || null,
      levelUpdatedAt: record?.levelUpdatedAt || null,
      level: levelProgress.level,
      maxLevel: levelProgress.maxLevel,
      levelMeta,
      nextLevelMeta,
      pct: levelProgress.pct,
      unlockPct,
      levelPct: levelProgress.pct,
      levelLabel: levelProgress.label,
      levelValueText: levelProgress.valueText,
      maxed: levelProgress.maxed,
      progressText: levelProgress.progressText,
    };
  });
}

function updateBadgeSyncMetaText() {
  const syncMetaEl = $("badgeSyncMeta");
  if (!syncMetaEl) return;
  if (badgeRuntime.isLoading && !badgeRuntime.lastSyncedAt) {
    syncMetaEl.textContent = "正在同步小窝成长数据...";
    return;
  }
  if (badgeRuntime.failedCount > 0) {
    const timePart = badgeRuntime.lastSyncedAt ? `（${formatSyncTime(badgeRuntime.lastSyncedAt)}）` : "";
    syncMetaEl.textContent = `部分数据未取到，已按 0 计算${timePart} · 可点击「重新检测成就」重试`;
    return;
  }
  syncMetaEl.textContent = badgeRuntime.lastSyncedAt
    ? `已同步实时数据（${formatSyncTime(badgeRuntime.lastSyncedAt)}）· 本地持久化保护中`
    : "正在同步小窝成长数据...";
}

function renderBadgeWall() {
  const items = buildBadgeViewModels();
  const totalCount = items.length;
  const unlockedItems = items.filter((b) => b.unlocked);
  const unlockedCount = unlockedItems.length;
  const overallPct = totalCount ? Math.round((unlockedCount / totalCount) * 100) : 0;

  // 1. 顶部 Hero 概览
  const rank = getCollectorRank(unlockedCount, totalCount);
  const rankEl = $("badgeRankPill");
  const countEl = $("badgeUnlockedPill");
  const titleEl = $("badgeHeroTitle");
  const descEl = $("badgeHeroDesc");
  const barEl = $("badgeProgressBar");
  const progressTextEl = $("badgeProgressText");

  if (rankEl) rankEl.textContent = rank.pill;
  if (countEl) countEl.textContent = `已点亮 ${unlockedCount} / ${totalCount} 枚`;
  if (titleEl) titleEl.textContent = rank.title;
  if (descEl) descEl.textContent = rank.desc;
  if (barEl) barEl.style.width = `${overallPct}%`;

  if (progressTextEl) {
    const nextLocked = items
      .filter((b) => !b.unlocked)
      .sort((a, b) => b.pct - a.pct)[0];
    progressTextEl.textContent = nextLocked
      ? `总收集进度 ${overallPct}% · 离下一枚「${nextLocked.name}」还差一点点（${nextLocked.pct}%）`
      : `总收集进度 100% · 全套 ${totalCount} 枚水豚小窝徽章已全部珍藏 🍊`;
  }

  updateBadgeSyncMetaText();

  // 2. 更新筛选胶囊计数
  document.querySelectorAll("[data-badge-filter]").forEach((btn) => {
    const mode = btn.dataset.badgeFilter;
    btn.classList.toggle("active", mode === badgeRuntime.filter);
    if (mode === "all") btn.textContent = `全部徽章 (${totalCount})`;
    else if (mode === "unlocked") btn.textContent = `已点亮 (${unlockedCount})`;
    else if (mode === "locked") btn.textContent = `待解锁 (${totalCount - unlockedCount})`;
  });

  // 3. 排序：已解锁优先展示，未解锁按进度从高到低排
  let visible = items.slice();
  if (badgeRuntime.filter === "unlocked") {
    visible = visible.filter((b) => b.unlocked);
  } else if (badgeRuntime.filter === "locked") {
    visible = visible.filter((b) => !b.unlocked);
  } else {
    visible.sort((a, b) => {
      if (a.unlocked !== b.unlocked) return a.unlocked ? -1 : 1;
      if (!a.unlocked && !b.unlocked) return b.pct - a.pct;
      return 0;
    });
  }

  const grid = $("badgeWallGrid");
  if (!grid) return;
  resetActiveBadgeTilt();

  if (!visible.length) {
    const emptyMsg =
      badgeRuntime.filter === "unlocked"
        ? "还没有点亮的徽章呢～先去和噜噜互动或打一次卡，点亮你的第一枚专属徽章吧 🍊"
        : "太棒啦！所有徽章都已经全部点亮，没有待解锁项目咯 🎉";
    grid.innerHTML = `
      <div class="card badge-empty-state">
        <div class="badge-empty-icon">${badgeRuntime.filter === "unlocked" ? "🌱" : "👑"}</div>
        <div class="badge-empty-title">${badgeRuntime.filter === "unlocked" ? "静候第一枚闪光徽章" : "水豚小窝大满贯！"}</div>
        <p class="muted-text">${escapeHtml(emptyMsg)}</p>
      </div>`;
    return;
  }

  grid.innerHTML = visible
    .map((b) => {
      const stateCls = b.unlocked ? "is-unlocked" : "is-locked";
      const level = normalizeBadgeLevel(b.level);
      const levelMeta = getBadgeLevelMeta(level);
      const medalCls = b.unlocked ? levelMeta.medalClass : "medal-locked";
      const tierCls =
        b.tier === "荣耀" ? "tier-glory" : b.tier === "进阶" ? "tier-plus" : "tier-start";
      const statusChip = b.unlocked
        ? level >= BADGE_MAX_LEVEL
          ? `<span class="badge-status-chip unlocked is-max">💎 幻彩满级</span>`
          : `<span class="badge-status-chip unlocked">✨ 已点亮</span>`
        : `<span class="badge-status-chip locked">🔒 未解锁</span>`;
      const footLeft = b.unlocked
        ? `<span class="badge-date-tag">${escapeHtml(formatBadgeRecordDate(b))} · ${escapeHtml(
            levelMeta.shortLabel
          )}</span>`
        : `<span class="badge-cond-tag">条件：${escapeHtml(b.conditionText)}</span>`;
      const footRight = b.unlocked
        ? `<button class="btn-mini badge-inspect-btn" type="button" data-badge-inspect="${escapeHtml(b.id)}">✨ 3D 赏析</button>`
        : `<button class="btn-mini badge-jump-btn" type="button" data-badge-jump="${escapeHtml(b.targetPage)}">${escapeHtml(b.targetPageLabel)} →</button>`;

      const cardAriaLabel = b.unlocked
        ? `${b.name}，${levelMeta.shortLabel}，${b.progressText}，按回车键或空格键查看 3D 徽章赏析`
        : `${b.name}，未解锁，${b.conditionText}，${b.progressText}`;
      const fillCls = b.unlocked ? `badge-fill-${levelMeta.key}` : "badge-fill-muted";

      return `
        <article class="card badge-card ${stateCls} ${medalCls} level-${level}" data-badge-id="${escapeHtml(
        b.id
      )}" data-badge-level="${level}" role="button" tabindex="0" aria-label="${escapeHtml(
        cardAriaLabel
      )}" style="--mx:50%;--my:50%;--rx:0deg;--ry:0deg;">
          <span class="badge-metal-frame" aria-hidden="true"></span>
          <span class="badge-holo-layer" aria-hidden="true"></span>
          <span class="badge-card-glare" aria-hidden="true"></span>

          <div class="badge-card-top">
            <span class="badge-tier-pill ${tierCls}">${escapeHtml(b.tier)} · ${escapeHtml(b.category)}</span>
            ${statusChip}
          </div>

          <div class="badge-medallion-wrap">
            <div class="badge-medallion" aria-hidden="true">
              <span class="badge-medallion-ring"></span>
              <span class="badge-medallion-icon">${escapeHtml(b.icon)}</span>
              ${b.unlocked ? `<span class="badge-medallion-shine"></span>` : ""}
            </div>
            <span class="badge-level-chip level-${level} ${b.unlocked ? "is-unlocked" : "is-locked"}">
              <span class="badge-level-chip-icon" aria-hidden="true">${escapeHtml(levelMeta.icon)}</span>
              ${escapeHtml(levelMeta.shortLabel)}
              <span class="badge-level-pips" aria-hidden="true">${buildBadgeLevelPips(level)}</span>
            </span>
          </div>

          <div class="badge-card-body">
            <h3 class="badge-card-name">${escapeHtml(b.name)}</h3>
            <p class="badge-card-desc">${escapeHtml(b.unlocked ? b.unlockQuote : b.hintText)}</p>
          </div>

          <div class="badge-progress-wrap">
            <div class="badge-progress-row">
              <span>${escapeHtml(b.levelLabel)}</span>
              <strong>${escapeHtml(b.levelValueText)}</strong>
            </div>
            <div class="progress-track badge-mini-track badge-level-track ${
              b.maxed ? "is-maxed" : ""
            }" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${b.pct}">
              <div class="progress-fill ${fillCls}" style="width:${b.pct}%;"></div>
            </div>
          </div>

          <div class="badge-card-foot">
            ${footLeft}
            ${footRight}
          </div>
        </article>`;
    })
    .join("");
}

// ==================== 3D 徽章解锁 / 赏析动效弹窗 ====================

function renderUnlockModalCurrent() {
  const overlay = $("badgeUnlockOverlay");
  const badge = badgeRuntime.modalQueue[badgeRuntime.modalIndex];
  if (!overlay || !badge) return;

  const celebrateType = badge.celebrateType || badgeRuntime.modalMode || "unlock";
  const isShowcase = celebrateType === "showcase";
  const isUpgrade = celebrateType === "upgrade";
  const isUnlock = celebrateType === "unlock";
  const total = badgeRuntime.modalQueue.length;
  const isLast = badgeRuntime.modalIndex >= total - 1;

  const tagEl = $("badgeUnlockTag");
  const iconEl = $("badgeUnlockIcon");
  const backIconEl = $("badgeUnlockBackIcon");
  const nameEl = $("badgeUnlockName");
  const descEl = $("badgeUnlockDesc");
  const condEl = $("badgeUnlockCondition");
  const queueEl = $("badgeUnlockQueueHint");
  const nextBtn = $("badgeUnlockNextBtn");
  const coinEl = $("badgeUnlockCoin");

  const unlockedRecord = badgeRuntime.store.unlocked?.[badge.id];
  const level = normalizeBadgeLevel(badge.level ?? unlockedRecord?.level);
  const meta = getBadgeLevelMeta(level);
  const previousLevel = normalizeBadgeLevel(badge.previousLevel ?? Math.max(1, level - 1));
  const prevMeta = getBadgeLevelMeta(previousLevel);

  if (tagEl) {
    tagEl.textContent = isUpgrade
      ? "⬆️ 徽章升级啦！"
      : isUnlock
      ? "🎉 新成就解锁！"
      : "✨ 3D 徽章珍藏赏析";
  }
  if (iconEl) iconEl.textContent = badge.icon;
  if (backIconEl) backIconEl.textContent = badge.icon;
  if (nameEl) {
    nameEl.textContent = level > 0 ? `${badge.icon} ${badge.name} · ${meta.shortLabel}` : `${badge.icon} ${badge.name}`;
  }
  if (descEl) {
    descEl.textContent = isUpgrade
      ? `叮！你的「${badge.name}」从 ${prevMeta.shortLabel} 一路进阶到 ${meta.shortLabel}，每一次坚持都凝成了更耀眼的金属光芒 ✨`
      : badge.unlockQuote;
  }
  if (condEl) {
    const dateLabel = formatBadgeRecordDate(unlockedRecord);
    condEl.textContent = `${badge.conditionText} · ${dateLabel} · 当前 ${meta.shortLabel}`;
  }
  if (queueEl) {
    if (!isShowcase && total > 1) {
      const counts = badgeRuntime.modalQueue.reduce(
        (acc, item) => {
          const type = item.celebrateType || badgeRuntime.modalMode;
          if (type === "upgrade") acc.upgrade += 1;
          else if (type !== "showcase") acc.unlock += 1;
          return acc;
        },
        { unlock: 0, upgrade: 0 }
      );
      const parts = [];
      if (counts.unlock) parts.push(`新点亮 ${counts.unlock} 枚`);
      if (counts.upgrade) parts.push(`升级 ${counts.upgrade} 枚`);
      queueEl.style.display = "inline-flex";
      queueEl.textContent = `本次共${parts.join("、")} · 第 ${badgeRuntime.modalIndex + 1} / ${total} 枚`;
    } else {
      queueEl.style.display = "none";
    }
  }
  if (nextBtn) {
    nextBtn.textContent = !isLast
      ? "查看下一枚闪光徽章 ✨"
      : isShowcase
      ? "收好徽章 🍊"
      : isUpgrade
      ? "收下更闪耀的勋章 🍊"
      : "开心收下这份闪光 🍊";
  }

  overlay.classList.add("open");
  overlay.setAttribute("aria-hidden", "false");

  // 3D 弹窗硬币同步切换到当前品阶的金属 / 全息质感，并重触发旋转入场
  if (coinEl) {
    BADGE_MEDAL_CLASSES.forEach((cls) => coinEl.classList.remove(cls));
    coinEl.classList.add(level > 0 ? meta.medalClass : "medal-locked");
    coinEl.dataset.level = String(level);
    coinEl.classList.remove("is-spinning");
    void coinEl.offsetWidth;
    coinEl.classList.add("is-spinning");
  }

  if (typeof playGentleChime === "function") {
    playGentleChime();
  }
}

function openBadgeCelebration(badges, mode = "unlock") {
  if (!Array.isArray(badges) || !badges.length) return;
  badgeRuntime.modalQueue = badges.map((badge) => ({
    ...badge,
    celebrateType: badge.celebrateType || (mode === "showcase" ? "showcase" : mode),
  }));
  badgeRuntime.modalMode = mode;
  badgeRuntime.modalIndex = 0;
  renderUnlockModalCurrent();
}

function closeBadgeCelebration() {
  const overlay = $("badgeUnlockOverlay");
  if (!overlay) return;
  overlay.classList.remove("open");
  overlay.setAttribute("aria-hidden", "true");
  const coinEl = $("badgeUnlockCoin");
  if (coinEl) coinEl.classList.remove("is-spinning");
  badgeRuntime.modalQueue = [];
  badgeRuntime.modalIndex = 0;
}

function stepBadgeCelebration() {
  if (badgeRuntime.modalIndex < badgeRuntime.modalQueue.length - 1) {
    badgeRuntime.modalIndex += 1;
    renderUnlockModalCurrent();
  } else {
    closeBadgeCelebration();
  }
}

// ==================== 页面主加载流程 ====================

async function loadBadges(options = {}) {
  const { manual = false, force = false } = options;
  if (badgeRuntime.isLoading) {
    if (!force) return;
    abortActiveBadgeFetches();
  }
  const seq = ++badgeRuntime.syncSeq;
  badgeRuntime.isLoading = true;

  const refreshBtn = $("badgeRefreshBtn");
  if (refreshBtn) {
    refreshBtn.setAttribute("aria-busy", "true");
    refreshBtn.title = "点击可强制重新检测成就";
    refreshBtn.textContent = "⏳ 检测成就中...";
  }

  try {
    // 先从 localStorage 读出历史已解锁记录并立刻渲染一版，杜绝白屏闪烁
    badgeRuntime.store = readBadgeStore();
    renderBadgeWall();

    // 并行拉取现有接口（每路带超时保护），单接口失败自动兜底 0
    const { metrics, failedCount } = await fetchBadgeMetrics();
    if (seq !== badgeRuntime.syncSeq) return;

    badgeRuntime.metrics = metrics;
    badgeRuntime.failedCount = failedCount;
    badgeRuntime.lastSyncedAt = new Date();

    const nowIso = new Date().toISOString();
    const newlyUnlockedIds = [];
    const upgradedItems = [];
    let storeDirty = false;

    for (const def of BADGE_CATALOG) {
      const levelInfo = computeBadgeLevelInfo(def, badgeRuntime.metrics);
      const record = badgeRuntime.store.unlocked[def.id];

      if (!record) {
        if (def.isMet(badgeRuntime.metrics)) {
          const initialLevel = Math.max(
            1,
            Math.min(levelInfo.maxLevel || 1, levelInfo.level || 1)
          );
          badgeRuntime.store.unlocked[def.id] = {
            unlockedAt: nowIso,
            level: initialLevel,
            levelUpdatedAt: "",
          };
          newlyUnlockedIds.push(def.id);
          storeDirty = true;
        }
        continue;
      }

      // 老记录没有 level 时按 Lv.1 起算；实时品阶只会上升，接口失败也不会掉级
      const storedLevel = Math.max(1, normalizeBadgeLevel(record.level));
      const nextLevel = Math.min(
        levelInfo.maxLevel || 1,
        Math.max(storedLevel, levelInfo.level || 1)
      );

      if (normalizeBadgeLevel(record.level) !== nextLevel) {
        record.level = nextLevel;
        if (nextLevel > storedLevel) {
          record.levelUpdatedAt = nowIso;
          upgradedItems.push({ id: def.id, previousLevel: storedLevel, level: nextLevel });
        }
        storeDirty = true;
      }
    }

    if (storeDirty) {
      writeBadgeStore(badgeRuntime.store);
    }

    renderBadgeWall();

    const celebrationQueue = [];
    if (newlyUnlockedIds.length || upgradedItems.length) {
      const viewMap = new Map(buildBadgeViewModels().map((item) => [item.id, item]));
      newlyUnlockedIds.forEach((id) => {
        const vm = viewMap.get(id);
        if (vm) celebrationQueue.push({ ...vm, celebrateType: "unlock" });
      });
      upgradedItems.forEach((upgrade) => {
        const vm = viewMap.get(upgrade.id);
        if (vm) {
          celebrationQueue.push({
            ...vm,
            celebrateType: "upgrade",
            previousLevel: upgrade.previousLevel,
          });
        }
      });
    }

    if (celebrationQueue.length) {
      openBadgeCelebration(celebrationQueue, "unlock");
    } else if (manual && typeof showToast === "function") {
      showToast(
        failedCount > 0
          ? "部分数据未取到，已按 0 计算，可稍后点击重试 🍊"
          : "已刷新全部成长数据，当前徽章状态已是最新 🍊"
      );
    }
  } catch {
    if (seq !== badgeRuntime.syncSeq) return;
    // 终极兜底：任何意外都不弹窗报错、不白屏
    badgeRuntime.failedCount = 6;
    renderBadgeWall();
  } finally {
    if (seq === badgeRuntime.syncSeq) {
      badgeRuntime.isLoading = false;
      updateBadgeSyncMetaText();
      if (refreshBtn) {
        refreshBtn.setAttribute("aria-busy", "false");
        refreshBtn.textContent = "🔄 重新检测成就";
      }
    }
  }
}

// ==================== 轻量 3D 透视倾斜 + 全息光斑跟随 ====================

function isBadgeTiltSupported() {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") return false;
  if (window.matchMedia(BADGE_REDUCED_MOTION_QUERY).matches) return false;
  if (!window.matchMedia(BADGE_FINE_POINTER_QUERY).matches) return false;
  const cores = Number(navigator.hardwareConcurrency);
  if (Number.isFinite(cores) && cores > 0 && cores <= 2) return false;
  const memory = Number(navigator.deviceMemory);
  if (Number.isFinite(memory) && memory > 0 && memory <= 2) return false;
  return true;
}

function resetBadgeTilt(card) {
  if (!card) return;
  card.style.setProperty("--mx", "50%");
  card.style.setProperty("--my", "50%");
  card.style.setProperty("--rx", "0deg");
  card.style.setProperty("--ry", "0deg");
}

function resetActiveBadgeTilt() {
  if (badgeRuntime.tiltCard) resetBadgeTilt(badgeRuntime.tiltCard);
  badgeRuntime.tiltCard = null;
  badgeRuntime.pendingTilt = null;
}

function applyBadgeTilt(card, clientX, clientY) {
  const rect = card.getBoundingClientRect();
  if (!rect.width || !rect.height) return;
  const px = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
  const py = Math.min(1, Math.max(0, (clientY - rect.top) / rect.height));
  if (badgeRuntime.tiltCard && badgeRuntime.tiltCard !== card) {
    resetBadgeTilt(badgeRuntime.tiltCard);
  }
  badgeRuntime.tiltCard = card;
  card.style.setProperty("--mx", `${(px * 100).toFixed(1)}%`);
  card.style.setProperty("--my", `${(py * 100).toFixed(1)}%`);
  card.style.setProperty("--rx", `${((0.5 - py) * BADGE_TILT_MAX_DEG).toFixed(2)}deg`);
  card.style.setProperty("--ry", `${((px - 0.5) * BADGE_TILT_MAX_DEG * 1.15).toFixed(2)}deg`);
}

function scheduleBadgeTilt(card, clientX, clientY) {
  badgeRuntime.pendingTilt = { card, clientX, clientY };
  if (badgeRuntime.tiltFrame) return;
  const raf =
    typeof requestAnimationFrame === "function"
      ? requestAnimationFrame
      : (cb) => setTimeout(cb, 16);
  badgeRuntime.tiltFrame = raf(() => {
    badgeRuntime.tiltFrame = 0;
    const pending = badgeRuntime.pendingTilt;
    badgeRuntime.pendingTilt = null;
    if (!pending || !pending.card || !pending.card.isConnected) return;
    applyBadgeTilt(pending.card, pending.clientX, pending.clientY);
  });
}

// ==================== 事件绑定与模块注册 ====================

function initBadgesModule() {
  const refreshBtn = $("badgeRefreshBtn");
  if (refreshBtn) {
    refreshBtn.addEventListener("click", () => loadBadges({ manual: true, force: true }));
  }

  const filterGroup = $("badgeFilterGroup");
  if (filterGroup) {
    filterGroup.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-badge-filter]");
      if (!btn) return;
      badgeRuntime.filter = btn.dataset.badgeFilter || "all";
      renderBadgeWall();
    });
  }

  function openBadgeShowcaseById(badgeId) {
    if (!badgeId || !badgeRuntime.store.unlocked?.[badgeId]) return;
    const vm = buildBadgeViewModels().find((b) => b.id === badgeId);
    if (vm) openBadgeCelebration([vm], "showcase");
  }

  const grid = $("badgeWallGrid");
  if (grid) {
    badgeRuntime.tiltEnabled = isBadgeTiltSupported();
    if (badgeRuntime.tiltEnabled) {
      grid.addEventListener(
        "mousemove",
        (e) => {
          const target = e.target;
          const card =
            target && typeof target.closest === "function"
              ? target.closest(".badge-card.is-unlocked")
              : null;
          if (!card || !grid.contains(card)) {
            resetActiveBadgeTilt();
            return;
          }
          scheduleBadgeTilt(card, e.clientX, e.clientY);
        },
        { passive: true }
      );
      grid.addEventListener("mouseleave", resetActiveBadgeTilt, { passive: true });
      window.addEventListener("blur", resetActiveBadgeTilt);
    }

    grid.addEventListener("click", (e) => {
      const jumpBtn = e.target.closest("[data-badge-jump]");
      if (jumpBtn) {
        const target = jumpBtn.dataset.badgeJump;
        if (target && typeof switchPage === "function") {
          switchPage(target);
        }
        return;
      }

      const inspectBtn = e.target.closest("[data-badge-inspect]");
      const card = e.target.closest(".badge-card.is-unlocked");
      const badgeId = inspectBtn?.dataset.badgeInspect || card?.dataset.badgeId;
      openBadgeShowcaseById(badgeId);
    });

    grid.addEventListener("keydown", (e) => {
      if (e.key !== "Enter" && e.key !== " " && e.key !== "Spacebar") return;
      if (e.target.closest("button")) return;
      const card = e.target.closest(".badge-card");
      if (!card) return;
      e.preventDefault();
      if (card.classList.contains("is-unlocked")) {
        openBadgeShowcaseById(card.dataset.badgeId);
      } else {
        const found = BADGE_CATALOG.find((b) => b.id === card.dataset.badgeId);
        if (found && typeof showToast === "function") {
          showToast(`🔒 「${found.name}」尚未解锁：${found.hintText}`);
        }
      }
    });
  }

  const nextBtn = $("badgeUnlockNextBtn");
  if (nextBtn) {
    nextBtn.addEventListener("click", stepBadgeCelebration);
  }

  const closeBtn = $("badgeUnlockCloseBtn");
  if (closeBtn) {
    closeBtn.addEventListener("click", closeBadgeCelebration);
  }

  const overlay = $("badgeUnlockOverlay");
  if (overlay) {
    overlay.addEventListener("click", (e) => {
      if (e.target === overlay) closeBadgeCelebration();
    });
  }

  // 点击 3D 徽章本体可以再次转一圈
  const stage = $("badgeUnlockStage");
  if (stage) {
    stage.addEventListener("click", () => {
      const coinEl = $("badgeUnlockCoin");
      if (!coinEl) return;
      coinEl.classList.remove("is-spinning");
      void coinEl.offsetWidth;
      coinEl.classList.add("is-spinning");
      if (typeof playGentleChime === "function") playGentleChime();
    });
  }

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && $("badgeUnlockOverlay")?.classList.contains("open")) {
      closeBadgeCelebration();
    }
  });
}

CapybaraRegistry.registerPage("badges", () => loadBadges());
CapybaraRegistry.registerInit(initBadgesModule);
