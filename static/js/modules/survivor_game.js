/*
 * ⚔️ 噜噜幸存者 · 水晶星夜肉鸽
 * 独立 HTML5 Canvas 游戏插件：双球开局、能量水晶成长、十种武器、四种 CD 防具、终极进化与 75 秒 Boss。
 * 仅注册 window.CapybaraGames，不依赖项目内其他模块。
 */
"use strict";

(function initSurvivorGame(global) {
  if (!global || !global.document) return;

  const doc = global.document;
  const GAME_ID = "survivor";
  const TAU = Math.PI * 2;
  const ARENA = { w: 3600, h: 2600 };
  const PLAYER_RADIUS = 26;
  const MAX_WEAPON_SLOTS = 6;
  const MAX_GEAR_SLOTS = 6;
  const DIFFICULTY_STORAGE_KEY = "capybara_survivor_difficulty";
  const HASTE_MULT = [1.0, 1.14, 1.28, 1.44, 1.62, 1.85];
  const POWER_MULT = [1.0, 1.18, 1.38, 1.60, 1.85, 2.15];

  const DIFFICULTY_DEFS = {
    easy: {
      id: "easy", icon: "🌿", name: "轻松温泉", short: "🌿 轻松",
      desc: "怪脆量大超爽割草 · 定时刷Boss",
      hp: 0.78, damage: 0.70, speed: 0.88, spawnRate: 1.08, capScale: 1.05, shotRate: 0.78,
      playerHp: 150, playerRegen: 1.5, bossInterval: 65, hordeInterval: 34, scoreMult: 0.9,
    },
    normal: {
      id: "normal", icon: "🔥", name: "标准历练", short: "🔥 标准",
      desc: "均衡成长节奏 · 怪潮Boss层层攀升",
      hp: 1.08, damage: 1.00, speed: 0.98, spawnRate: 1.15, capScale: 1.12, shotRate: 1.00,
      playerHp: 135, playerRegen: 1.1, bossInterval: 58, hordeInterval: 32, scoreMult: 1.0,
    },
    hard: {
      id: "hard", icon: "💀", name: "修罗地狱", short: "💀 修罗",
      desc: "高伤密潮硬核 · 考验走位挡弹与手法",
      hp: 1.48, damage: 1.38, speed: 1.15, spawnRate: 1.38, capScale: 1.32, shotRate: 1.35,
      playerHp: 115, playerRegen: 0.5, bossInterval: 48, hordeInterval: 28, scoreMult: 1.35,
    },
  };
  const NORMAL_MAX_LEVEL = 5;
  const EVOLUTION_LEVEL = 6;
  const WEAPON_NORMAL_MAX = 9;
  const WEAPON_EVOLUTION_LEVEL = 10;
  const MAX_ORBS = 10;
  const BOSS_INTERVAL = 58;

  const TIER_FX = [
    null,
    { tier: 1, name: "琥珀初芒", main: "#ffb84d", core: "#fff4cc", glow: "#ff9d3b", rim: "#ffd88a", star: 0, rings: 1, widthMul: 1.00 },
    { tier: 2, name: "冰湖天青", main: "#5ce6ff", core: "#ebfcff", glow: "#32c8ff", rim: "#9ef4ff", star: 0, rings: 1, widthMul: 1.10 },
    { tier: 3, name: "翡翠森光", main: "#52f7a8", core: "#e6fff2", glow: "#2ae088", rim: "#9affcc", star: 0, rings: 2, widthMul: 1.18 },
    { tier: 4, name: "烈阳耀金", main: "#ffe052", core: "#fffbe0", glow: "#ffc229", rim: "#fff09e", star: 4, rings: 2, widthMul: 1.26 },
    { tier: 5, name: "熔岩赤橙", main: "#ff7b3d", core: "#ffe8c8", glow: "#ff501f", rim: "#ffb47a", star: 4, rings: 2, widthMul: 1.35 },
    { tier: 6, name: "樱绯霓虹", main: "#ff64a8", core: "#ffe5f4", glow: "#ff3385", rim: "#ff9ed0", star: 5, rings: 2, widthMul: 1.44 },
    { tier: 7, name: "幻梦紫晶", main: "#b873ff", core: "#f2e5ff", glow: "#9147ff", rim: "#d9b3ff", star: 5, rings: 3, widthMul: 1.52 },
    { tier: 8, name: "星海湛蓝", main: "#5c94ff", core: "#e3eeff", glow: "#3574ff", rim: "#9ec2ff", star: 6, rings: 3, widthMul: 1.62 },
    { tier: 9, name: "极光琉璃", main: "#66fff0", core: "#ffffff", glow: "#1ff5de", rim: "#b5fff8", star: 6, rings: 3, widthMul: 1.72 },
    { tier: 10, name: "圣辉七彩", main: "#ffe86e", core: "#ffffff", glow: "#ff9d3b", rim: "#fff3b0", star: 8, rings: 4, widthMul: 1.88, rainbow: true },
  ];

  function tierFx(level) {
    return TIER_FX[clamp(Math.round(level || 1), 1, WEAPON_EVOLUTION_LEVEL)] || TIER_FX[1];
  }
  const KILL_MILESTONES = [15, 40, 80, 130, 200];
  const MILESTONE_STEP = 85;
  const PRIMARY_AVATAR = "/static/img/lulu/lulu3d_01_toygun.jpg";
  const FALLBACK_AVATAR = "/static/img/lulu/lulu3d_03_laugh.jpg";

  const THEMES = {
    onsen: {
      sky: "#14192d",
      skyGlow: "#252142",
      star: "#fff0c8",
      floor: "#1d2236",
      floorAlt: "rgba(255, 224, 178, 0.035)",
      seam: "rgba(255, 210, 150, 0.08)",
      moss: "rgba(96, 178, 126, 0.22)",
      water: "#53bfd4",
      waterDeep: "#2c7da0",
      fog: "rgba(255, 238, 212, 0.09)",
      ember: "#ffbe6b",
      border: "#ffb35c",
      borderSoft: "rgba(255, 194, 114, 0.45)",
    },
    sakura: {
      sky: "#22162c",
      skyGlow: "#3a2145",
      star: "#ffe4f2",
      floor: "#261a32",
      floorAlt: "rgba(255, 196, 226, 0.04)",
      seam: "rgba(255, 182, 215, 0.09)",
      moss: "rgba(182, 120, 176, 0.22)",
      water: "#7cc8e6",
      waterDeep: "#4d86b8",
      fog: "rgba(255, 222, 238, 0.09)",
      ember: "#ff9ed2",
      border: "#ff88c2",
      borderSoft: "rgba(255, 152, 204, 0.45)",
    },
    matcha: {
      sky: "#132222",
      skyGlow: "#1d3530",
      star: "#e4ffda",
      floor: "#182825",
      floorAlt: "rgba(186, 240, 196, 0.035)",
      seam: "rgba(154, 222, 176, 0.08)",
      moss: "rgba(116, 198, 134, 0.24)",
      water: "#59c9b8",
      waterDeep: "#2f8580",
      fog: "rgba(222, 255, 232, 0.08)",
      ember: "#a8f08a",
      border: "#7ee09a",
      borderSoft: "rgba(126, 224, 154, 0.45)",
    },
    midnight: {
      sky: "#0d1324",
      skyGlow: "#1b2342",
      star: "#d8ecff",
      floor: "#141b2e",
      floorAlt: "rgba(162, 205, 255, 0.035)",
      seam: "rgba(140, 186, 255, 0.08)",
      moss: "rgba(92, 158, 178, 0.2)",
      water: "#4da8da",
      waterDeep: "#25669a",
      fog: "rgba(202, 228, 255, 0.08)",
      ember: "#84c8ff",
      border: "#68b5ff",
      borderSoft: "rgba(104, 181, 255, 0.45)",
    },
  };
  THEMES.eyecare = THEMES.matcha;
  THEMES.sunset = THEMES.onsen;

  const CRYSTAL_TIERS = {
    blue: { value: 10, color: "#74d3ff", dark: "#2374b8", label: "蓝小晶" },
    green: { value: 24, color: "#8af2b1", dark: "#298452", label: "绿中晶" },
    gold: { value: 55, color: "#ffd966", dark: "#b67418", label: "金大晶" },
    rainbow: { value: 160, color: "#ff9cf5", dark: "#7c4dff", label: "彩钻 Boss 晶" },
  };

  const WEAPON_COOLDOWNS = {
    orbit: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    missile: [2.3, 2.1, 1.9, 1.72, 1.56, 1.42, 1.28, 1.15, 1.02, 0.86],
    chain: [2.95, 2.7, 2.45, 2.2, 1.98, 1.78, 1.58, 1.4, 1.22, 0.96],
    bamboo: [1.55, 1.4, 1.26, 1.14, 1.02, 0.92, 0.82, 0.74, 0.66, 1.85],
    fireball: [2.95, 2.72, 2.5, 2.3, 2.12, 1.94, 1.78, 1.62, 1.46, 1.28],
    frost: [3.55, 3.25, 3.0, 2.76, 2.54, 2.32, 2.12, 1.92, 1.74, 1.48],
    boomerang: [2.55, 2.38, 2.22, 2.06, 1.9, 1.76, 1.62, 1.48, 1.34, 1.08],
    sword: [2.15, 1.98, 1.82, 1.66, 1.52, 1.38, 1.25, 1.12, 1.0, 0.82],
    drone: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    tornado: [7.2, 6.7, 6.2, 5.8, 5.4, 5.0, 4.65, 4.3, 3.95, 5.2],
  };

  const DEFENSE_STATS = {
    shield: {
      cd: [8, 7.2, 6.2, 5.4, 4.5, 3.8],
      charges: [1, 1, 1, 1, 2, 2],
    },
    pulse: {
      cd: [7, 6.2, 5.5, 4.8, 4.2, 3.5],
      radius: [150, 165, 180, 196, 216, 250],
      damage: [0, 0, 0, 0, 0, 56],
    },
    parry: {
      cd: [3.5, 3.0, 2.5, 1.9, 1.4, 0.7],
    },
    watch: {
      cd: [12, 11, 10, 9.3, 8.5, 8.0],
      duration: [2.5, 2.8, 3.0, 3.2, 3.4, 3.8],
      slow: [0.5, 0.53, 0.56, 0.6, 0.65, 0.78],
    },
  };

  const WEAPON_DEFS = {
    orbit: {
      name: "发光金橘旋转球", icon: "🍊", color: "#ffb347",
      evolvedName: "烈焰八星圣轮", evolvedIcon: "🔥",
      tagline: "双环环绕 · 周期爆裂",
      upgrades: [
        "2 颗发光金橘环绕噜噜旋转，贴身切割靠近的妖怪。",
        "第 3 颗金橘入轨，环身火力与切割密度提升。",
        "第 4 颗金橘点亮，旋转半径与伤害同步成长。",
        "第 5 颗金橘归位，暖金彗尾连成更密的星环。",
        "第 6 颗金橘解锁双环反相旋转，Lv.5 双轨切割成型。",
      ],
      evolvedDesc: "8 颗烈焰巨橘高速双环旋转，周期引爆全场火环，焚尽怪潮。",
    },
    missile: {
      name: "追踪柚子飞弹", icon: "🎯", color: "#ffce69",
      evolvedName: "星辰万弹齐射", evolvedIcon: "🌟",
      tagline: "自动追踪 · 高爆柚弹",
      upgrades: [
        "自动锁定最近妖怪，发射高爆追踪柚子飞弹。",
        "飞弹伤害与爆炸范围提升，转向更灵敏。",
        "一次发射两枚柚弹，覆盖两片敌群。",
        "三连追踪柚弹，爆裂火光席卷怪潮。",
        "发射频率与爆炸半径大幅提升，Lv.5 柚弹铺场。",
      ],
      evolvedDesc: "五连穿透星辰高爆弹齐射，命中后继续贯穿并连锁星爆。",
    },
    chain: {
      name: "温泉闪电链", icon: "⚡", color: "#8be8ff",
      evolvedName: "九霄雷神天罚", evolvedIcon: "🌩️",
      tagline: "连锁落雷 · 九霄轰击",
      upgrades: [
        "随机劈落温泉雷电，并在周围妖怪之间连锁跳跃。",
        "连锁次数与雷击伤害提升，落雷更频繁。",
        "额外追加一道落雷，优先照顾密集怪潮。",
        "连锁范围扩大，雷击可连续跳跃更多目标。",
        "三道雷柱轮流轰落，Lv.5 连锁火力全面绽放。",
      ],
      evolvedDesc: "三道九霄天雷同时降下，十段连锁轰击整片战场。",
    },
    bamboo: {
      name: "穿透竹签激光", icon: "🎋", color: "#b8ff8a",
      evolvedName: "幻彩贯日巨光炮", evolvedIcon: "🌈",
      tagline: "扇形穿透 · 贯日星爆",
      upgrades: [
        "沿移动方向发射高速穿透竹签光矢。",
        "光矢伤害提升，穿透后仍保持锋利。",
        "一次两矢扇形齐射，覆盖更宽路径。",
        "三矢扇形贯穿，发射频率加快。",
        "Lv.5 三束高频竹签激光，贯穿整条怪潮。",
      ],
      evolvedDesc: "贯穿全屏的幻彩巨光炮，沿途绽放星爆并撕碎一切妖怪。",
    },
    fireball: {
      name: "温泉燃烧火球", icon: "🔥", color: "#ff9350",
      evolvedName: "熔岩炼狱火环", evolvedIcon: "🌋",
      tagline: "投掷灼烧 · 熔岩汤池",
      upgrades: [
        "朝敌群投掷火球，落点留下持续灼烧的火海。",
        "火球伤害与火海范围提升，投掷更快。",
        "一次投出两枚火球，覆盖两片敌群。",
        "火海灼烧频率提升，落地爆裂更强。",
        "Lv.5 三连火球齐投，火海铺满怪潮路径。",
      ],
      evolvedDesc: "三连熔岩陨石轰击，落地生成超大熔岩池与三重炼狱火环。",
    },
    frost: {
      name: "极寒冰霜新星", icon: "❄️", color: "#9be8ff",
      evolvedName: "绝对零度冰封领域", evolvedIcon: "🧊",
      tagline: "冰环减速 · 短暂冻结",
      upgrades: [
        "周期释放冰霜新星，伤害并大幅减速周围妖怪。",
        "冰环范围与伤害提升，减速时间延长。",
        "冰霜新星可短暂冻结近身妖怪。",
        "冻结时间与冰环半径进一步提升。",
        "Lv.5 冰环迸裂，冻结大片怪潮并留下冰晶碎片。",
      ],
      evolvedDesc: "巨型冰晶爆破全域深冻，碎冰风暴将妖怪封进绝对零度。",
    },
    boomerang: {
      name: "回旋橘皮飞镖", icon: "🪃", color: "#ffb35c",
      evolvedName: "无限星轨回旋刃", evolvedIcon: "💫",
      tagline: "穿透往返 · 橘皮收割",
      upgrades: [
        "朝敌群掷出穿透往返的橘皮大回旋镖。",
        "回旋镖伤害与尺寸提升，往返更远。",
        "一次掷出两枚回旋镖，形成交叉收割。",
        "飞行速度与回旋半径提升，穿透更锋利。",
        "Lv.5 三枚巨型回旋镖同时往返，橘香风暴成形。",
      ],
      evolvedDesc: "四向金色星轨巨刃高速往返，无限回旋收割整片战场。",
    },
    sword: {
      name: "环身光剑斩击", icon: "⚔️", color: "#ffe69a",
      evolvedName: "苍穹十字圣剑阵", evolvedIcon: "✨",
      tagline: "月牙顺劈 · 高暴击击退",
      upgrades: [
        "左右挥出宽弧月牙剑气，高暴击并击退妖怪。",
        "斩击伤害与弧度提升，剑气更宽。",
        "前后追加月牙斩击，环身防御更严密。",
        "四向连斩，击退力度与暴击率提升。",
        "Lv.5 全方位月牙剑幕，近身怪潮瞬间清空。",
      ],
      evolvedDesc: "360° 璀璨圣光巨剑十字连斩，剑阵落下时全场妖怪被击退。",
    },
    drone: {
      name: "浮游水豚无人机", icon: "🛸", color: "#a9ecff",
      evolvedName: "黄金水豚机甲编队", evolvedIcon: "🤖",
      tagline: "自动巡逻 · 锁敌扫射",
      upgrades: [
        "召唤 1 架 Q 萌浮游水豚无人机，自动锁敌扫射。",
        "无人机射速提升，攻击附带轻微穿透。",
        "第二架无人机加入编队，交叉火力覆盖。",
        "无人机伤害与巡逻速度提升。",
        "Lv.5 三架无人机组成浮游炮台，持续锁定怪潮。",
      ],
      evolvedDesc: "4 架金甲水豚无人机编队，激光穿透与追踪导弹齐射。",
    },
    tornado: {
      name: "温泉龙卷风暴", icon: "🌪️", color: "#8be7dc",
      evolvedName: "灭世吞噬飓风", evolvedIcon: "🌀",
      tagline: "牵引聚怪 · 持续撕裂",
      upgrades: [
        "放出缓慢游走的温泉旋风，牵引并持续撕裂妖怪。",
        "旋风范围与持续伤害提升。",
        "旋风行进更慢，牵引力度增强。",
        "龙卷持续更久，撕裂频率提升。",
        "Lv.5 巨型龙卷席卷战场，聚怪与伤害兼备。",
      ],
      evolvedDesc: "双巨型雷火龙卷席卷战场，雷火交加吞噬所有妖怪。",
    },
  };

  const DEFENSE_DEFS = {
    shield: {
      name: "温泉能量护盾", icon: "🛡️", color: "#83f5e0",
      evolvedName: "棱镜反射圣盾", evolvedIcon: "💎",
      tagline: "CD 挡弹 · 棱镜反伤",
      upgrades: [
        "每 8 秒充能 1 层护盾，抵挡 1 发敌方水晶球或碰撞伤害。",
        "充能冷却缩短至 7.2 秒，护盾展开更快。",
        "护盾强度提升，充能冷却缩短至 6.2 秒。",
        "挡弹后冲击波更强，充能冷却缩短至 5.4 秒。",
        "每 4.5 秒充能 2 层护盾，可连续抵挡两发弹幕。",
      ],
      evolvedDesc: "CD 3.8 秒双层圣盾，挡下的敌方能量球会反向弹射炸伤妖怪。",
    },
    pulse: {
      name: "清弹震荡环", icon: "🌀", color: "#8ff8ff",
      evolvedName: "净域脉冲星环", evolvedIcon: "💠",
      tagline: "周期清弹 · 冲击击退",
      upgrades: [
        "每 7 秒释放青色冲击波，震碎范围内的敌方能量球并击退妖怪。",
        "冲击波范围扩大，冷却缩短至 6.2 秒。",
        "清弹半径与击退力度提升，冷却 5.5 秒。",
        "冲击波频率提升，冷却缩短至 4.8 秒。",
        "每 4.2 秒释放大范围清弹震荡环，击退周围怪潮。",
      ],
      evolvedDesc: "CD 3.5 秒的净域脉冲星环，清弹同时造成范围眩晕与伤害。",
    },
    parry: {
      name: "格挡反震天赋", icon: "🍊", color: "#b8ffe8",
      evolvedName: "圣光绝壁轮", evolvedIcon: "🔆",
      tagline: "技能挡弹反炸 · 护体清场",
      upgrades: [
        "所有技能均 100% 抵挡敌弹！此天赋让挡弹时额外释放反震火花（CD 3.5 秒）。",
        "挡弹反震冷却缩短至 3.0 秒，反震爆炸范围扩大。",
        "挡弹反震冷却缩短至 2.5 秒，球身泛起青白护光。",
        "挡弹反震冷却缩短至 1.9 秒，爆炸伤害进一步提升。",
        "每 1.4 秒挡弹必触发强力反震爆炸，弹幕越多清怪越爽。",
      ],
      evolvedDesc: "每 0.7 秒技能挡弹即引爆圣光冲击波，将敌方弹幕化作清场烟火。",
    },
    watch: {
      name: "时空慢放怀表", icon: "⏳", color: "#c9a7ff",
      evolvedName: "永恒时停沙漏", evolvedIcon: "🌌",
      tagline: "子弹时间 · 紫晕缓速",
      upgrades: [
        "每 12 秒触发 2.5 秒子弹时间，周围敌弹与妖怪减速 50%。",
        "冷却缩短至 11 秒，减速时间延长至 2.8 秒。",
        "减速 56%，持续 3 秒，屏幕边缘泛起淡紫时光晕。",
        "冷却缩短至 9.3 秒，减速 60%，持续 3.2 秒。",
        "每 8.5 秒触发 3.4 秒减速 65%，怪潮与弹幕如陷琥珀。",
      ],
      evolvedDesc: "减速 78% 并持续 3.8 秒，范围内敌弹缓慢消散，紫金时停光晕全开。",
    },
  };

  const PASSIVE_DEFS = {
    boots: {
      name: "疾风靴", icon: "👟", color: "#8fd8ff", tagline: "移动速度",
      upgrades: [
        "移动速度 +22，灵巧躲开怪潮包围。",
        "移动速度再 +22，走位更飘逸。",
        "移动速度再 +22，穿过弹幕如踏清风。",
        "移动速度再 +22，风筝怪物更从容。",
        "移动速度再 +22，温泉跑酷达到极限。",
      ],
    },
    magnet: {
      name: "吸金磁石", icon: "🧲", color: "#ff9f9f", tagline: "水晶拾取范围",
      upgrades: [
        "能量水晶拾取范围 +58，自动吸附更丝滑。",
        "拾取范围再 +58，远处水晶自动飞来。",
        "拾取范围再 +58，蓝绿金晶尽入囊中。",
        "拾取范围再 +58，整片战场水晶向你汇聚。",
        "拾取范围再 +58，温泉吸晶器正式启动。",
      ],
    },
    soup: {
      name: "热汤回血", icon: "🍲", color: "#ffc98a", tagline: "立即回血 35%",
      upgrades: [
        "立即回复 35% 生命，上限 +28 并缓慢回血。",
        "立即回复 35% 生命，上限再 +28，汤力绵长。",
        "立即回复 35% 生命，上限再 +28，回复速度提升。",
        "立即回复 35% 生命，上限再 +28，热汤暖遍全身。",
        "立即回复 35% 生命，上限再 +28，噜噜化身不死汤神。",
      ],
    },
    haste: {
      name: "狂暴攻速", icon: "⚡", color: "#ffe57f", tagline: "全武器攻速加成",
      upgrades: [
        "所有武器攻速 +14%（冷却缩短、旋转与连射全面提速）。",
        "所有武器攻速提升至 +28%，弹幕倾泻更丝滑。",
        "所有武器攻速提升至 +44%，技能衔接行云流水。",
        "所有武器攻速提升至 +62%，全屏技能火力倾泻。",
        "Lv.5 极速狂潮：所有武器攻速 +85%，攻势密不透风！",
      ],
    },
    power: {
      name: "破阵强攻", icon: "💥", color: "#ff9b73", tagline: "全武器伤害加成",
      upgrades: [
        "所有武器与联动伤害 +18%，暴击率 +1.5%。",
        "所有武器与联动伤害提升至 +38%，暴击率 +3%。",
        "所有武器与联动伤害提升至 +60%，暴击率 +4.5%。",
        "所有武器与联动伤害提升至 +85%，暴击率 +6%。",
        "Lv.5 毁灭强攻：所有武器与联动伤害 +115%，暴击率 +7.5%！",
      ],
    },
  };

  const SYNERGY_CHANCE = 0.30;

  const SKILL_SYNERGIES = [
    {
      id: "fireball_tornado", pair: ["fireball", "tornado"], cd: 4.5,
      name: "🔥🌪️ 烈焰龙卷", color: "#ff9848",
      desc: "30% 概率点燃烈焰旋风，引爆范围灼烧并清弹（触发后 CD 4.5 秒）",
    },
    {
      id: "frost_chain", pair: ["frost", "chain"], cd: 4.0,
      name: "❄️⚡ 超导感电", color: "#8beeff",
      desc: "30% 概率迸发冰霜链雷，冻结并连环电击妖怪（触发后 CD 4 秒）",
    },
    {
      id: "orbit_sword", pair: ["orbit", "sword"], cd: 3.5,
      name: "🍊⚔️ 金橘剑雨", color: "#ffd972",
      desc: "30% 概率飞出三道金色月牙剑波，穿透怪潮并切弹（触发后 CD 3.5 秒）",
    },
    {
      id: "missile_bamboo", pair: ["missile", "bamboo"], cd: 3.5,
      name: "🚀🎋 星轨集束", color: "#a8ffba",
      desc: "30% 概率追加双发追踪星弹与竹光冲击波（触发后 CD 3.5 秒）",
    },
    {
      id: "boomerang_drone", pair: ["boomerang", "drone"], cd: 3.5,
      name: "🪃🤖 双星追猎", color: "#9ef6ff",
      desc: "30% 概率无人机连射三道金星爆裂弹（触发后 CD 3.5 秒）",
    },
    {
      id: "fireball_chain", pair: ["fireball", "chain"], cd: 4.5,
      name: "🔥⚡ 过载雷火", color: "#e29cff",
      desc: "30% 概率引爆紫金雷火冲击，击退怪潮并清弹（触发后 CD 4.5 秒）",
    },
    {
      id: "frost_tornado", pair: ["frost", "tornado"], cd: 4.5,
      name: "❄️🌪️ 极寒暴雪", color: "#b4f5ff",
      desc: "30% 概率扩散大范围冰暴霜环深冻怪群（触发后 CD 4.5 秒）",
    },
    {
      id: "orbit_drone", pair: ["orbit", "drone"], cd: 4.0,
      name: "🍊🤖 环卫护航", color: "#ffe48f",
      desc: "30% 概率释放金橘护航脉冲环，震伤妖怪并清弹（触发后 CD 4 秒）",
    },
  ];

  const BUILD_REC_SUPPORT = {
    orbit: ["haste", "power", "parry", "shield", "soup"],
    sword: ["haste", "power", "shield", "soup", "parry"],
    fireball: ["power", "haste", "magnet", "watch", "pulse"],
    tornado: ["power", "haste", "magnet", "pulse", "boots"],
    frost: ["haste", "power", "watch", "shield", "pulse"],
    chain: ["haste", "power", "watch", "magnet", "boots"],
    missile: ["haste", "power", "boots", "magnet", "watch"],
    bamboo: ["power", "haste", "boots", "watch", "magnet"],
    boomerang: ["haste", "power", "boots", "magnet", "shield"],
    drone: ["haste", "power", "magnet", "shield", "parry"],
  };

  const ENEMY_DEFS = {
    slime: {
      name: "温泉史莱姆", hp: 18, speed: 62, radius: 15, damage: 8, xp: 1, score: 12,
      color: "#6ee7b7", dark: "#25745e", crystal: "blue",
    },
    split: {
      name: "分裂史莱姆", hp: 72, speed: 52, radius: 23, damage: 13, xp: 3, score: 34,
      color: "#b6a1ff", dark: "#5b3b8f", crystal: "green", split: true,
    },
    splitling: {
      name: "小分裂史莱姆", hp: 20, speed: 88, radius: 10, damage: 6, xp: 1, score: 9,
      color: "#d3c4ff", dark: "#7353a8", crystal: "blue", splitling: true,
    },
    boar: {
      name: "冲锋野猪", hp: 42, speed: 76, radius: 20, damage: 12, xp: 2, score: 22,
      color: "#c98b60", dark: "#6d3e2b", crystal: "blue",
    },
    imp: {
      name: "灯笼小妖", hp: 34, speed: 54, radius: 17, damage: 10, xp: 3, score: 30,
      color: "#b58cff", dark: "#4f338d", ranged: true, crystal: "green",
    },
    mage: {
      name: "弹幕水妖法师", hp: 96, speed: 46, radius: 22, damage: 14, xp: 6, score: 56,
      color: "#63d8ff", dark: "#22557f", ranged: true, mage: true, crystal: "gold",
    },
    crab: {
      name: "重甲巨蟹", hp: 148, speed: 40, radius: 24, damage: 17, xp: 6, score: 44,
      color: "#ef8f74", dark: "#803f38", armor: 0.3, crystal: "gold",
    },
    boss: {
      name: "温泉大妖", hp: 980, speed: 42, radius: 56, damage: 25, xp: 90, score: 1800,
      color: "#ff8a5b", dark: "#7b2230", armor: 0.06, crystal: "rainbow",
    },
  };

  const BOSS_NAMES = [
    "温泉大妖 · 赤焰蟹将军",
    "星夜鬼王 · 黑汤入道",
    "蒸汽巨灵 · 轰隆汤守",
    "金橘妖王 · 万轮之主",
    "九霄雷兽 · 紫电汤龙",
  ];

  // Merge DeepSeek expansion module (4 extra weapons, 4 extra 30% synergies, 6 low/mid/high trait monsters)
  const EXPANSION = global.CapySurvivorExpansion || null;
  if (EXPANSION) {
    if (EXPANSION.EXTRA_WEAPONS) Object.assign(WEAPON_DEFS, EXPANSION.EXTRA_WEAPONS);
    if (EXPANSION.EXTRA_COOLDOWNS) Object.assign(WEAPON_COOLDOWNS, EXPANSION.EXTRA_COOLDOWNS);
    if (Array.isArray(EXPANSION.EXTRA_SYNERGIES)) {
      for (const s of EXPANSION.EXTRA_SYNERGIES) {
        if (s && s.id && !SKILL_SYNERGIES.some((x) => x.id === s.id)) SKILL_SYNERGIES.push(s);
      }
    }
    if (EXPANSION.EXTRA_BUILD_REC) Object.assign(BUILD_REC_SUPPORT, EXPANSION.EXTRA_BUILD_REC);
    if (EXPANSION.EXTRA_ENEMIES) Object.assign(ENEMY_DEFS, EXPANSION.EXTRA_ENEMIES);
  }

  function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
  }

  function lerp(a, b, amount) {
    return a + (b - a) * amount;
  }

  function randomRange(min, max) {
    return min + Math.random() * (max - min);
  }

  function pick(array) {
    return array[Math.floor(Math.random() * array.length)];
  }

  function distanceSq(ax, ay, bx, by) {
    const dx = ax - bx;
    const dy = ay - by;
    return dx * dx + dy * dy;
  }

  function formatTime(seconds) {
    const total = Math.max(0, Math.floor(seconds));
    const minutes = Math.floor(total / 60);
    const rest = total % 60;
    return `${String(minutes).padStart(2, "0")}:${String(rest).padStart(2, "0")}`;
  }

  function energyNeeded(tier) {
    return 45 + Math.max(0, tier - 1) * 32;
  }

  function seededRandomFactory(seed) {
    let value = seed >>> 0;
    return function next() {
      value = (value * 1664525 + 1013904223) >>> 0;
      return value / 4294967296;
    };
  }

  function roundedRectPath(context, x, y, width, height, radius) {
    const w = Number(width) || 0;
    const h = Number(height) || 0;
    const r = Math.max(0, Math.min(Number(radius) || 0, Math.abs(w) / 2, Math.abs(h) / 2));
    context.beginPath();
    context.moveTo(x + r, y);
    context.lineTo(x + w - r, y);
    context.quadraticCurveTo(x + w, y, x + w, y + r);
    context.lineTo(x + w, y + h - r);
    context.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    context.lineTo(x + r, y + h);
    context.quadraticCurveTo(x, y + h, x, y + h - r);
    context.lineTo(x, y + r);
    context.quadraticCurveTo(x, y, x + r, y);
    context.closePath();
  }

  function isDefenseId(id) {
    return Boolean(DEFENSE_DEFS[id]);
  }

  function orbitCount(level) {
    return [2, 3, 4, 5, 6, 6, 7, 7, 8, 10][clamp(level, 1, WEAPON_EVOLUTION_LEVEL) - 1];
  }

  function crystalTierInfo(tier) {
    return CRYSTAL_TIERS[tier] || CRYSTAL_TIERS.blue;
  }

  function promoteCrystal(tier) {
    if (tier === "blue") return "green";
    if (tier === "green") return "gold";
    if (tier === "gold") return "rainbow";
    return "rainbow";
  }

  function buildScene() {
    const rnd = seededRandomFactory(20240617);
    const pools = [
      { x: 580, y: 620, rx: 360, ry: 230, hue: 0 },
      { x: 3020, y: 470, rx: 300, ry: 200, hue: 1 },
      { x: 2860, y: 2050, rx: 390, ry: 250, hue: 2 },
      { x: 820, y: 2030, rx: 300, ry: 190, hue: 1 },
    ];
    const rocks = [];
    for (let i = 0; i < 58; i += 1) {
      rocks.push({
        x: 120 + rnd() * (ARENA.w - 240),
        y: 120 + rnd() * (ARENA.h - 240),
        r: 9 + rnd() * 23,
        squash: 0.5 + rnd() * 0.35,
      });
    }
    const lanterns = [];
    for (let i = 0; i < 32; i += 1) {
      lanterns.push({
        x: 160 + rnd() * (ARENA.w - 320),
        y: 160 + rnd() * (ARENA.h - 320),
        phase: rnd() * TAU,
        scale: 0.8 + rnd() * 0.55,
      });
    }
    const shrubs = [];
    for (let i = 0; i < 46; i += 1) {
      shrubs.push({
        x: 90 + rnd() * (ARENA.w - 180),
        y: 90 + rnd() * (ARENA.h - 180),
        r: 8 + rnd() * 16,
        phase: rnd() * TAU,
      });
    }
    const fireflies = [];
    for (let i = 0; i < 44; i += 1) {
      fireflies.push({
        x: 100 + rnd() * (ARENA.w - 200),
        y: 100 + rnd() * (ARENA.h - 200),
        phase: rnd() * TAU,
        speed: 0.3 + rnd() * 0.8,
      });
    }
    const stars = [];
    for (let i = 0; i < 90; i += 1) {
      stars.push({
        x: rnd(), y: rnd() * 0.72, size: 0.5 + rnd() * 1.7,
        phase: rnd() * TAU, speed: 0.4 + rnd() * 1.1,
      });
    }
    return { pools, rocks, lanterns, shrubs, fireflies, stars };
  }

  const registry = global.CapybaraGames || (function createFallbackRegistry() {
    const map = new Map();
    return {
      register(plugin) { map.set(plugin.id, plugin); },
      getAll() { return Array.from(map.values()); },
      get(id) { return map.get(id); },
    };
  })();
  global.CapybaraGames = registry;

  function registerPlugin() {
    registry.register({
      id: GAME_ID,
      name: "噜噜幸存者",
      icon: "⚔️",
      subtitle: "水晶升级 · 十武四防 · 终极进化 · 阶梯怪潮",
      controlsHint: "WASD / 方向键走位，自动施放技能，能量条满后按 1 / 2 / 3 选择强化",
      mount(container, hostApi) {
        return mountGame(container, hostApi || {});
      },
    });
  }

  function mountGame(container, hostApi) {
    const root = doc.createElement("div");
    root.className = "sv-root";
    root.dataset.theme = doc.body?.getAttribute("data-theme") || "onsen";
    root.innerHTML = `
      <canvas class="sv-canvas" tabindex="0" aria-label="噜噜幸存者温泉星夜竞技场"></canvas>
      <div class="sv-hud">
        <header class="sv-top">
          <div class="sv-top-left">
            <div class="sv-time-chip"><span>⏱</span><b data-timer>00:00</b></div>
            <div class="sv-wave-chip" data-wave>第 1 波 · 热身</div>
            <div class="sv-diff-chip" data-diff-chip>🔥 标准</div>
          </div>
          <div class="sv-brand">
            <span class="sv-brand-mark">⚔️</span>
            <div><b>噜噜幸存者</b><small>星夜水晶 · 十武四防 · 终极进化</small></div>
          </div>
          <div class="sv-top-right">
            <button class="sv-icon-btn" type="button" data-pause aria-label="暂停游戏">Ⅱ</button>
            <button class="sv-icon-btn" type="button" data-sound aria-label="关闭声音">🔊</button>
          </div>
        </header>

        <div class="sv-energy-hud" data-energy-hud>
          <div class="sv-energy-copy">
            <span class="sv-energy-icon">💎</span>
            <span class="sv-energy-title">能量水晶升级条</span>
            <b data-energy-current>0</b><i>/</i><b data-energy-next>45</b>
            <span class="sv-energy-percent" data-energy-percent>0%</span>
          </div>
          <div class="sv-energy-track">
            <div class="sv-energy-fill" data-energy-fill></div>
            <span class="sv-energy-shimmer" aria-hidden="true"></span>
          </div>
          <div class="sv-kill-mini">
            <span>⚔️ 击杀里程碑</span>
            <b data-kill-current>0</b><i>/</i><b data-kill-next>15</b>
            <div class="sv-milestone-track"><div data-milestone-fill></div></div>
          </div>
        </div>

        <div class="sv-boss" data-boss hidden>
          <div class="sv-boss-head"><span>⚠️ BOSS</span><b data-boss-name>温泉大妖</b></div>
          <div class="sv-boss-track"><div class="sv-boss-fill" data-boss-fill></div></div>
        </div>

        <aside class="sv-left-panel">
          <div class="sv-panel-head"><span class="sv-panel-title">武器槽</span><b data-weapon-count>1 / 6</b></div>
          <div class="sv-weapons" data-weapons></div>
        </aside>

        <aside class="sv-gear-panel">
          <div class="sv-panel-head"><span class="sv-panel-title">防具 / 强化槽</span><b data-gear-count>0 / 6</b></div>
          <div class="sv-gears" data-gears></div>
        </aside>

        <aside class="sv-right-panel">
          <div class="sv-stat"><span>击杀</span><b data-kills>0</b></div>
          <div class="sv-stat"><span>得分</span><b data-score>0</b></div>
          <div class="sv-stat"><span>水晶磁吸</span><b data-magnet>92</b></div>
          <div class="sv-tip">靠近自动吸晶 · 能量条满即三选一<br>Lv.5 满阶后下次必出终极进化</div>
        </aside>

        <div class="sv-bottom">
          <div class="sv-hp-wrap">
            <div class="sv-hp-head"><span>♨️ 噜噜生命</span><b data-hp>135 / 135</b></div>
            <div class="sv-hp-track"><div class="sv-hp-fill" data-hp-fill></div></div>
          </div>
          <div class="sv-level-pill"><span>强化</span><b data-level>1</b></div>
        </div>
      </div>

      <div class="sv-banner" data-banner><strong></strong><span></span></div>
      <div class="sv-toast" role="status" data-toast></div>

      <div class="sv-ultimate" data-ultimate hidden>
        <div class="sv-ultimate-rays" aria-hidden="true"></div>
        <div class="sv-ultimate-core">
          <span class="sv-ultimate-icon" data-ultimate-icon>✨</span>
          <small>ULTIMATE EVOLUTION</small>
          <h2 data-ultimate-name>终极进化</h2>
          <p data-ultimate-sub>武器形态发生震撼质变</p>
        </div>
      </div>

      <div class="sv-overlay sv-start" data-start-screen>
        <div class="sv-modal sv-start-modal">
          <div class="sv-eyebrow">♨️ ONSEN NIGHT SURVIVORS</div>
          <h2>⚔️ 噜噜幸存者</h2>
          <p class="sv-lead">星夜温泉被妖怪包围了！噜噜开局自带 2 颗发光金橘旋转球，击杀必掉能量水晶，填满升级条即可平滑暂停并三选一。十种武器、四种带 CD 的挡弹防具、终极进化与阶梯怪潮，全都等你来构筑。</p>
          <div class="sv-feature-row">
            <span>💎 水晶升级</span><span>🌈 武器10阶彩效</span><span>🛡️ 技能100%挡弹</span><span>✨ 30%联动</span>
          </div>
          <div class="sv-diff-picker" data-diff-picker role="radiogroup" aria-label="选择游戏难度">
            <button type="button" class="sv-diff-btn" data-difficulty="easy"><b>🌿 轻松温泉</b><small>怪脆量大超爽割草 · 定时Boss</small></button>
            <button type="button" class="sv-diff-btn is-active" data-difficulty="normal"><b>🔥 标准历练</b><small>均衡成长 · 怪潮Boss递进</small></button>
            <button type="button" class="sv-diff-btn" data-difficulty="hard"><b>💀 修罗地狱</b><small>高伤密潮 · 考验手法</small></button>
          </div>
          <div class="sv-start-record"><span>历史最高分</span><b data-best>0</b></div>
          <button class="sv-primary" type="button" data-start>进入温泉战场 <kbd>Enter</kbd></button>
          <p class="sv-small">WASD / 方向键走位 · 武器自动施放 · 能量条满后按 1 / 2 / 3 快速选择</p>
        </div>
      </div>

      <div class="sv-overlay" data-pause-screen hidden>
        <div class="sv-modal sv-small-modal">
          <div class="sv-eyebrow">♨️ TAKING A BREATH</div>
          <h2>温泉小憩</h2>
          <p class="sv-lead">战斗已暂停，噜噜正在汤池边喘口气。防具冷却与怪潮也都停住了。</p>
          <button class="sv-primary" type="button" data-resume>继续战斗 <kbd>Esc</kbd></button>
        </div>
      </div>

      <div class="sv-overlay sv-level" data-level-screen hidden>
        <div class="sv-level-head">
          <div class="sv-eyebrow">✦ ENERGY CRYSTAL OVERFLOW ✦</div>
          <h2>💎 能量水晶升级！选择一项强化</h2>
          <p>按 <kbd>1</kbd> <kbd>2</kbd> <kbd>3</kbd> 或点击卡片 · 挑选后温泉战斗无缝继续</p>
        </div>
        <div class="sv-cards" data-cards></div>
      </div>

      <div class="sv-overlay" data-over-screen hidden>
        <div class="sv-modal sv-over-modal">
          <div class="sv-eyebrow">♨️ RUN COMPLETE</div>
          <h2>温泉星夜战报</h2>
          <div class="sv-over-grid">
            <div><span>最终得分</span><b data-over-score>0</b></div>
            <div><span>击杀</span><b data-over-kills>0</b></div>
            <div><span>强化</span><b data-over-level>1</b></div>
            <div><span>存活</span><b data-over-time>00:00</b></div>
          </div>
          <p class="sv-new-record" data-new-record hidden>🎉 新纪录！噜噜把妖怪们打得落花流水。</p>
          <button class="sv-primary" type="button" data-restart>再来一局 <kbd>Enter</kbd></button>
          <p class="sv-small">成绩已上报 · 调整构筑，下次活得更久</p>
        </div>
      </div>

      <div class="sv-flash" data-flash></div>
    `;
    container.replaceChildren(root);

    const style = doc.createElement("style");
    style.textContent = `
      .sv-root {
        --sv-ink: #fff5e7; --sv-muted: #d7c4ad; --sv-gold: #ffcf72;
        --sv-line: rgba(255, 235, 205, .16); --sv-panel: rgba(13, 28, 33, .72);
        position: relative; width: 100%; height: clamp(580px, 80vh, 860px); min-height: 560px;
        overflow: hidden; border-radius: 25px; isolation: isolate; color: var(--sv-ink);
        background: #07131f; border: 1px solid rgba(255, 219, 173, .17);
        box-shadow: 0 24px 70px rgba(3, 10, 15, .45), inset 0 1px 0 rgba(255,255,255,.08);
        font-family: "PingFang SC", "Microsoft YaHei UI", "Microsoft YaHei", "Segoe UI", system-ui, sans-serif;
        user-select: none; -webkit-user-select: none;
      }
      .sv-root *, .sv-root *::before, .sv-root *::after { box-sizing: border-box; }
      .sv-root [hidden] { display: none !important; }
      .sv-canvas { display: block; width: 100%; height: 100%; outline: none; touch-action: manipulation; }
      .sv-hud { position: absolute; inset: 0; pointer-events: none; z-index: 3; }
      .sv-hud button { pointer-events: auto; }
      .sv-top {
        display: flex; align-items: center; justify-content: space-between; gap: 8px;
        padding: 10px 12px 0;
      }
      .sv-top-left, .sv-top-right { display: flex; align-items: center; gap: 6px; pointer-events: none; }
      .sv-top-right { pointer-events: auto; }
      .sv-time-chip, .sv-wave-chip {
        display: inline-flex; align-items: center; gap: 5px; height: 28px; padding: 0 9px;
        border: 1px solid rgba(255, 235, 205, .14); border-radius: 9px; background: rgba(13, 28, 33, .52);
        backdrop-filter: blur(6px); font-size: 11px; font-variant-numeric: tabular-nums; color: var(--sv-muted);
      }
      .sv-time-chip b { color: var(--sv-ink); font-size: 12.5px; letter-spacing: .03em; }
      .sv-wave-chip { color: #ffd59a; }
      .sv-diff-chip {
        display: inline-flex; align-items: center; height: 28px; padding: 0 8px;
        border: 1px solid rgba(255, 224, 168, .18); border-radius: 9px;
        background: rgba(13, 28, 33, .54); backdrop-filter: blur(6px);
        font-size: 10.5px; font-weight: 700; color: #ffe3a8;
      }
      .sv-diff-chip.is-easy { color: #9cf5c8; border-color: rgba(134, 240, 186, .28); }
      .sv-diff-chip.is-hard { color: #ff9c92; border-color: rgba(255, 134, 122, .35); background: rgba(48, 16, 22, .62); }
      .sv-diff-picker {
        display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px;
        margin: 12px 0 14px;
      }
      .sv-diff-btn {
        display: flex; flex-direction: column; align-items: center; gap: 3px;
        padding: 9px 7px; border-radius: 12px; cursor: pointer; font: inherit;
        border: 1px solid rgba(255, 232, 198, .16); background: rgba(10, 22, 27, .62);
        color: #dfd0bc; transition: transform .15s ease, border-color .15s ease, background .15s ease, box-shadow .15s ease;
      }
      .sv-diff-btn b { font-size: 12.5px; color: #fff0d8; }
      .sv-diff-btn small { font-size: 9.5px; color: #b8a792; line-height: 1.3; }
      .sv-diff-btn:hover { transform: translateY(-2px); border-color: rgba(255, 214, 138, .42); }
      .sv-diff-btn.is-active {
        border-color: #ffd37a; background: linear-gradient(155deg, rgba(84, 56, 22, .82), rgba(24, 34, 38, .88));
        box-shadow: 0 0 18px rgba(255, 196, 94, .28);
      }
      .sv-diff-btn[data-difficulty="easy"].is-active {
        border-color: #82f0bd; background: linear-gradient(155deg, rgba(22, 68, 52, .85), rgba(14, 34, 32, .9));
        box-shadow: 0 0 18px rgba(112, 238, 178, .26);
      }
      .sv-diff-btn[data-difficulty="hard"].is-active {
        border-color: #ff8274; background: linear-gradient(155deg, rgba(86, 24, 30, .88), rgba(28, 14, 22, .92));
        box-shadow: 0 0 18px rgba(255, 110, 96, .34);
      }
      .sv-brand { display: none !important; }
      .sv-icon-btn {
        width: 30px; height: 28px; border: 1px solid rgba(255, 235, 205, .14); border-radius: 9px;
        background: rgba(13, 28, 33, .56); color: var(--sv-ink); cursor: pointer; font: inherit;
        font-size: 13px; backdrop-filter: blur(6px); transition: background .16s ease, transform .16s ease;
      }
      .sv-icon-btn:hover { background: rgba(50, 82, 80, .8); transform: translateY(-1px); }
      .sv-icon-btn:focus-visible, .sv-primary:focus-visible, .sv-card:focus-visible {
        outline: 2px solid #ffd788; outline-offset: 3px;
      }

      .sv-energy-hud {
        position: absolute; top: 8px; left: 50%; width: min(330px, 40%);
        transform: translateX(-50%); padding: 5px 10px 5px; border-radius: 11px;
        border: 1px solid rgba(118, 225, 255, .26);
        background: rgba(9, 24, 34, .58);
        box-shadow: 0 4px 14px rgba(0,0,0,.22);
        backdrop-filter: blur(8px);
      }
      .sv-energy-copy {
        display: flex; align-items: baseline; justify-content: center; gap: 5px;
        color: #bfe9f4; font-size: 10px; white-space: nowrap;
      }
      .sv-energy-icon { font-size: 11px; }
      .sv-energy-title { display: none; }
      .sv-energy-copy b { color: #b9f3ff; font-size: 12px; font-variant-numeric: tabular-nums; }
      .sv-energy-copy b:last-of-type { color: #ffe39a; }
      .sv-energy-copy i { color: rgba(193, 238, 255, .4); font-style: normal; }
      .sv-energy-percent {
        padding: 0 5px; border-radius: 99px; color: #071a22; background: linear-gradient(90deg, #8ff5ff, #c1b3ff);
        font-size: 8px; font-weight: 900;
      }
      .sv-energy-track {
        position: relative; height: 6px; margin-top: 4px; overflow: hidden; border-radius: 99px;
        background: rgba(1, 8, 11, .65);
      }
      .sv-energy-fill {
        width: 0%; height: 100%; border-radius: inherit;
        background: linear-gradient(90deg, #47cfff, #7be8ff 36%, #b38cff 70%, #ffe08a);
        box-shadow: 0 0 10px rgba(84, 214, 255, .75);
        transition: width .18s cubic-bezier(.2,.8,.2,1);
      }
      .sv-energy-shimmer {
        position: absolute; inset: 0; pointer-events: none;
        background: linear-gradient(105deg, transparent 32%, rgba(255,255,255,.35) 48%, transparent 62%);
        transform: translateX(-130%); animation: svEnergyShimmer 2.8s ease-in-out infinite;
      }
      .sv-kill-mini {
        display: flex; align-items: center; justify-content: center; gap: 4px;
        margin-top: 3px; color: #e8d1a2; font-size: 8.5px; white-space: nowrap;
      }
      .sv-kill-mini b { color: #ffe4a8; font-size: 10px; font-variant-numeric: tabular-nums; }
      .sv-kill-mini b:last-of-type { color: #ffcc72; }
      .sv-kill-mini i { color: rgba(255, 229, 180, .4); font-style: normal; }
      .sv-milestone-track {
        width: 58px; height: 3px; overflow: hidden; border-radius: 99px;
        background: rgba(0,0,0,.48);
      }
      .sv-milestone-track > div {
        width: 0%; height: 100%; border-radius: inherit;
        background: linear-gradient(90deg, #ffb24e, #ffe29a);
        transition: width .18s ease;
      }

      .sv-boss {
        position: absolute; top: 64px; left: 50%; width: min(400px, 58%);
        transform: translateX(-50%); padding: 6px 11px 7px; border-radius: 11px;
        border: 1px solid rgba(255, 137, 112, .35);
        background: rgba(44, 15, 22, .74);
        backdrop-filter: blur(8px);
      }
      .sv-boss-head { display: flex; justify-content: space-between; gap: 10px; align-items: baseline; margin-bottom: 4px; }
      .sv-boss-head span { color: #ff9f85; font-size: 9px; letter-spacing: .16em; font-weight: 800; }
      .sv-boss-head b { color: #ffe2d0; font-size: 11.5px; }
      .sv-boss-track { height: 6px; overflow: hidden; border-radius: 99px; background: rgba(255,255,255,.11); }
      .sv-boss-fill {
        width: 100%; height: 100%; border-radius: inherit;
        background: linear-gradient(90deg, #b92b42, #ff6b57 55%, #ffc47a);
        transition: width .1s linear;
      }

      .sv-left-panel {
        position: absolute; bottom: 54px; left: 12px; top: auto; width: auto; padding: 4px 6px;
        border: 1px solid rgba(255, 235, 205, .12); border-radius: 10px; background: rgba(10, 24, 29, .42);
        backdrop-filter: blur(5px);
      }
      .sv-panel-head {
        display: flex; align-items: baseline; justify-content: space-between; gap: 6px;
        margin: 0 2px 3px;
      }
      .sv-panel-title { color: #bda98d; font-size: 8px; letter-spacing: .08em; }
      .sv-panel-head > b { color: #ffe0a2; font-size: 8px; font-variant-numeric: tabular-nums; }
      .sv-weapons { display: flex; gap: 4px; }
      .sv-weapon-slot {
        position: relative; display: grid; place-items: center; width: 32px; height: 32px;
        border: 1px solid rgba(255, 225, 186, .14); border-radius: 8px;
        background: rgba(28, 50, 53, .62); font-size: 14px; overflow: hidden;
      }
      .sv-weapon-slot.is-empty {
        border-style: dashed; border-color: rgba(255,255,255,.08);
        background: rgba(11, 24, 28, .28); color: rgba(255,255,255,.14);
      }
      .sv-weapon-slot.is-evolved {
        border-color: rgba(255, 204, 99, .82);
        background: linear-gradient(150deg, rgba(124, 60, 19, .88), rgba(78, 37, 20, .82));
        box-shadow: 0 0 10px rgba(255, 165, 60, .35);
      }
      .sv-weapon-slot.is-passive { background: rgba(34, 48, 43, .64); }
      .sv-slot-icon { position: relative; z-index: 1; line-height: 1; }
      .sv-weapon-slot small, .sv-gear-slot small.sv-slot-level {
        position: absolute; right: 2px; bottom: 0; z-index: 2; font-size: 7px; color: #ffe1a4;
        text-shadow: 0 1px 2px #000; font-variant-numeric: tabular-nums;
      }
      .sv-weapon-slot.is-evolved small { color: #fff3b0; font-weight: 900; }
      .sv-weapon-slot i {
        position: absolute; left: 3px; top: 2px; z-index: 2; width: 4px; height: 4px; border-radius: 50%;
        background: #ffcc6e;
      }

      .sv-gear-panel {
        position: absolute; left: 248px; bottom: 54px; width: auto; padding: 4px 6px;
        border: 1px solid rgba(255, 235, 205, .12); border-radius: 10px; background: rgba(10, 24, 29, .42);
        backdrop-filter: blur(5px);
      }
      .sv-gears { display: flex; gap: 4px; }
      .sv-gear-slot {
        --sv-cd: 0%; --sv-cd-color: #83f5e0;
        position: relative; display: grid; place-items: center; width: 32px; height: 32px;
        border: 1px solid rgba(255, 255, 255, .12); border-radius: 8px; overflow: hidden;
        background: rgba(30, 52, 51, .6); font-size: 14px;
      }
      .sv-gear-slot.is-empty {
        border-style: dashed; border-color: rgba(255,255,255,.08);
        background: rgba(11, 24, 28, .28); color: rgba(255,255,255,.14);
      }
      .sv-gear-slot.is-defense.is-ready { border-color: var(--sv-cd-color); }
      .sv-gear-slot.is-defense::after {
        content: ""; position: absolute; inset: 0; z-index: 1; pointer-events: none;
        background: conic-gradient(rgba(3, 10, 14, .75) var(--sv-cd), transparent 0);
      }
      .sv-gear-slot.is-evolved {
        border-color: rgba(255, 208, 103, .75);
        background: linear-gradient(150deg, rgba(122, 57, 18, .85), rgba(54, 38, 23, .85));
      }
      .sv-gear-slot .sv-slot-icon { z-index: 2; font-size: 13.5px; }
      .sv-gear-timer {
        position: absolute; z-index: 3; left: 0; right: 0; top: 4px; text-align: center;
        color: #efffff; font-size: 7.5px; font-weight: 900; text-shadow: 0 1px 2px #000;
        pointer-events: none;
      }
      .sv-gear-slot:not(.is-cooling) .sv-gear-timer { display: none; }
      .sv-gear-slot small.sv-slot-level { z-index: 3; }

      .sv-right-panel {
        position: absolute; top: 44px; right: 12px; width: auto; padding: 4px 10px;
        display: flex; align-items: center; gap: 10px;
        border: 1px solid rgba(255, 235, 205, .12); border-radius: 9px; background: rgba(10, 24, 29, .46);
        backdrop-filter: blur(6px);
      }
      .sv-stat { display: flex; align-items: baseline; gap: 4px; padding: 0; }
      .sv-stat:nth-child(3) { display: none; }
      .sv-stat span { color: #bfab92; font-size: 9px; }
      .sv-stat b { color: #fff0d8; font-size: 12px; font-variant-numeric: tabular-nums; }
      .sv-tip { display: none; }
      .sv-bottom {
        position: absolute; left: 12px; right: 12px; bottom: 10px;
        display: flex; align-items: center; gap: 8px;
      }
      .sv-hp-wrap {
        flex: 1; max-width: 280px; padding: 5px 9px 6px; border-radius: 10px;
        border: 1px solid rgba(255, 191, 145, .16); background: rgba(11, 24, 28, .58);
        backdrop-filter: blur(6px);
      }
      .sv-hp-head { display: flex; align-items: center; justify-content: space-between; margin-bottom: 3px; gap: 6px; }
      .sv-hp-head span { color: #f0c7a1; font-size: 9.5px; }
      .sv-hp-head b { color: #ffe7c1; font-size: 10.5px; font-variant-numeric: tabular-nums; }
      .sv-hp-track { height: 8px; overflow: hidden; border-radius: 99px; background: rgba(0,0,0,.42); }
      .sv-hp-fill {
        width: 100%; height: 100%; border-radius: inherit;
        background: linear-gradient(90deg, #e05a4f, #ff9168 58%, #ffd18c);
        transition: width .12s linear;
      }
      .sv-level-pill {
        display: flex; align-items: center; gap: 5px; padding: 5px 10px;
        border: 1px solid rgba(255, 215, 151, .24); border-radius: 10px;
        background: rgba(44, 34, 20, .68);
      }
      .sv-level-pill span { color: #d7b77c; font-size: 8.5px; }
      .sv-level-pill b { font-size: 15px; color: #ffe1a0; font-variant-numeric: tabular-nums; }

      .sv-banner {
        position: absolute; top: 206px; left: 50%; z-index: 6; width: min(560px, 84%);
        transform: translate(-50%, -12px); text-align: center; pointer-events: none;
        opacity: 0; transition: opacity .22s ease, transform .22s ease;
        text-shadow: 0 3px 14px rgba(0,0,0,.75);
      }
      .sv-banner.show { opacity: 1; transform: translate(-50%, 0); }
      .sv-banner strong {
        display: inline-block; padding: 7px 18px; border-radius: 999px;
        border: 1px solid rgba(255, 214, 154, .28); background: rgba(18, 31, 32, .72);
        color: #ffe1a5; font-size: clamp(14px, 2.2vw, 20px); letter-spacing: .07em;
        backdrop-filter: blur(10px); box-shadow: 0 8px 24px rgba(0,0,0,.3);
      }
      .sv-banner span { display: block; margin-top: 5px; color: #ffdcb1; font-size: 10px; letter-spacing: .11em; }
      .sv-toast {
        position: absolute; left: 50%; bottom: 84px; z-index: 13; transform: translateX(-50%);
        padding: 8px 14px; border-radius: 99px; border: 1px solid rgba(255,222,176,.24);
        background: rgba(17, 34, 36, .88); color: #ffe8c4; font-size: 11px;
        opacity: 0; pointer-events: none; transition: opacity .2s ease;
      }
      .sv-toast.show { opacity: 1; }

      .sv-overlay {
        position: absolute; inset: 0; z-index: 9; display: flex; flex-direction: column;
        align-items: center; justify-content: center; gap: 18px; padding: 24px;
        background: radial-gradient(ellipse at 50% 45%, rgba(9, 27, 31, .26), rgba(2, 8, 13, .8));
        backdrop-filter: blur(7px);
      }
      .sv-overlay.sv-start {
        background:
          radial-gradient(ellipse at 50% 38%, rgba(28, 87, 83, .28), transparent 58%),
          linear-gradient(180deg, rgba(2, 10, 16, .55), rgba(2, 8, 13, .85));
      }
      .sv-modal {
        width: min(600px, 94%); max-height: 100%; overflow: auto; padding: clamp(22px, 4vw, 38px);
        border: 1px solid rgba(255, 221, 176, .22); border-radius: 26px;
        background:
          radial-gradient(ellipse at 85% 5%, rgba(255, 164, 88, .16), transparent 42%),
          linear-gradient(155deg, rgba(28, 50, 49, .92), rgba(8, 20, 25, .93));
        box-shadow: 0 28px 80px rgba(0,0,0,.48), inset 0 1px 0 rgba(255,255,255,.08);
        text-align: center;
        animation: svModalIn .3s ease both;
      }
      .sv-small-modal { width: min(440px, 94%); }
      .sv-eyebrow { color: #e4b971; font-size: 9px; letter-spacing: .28em; font-weight: 800; }
      .sv-modal h2, .sv-level-head h2 {
        margin: 9px 0 10px; color: #fff0d7; font-size: clamp(24px, 4.5vw, 40px);
        line-height: 1.2; letter-spacing: .02em; text-shadow: 0 4px 24px rgba(255, 144, 66, .18);
      }
      .sv-start-modal h2 { font-size: clamp(30px, 6.2vw, 48px); }
      .sv-lead { margin: 0 auto; max-width: 490px; color: #d6c2a8; font-size: clamp(12px, 1.8vw, 14px); line-height: 1.8; }
      .sv-feature-row { display: flex; flex-wrap: wrap; justify-content: center; gap: 8px; margin: 20px 0 17px; }
      .sv-feature-row span {
        padding: 7px 11px; border-radius: 999px; border: 1px solid rgba(255, 216, 160, .16);
        background: rgba(255, 229, 186, .06); color: #f5d8ae; font-size: 10px; letter-spacing: .04em;
      }
      .sv-start-record {
        display: inline-flex; align-items: baseline; gap: 9px; margin-bottom: 17px;
        padding: 7px 14px; border-radius: 10px; background: rgba(0,0,0,.22);
        border: 1px solid rgba(255,255,255,.07);
      }
      .sv-start-record span { color: #a99a86; font-size: 9px; letter-spacing: .1em; }
      .sv-start-record b { color: #ffe1a2; font-size: 17px; font-variant-numeric: tabular-nums; }
      .sv-primary {
        display: inline-flex; align-items: center; justify-content: center; gap: 10px;
        min-height: 47px; padding: 11px 24px; border: 1px solid #ffd38f; border-radius: 14px;
        background: linear-gradient(165deg, #ffdda1, #ffab5d 48%, #e77732);
        color: #421e0e; font: inherit; font-size: 14px; font-weight: 850; letter-spacing: .03em;
        cursor: pointer; box-shadow: inset 0 1px 0 #fff8e8, 0 5px 0 #a94e22, 0 10px 26px rgba(209, 104, 39, .3);
        transition: transform .14s ease, filter .14s ease;
      }
      .sv-primary:hover { transform: translateY(-1px); filter: brightness(1.05); }
      .sv-primary:active { transform: translateY(3px); box-shadow: inset 0 1px 0 #fff8e8, 0 2px 0 #a94e22; }
      .sv-primary kbd, .sv-level-head kbd {
        display: inline-block; padding: 2px 6px; border-radius: 5px; border: 1px solid rgba(68, 32, 13, .3);
        background: rgba(255,255,255,.23); font: inherit; font-size: 9px; letter-spacing: .03em;
      }
      .sv-small { margin: 14px 0 0; color: #a89a8a; font-size: 10px; line-height: 1.6; }

      .sv-level { justify-content: center; background: radial-gradient(ellipse at 50% 42%, rgba(49, 80, 105, .25), rgba(2, 8, 13, .87)); overflow-y: auto; animation: svLevelIn .22s ease both; }
      .sv-level-head { text-align: center; }
      .sv-level-head h2 { font-size: clamp(20px, 4vw, 32px); margin-bottom: 5px; }
      .sv-level-head p { margin: 0; color: #baa990; font-size: 10px; letter-spacing: .05em; }
      .sv-level-head kbd { background: rgba(255, 224, 168, .12); border-color: rgba(255, 224, 168, .2); color: #ffe1a7; }
      .sv-cards { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 13px; width: min(940px, 100%); }
      .sv-card {
        position: relative; display: flex; flex-direction: column; min-height: 264px; padding: 19px 15px 15px;
        overflow: hidden; border: 1px solid rgba(255, 223, 178, .18); border-radius: 19px;
        background:
          radial-gradient(ellipse at 24% 8%, rgba(255, 227, 168, .16), transparent 42%),
          linear-gradient(160deg, rgba(34, 57, 55, .82), rgba(9, 22, 27, .9));
        color: var(--sv-ink); text-align: left; font: inherit; cursor: pointer;
        backdrop-filter: blur(18px) saturate(1.24);
        box-shadow: 0 16px 32px rgba(0,0,0,.3), inset 0 1px 0 rgba(255,255,255,.09);
        transition: transform .18s ease, border-color .18s ease, box-shadow .18s ease;
        animation: svCardIn .28s ease both;
      }
      .sv-card::before {
        content: ""; position: absolute; inset: 0; border-radius: inherit; pointer-events: none;
        background: linear-gradient(118deg, rgba(255,255,255,.13), transparent 26%, transparent 72%, rgba(255,197,99,.08));
        opacity: .85; mix-blend-mode: screen;
      }
      .sv-card:nth-child(2) { animation-delay: .045s; }
      .sv-card:nth-child(3) { animation-delay: .09s; }
      .sv-card:hover { transform: translateY(-5px); border-color: rgba(255, 213, 137, .58); box-shadow: 0 22px 42px rgba(0,0,0,.4), 0 0 26px rgba(255, 164, 74, .12); }
      .sv-card.rarity-rare { border-color: rgba(130, 215, 255, .28); }
      .sv-card.rarity-epic { border-color: rgba(213, 164, 255, .34); }
      .sv-card.rarity-legendary {
        border-color: rgba(255, 201, 99, .55);
        background:
          radial-gradient(ellipse at 22% 4%, rgba(255, 210, 116, .22), transparent 45%),
          linear-gradient(160deg, rgba(74, 55, 27, .95), rgba(20, 22, 24, .97));
        box-shadow: 0 16px 34px rgba(0,0,0,.35), 0 0 28px rgba(255, 177, 64, .13), inset 0 0 20px rgba(255, 196, 92, .05);
      }
      .sv-card.is-evolution {
        border: 2px solid #ffd476;
        background:
          radial-gradient(ellipse at 22% 2%, rgba(255, 239, 168, .46), transparent 45%),
          radial-gradient(ellipse at 90% 96%, rgba(255, 139, 53, .24), transparent 52%),
          linear-gradient(158deg, rgba(95, 62, 18, .98), rgba(28, 24, 18, .98));
        box-shadow: 0 0 0 1px rgba(255, 246, 189, .32), 0 18px 42px rgba(0,0,0,.44), 0 0 42px rgba(255, 184, 64, .38), inset 0 0 32px rgba(255, 212, 111, .12);
        animation: svCardIn .28s ease both, svEvolutionGlow 2.2s ease-in-out infinite;
      }
      .sv-card.is-evolution::after {
        content: ""; position: absolute; inset: -30%; pointer-events: none;
        background: linear-gradient(110deg, transparent 38%, rgba(255, 252, 213, .26) 49%, transparent 60%);
        transform: translateX(-55%) rotate(4deg); animation: svEvolutionSweep 2.4s ease-in-out infinite;
      }
      .sv-card-index {
        position: absolute; top: 12px; right: 12px; z-index: 2; display: grid; place-items: center;
        width: 22px; height: 22px; border: 1px solid rgba(255,255,255,.16); border-radius: 7px;
        color: #ddc9a8; background: rgba(0,0,0,.2); font-size: 10px; font-weight: 750;
      }
      .sv-card-tag {
        align-self: flex-start; padding: 4px 8px; border-radius: 999px;
        border: 1px solid rgba(255, 221, 168, .14); background: rgba(255,255,255,.055);
        color: #d7c3a2; font-size: 8px; letter-spacing: .13em; font-weight: 750;
      }
      .sv-card-tag.weapon { color: #ffd99a; border-color: rgba(255, 192, 104, .22); }
      .sv-card-tag.defense { color: #9ef3ff; border-color: rgba(114, 230, 255, .24); }
      .sv-card-tag.passive { color: #a7e4cb; border-color: rgba(128, 221, 186, .2); }
      .sv-card-tag.evolution { color: #5c320d; background: linear-gradient(90deg, #ffe8a2, #ffc25d); border-color: #fff0ba; }
      .sv-card-top { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; padding-right: 28px; }
      .sv-card.is-recommended {
        border-color: rgba(114, 245, 212, .52);
        box-shadow: 0 16px 34px rgba(0,0,0,.35), 0 0 24px rgba(96, 238, 198, .18), inset 0 0 18px rgba(120, 245, 210, .06);
      }
      .sv-card-rec-badge {
        display: inline-flex; align-items: center; gap: 3px; padding: 3px 8px; border-radius: 999px;
        background: linear-gradient(90deg, #7bf7d4, #ffd87a); color: #162a28;
        font-size: 8.5px; font-weight: 900; letter-spacing: .04em;
        box-shadow: 0 0 12px rgba(123, 247, 212, .38);
      }
      .sv-card-rec-reason {
        margin-top: 9px; padding: 5px 8px; border-radius: 8px;
        border: 1px solid rgba(123, 247, 212, .26);
        background: rgba(18, 62, 58, .55); color: #b7ffea;
        font-size: 9.5px; line-height: 1.45; font-weight: 600;
      }
      .sv-card-icon {
        display: grid; place-items: center; width: 54px; height: 54px; margin: 14px 0 10px;
        border: 1px solid rgba(255,255,255,.1); border-radius: 15px;
        background: radial-gradient(circle at 30% 20%, rgba(255,255,255,.19), rgba(0,0,0,.15));
        box-shadow: inset 0 1px 0 rgba(255,255,255,.12); font-size: 28px;
      }
      .sv-card.is-evolution .sv-card-icon {
        border-color: rgba(255, 235, 151, .7); background: radial-gradient(circle at 30% 20%, #fff9d2, #f0a83c 65%, #7f3b12);
        box-shadow: 0 0 24px rgba(255, 192, 78, .52), inset 0 1px 0 #fffbe6;
      }
      .sv-card h3 { margin: 0 0 7px; color: #fff0d6; font-size: 16px; line-height: 1.35; }
      .sv-card p { margin: 0; color: #b9aa94; font-size: 11px; line-height: 1.7; }
      .sv-card.is-evolution p { color: #ead5a3; }
      .sv-card-foot {
        display: flex; align-items: center; justify-content: space-between; gap: 8px;
        margin-top: auto; padding-top: 15px;
      }
      .sv-card-levels { display: flex; align-items: center; gap: 6px; color: #d3bea0; font-size: 10px; font-variant-numeric: tabular-nums; }
      .sv-card-levels b { color: #ffe1a2; font-size: 12px; }
      .sv-card-evolve {
        padding: 4px 7px; border-radius: 6px; color: #5b2c0e;
        background: linear-gradient(135deg, #ffd887, #ff9f4f); font-size: 8px; font-weight: 900;
        letter-spacing: .05em; box-shadow: 0 0 12px rgba(255, 186, 88, .35);
      }
      .sv-card.is-evolution .sv-card-evolve { background: linear-gradient(135deg, #fff8c5, #ffd25c); color: #5b2b06; }

      .sv-ultimate {
        position: absolute; inset: 0; z-index: 7; display: flex; align-items: center; justify-content: center;
        pointer-events: none; opacity: 0; overflow: hidden;
        background:
          radial-gradient(ellipse at 50% 48%, rgba(255, 220, 118, .22), transparent 38%),
          radial-gradient(ellipse at 50% 50%, transparent 24%, rgba(96, 50, 8, .28) 100%);
      }
      .sv-ultimate.show { animation: svUltimateShow 2.9s ease both; }
      .sv-ultimate-rays {
        position: absolute; width: 180vmax; height: 180vmax; opacity: .7;
        background: repeating-conic-gradient(from 0deg, rgba(255, 221, 125, .15) 0deg 7deg, transparent 7deg 18deg);
        -webkit-mask-image: radial-gradient(circle, transparent 0 12%, #000 38%, transparent 72%);
        mask-image: radial-gradient(circle, transparent 0 12%, #000 38%, transparent 72%);
        animation: svUltimateSpin 9s linear infinite;
      }
      .sv-ultimate-core { position: relative; text-align: center; text-shadow: 0 4px 26px rgba(0,0,0,.64); }
      .sv-ultimate-icon {
        display: grid; place-items: center; width: 78px; height: 78px; margin: 0 auto 8px;
        border: 2px solid #ffe8a0; border-radius: 22px;
        background: radial-gradient(circle at 32% 22%, #fffbe0, #ffc456 52%, #aa4e13);
        box-shadow: 0 0 40px rgba(255, 204, 102, .75), 0 0 90px rgba(255, 153, 55, .28), inset 0 2px 0 #fffbe8;
        font-size: 40px;
      }
      .sv-ultimate-core small { display: block; color: #ffe4a2; font-size: 10px; letter-spacing: .34em; font-weight: 900; }
      .sv-ultimate-core h2 {
        margin: 6px 0 5px; color: #fff9e1; font-size: clamp(28px, 5.8vw, 58px); line-height: 1.08;
        letter-spacing: .04em; text-shadow: 0 0 22px rgba(255, 207, 97, .78), 0 5px 30px rgba(0,0,0,.7);
      }
      .sv-ultimate-core p { margin: 0; color: #ffe4b1; font-size: clamp(10px, 1.6vw, 13px); letter-spacing: .12em; }

      .sv-over-modal { width: min(530px, 94%); }
      .sv-over-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 7px; margin: 20px 0 16px; }
      .sv-over-grid > div {
        padding: 12px 7px; border: 1px solid rgba(255,255,255,.08); border-radius: 11px;
        background: rgba(0,0,0,.2);
      }
      .sv-over-grid span { display: block; color: #a99a86; font-size: 8px; letter-spacing: .08em; }
      .sv-over-grid b { display: block; margin-top: 5px; color: #ffe2a5; font-size: clamp(14px, 2.5vw, 19px); font-variant-numeric: tabular-nums; }
      .sv-new-record { margin: 0 0 15px; color: #ffd785; font-size: 12px; line-height: 1.6; }
      .sv-flash {
        position: absolute; inset: 0; z-index: 8; pointer-events: none; opacity: 0;
        background: radial-gradient(circle at 50% 50%, transparent 48%, rgba(255, 64, 48, .22));
      }
      .sv-flash.active { animation: svFlash .28s ease-out; }

      @keyframes svModalIn { from { opacity: 0; transform: translateY(16px) scale(.985); } to { opacity: 1; transform: none; } }
      @keyframes svLevelIn { from { opacity: 0; backdrop-filter: blur(0); } to { opacity: 1; backdrop-filter: blur(7px); } }
      @keyframes svCardIn { from { opacity: 0; transform: translateY(13px); } to { opacity: 1; transform: none; } }
      @keyframes svFlash { 0% { opacity: 1; } 100% { opacity: 0; } }
      @keyframes svEnergyShimmer { 0%, 15% { transform: translateX(-130%); } 55%, 100% { transform: translateX(130%); } }
      @keyframes svEvolutionGlow {
        0%, 100% { box-shadow: 0 0 0 1px rgba(255,246,189,.3), 0 18px 42px rgba(0,0,0,.44), 0 0 32px rgba(255,184,64,.3), inset 0 0 28px rgba(255,212,111,.1); }
        50% { box-shadow: 0 0 0 2px rgba(255,246,189,.6), 0 18px 44px rgba(0,0,0,.46), 0 0 56px rgba(255,196,77,.56), inset 0 0 36px rgba(255,224,137,.2); }
      }
      @keyframes svEvolutionSweep { 0%, 28% { transform: translateX(-58%) rotate(4deg); } 62%, 100% { transform: translateX(58%) rotate(4deg); } }
      @keyframes svUltimateShow { 0% { opacity: 0; } 8% { opacity: 1; } 72% { opacity: 1; } 100% { opacity: 0; } }
      @keyframes svUltimateSpin { to { transform: rotate(360deg); } }

      @media (max-width: 780px) {
        .sv-root { height: clamp(560px, 81vh, 760px); border-radius: 18px; }
        .sv-brand small, .sv-wave-chip { display: none; }
        .sv-energy-hud { top: 8px; width: min(300px, 48%); padding: 4px 8px; }
        .sv-left-panel { left: 10px; bottom: 50px; padding: 3px 5px; }
        .sv-gear-panel { left: 212px; bottom: 50px; padding: 3px 5px; }
        .sv-weapon-slot, .sv-gear-slot { width: 28px; height: 28px; font-size: 13px; }
        .sv-boss { top: 62px; }
        .sv-banner { top: 120px; }
        .sv-cards { grid-template-columns: 1fr; width: min(440px, 100%); }
        .sv-card { min-height: 160px; padding: 14px; }
        .sv-card-icon { width: 40px; height: 40px; margin: 8px 0 6px; font-size: 22px; }
        .sv-card p { font-size: 10px; }
        .sv-card-foot { padding-top: 9px; }
      }
      @media (max-width: 540px) {
        .sv-root { height: clamp(560px, 82vh, 740px); min-height: 560px; }
        .sv-top { padding: 8px 8px 0; }
        .sv-top-left { gap: 4px; }
        .sv-time-chip { height: 26px; padding: 0 7px; font-size: 10px; }
        .sv-time-chip b { font-size: 11px; }
        .sv-icon-btn { width: 26px; height: 26px; font-size: 11px; }
        .sv-energy-hud { top: 38px; width: 88%; padding: 4px 8px; }
        .sv-energy-copy { font-size: 9px; gap: 4px; }
        .sv-energy-copy b { font-size: 11px; }
        .sv-energy-track { height: 5px; margin-top: 3px; }
        .sv-kill-mini { font-size: 8px; gap: 3px; }
        .sv-milestone-track { width: 48px; }
        .sv-left-panel { left: 8px; bottom: 48px; padding: 3px 4px; }
        .sv-gear-panel { left: auto; right: 8px; bottom: 48px; padding: 3px 4px; }
        .sv-weapon-slot, .sv-gear-slot { width: 24px; height: 24px; font-size: 11px; }
        .sv-right-panel { top: 38px; right: 8px; display: none; }
        .sv-bottom { left: 8px; right: 8px; bottom: 8px; }
        .sv-hp-wrap { padding: 4px 8px 5px; }
        .sv-level-pill { padding: 4px 8px; }
        .sv-boss { top: 88px; }
        .sv-banner { top: 130px; }
        .sv-banner span { display: none; }
        .sv-level { padding: 12px; gap: 10px; justify-content: flex-start; }
        .sv-level-head { margin-top: 4px; }
        .sv-level-head h2 { font-size: 18px; }
        .sv-level-head p { display: none; }
        .sv-card { min-height: 138px; }
        .sv-card h3 { font-size: 14px; }
        .sv-card p { line-height: 1.5; }
        .sv-over-grid { grid-template-columns: repeat(2, 1fr); }
        .sv-modal { padding: 20px 16px; }
        .sv-feature-row { margin: 13px 0; }
        .sv-lead { line-height: 1.65; }
      }
      @media (prefers-reduced-motion: reduce) {
        .sv-modal, .sv-card, .sv-flash.active, .sv-ultimate.show, .sv-ultimate-rays, .sv-energy-shimmer, .sv-level { animation: none !important; }
        .sv-primary, .sv-icon-btn, .sv-card, .sv-banner, .sv-energy-fill, .sv-hp-fill { transition: none !important; }
        .sv-primary:hover, .sv-card:hover { transform: none; }
      }
    `;
    root.appendChild(style);

    const el = {
      canvas: root.querySelector(".sv-canvas"),
      timer: root.querySelector("[data-timer]"),
      wave: root.querySelector("[data-wave]"),
      diffChip: root.querySelector("[data-diff-chip]"),
      diffPicker: root.querySelector("[data-diff-picker]"),
      kills: root.querySelector("[data-kills]"),
      score: root.querySelector("[data-score]"),
      magnet: root.querySelector("[data-magnet]"),
      hp: root.querySelector("[data-hp]"),
      hpFill: root.querySelector("[data-hp-fill]"),
      level: root.querySelector("[data-level]"),
      weapons: root.querySelector("[data-weapons]"),
      gears: root.querySelector("[data-gears]"),
      weaponCount: root.querySelector("[data-weapon-count]"),
      gearCount: root.querySelector("[data-gear-count]"),
      energyCurrent: root.querySelector("[data-energy-current]"),
      energyNext: root.querySelector("[data-energy-next]"),
      energyPercent: root.querySelector("[data-energy-percent]"),
      energyFill: root.querySelector("[data-energy-fill]"),
      killCurrent: root.querySelector("[data-kill-current]"),
      killNext: root.querySelector("[data-kill-next]"),
      milestoneFill: root.querySelector("[data-milestone-fill]"),
      boss: root.querySelector("[data-boss]"),
      bossName: root.querySelector("[data-boss-name]"),
      bossFill: root.querySelector("[data-boss-fill]"),
      banner: root.querySelector("[data-banner]"),
      bannerTitle: root.querySelector("[data-banner] strong"),
      bannerSub: root.querySelector("[data-banner] span"),
      toast: root.querySelector("[data-toast]"),
      ultimate: root.querySelector("[data-ultimate]"),
      ultimateIcon: root.querySelector("[data-ultimate-icon]"),
      ultimateName: root.querySelector("[data-ultimate-name]"),
      ultimateSub: root.querySelector("[data-ultimate-sub]"),
      startScreen: root.querySelector("[data-start-screen]"),
      startButton: root.querySelector("[data-start]"),
      best: root.querySelector("[data-best]"),
      pauseScreen: root.querySelector("[data-pause-screen]"),
      pauseButton: root.querySelector("[data-pause]"),
      resumeButton: root.querySelector("[data-resume]"),
      soundButton: root.querySelector("[data-sound]"),
      levelScreen: root.querySelector("[data-level-screen]"),
      cards: root.querySelector("[data-cards]"),
      overScreen: root.querySelector("[data-over-screen]"),
      overScore: root.querySelector("[data-over-score]"),
      overKills: root.querySelector("[data-over-kills]"),
      overLevel: root.querySelector("[data-over-level]"),
      overTime: root.querySelector("[data-over-time]"),
      newRecord: root.querySelector("[data-new-record]"),
      restartButton: root.querySelector("[data-restart]"),
      flash: root.querySelector("[data-flash]"),
    };

    const ctx = el.canvas.getContext("2d");
    if (!ctx) {
      root.remove();
      return { destroy() {}, onThemeChange() {} };
    }
    ctx.imageSmoothingEnabled = true;

    let destroyed = false;
    const listeners = new AbortController();
    const listenerOptions = { signal: listeners.signal };
    let raf = 0;
    let lastFrame = 0;
    let visualTime = 0;
    let state = "ready";
    let pausedFromVisibility = false;
    let view = { w: 960, h: 640, dpr: 1 };
    let camera = { x: 0, y: 0 };
    let palette = THEMES[root.dataset.theme] || THEMES.onsen;
    let floorPattern = null;
    const scene = buildScene();
    let bannerTimer = 0;
    let toastTimer = 0;
    let focusTimer = 0;
    let screenFlashTimer = 0;
    let evoBannerTimer = 0;
    let loadoutSignature = "";
    let gearSignature = "";
    let gearNodes = new Map();
    let currentChoices = [];
    let reportSent = false;
    let runId = 0;
    let bossIndex = 0;
    let boss = null;
    let nextBossAt = BOSS_INTERVAL;
    let nextHordeAt = 65;
    let hordeCount = 0;
    const reducedMotionQuery = typeof global.matchMedia === "function"
      ? global.matchMedia("(prefers-reduced-motion: reduce)")
      : null;
    let magnetTimer = 0;
    let idCounter = 1;
    let enemyShake = 0;
    let energy = 0;
    let energyTier = 1;
    let energyNext = energyNeeded(1);
    let pendingUpgrades = 0;
    let timeSlowUntil = 0;
    let timeSlowFactor = 1;
    let timeSlowEvolved = false;
    let timeSlowPulse = 0;
    let milestoneIndex = 0;
    let milestoneStart = 0;
    let milestoneTarget = KILL_MILESTONES[0];
    let lastCrystalSound = -1;
    let lastBlockSound = -1;
    let lastBlockFloater = -1;
    let openingPicks = [];
    let synergyCooldowns = Object.create(null);
    let synergyRollGuard = Object.create(null);
    let difficultyId = "normal";
    try {
      const savedDiff = global.localStorage?.getItem(DIFFICULTY_STORAGE_KEY);
      if (savedDiff && DIFFICULTY_DEFS[savedDiff]) difficultyId = savedDiff;
    } catch { /* ignore storage errors */ }

    function currentDiff() {
      return DIFFICULTY_DEFS[difficultyId] || DIFFICULTY_DEFS.normal;
    }

    function attackSpeedMult() {
      return HASTE_MULT[clamp(passiveLevel("haste"), 0, NORMAL_MAX_LEVEL)] || 1;
    }

    function globalDamageMult() {
      return POWER_MULT[clamp(passiveLevel("power"), 0, NORMAL_MAX_LEVEL)] || 1;
    }

    function setDifficulty(nextId) {
      if (!DIFFICULTY_DEFS[nextId]) return;
      difficultyId = nextId;
      try { global.localStorage?.setItem(DIFFICULTY_STORAGE_KEY, nextId); } catch {}
      const d = currentDiff();
      if (el.diffPicker) {
        el.diffPicker.querySelectorAll("[data-difficulty]").forEach((btn) => {
          btn.classList.toggle("is-active", btn.dataset.difficulty === nextId);
        });
      }
      if (el.diffChip) {
        el.diffChip.textContent = d.short;
        el.diffChip.classList.toggle("is-easy", nextId === "easy");
        el.diffChip.classList.toggle("is-hard", nextId === "hard");
      }
      if (state === "ready") {
        recalcStats();
        player.hp = player.maxHp;
        updateHud(true);
      }
    }

    const player = {
      x: ARENA.w / 2, y: ARENA.h / 2, radius: PLAYER_RADIUS,
      hp: 135, maxHp: 135, speed: 226, magnet: 128, regen: 1.4,
      facingX: 0, facingY: 1, moveX: 0, moveY: 0, moving: false,
      invuln: 0, hurtFlash: 0, bob: 0,
    };
    const avatar = {
      image: new Image(),
      ready: false,
      failed: false,
      sourceIndex: 0,
      sources: [PRIMARY_AVATAR, FALLBACK_AVATAR],
    };

    let weapons = new Map();
    let passives = new Map();
    let enemies = [];
    let pickups = [];
    let missiles = [];
    let fireballs = [];
    let lasers = [];
    let enemyShots = [];
    let rings = [];
    let zones = [];
    let bolts = [];
    let particles = [];
    let floaters = [];
    let boomerangs = [];
    let slashes = [];
    let iceNovas = [];
    let beams = [];
    let tornadoes = [];
    let droneShots = [];
    let pulses = [];
    let meteors = [];
    let sawblades = [];
    let vortexes = [];
    let lotuses = [];
    let elapsed = 0;
    let kills = 0;
    let score = 0;
    let level = 1;
    let spawnTimer = 2.4;
    let shake = 0;
    let keys = Object.create(null);
    let audioContext = null;
    let audioMaster = null;
    let soundOn = true;
    let lastHitSound = 0;
    let lastKillSound = -Infinity;

    avatar.image.decoding = "async";
    avatar.image.alt = "";
    avatar.image.onload = () => {
      avatar.ready = true;
    };
    avatar.image.onerror = () => {
      if (avatar.sourceIndex < avatar.sources.length - 1) {
        avatar.sourceIndex += 1;
        avatar.image.src = avatar.sources[avatar.sourceIndex];
      } else {
        avatar.failed = true;
      }
    };
    avatar.image.src = avatar.sources[0];

    function nowMs() {
      return global.performance ? performance.now() : Date.now();
    }

    function makeWeapon(id) {
      const weapon = {
        id, level: 1, evolved: false, cooldown: randomRange(0.2, 0.55), angle: Math.random() * TAU,
        blastCd: 0, arrayCd: 1.35, count: id === "orbit" ? 2 : 1,
        positions: [], orbTrails: [], drones: [], swing: Math.random() < 0.5 ? -1 : 1, fireTimer: 0,
      };
      if (id === "orbit") {
        weapon.cooldown = 0;
        weapon.angle = -Math.PI / 2;
      }
      if (id === "drone") weapon.fireTimer = 0.35;
      return weapon;
    }

    function makeGear(id) {
      const gear = {
        id, level: 1, evolved: false, cooldown: 0, charges: 1, maxCharges: 1, flash: 0,
      };
      if (id === "shield") {
        gear.charges = 1;
        gear.maxCharges = 1;
      } else if (id === "pulse") {
        gear.cooldown = 0.55;
      } else if (id === "watch") {
        gear.cooldown = 1.0;
      }
      return gear;
    }

    function resize() {
      if (destroyed) return;
      const rect = root.getBoundingClientRect();
      const width = Math.max(300, Math.round(rect.width || 960));
      const height = Math.max(420, Math.round(rect.height || 640));
      const dpr = Math.min(global.devicePixelRatio || 1, 2);
      view = { w: width, h: height, dpr };
      el.canvas.width = Math.round(width * dpr);
      el.canvas.height = Math.round(height * dpr);
      el.canvas.style.width = "100%";
      el.canvas.style.height = "100%";
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.imageSmoothingEnabled = true;
      if (state === "ready") {
        camera.x = clamp(player.x - width / 2, 0, Math.max(0, ARENA.w - width));
        camera.y = clamp(player.y - height / 2, 0, Math.max(0, ARENA.h - height));
      }
      buildFloorPattern();
    }

    function buildFloorPattern() {
      if (!ctx) return;
      const tile = doc.createElement("canvas");
      tile.width = 192;
      tile.height = 192;
      const g = tile.getContext("2d");
      if (!g) return;
      g.fillStyle = palette.floor;
      g.fillRect(0, 0, 192, 192);
      const rnd = seededRandomFactory(8821);
      for (let row = 0; row < 3; row += 1) {
        for (let col = 0; col < 3; col += 1) {
          const x = col * 64 + (row % 2 ? 32 : 0) - 16;
          const y = row * 64 - 8;
          const w = 62 + rnd() * 3;
          const h = 60 + rnd() * 3;
          g.fillStyle = row % 2 === col % 2 ? palette.floorAlt : "rgba(255,255,255,.018)";
          roundedRectPath(g, x + 2, y + 2, w, h, 10);
          g.fill();
          g.strokeStyle = palette.seam;
          g.globalAlpha = 0.32;
          g.lineWidth = 1.1;
          g.stroke();
          g.globalAlpha = 1;
          if (rnd() > 0.62) {
            g.fillStyle = palette.moss;
            g.globalAlpha = 0.24 + rnd() * 0.16;
            g.beginPath();
            g.ellipse(x + 12 + rnd() * 36, y + 13 + rnd() * 34, 4 + rnd() * 11, 2 + rnd() * 5, rnd() * TAU, 0, TAU);
            g.fill();
            g.globalAlpha = 1;
          }
        }
      }
      for (let i = 0; i < 22; i += 1) {
        const x = rnd() * 192;
        const y = rnd() * 192;
        g.fillStyle = i % 3 === 0 ? "rgba(255, 219, 150, .16)" : "rgba(130, 229, 226, .12)";
        g.beginPath();
        g.arc(x, y, 0.5 + rnd() * 1.1, 0, TAU);
        g.fill();
        if (i % 6 === 0) {
          g.strokeStyle = "rgba(153, 233, 230, .075)";
          g.lineWidth = 0.8;
          g.beginPath();
          g.moveTo(x - 5, y);
          g.lineTo(x + 5, y);
          g.stroke();
        }
      }
      g.strokeStyle = "rgba(150, 223, 211, .055)";
      g.lineWidth = 1;
      for (let i = 0; i < 5; i += 1) {
        g.beginPath();
        g.moveTo(0, 30 + i * 36);
        g.bezierCurveTo(50, 24 + i * 36, 120, 43 + i * 36, 192, 31 + i * 36);
        g.stroke();
      }
      floorPattern = ctx.createPattern(tile, "repeat");
    }

    function applyTheme(themeName) {
      const name = THEMES[themeName] ? themeName : "onsen";
      root.dataset.theme = name;
      palette = THEMES[name];
      buildFloorPattern();
    }

    function isSfxEnabled() {
      return soundOn && global.CapybaraArcadeAudio?.isSfxEnabled?.() !== false;
    }

    function syncAudioGain() {
      if (audioMaster) audioMaster.gain.value = isSfxEnabled() ? 0.88 : 0;
    }

    function unlockAudio() {
      global.CapybaraArcadeAudio?.unlock?.();
      ensureAudio();
    }

    function ensureAudio() {
      const AudioCtor = global.AudioContext || global.webkitAudioContext;
      if (!AudioCtor) return null;
      try {
        if (!audioContext || audioContext.state === "closed") {
          audioContext = new AudioCtor();
          audioMaster = audioContext.createGain();
          syncAudioGain();
          const compressor = audioContext.createDynamicsCompressor();
          compressor.threshold.value = -10;
          compressor.knee.value = 12;
          compressor.ratio.value = 12;
          compressor.attack.value = 0.003;
          compressor.release.value = 0.09;
          audioMaster.connect(compressor);
          const peakGuard = audioContext.createWaveShaper();
          peakGuard.curve = Float32Array.from({ length: 257 }, (_, i) =>
            0.72 * Math.tanh((i / 128 - 1) / 0.72)
          );
          compressor.connect(peakGuard);
          peakGuard.connect(audioContext.destination);
        }
        if (audioContext.state === "suspended" || audioContext.state === "interrupted") {
          audioContext.resume().catch(() => {});
        }
        return audioContext;
      } catch {
        return null;
      }
    }

    function tone(frequency, duration, type, volume, endFrequency, delay) {
      if (!isSfxEnabled()) return;
      const ac = ensureAudio();
      if (!ac || !audioMaster) return;
      const start = ac.currentTime + (delay || 0);
      const dur = Math.max(0.03, duration || 0.12);
      try {
        const osc = ac.createOscillator();
        const gain = ac.createGain();
        osc.type = type || "sine";
        osc.frequency.setValueAtTime(Math.max(24, frequency), start);
        if (endFrequency && endFrequency !== frequency) {
          osc.frequency.exponentialRampToValueAtTime(Math.max(24, endFrequency), start + dur);
        }
        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.exponentialRampToValueAtTime(volume ? Math.min(0.42, volume * 2.8) : 0.28, start + 0.012);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);
        osc.connect(gain);
        gain.connect(audioMaster);
        osc.start(start);
        osc.stop(start + dur + 0.02);
      } catch {
        /* 音频节点在极少数浏览器状态切换时会失败，静默忽略即可。 */
      }
    }

    function playHit() {
      const now = nowMs();
      if (now - lastHitSound < 55) return;
      lastHitSound = now;
      tone(randomRange(420, 620), 0.045, "triangle", 0.038, randomRange(250, 350));
    }

    function playKill() {
      const now = nowMs();
      if (now - lastKillSound < 80) return;
      lastKillSound = now;
      tone(380, 0.075, "triangle", 0.06, 205);
      tone(790, 0.09, "sine", 0.055, 1060, 0.025);
    }

    function playCrystal(tier) {
      const now = nowMs();
      if (tier === "blue" && now - lastCrystalSound < 42) return;
      lastCrystalSound = now;
      if (tier === "rainbow") {
        [784, 988, 1175, 1568, 2093].forEach((frequency, index) => {
          tone(frequency, 0.2, "sine", 0.085, frequency * 1.02, index * 0.045);
        });
        return;
      }
      if (tier === "gold") {
        [880, 1174.66, 1567.98].forEach((frequency, index) => {
          tone(frequency, 0.15, "triangle", 0.07, frequency * 1.015, index * 0.035);
        });
        return;
      }
      if (tier === "green") {
        tone(988, 0.09, "sine", 0.06, 1480);
        tone(1318.5, 0.1, "triangle", 0.04, 1760, 0.025);
        return;
      }
      tone(randomRange(880, 1040), 0.06, "sine", 0.042, 1500);
      tone(1568, 0.045, "triangle", 0.02, 2093, 0.012);
    }

    function playThunder() {
      tone(130, 0.2, "sawtooth", 0.11, 44);
      tone(960, 0.085, "square", 0.035, 280);
      tone(1510, 0.06, "triangle", 0.028, 720, 0.035);
    }

    function playUpgrade() {
      [523.25, 659.25, 783.99, 1046.5].forEach((frequency, index) => {
        tone(frequency, 0.22, "triangle", 0.09, frequency * 1.01, index * 0.075);
      });
      tone(261.63, 0.38, "sine", 0.05, 392, 0.02);
    }

    function playBossWarning() {
      tone(110, 0.4, "sawtooth", 0.12, 72);
      tone(220, 0.26, "square", 0.07, 130, 0.16);
      tone(440, 0.22, "triangle", 0.05, 260, 0.31);
    }

    function playPickup(big) {
      if (big) {
        [659.25, 880, 1174.66].forEach((frequency, index) => {
          tone(frequency, 0.18, "sine", 0.085, frequency * 1.02, index * 0.05);
        });
      } else {
        tone(randomRange(700, 900), 0.055, "sine", 0.04, 1100);
      }
    }

    function playShield() {
      tone(440, 0.13, "triangle", 0.075, 880);
      tone(1320, 0.18, "sine", 0.05, 1760, 0.03);
      tone(220, 0.16, "sine", 0.045, 330, 0.01);
    }

    function playPulse() {
      tone(196, 0.25, "sine", 0.08, 92);
      tone(1568, 0.2, "triangle", 0.04, 784, 0.035);
    }

    function playTimeWarp() {
      tone(392, 0.42, "sine", 0.07, 174.61);
      tone(1046.5, 0.34, "triangle", 0.045, 523.25, 0.04);
      tone(130.81, 0.5, "sine", 0.055, 98, 0.08);
    }

    function playEvolution() {
      [392, 523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((frequency, index) => {
        tone(frequency, 0.34, index % 2 ? "triangle" : "sine", 0.12, frequency * 1.015, index * 0.075);
        tone(frequency * 2, 0.18, "sine", 0.04, frequency * 2.02, 0.04 + index * 0.075);
      });
      tone(98, 0.65, "sawtooth", 0.085, 196, 0.02);
      tone(1568, 0.4, "triangle", 0.06, 3136, 0.46);
    }

    function playDeath() {
      tone(220, 0.6, "sawtooth", 0.1, 60);
      tone(146.83, 0.7, "triangle", 0.08, 48, 0.1);
    }

    function showBanner(title, subtitle, duration) {
      if (!el.banner) return;
      el.bannerTitle.textContent = title;
      el.bannerSub.textContent = subtitle || "";
      el.banner.classList.remove("show");
      void el.banner.offsetWidth;
      el.banner.classList.add("show");
      clearTimeout(bannerTimer);
      bannerTimer = setTimeout(() => {
        if (!destroyed) el.banner.classList.remove("show");
      }, duration || 2600);
    }

    function showToast(message) {
      if (!el.toast) return;
      el.toast.textContent = message;
      el.toast.classList.add("show");
      clearTimeout(toastTimer);
      toastTimer = setTimeout(() => {
        if (!destroyed) el.toast.classList.remove("show");
      }, 2100);
    }

    function flashScreen(important) {
      if (!important || !el.flash) return;
      el.flash.classList.remove("active");
      void el.flash.offsetWidth;
      el.flash.classList.add("active");
      clearTimeout(screenFlashTimer);
      screenFlashTimer = setTimeout(() => {
        if (!destroyed) el.flash.classList.remove("active");
      }, 260);
    }

    function showUltimate(icon, name, subtitle, color) {
      if (!el.ultimate) return;
      el.ultimateIcon.textContent = icon || "✨";
      el.ultimateName.textContent = name || "终极进化";
      el.ultimateSub.textContent = subtitle || "武器形态发生震撼质变";
      el.ultimate.style.setProperty("--evo-color", color || "#ffd36e");
      el.ultimate.hidden = false;
      el.ultimate.classList.remove("show");
      void el.ultimate.offsetWidth;
      el.ultimate.classList.add("show");
      clearTimeout(evoBannerTimer);
      evoBannerTimer = setTimeout(() => {
        if (!destroyed) {
          el.ultimate.classList.remove("show");
          el.ultimate.hidden = true;
        }
      }, 2900);
    }

    function addShake(amount, important) {
      if (!important || (reducedMotionQuery && reducedMotionQuery.matches)) return;
      const clamped = Math.min(2.4, Math.max(0, amount));
      shake = Math.min(2.4, Math.max(shake, clamped));
    }

    function resetGame() {
      const diff = currentDiff();
      player.x = ARENA.w / 2;
      player.y = ARENA.h / 2;
      player.hp = diff.playerHp;
      player.maxHp = diff.playerHp;
      player.speed = 226;
      player.magnet = 128;
      player.regen = diff.playerRegen;
      player.facingX = 0;
      player.facingY = 1;
      player.moveX = 0;
      player.moveY = 0;
      player.moving = false;
      player.invuln = 0;
      player.hurtFlash = 0;
      player.bob = 0;
      camera.x = clamp(player.x - view.w / 2, 0, Math.max(0, ARENA.w - view.w));
      camera.y = clamp(player.y - view.h / 2, 0, Math.max(0, ARENA.h - view.h));
      weapons = new Map();
      weapons.set("orbit", makeWeapon("orbit"));
      passives = new Map();
      enemies = [];
      pickups = [];
      missiles = [];
      fireballs = [];
      lasers = [];
      enemyShots = [];
      rings = [];
      zones = [];
      bolts = [];
      particles = [];
      floaters = [];
      boomerangs = [];
      slashes = [];
      iceNovas = [];
      beams = [];
      tornadoes = [];
      droneShots = [];
      pulses = [];
      meteors = [];
      sawblades = [];
      vortexes = [];
      lotuses = [];
      elapsed = 0;
      kills = 0;
      score = 0;
      level = 1;
      pendingUpgrades = 0;
      energy = 0;
      energyTier = 1;
      energyNext = energyNeeded(1);
      timeSlowUntil = 0;
      timeSlowFactor = 1;
      timeSlowEvolved = false;
      timeSlowPulse = 0;
      milestoneIndex = 0;
      milestoneStart = 0;
      milestoneTarget = KILL_MILESTONES[0];
      spawnTimer = 2.4;
      shake = 0;
      idCounter = 1;
      bossIndex = 0;
      boss = null;
      nextBossAt = currentDiff().bossInterval || BOSS_INTERVAL;
      nextHordeAt = 62;
      hordeCount = 0;
      magnetTimer = 0;
      reportSent = false;
      currentChoices = [];
      loadoutSignature = "";
      gearSignature = "";
      gearNodes = new Map();
      keys = Object.create(null);
      screenFlashTimer = 0;
      enemyShake = 0;
      lastBlockSound = -1;
      lastBlockFloater = -1;
      openingPicks = [];
      synergyCooldowns = Object.create(null);
      synergyRollGuard = Object.create(null);
      el.boss.hidden = true;
      el.levelScreen.hidden = true;
      el.overScreen.hidden = true;
      el.pauseScreen.hidden = true;
      el.newRecord.hidden = true;
      el.flash.classList.remove("active");
      if (el.ultimate) {
        el.ultimate.classList.remove("show");
        el.ultimate.hidden = true;
      }
      clearTimeout(evoBannerTimer);
      player.hp = player.maxHp;
      updateHud(true);
    }

    function startRun() {
      clearTimeout(focusTimer);
      runId += 1;
      ensureAudio();
      resetGame();
      state = "playing";
      el.startScreen.hidden = true;
      el.overScreen.hidden = true;
      el.pauseScreen.hidden = true;
      el.levelScreen.hidden = true;
      el.ultimate.hidden = true;
      clearTimeout(bannerTimer);
      lastFrame = nowMs();
      spawnOpeningWave();
      showBanner("🍊 双球开局 · 水晶成长", "击杀必掉能量水晶，填满升级条即可三选一构筑十武四防", 3400);
      el.canvas.focus({ preventScroll: true });
      tone(392, 0.2, "triangle", 0.08, 523.25);
      tone(523.25, 0.25, "triangle", 0.075, 659.25, 0.11);
      tone(1046.5, 0.18, "sine", 0.04, 1318.5, 0.22);
    }

    function endRun() {
      if (state === "gameover" || reportSent) return;
      state = "gameover";
      reportSent = true;
      keys = Object.create(null);
      const roundedScore = Math.max(0, Math.round(score));
      const finalScore = Number.isSafeInteger(roundedScore) ? roundedScore : 0;
      const finishedRunId = runId;
      const surviveSec = Math.max(0, Math.floor(elapsed));
      const meta = { kills, level, surviveSec };
      el.overScore.textContent = String(finalScore);
      el.overKills.textContent = String(kills);
      el.overLevel.textContent = String(level);
      el.overTime.textContent = formatTime(surviveSec);
      el.newRecord.hidden = true;
      el.overScreen.hidden = false;
      el.levelScreen.hidden = true;
      el.pauseScreen.hidden = true;
      el.boss.hidden = true;
      if (el.ultimate) {
        el.ultimate.classList.remove("show");
        el.ultimate.hidden = true;
      }
      addShake(21);
      playDeath();
      if (typeof hostApi.reportScore === "function") {
        try {
          Promise.resolve(hostApi.reportScore(finalScore, meta)).then((result) => {
            if (!destroyed && result && result.is_new_record) {
              updateBest(result.best_score);
              if (finishedRunId === runId) el.newRecord.hidden = false;
            }
          }).catch(() => {});
        } catch {
          /* 上报失败不影响本地战报展示。 */
        }
      }
      clearTimeout(focusTimer);
      focusTimer = setTimeout(() => {
        if (!destroyed && state === "gameover") el.restartButton.focus({ preventScroll: true });
      }, 50);
    }

    function updateBest(value) {
      const best = Math.max(0, Number(value) || 0);
      if (el.best) el.best.textContent = String(Math.floor(best));
    }

    function syncBest() {
      if (typeof hostApi.getBestScore !== "function") return;
      try {
        updateBest(hostApi.getBestScore(GAME_ID));
      } catch {
        updateBest(0);
      }
    }

    function passiveLevel(id) {
      return passives.get(id)?.level || 0;
    }

    function recalcStats() {
      const diff = currentDiff();
      const soup = passiveLevel("soup");
      const newMax = diff.playerHp + soup * 28;
      if (newMax > player.maxHp) player.hp += newMax - player.maxHp;
      player.maxHp = newMax;
      player.hp = clamp(player.hp, 0, player.maxHp);
      player.speed = 226 + passiveLevel("boots") * 22;
      player.magnet = 128 + passiveLevel("magnet") * 58;
      player.regen = diff.playerRegen + soup * 0.55;
    }

    function keyDownName(event) {
      return event.code || event.key;
    }

    function onKeyDown(event) {
      const code = keyDownName(event);
      const key = event.key;
      const target = event.target;
      if (!root.contains(target)) return;
      const tag = target && target.tagName ? target.tagName : "";
      const isEditing = tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT";
      if (isEditing) return;
      const controlActivation = tag === "BUTTON" && (code === "Space" || key === "Enter");
      if (controlActivation) return;
      if (!event.repeat) unlockAudio();

      const preventCodes = ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"];
      if (preventCodes.includes(code)) {
        if (state === "playing" || state === "ready" || state === "levelup" || state === "paused" || state === "gameover") {
          event.preventDefault();
        }
      }

      if (state === "ready") {
        if (!event.repeat && (code === "Space" || key === "Enter")) startRun();
        return;
      }

      if (state === "levelup") {
        if (event.repeat) return;
        if (key === "1" || code === "Digit1" || code === "Numpad1") {
          event.preventDefault();
          chooseCard(0);
        } else if (key === "2" || code === "Digit2" || code === "Numpad2") {
          event.preventDefault();
          chooseCard(1);
        } else if (key === "3" || code === "Digit3" || code === "Numpad3") {
          event.preventDefault();
          chooseCard(2);
        }
        return;
      }

      if (state === "gameover") {
        if (!event.repeat && (key === "Enter" || code === "Space")) startRun();
        return;
      }

      if (code === "Escape" || code === "KeyP") {
        event.preventDefault();
        if (!event.repeat) togglePause();
        return;
      }
      if (code === "KeyM") {
        if (!event.repeat) toggleSound();
        return;
      }
      if (state === "playing") {
        keys[code] = true;
      }
    }

    function onKeyUp(event) {
      const code = keyDownName(event);
      keys[code] = false;
    }

    function clearKeys() {
      keys = Object.create(null);
    }

    function onVisibility() {
      if (doc.hidden && state === "playing") {
        pausedFromVisibility = true;
        setPaused(true);
      }
    }

    function setPaused(paused) {
      if (paused && state === "playing") {
        state = "paused";
        clearKeys();
        el.pauseScreen.hidden = false;
        if (el.pauseButton) el.pauseButton.textContent = "▶";
        el.resumeButton.focus({ preventScroll: true });
        return;
      }
      if (!paused && state === "paused") {
        state = "playing";
        pausedFromVisibility = false;
        el.pauseScreen.hidden = true;
        if (el.pauseButton) el.pauseButton.textContent = "Ⅱ";
        lastFrame = nowMs();
        el.canvas.focus({ preventScroll: true });
      }
    }

    function togglePause() {
      if (state === "playing") setPaused(true);
      else if (state === "paused") setPaused(false);
    }

    function toggleSound() {
      soundOn = !soundOn;
      syncAudioGain();
      if (soundOn) {
        el.soundButton.textContent = "🔊";
        el.soundButton.setAttribute("aria-label", "关闭声音");
        tone(660, 0.1, "sine", 0.06, 880);
      } else {
        el.soundButton.textContent = "🔇";
        el.soundButton.setAttribute("aria-label", "开启声音");
      }
    }

    function nearestEnemy(x, y, maxDistance) {
      let best = null;
      let bestDistance = maxDistance ? maxDistance * maxDistance : Infinity;
      for (const enemy of enemies) {
        if (enemy.dead) continue;
        const d = distanceSq(x, y, enemy.x, enemy.y);
        if (d < bestDistance) {
          bestDistance = d;
          best = enemy;
        }
      }
      return best;
    }

    function findEnemyById(id) {
      for (const enemy of enemies) {
        if (!enemy.dead && enemy.id === id) return enemy;
      }
      return null;
    }

    function addParticle(x, y, color, size, life, speed, angle, gravity) {
      if (particles.length > 640) particles.shift();
      const a = angle === undefined ? Math.random() * TAU : angle;
      const s = speed === undefined ? randomRange(25, 130) : speed;
      const duration = life || randomRange(0.25, 0.65);
      particles.push({
        x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s,
        color, size: size || randomRange(2, 5), life: duration,
        maxLife: duration, gravity: gravity === undefined ? 90 : gravity,
      });
    }

    function burst(x, y, color, count, power, size) {
      const n = Math.min(26, count || 8);
      for (let i = 0; i < n; i += 1) {
        addParticle(
          x, y, color, size || randomRange(1.5, 4.5),
          randomRange(0.3, 0.7), randomRange(40, power || 150),
          Math.random() * TAU, randomRange(40, 180),
        );
      }
    }

    function addShardParticle(x, y, color, size, life, speed, angle, gravity, shape) {
      if (particles.length > 680) particles.shift();
      const a = angle === undefined ? Math.random() * TAU : angle;
      const s = speed === undefined ? randomRange(40, 170) : speed;
      const duration = life || randomRange(0.3, 0.75);
      particles.push({
        x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s,
        color, size: size || randomRange(2, 5), life: duration, maxLife: duration,
        gravity: gravity === undefined ? 110 : gravity,
        spin: randomRange(-7, 7), rotation: Math.random() * TAU,
        shape: shape || "shard",
      });
    }

    function addStarBurst(x, y, color) {
      for (let i = 0; i < 7; i += 1) {
        addShardParticle(
          x, y, i % 3 === 0 ? "#fff3bd" : color, randomRange(2.6, 5.2),
          randomRange(0.32, 0.62), randomRange(90, 245), (i / 7) * TAU + randomRange(-0.2, 0.2),
          40, "star",
        );
      }
    }

    function addShardBurst(x, y, color, count) {
      const total = count || 7;
      for (let i = 0; i < total; i += 1) {
        addShardParticle(
          x, y, i % 4 === 0 ? "#ffe5a1" : color, randomRange(2.2, 4.6),
          randomRange(0.35, 0.8), randomRange(55, 210), Math.random() * TAU,
          randomRange(60, 210), i % 2 === 0 ? "shard" : "star",
        );
      }
    }

    function addGoldConfetti(x, y) {
      for (let i = 0; i < 38; i += 1) {
        addShardParticle(
          x + randomRange(-30, 30), y + randomRange(-30, 30),
          i % 5 === 0 ? "#fff8ca" : (i % 3 === 0 ? "#ffb347" : "#ffd76a"),
          randomRange(2.5, 5.8), randomRange(0.55, 1.15),
          randomRange(90, 330), randomRange(-Math.PI, 0), randomRange(70, 240),
          i % 2 ? "star" : "shard",
        );
      }
    }

    function addFloater(x, y, text, color, size, crit) {
      if (floaters.length > 90) floaters.shift();
      floaters.push({
        x: x + randomRange(-5, 5), y, text, color: color || "#fff2cf",
        size: size || 14, crit: Boolean(crit), life: crit ? 0.95 : 0.7,
        maxLife: crit ? 0.95 : 0.7, vy: crit ? -76 : -52, drift: randomRange(-12, 12),
      });
    }

    function addRing(x, y, startRadius, endRadius, life, color, width, extra) {
      rings.push({
        x, y, radius: startRadius, endRadius, life, maxLife: life, color,
        width: width || 3, hit: new Set(), delay: 0, ...(extra || {}),
      });
    }

    function addEnergy(amount) {
      const value = Math.max(0, Math.round(amount));
      if (value <= 0) return;
      energy += value;
      while (energy >= energyNext) {
        energy -= energyNext;
        pendingUpgrades += 1;
        energyTier += 1;
        energyNext = energyNeeded(energyTier);
      }
      score += value * 2;
      if (pendingUpgrades > 0 && state === "playing") openLevelUp();
    }

    function milestoneTargetAt(index) {
      if (index < KILL_MILESTONES.length) return KILL_MILESTONES[index];
      return KILL_MILESTONES[KILL_MILESTONES.length - 1]
        + (index - KILL_MILESTONES.length + 1) * MILESTONE_STEP;
    }

    function checkKillMilestone() {
      let rewards = 0;
      while (kills >= milestoneTarget) {
        milestoneStart = milestoneTarget;
        milestoneIndex += 1;
        milestoneTarget = milestoneTargetAt(milestoneIndex);
        rewards += 1;
      }
      if (!rewards) return;
      for (let i = 0; i < rewards; i += 1) {
        const sequence = milestoneIndex - rewards + i + 1;
        const kind = sequence % 2 === 1 ? "rainbow" : "elitechest";
        const angle = randomRange(0, TAU);
        const distance = randomRange(110, 210);
        pickups.push({
          kind, x: clamp(player.x + Math.cos(angle) * distance, 70, ARENA.w - 70),
          y: clamp(player.y + Math.sin(angle) * distance, 70, ARENA.h - 70),
          vx: 0, vy: 0, magnet: false, bob: Math.random() * TAU, age: 0,
          radius: kind === "rainbow" ? 22 : 20,
          color: kind === "rainbow" ? "#ff9cf5" : "#ffd36f",
          milestone: true,
        });
      }
      score += rewards * 260;
      updateHud(true);
      showBanner(
        "⚔️ 击杀里程碑大补给",
        rewards > 1 ? "多颗里程碑宝晶同时掉落，快去拾取！" : "场内爆出超大彩虹水晶 / 金色精英宝箱！",
        3000,
      );
      playPickup(true);
      addShake(6);
      flashScreen();
    }

    function spawnCrystal(x, y, tier, valueOverride) {
      if (pickups.length > 420) {
        const stale = pickups.findIndex((item) => !item.milestone && item.kind === "crystal");
        if (stale >= 0) pickups.splice(stale, 1);
        else pickups.shift();
      }
      const info = crystalTierInfo(tier);
      pickups.push({
        kind: "crystal", x: x + randomRange(-6, 6), y: y + randomRange(-5, 5),
        value: Math.max(1, Math.round(valueOverride || info.value)), tier,
        color: info.color, dark: info.dark,
        vx: randomRange(-20, 20), vy: randomRange(-26, 8), magnet: false,
        bob: Math.random() * TAU, age: 0, radius: tier === "rainbow" ? 17 : (tier === "gold" ? 13 : (tier === "green" ? 11 : 9)),
      });
    }

    function spawnCrystalForEnemy(enemy) {
      let tier = enemy.crystal || "blue";
      if (enemy.elite) tier = promoteCrystal(tier);
      spawnCrystal(enemy.x, enemy.y, tier);
      if (enemy.elite) spawnCrystal(enemy.x, enemy.y, "green");
    }

    function spawnMagnet(x, y) {
      pickups.push({
        kind: "magnet", x, y, vx: 0, vy: 0, magnet: false, bob: Math.random() * TAU,
        age: 0, radius: 16, color: "#ff9c9c",
      });
    }

    function collectPickup(item) {
      if (item.kind === "crystal") {
        addEnergy(item.value);
        playCrystal(item.tier || "blue");
        burst(item.x, item.y, item.color, item.tier === "rainbow" ? 12 : 4, 75, 2.2);
        if (item.value >= 24) {
          addFloater(player.x, player.y - 46, `💎 +${item.value}`, item.color, item.value >= 55 ? 16 : 13, item.value >= 55);
        }
        return;
      }
      if (item.kind === "rainbow") {
        pendingUpgrades += 1;
        addEnergy(30);
        score += 420;
        playCrystal("rainbow");
        burst(item.x, item.y, "#ff9cf5", 28, 260, 5);
        addShardBurst(item.x, item.y, "#9ff3ff", 22);
        addRing(item.x, item.y, 16, 210, 0.7, "#ffd477", 6);
        addShake(8);
        flashScreen();
        showBanner("🌈 超大彩虹水晶", "额外强化已到账 · 立即三选一！", 2600);
        if (state === "playing") openLevelUp();
        return;
      }
      if (item.kind === "elitechest") {
        magnetTimer = Math.max(magnetTimer, 7);
        addEnergy(55);
        player.hp = Math.min(player.maxHp, player.hp + player.maxHp * 0.25);
        score += 620;
        playPickup(true);
        burst(item.x, item.y, "#ffd76a", 26, 220, 4.5);
        addRing(item.x, item.y, 20, 230, 0.62, "#ffe59c", 5);
        addShake(7);
        showBanner("🎁 金色精英宝箱", "生命 +25% · 全屏吸晶 7 秒 · 水晶能量 +55", 2800);
        return;
      }
      if (item.kind === "magnet") {
        magnetTimer = Math.max(magnetTimer, 5);
        score += 120;
        playPickup(true);
        showBanner("🧲 全屏吸晶大磁铁", "所有能量水晶正在飞向噜噜", 2200);
        addShake(5);
        addRing(player.x, player.y, 22, Math.max(view.w, view.h) * 0.62, 0.65, "#ffb0a0", 4);
      }
    }

    function updatePickups(dt) {
      magnetTimer = Math.max(0, magnetTimer - dt);
      for (let i = pickups.length - 1; i >= 0; i -= 1) {
        const item = pickups[i];
        item.age += dt;
        item.bob += dt * 4.2;
        const dx = player.x - item.x;
        const dy = player.y - item.y;
        const distance = Math.max(0.001, Math.hypot(dx, dy));
        const magnetic = item.kind === "crystal" || item.kind === "rainbow";
        const inRange = magnetic && (magnetTimer > 0 || distance < player.magnet);
        if (inRange) item.magnet = true;
        if (item.magnet) {
          const speed = 440 + Math.min(420, item.age * 135);
          item.x += (dx / distance) * speed * dt;
          item.y += (dy / distance) * speed * dt;
        } else {
          item.x += Math.cos(item.bob * 0.9) * 6 * dt;
          item.y += Math.sin(item.bob) * 5 * dt;
        }
        const pickupDistance = item.kind === "crystal" ? 25 : 32;
        if (distance < pickupDistance) {
          pickups.splice(i, 1);
          collectPickup(item);
          if (state !== "playing") break;
        }
      }
    }

    function hurtEnemy(enemy, amount, options) {
      if (!enemy || enemy.dead) return;
      const opts = options || {};
      const powerBonusCrit = passiveLevel("power") * 0.015;
      const critChance = (opts.critChance === undefined ? 0.08 : opts.critChance) + powerBonusCrit;
      const crit = !opts.noCrit && Math.random() < critChance;
      const dmgMult = opts.skipPowerMult ? 1 : globalDamageMult();
      let damage = amount * dmgMult * (crit ? 2 : 1);
      if (enemy.frozenUntil > elapsed) damage *= 1.12;
      if (enemy.armor) damage *= 1 - enemy.armor;
      damage = Math.max(1, Math.round(damage));
      enemy.hp -= damage;
      enemy.flash = Math.max(enemy.flash || 0, 0.11);
      const color = crit ? "#ffd76a" : (opts.color || "#fff2d9");
      addFloater(enemy.x, enemy.y - enemy.radius - 7, String(damage), color, crit ? 23 : 14, crit);
      burst(enemy.x, enemy.y, crit ? "#ffd76a" : "#ffe1a8", crit ? 7 : 3, 90, 2.2);
      if (crit) addShake(3);
      if (enemy.hp <= 0) killEnemy(enemy);
      else playHit();
    }

    function killEnemy(enemy) {
      if (enemy.dead) return;
      enemy.dead = true;
      kills += 1;
      score += Math.round(enemy.score || 10);
      burst(enemy.x, enemy.y, enemy.color || "#8ce4b8", enemy.isBoss ? 34 : 9, enemy.isBoss ? 300 : 165, enemy.isBoss ? 6 : 3.4);
      addShardBurst(enemy.x, enemy.y, enemy.color || "#9be8c4", enemy.isBoss ? 26 : 8);
      if (enemy.isBoss) {
        addShake(2.4, true);
        burst(enemy.x, enemy.y, "#ffcc7a", 28, 330, 5);
        showBanner("👑 BOSS 击破！", "彩钻 Boss 晶与大量能量水晶掉落", 3200);
        playUpgrade();
        if (boss === enemy) boss = null;
        el.boss.hidden = true;
        spawnCrystal(enemy.x, enemy.y, "rainbow");
        for (let i = 0; i < 8; i += 1) {
          spawnCrystal(enemy.x + randomRange(-48, 48), enemy.y + randomRange(-38, 38), i < 3 ? "gold" : "green");
        }
        addRing(enemy.x, enemy.y, 24, 260, 0.8, "#ffd477", 6);
      } else {
        playKill();
        spawnCrystalForEnemy(enemy);
        if (enemy.elite) {
          score += Math.round(enemy.score || 10);
          burst(enemy.x, enemy.y, "#ffe08b", 8, 170, 3);
          if (Math.random() < 0.22) spawnMagnet(enemy.x, enemy.y);
        }
        if (enemy.type === "bomber_puff") {
          addRing(enemy.x, enemy.y, 10, 74, 0.38, "#fb7185", 4);
          burst(enemy.x, enemy.y, "#fda4af", 14, 180, 3.4);
          if (distanceSq(enemy.x, enemy.y, player.x, player.y) < 76 * 76) {
            damagePlayer(Math.max(8, Math.round((enemy.damage || 14) * 0.9)), enemy.x, enemy.y);
          }
        }
        if (enemy.type === "split" && !enemy.splitling) {
          for (let i = 0; i < 2; i += 1) {
            spawnEnemy({
              type: "splitling", x: enemy.x + randomRange(-24, 24), y: enemy.y + randomRange(-24, 24),
              angle: randomRange(0, TAU), elite: false, hpScale: 0.92,
            });
          }
          addRing(enemy.x, enemy.y, 12, 68, 0.46, "#d3c4ff", 3);
        }
      }
      if (enemy.isBoss) {
        for (const other of enemies) {
          if (other !== enemy && !other.dead && distanceSq(other.x, other.y, enemy.x, enemy.y) < 240 * 240) {
            hurtEnemy(other, 140, { color: "#ffd689", noCrit: true });
          }
        }
      }
      checkKillMilestone();
    }

    function spawnBoss() {
      bossIndex += 1;
      const diff = currentDiff();
      const def = ENEMY_DEFS.boss;
      const hpScale = (1.15 + bossIndex * 0.52 + elapsed * 0.0085) * diff.hp;
      const radius = def.radius + Math.min(14, bossIndex * 1.4);
      const bossEnemy = {
        id: idCounter += 1, type: "boss", name: `${BOSS_NAMES[(bossIndex - 1) % BOSS_NAMES.length]} Lv.${bossIndex}`,
        x: clamp(player.x + randomRange(-320, 320), 120, ARENA.w - 120),
        y: clamp(player.y - 520, 120, ARENA.h - 120),
        radius, hp: Math.round(def.hp * hpScale), maxHp: Math.round(def.hp * hpScale),
        speed: (def.speed + Math.min(24, bossIndex * 2.5)) * diff.speed,
        damage: Math.round((def.damage + bossIndex * 3) * diff.damage),
        armor: def.armor, xp: def.xp, score: Math.round((def.score + bossIndex * 240) * diff.scoreMult),
        crystal: "rainbow", color: def.color, dark: def.dark, flash: 0,
        slowUntil: 0, frozenUntil: 0, kx: 0, ky: 0,
        isBoss: true, elite: false, dead: false, seed: Math.random() * TAU,
        attackTimer: 2.5, chargeState: "walk", chargeTimer: 0, shootTimer: 1.8 / diff.shotRate,
      };
      enemies.push(bossEnemy);
      boss = bossEnemy;
      el.boss.hidden = false;
      el.bossName.textContent = bossEnemy.name;
      el.bossFill.style.width = "100%";
      playBossWarning();
      showBanner(`⚠️ 第 ${bossIndex} 波定时 Boss 登场`, bossEnemy.name, 2600);
      addRing(bossEnemy.x, bossEnemy.y, 30, 230, 0.8, "#ff8f73", 6);
      // Spawn lively elite escort around timed bosses in mid/late game
      if (bossIndex >= 2) {
        const escorts = Math.min(6, 2 + bossIndex);
        for (let i = 0; i < escorts; i += 1) {
          const a = (i / escorts) * TAU;
          spawnEnemy({
            type: i % 2 === 0 ? "crab" : "mage",
            x: clamp(bossEnemy.x + Math.cos(a) * 110, 72, ARENA.w - 72),
            y: clamp(bossEnemy.y + Math.sin(a) * 110, 72, ARENA.h - 72),
            elite: true,
          });
        }
      }
    }

    function spawnHordeRing() {
      hordeCount += 1;
      const diff = currentDiff();
      const count = Math.min(34, Math.round((16 + hordeCount * 3) * Math.max(0.95, diff.spawnRate * 0.92)));
      const ringDist = Math.max(view.w, view.h) * 0.56 + 110;
      const types = elapsed >= 140
        ? ["slime", "hopper", "spark_bug", "boar", "split", "shield_turtle", "bomber_puff", "imp", "crab", "mage", "phantom_fox", "warden_golem"]
        : (elapsed >= 80
          ? ["slime", "hopper", "spark_bug", "boar", "split", "shield_turtle", "bomber_puff", "imp"]
          : ["slime", "hopper", "spark_bug", "boar", "imp"]);
      for (let i = 0; i < count; i += 1) {
        if (enemies.length >= 255) break;
        const a = (i / count) * TAU + randomRange(-0.08, 0.08);
        const x = clamp(player.x + Math.cos(a) * (ringDist + randomRange(-35, 55)), 72, ARENA.w - 72);
        const y = clamp(player.y + Math.sin(a) * (ringDist + randomRange(-35, 55)), 72, ARENA.h - 72);
        spawnEnemy({ type: types[i % types.length], x, y, elite: i % 9 === 0 });
      }
      showToast(`🔥 第 ${hordeCount} 波环形怪潮来袭！尽情割草！`);
      tone(520, 0.14, "triangle", 0.04, 780);
    }

    function pickSpawnPoint(startAngle, preferredDistance) {
      let angle = startAngle;
      const fallbackDistance = preferredDistance || Math.max(view.w, view.h) * 0.62 + randomRange(110, 240);
      for (let attempt = 0; attempt < 7; attempt += 1) {
        const distance = fallbackDistance + attempt * 18;
        const x = player.x + Math.cos(angle) * distance;
        const y = player.y + Math.sin(angle) * distance;
        if (x > 72 && x < ARENA.w - 72 && y > 72 && y < ARENA.h - 72
          && distanceSq(x, y, player.x, player.y) > 330 * 330) {
          return { x, y };
        }
        angle += TAU / 7 + randomRange(-0.12, 0.12);
      }
      return {
        x: clamp(player.x + Math.cos(angle) * 380, 70, ARENA.w - 70),
        y: clamp(player.y + Math.sin(angle) * 380, 70, ARENA.h - 70),
      };
    }

    function spawnOpeningWave() {
      const count = 5;
      const sector = TAU / count;
      for (let i = 0; i < count; i += 1) {
        const angle = i * sector + randomRange(-0.16, 0.16);
        const point = pickSpawnPoint(angle, 520 + randomRange(0, 100));
        spawnEnemy({
          type: "slime", opening: true, x: point.x, y: point.y,
          angle, speedScale: 0.5, hpScale: 0.82, damageScale: 0.6,
        });
      }
    }

    function spawnEnemy(options) {
      if (enemies.length >= 260) return;
      const opts = options || {};
      let type = opts.type || "slime";
      const roll = Math.random();
      if (!opts.type && !opts.opening) {
        if (elapsed >= 115) {
          if (roll < 0.12) type = "slime";
          else if (roll < 0.22) type = "hopper";
          else if (roll < 0.30) type = "spark_bug";
          else if (roll < 0.40) type = "split";
          else if (roll < 0.50) type = "shield_turtle";
          else if (roll < 0.60) type = "bomber_puff";
          else if (roll < 0.70) type = "boar";
          else if (roll < 0.78) type = "imp";
          else if (roll < 0.85) type = "crab";
          else if (roll < 0.91) type = "mage";
          else if (roll < 0.96) type = "phantom_fox";
          else type = "warden_golem";
        } else if (elapsed >= 40) {
          if (roll < 0.28) type = "slime";
          else if (roll < 0.42) type = "hopper";
          else if (roll < 0.54) type = "spark_bug";
          else if (roll < 0.68) type = "shield_turtle";
          else if (roll < 0.80) type = "bomber_puff";
          else if (roll < 0.90) type = "imp";
          else type = "boar";
        } else {
          if (roll < 0.55) type = "slime";
          else if (roll < 0.80) type = "hopper";
          else type = "spark_bug";
        }
        if (!ENEMY_DEFS[type]) type = "slime";
      }
      const def = ENEMY_DEFS[type] || ENEMY_DEFS.slime;
      let x = opts.x;
      let y = opts.y;
      if (x === undefined || y === undefined) {
        const angle = opts.angle === undefined ? Math.random() * TAU : opts.angle;
        const point = pickSpawnPoint(angle, Math.max(view.w, view.h) * 0.62 + randomRange(120, 250));
        x = point.x;
        y = point.y;
      }
      const diff = currentDiff();
      const opening = Boolean(opts.opening);
      const elite = opts.elite === false ? false : (!opening && elapsed > 80 && Math.random() < (0.045 * diff.spawnRate));
      const baseHealth = elapsed < 40
        ? 0.82
        : (elapsed < 120
          ? 0.96 + (elapsed - 40) * 0.015
          : 2.16 + (elapsed - 120) * 0.024 + bossIndex * 0.16);
      const healthScale = (opts.hpScale === undefined ? baseHealth : opts.hpScale) * diff.hp * (elite ? 2.25 : 1);
      const speedScale = (opts.speedScale === undefined
        ? (elapsed < 40 ? 0.56 : 0.78 + Math.min(0.55, (elapsed - 40) * 0.0022))
        : opts.speedScale) * diff.speed;
      const damageScale = (opts.damageScale === undefined
        ? (elapsed < 40 ? 0.52 : 0.76 + Math.min(1.15, (elapsed - 40) * 0.0038))
        : opts.damageScale) * diff.damage;
      const hp = Math.max(10, Math.round(def.hp * healthScale));
      const enemy = {
        id: idCounter += 1, type, name: def.name,
        x, y, radius: def.radius * (elite ? 1.26 : 1),
        hp, maxHp: hp, speed: def.speed * speedScale * (elite ? 0.88 : 1),
        damage: Math.max(4, Math.round(def.damage * damageScale * (elite ? 1.38 : 1))),
        armor: def.armor || 0, xp: def.xp * (elite ? 3 : 1),
        score: Math.round(def.score * (elite ? 3 : 1) * diff.scoreMult),
        crystal: def.crystal || "blue",
        color: def.color, dark: def.dark, flash: 0, slowUntil: 0, frozenUntil: 0, kx: 0, ky: 0,
        isBoss: false, elite, opening, dead: false, seed: Math.random() * TAU,
        shootTimer: randomRange(1.1, 2.6) / diff.shotRate, chargeTimer: randomRange(0.8, 2.4) / Math.max(0.85, diff.speed),
        chargeState: "walk", chargeX: 0, chargeY: 0, orbitUntil: 0,
        mage: Boolean(def.mage), splitling: Boolean(def.splitling) || type === "splitling",
      };
      if (type === "splitling") {
        enemy.hp = Math.max(12, Math.round(def.hp * (healthScale * 0.7)));
        enemy.maxHp = enemy.hp;
        enemy.speed = def.speed * 1.02;
      }
      enemies.push(enemy);
      if (elite) addRing(x, y, 8, 46, 0.5, def.color, 2);
    }

    function spawnEnemyShot(x, y, angle, speed, damage, color, radius, options) {
      const opts = options || {};
      enemyShots.push({
        x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
        radius: radius || 6, damage: damage || 9, life: opts.life || 5.2,
        color: color || "#ff8b8b", tier: opts.tier || "orb",
        spin: Math.random() * TAU, friendly: false, reflected: false,
        dissolve: 0, trail: 0,
      });
    }

    function updateMovement(dt) {
      let dx = 0;
      let dy = 0;
      if (keys.KeyA || keys.ArrowLeft) dx -= 1;
      if (keys.KeyD || keys.ArrowRight) dx += 1;
      if (keys.KeyW || keys.ArrowUp) dy -= 1;
      if (keys.KeyS || keys.ArrowDown) dy += 1;
      const length = Math.hypot(dx, dy);
      if (length > 0) {
        dx /= length;
        dy /= length;
        player.moveX = dx;
        player.moveY = dy;
        player.facingX = dx;
        player.facingY = dy;
        player.moving = true;
        player.x += dx * player.speed * dt;
        player.y += dy * player.speed * dt;
        player.bob += dt * 10.5;
      } else {
        player.moving = false;
        player.moveX = 0;
        player.moveY = 0;
      }
      player.x = clamp(player.x, 58, ARENA.w - 58);
      player.y = clamp(player.y, 58, ARENA.h - 58);
      player.invuln = Math.max(0, player.invuln - dt);
      player.hurtFlash = Math.max(0, player.hurtFlash - dt);
      if (player.regen > 0 && player.hp > 0) {
        player.hp = Math.min(player.maxHp, player.hp + player.regen * dt);
      }
    }

    function fireOrbit(dt, weapon) {
      const level = clamp(weapon.level || 1, 1, WEAPON_EVOLUTION_LEVEL);
      const count = orbitCount(level);
      const evolved = level >= WEAPON_EVOLUTION_LEVEL;
      const dual = level >= 5;
      const radius = 74 + level * 4.2 + (evolved ? 12 : 0);
      const haste = attackSpeedMult();
      const spin = (2.15 + level * 0.16 + (evolved ? 0.32 : 0)) * (1 + (haste - 1) * 0.72);
      const orbRadius = 10 + level * 0.65 + (evolved ? 2.4 : 0);
      const damage = (13 + level * 4.6) * (evolved ? 1.45 : 1);
      const critChance = 0.1 + level * 0.014;
      const fx = tierFx(level);
      weapon.count = count;
      weapon.angle = (weapon.angle + dt * spin) % TAU;
      weapon.arrayCd = Math.max(0, (weapon.arrayCd || 0) - dt);
      weapon.blastCd = Math.max(0, (weapon.blastCd || 0) - dt);
      if (!Array.isArray(weapon.orbTrails) || weapon.trailCount !== count) {
        weapon.orbTrails = Array.from({ length: count }, () => []);
        weapon.trailCount = count;
      }

      const specs = [];
      if (dual) {
        const outerCount = Math.ceil(count / 2);
        const innerCount = count - outerCount;
        for (let i = 0; i < outerCount; i += 1) {
          specs.push({
            angle: weapon.angle + (i / outerCount) * TAU,
            radius: radius * 1.08, ring: "outer",
          });
        }
        for (let i = 0; i < innerCount; i += 1) {
          specs.push({
            angle: -weapon.angle * 1.24 + Math.PI / Math.max(1, innerCount) + (i / innerCount) * TAU,
            radius: radius * 0.72, ring: "inner",
          });
        }
      } else {
        for (let i = 0; i < count; i += 1) {
          specs.push({ angle: weapon.angle + (i / count) * TAU, radius, ring: "single" });
        }
      }

      const positions = [];
      for (let i = 0; i < specs.length; i += 1) {
        const spec = specs[i];
        const x = player.x + Math.cos(spec.angle) * spec.radius;
        const y = player.y + Math.sin(spec.angle) * spec.radius;
        const trail = weapon.orbTrails[i];
        trail.push({ x, y });
        if (trail.length > 11) trail.shift();
        positions.push({
          x, y, angle: spec.angle, radius: orbRadius, ring: spec.ring,
          trail, level, evolved,
        });
        for (const enemy of enemies) {
          if (enemy.dead) continue;
          const hitRadius = enemy.radius + orbRadius + 5;
          if (distanceSq(x, y, enemy.x, enemy.y) > hitRadius * hitRadius) continue;
          if ((enemy.orbitUntil || 0) > elapsed) continue;
          enemy.orbitUntil = elapsed + (evolved ? 0.2 : 0.31) / haste;
          hurtEnemy(enemy, damage, { color: "#ffd47a", critChance });
          burst(x, y, "#ffbc55", 3, 90, 2.2);
          addStarBurst(x, y, evolved ? "#ff8a3d" : "#ffc25d");
          if (evolved && weapon.blastCd <= 0) {
            weapon.blastCd = 0.5;
            areaDamage(x, y, 80, damage * 0.68, { color: "#ff975d", critChance });
            addRing(x, y, 10, 88, 0.38, "#ff9c55", 2);
            addShake(1.8);
          }
          trySynergy("orbit_sword", x, y, damage);
          trySynergy("orbit_drone", player.x, player.y, damage);
        }
      }
      weapon.positions = positions;
      tryOrbitParry(positions);

      if (evolved && weapon.arrayCd <= 0) {
        weapon.arrayCd = 2.3;
        const pulseDamage = damage * 1.3;
        areaDamage(player.x, player.y, 185, pulseDamage, { color: "#ff8f4f", critChance, knockback: 80 });
        zones.push({
          x: player.x, y: player.y, radius: 128, life: 2.4, maxLife: 2.4,
          tick: 0.4, damage: damage * 0.32, color: "#ff8a45", follow: true,
        });
        addRing(player.x, player.y, 26, 194, 0.62, "#ffb052", 5);
        for (let i = 0; i < 8; i += 1) {
          const a = (i / 8) * TAU + weapon.angle;
          addStarBurst(player.x + Math.cos(a) * 124, player.y + Math.sin(a) * 124, "#ff8d42");
        }
        addShake(4.5);
        tone(155, 0.25, "sawtooth", 0.08, 62);
      }
    }

    function fireMissiles(weapon) {
      const level = clamp(weapon.level, 1, WEAPON_EVOLUTION_LEVEL);
      const evolved = level >= WEAPON_EVOLUTION_LEVEL;
      const count = evolved ? 7 : 1 + Math.floor((level - 1) / 2);
      const target = nearestEnemy(player.x, player.y, 900);
      if (!target) return false;
      const damage = 20 + level * 6.5 + (evolved ? 28 : 0);
      for (let i = 0; i < count; i += 1) {
        const angle = Math.atan2(target.y - player.y, target.x - player.x)
          + (i - (count - 1) / 2) * (evolved ? 0.11 : 0.15);
        missiles.push({
          x: player.x + Math.cos(angle) * 24,
          y: player.y + Math.sin(angle) * 24,
          angle, speed: 430 + level * 26,
          turn: 3.8 + level * 0.34,
          targetId: target.id,
          life: 4.2, radius: 8 + Math.min(4, level * 0.4), damage, level, evolved,
          pierce: evolved ? 3 : (level >= 6 ? 1 : 0),
          blast: 54 + level * 6.5 + (evolved ? 38 : 0),
          trail: 0,
        });
      }
      tone(720, 0.08, "triangle", 0.04, 420);
      if (evolved) tone(1040, 0.1, "sine", 0.04, 620, 0.05);
      trySynergy("missile_bamboo", player.x, player.y, damage);
      return true;
    }

    function makeBoltPath(x1, y1, x2, y2) {
      const points = [{ x: x1, y: y1 }];
      const segments = 4;
      for (let i = 1; i < segments; i += 1) {
        const t = i / segments;
        points.push({
          x: lerp(x1, x2, t) + randomRange(-14, 14),
          y: lerp(y1, y2, t) + randomRange(-14, 14),
        });
      }
      points.push({ x: x2, y: y2 });
      return points;
    }

    function fireChain(weapon) {
      const level = clamp(weapon.level, 1, WEAPON_EVOLUTION_LEVEL);
      const evolved = level >= WEAPON_EVOLUTION_LEVEL;
      const strikes = evolved ? 5 : 1 + Math.floor((level - 1) / 2);
      const jumps = evolved ? 12 : 2 + level;
      const damage = 22 + level * 7 + (evolved ? 34 : 0);
      const fx = tierFx(level);
      const tried = new Set();
      let fired = false;
      for (let s = 0; s < strikes; s += 1) {
        let target = null;
        let best = Infinity;
        for (const enemy of enemies) {
          if (enemy.dead || tried.has(enemy.id)) continue;
          const d = distanceSq(player.x, player.y, enemy.x, enemy.y);
          if (d < 820 * 820 && d < best) {
            best = d;
            target = enemy;
          }
        }
        if (!target) target = nearestEnemy(player.x, player.y, 940);
        if (!target) break;
        fired = true;
        tried.add(target.id);
        const chainSet = new Set([target.id]);
        let current = target;
        const segments = [];
        segments.push({ points: makeBoltPath(current.x, current.y - 430, current.x, current.y), node: current });
        hurtEnemy(current, damage, { color: "#a6efff", critChance: 0.15 });
        let jumpDamage = damage * 0.82;
        for (let j = 0; j < jumps; j += 1) {
          let next = null;
          let nearest = 260 * 260;
          for (const enemy of enemies) {
            if (enemy.dead || chainSet.has(enemy.id)) continue;
            const d = distanceSq(current.x, current.y, enemy.x, enemy.y);
            if (d < nearest) {
              nearest = d;
              next = enemy;
            }
          }
          if (!next) break;
          segments.push({ points: makeBoltPath(current.x, current.y, next.x, next.y), node: next });
          hurtEnemy(next, jumpDamage, { color: "#a6efff", critChance: 0.15 });
          chainSet.add(next.id);
          tried.add(next.id);
          current = next;
          jumpDamage *= 0.86;
        }
        bolts.push({
          segments, life: evolved ? 0.38 : 0.28 + level * 0.012, maxLife: evolved ? 0.38 : 0.28 + level * 0.012,
          level, evolved,
          color: fx.main,
        });
      }
      if (!fired) return false;
      playThunder();
      addShake(evolved ? 6 : 3);
      flashScreen();
      trySynergy("frost_chain", player.x, player.y, damage);
      trySynergy("fireball_chain", player.x, player.y, damage);
      return true;
    }

    function fireBamboo(weapon) {
      const level = clamp(weapon.level, 1, WEAPON_EVOLUTION_LEVEL);
      const evolved = level >= WEAPON_EVOLUTION_LEVEL;
      let baseAngle = Math.atan2(player.facingY, player.facingX);
      const target = nearestEnemy(player.x, player.y, 920);
      if (!target || !player.moving) {
        if (target) baseAngle = Math.atan2(target.y - player.y, target.x - player.x);
        else if (!player.moving) baseAngle = -Math.PI / 2;
      }
      const damage = 19 + level * 8 + (evolved ? 30 : 0);
      if (evolved) {
        const length = Math.max(view.w, view.h) * 1.55;
        beams.push({
          x: player.x, y: player.y, angle: baseAngle, length,
          width: 54, life: 0.42, maxLife: 0.42, evolved: true,
          color: "#ff9ced", hit: new Set(),
        });
        const dirX = Math.cos(baseAngle);
        const dirY = Math.sin(baseAngle);
        for (const enemy of enemies) {
          if (enemy.dead) continue;
          const rx = enemy.x - player.x;
          const ry = enemy.y - player.y;
          const projection = rx * dirX + ry * dirY;
          if (projection < -30 || projection > length) continue;
          const perpendicular = Math.abs(rx * dirY - ry * dirX);
          if (perpendicular > 92 + enemy.radius) continue;
          hurtEnemy(enemy, damage * 1.35, { color: "#ffd7ff", critChance: 0.22, knockback: 150 });
          addStarBurst(enemy.x, enemy.y, "#ffb3f0");
        }
        for (let i = 0; i < 9; i += 1) {
          const d = 130 + i * 130;
          const x = player.x + Math.cos(baseAngle) * d;
          const y = player.y + Math.sin(baseAngle) * d;
          addStarBurst(x, y, i % 2 ? "#9df6ff" : "#ffb4f4");
        }
        addRing(player.x, player.y, 26, 176, 0.48, "#ffabf1", 5);
      } else {
        const count = 1 + Math.floor((level - 1) / 2);
        for (let i = 0; i < count; i += 1) {
          const angle = baseAngle + (i - (count - 1) / 2) * 0.12;
          lasers.push({
            x: player.x + Math.cos(angle) * 28,
            y: player.y + Math.sin(angle) * 28,
            vx: Math.cos(angle) * (1080 + level * 34),
            vy: Math.sin(angle) * (1080 + level * 34),
            angle, life: 1.25, radius: 8 + (level >= 4 ? 2 : 0), damage, level,
            evolved: false, hit: new Set(), trail: [],
          });
        }
      }
      tone(evolved ? 880 : 620, 0.08, "sawtooth", 0.04, 1500);
      if (evolved) tone(1320, 0.21, "triangle", 0.05, 440, 0.03);
      trySynergy("missile_bamboo", player.x, player.y, damage);
      return true;
    }

    function findCrowdTarget(maxDistance) {
      const candidates = [];
      const maxSq = (maxDistance || 850) * (maxDistance || 850);
      for (const enemy of enemies) {
        if (enemy.dead) continue;
        if (distanceSq(player.x, player.y, enemy.x, enemy.y) <= maxSq) candidates.push(enemy);
        if (candidates.length >= 64) break;
      }
      if (!candidates.length) return null;
      let best = candidates[0];
      let bestScore = -1;
      for (const enemy of candidates) {
        let crowd = 1;
        for (const other of enemies) {
          if (other.dead || other === enemy) continue;
          if (distanceSq(enemy.x, enemy.y, other.x, other.y) < 155 * 155) crowd += 1;
        }
        crowd += (1 - clamp(Math.hypot(enemy.x - player.x, enemy.y - player.y) / 1100, 0, 1)) * 1.5;
        if (crowd > bestScore) {
          bestScore = crowd;
          best = enemy;
        }
      }
      return best;
    }

    function fireFireball(weapon) {
      const level = clamp(weapon.level, 1, WEAPON_EVOLUTION_LEVEL);
      const evolved = level >= WEAPON_EVOLUTION_LEVEL;
      const count = evolved ? 5 : 1 + Math.floor((level - 1) / 3);
      const damage = 24 + level * 7.5 + (evolved ? 36 : 0);
      const radius = 84 + level * 12 + (evolved ? 72 : 0);
      let launched = 0;
      for (let i = 0; i < count; i += 1) {
        const target = findCrowdTarget(920);
        if (!target) break;
        const spread = count > 1 ? (i - (count - 1) / 2) * 82 : 0;
        const angle = Math.atan2(target.y - player.y, target.x - player.x) + Math.PI / 2;
        const tx = clamp(target.x + Math.cos(angle) * spread, 40, ARENA.w - 40);
        const ty = clamp(target.y + Math.sin(angle) * spread, 40, ARENA.h - 40);
        const distance = Math.hypot(tx - player.x, ty - player.y);
        fireballs.push({
          sx: player.x, sy: player.y - 12, x: player.x, y: player.y - 12,
          tx, ty, age: 0, duration: clamp(distance / 680, 0.38, 0.95),
          arc: 78 + distance * 0.09, damage, radius, level, evolved,
          spin: randomRange(-5, 5), trailTimer: 0,
        });
        launched += 1;
      }
      if (!launched) return false;
      tone(evolved ? 240 : 300, 0.18, "sawtooth", 0.055, 105);
      tone(evolved ? 640 : 520, 0.12, "triangle", 0.035, 290, 0.04);
      return true;
    }

    function fireFrost(weapon) {
      const level = clamp(weapon.level, 1, WEAPON_EVOLUTION_LEVEL);
      const evolved = level >= WEAPON_EVOLUTION_LEVEL;
      const radius = 144 + level * 24 + (evolved ? 118 : 0);
      const damage = 16 + level * 6.5 + (evolved ? 42 : 0);
      const fx = tierFx(level);
      const freeze = evolved ? 1.55 : (level >= 3 ? 0.35 + level * 0.09 : 0);
      const slow = 2.6 + level * 0.18 + (evolved ? 1.2 : 0);
      areaDamage(player.x, player.y, radius, damage, {
        color: "#b8f1ff", slow, freeze, critChance: 0.14,
      });
      iceNovas.push({
        x: player.x, y: player.y, radius: 24, endRadius: radius,
        life: 0.72, maxLife: 0.72, level, evolved, color: fx.main,
      });
      addRing(player.x, player.y, 18, radius, 0.68, fx.main, evolved ? 6 : 3 + Math.floor(level / 3));
      for (let i = 0; i < (evolved ? 20 : 10); i += 1) {
        const angle = (i / (evolved ? 20 : 10)) * TAU;
        addShardParticle(
          player.x + Math.cos(angle) * radius * 0.62,
          player.y + Math.sin(angle) * radius * 0.62,
          i % 3 === 0 ? "#ffffff" : "#9eeaff", randomRange(2.5, 5.4),
          randomRange(0.35, 0.75), randomRange(20, 110), angle, -10, "shard",
        );
      }
      if (evolved) {
        zones.push({
          x: player.x, y: player.y, radius: radius * 0.9, life: 3.0, maxLife: 3.0,
          tick: 0.42, damage: damage * 0.24, color: "#9eeaff", follow: true, frost: true,
        });
        addShake(7);
        if (!weapon.announced) {
          weapon.announced = true;
          showBanner("🧊 绝对零度冰封领域", "巨型冰晶爆破，全范围深冻碎冰", 1900);
        }
      }
      tone(evolved ? 1180 : 880, 0.3, "sine", 0.055, 240);
      tone(440, 0.22, "triangle", 0.03, 210, 0.02);
      trySynergy("frost_chain", player.x, player.y, damage);
      trySynergy("frost_tornado", player.x, player.y, damage);
      return true;
    }

    function fireBoomerang(weapon) {
      const level = clamp(weapon.level, 1, WEAPON_EVOLUTION_LEVEL);
      const evolved = level >= WEAPON_EVOLUTION_LEVEL;
      const count = evolved ? 6 : 1 + Math.floor((level - 1) / 2);
      const target = nearestEnemy(player.x, player.y, 850);
      let base = player.moving ? Math.atan2(player.facingY, player.facingX) : (target ? Math.atan2(target.y - player.y, target.x - player.x) : -Math.PI / 2);
      const damage = 23 + level * 9 + (evolved ? 26 : 0);
      for (let i = 0; i < count; i += 1) {
        const angle = evolved ? base + (i / count) * TAU : base + (i - (count - 1) / 2) * 0.34;
        boomerangs.push({
          x: player.x + Math.cos(angle) * 24, y: player.y + Math.sin(angle) * 24,
          sx: player.x, sy: player.y, angle, phase: "out",
          traveled: 0, range: 390 + level * 35 + (evolved ? 100 : 0),
          speed: 500 + level * 38, rotation: angle, spin: 9 + level,
          radius: 12 + level * 1.8 + (evolved ? 6 : 0), damage,
          level, evolved, life: 4.4, hit: new Set(),
        });
      }
      tone(evolved ? 980 : 660, 0.1, "triangle", 0.045, 380);
      tone(evolved ? 1470 : 990, 0.13, "sine", 0.03, 520, 0.03);
      trySynergy("boomerang_drone", player.x, player.y, damage);
      return true;
    }

    function coneDamage(cx, cy, angle, radius, arc, damage, options) {
      const opts = options || {};
      const half = arc / 2;
      clearEnemyShotsInCone(cx, cy, angle, radius + 8, arc + 0.2, opts.color || "#fff0b0");
      for (const enemy of enemies) {
        if (enemy.dead) continue;
        const dx = enemy.x - cx;
        const dy = enemy.y - cy;
        const distance = Math.hypot(dx, dy);
        if (distance > radius + enemy.radius) continue;
        let delta = Math.abs(((Math.atan2(dy, dx) - angle + Math.PI * 3) % TAU) - Math.PI);
        if (delta > half + 0.15) continue;
        hurtEnemy(enemy, damage, opts);
        if (opts.knockback) {
          const d = Math.max(1, distance);
          enemy.kx += (dx / d) * opts.knockback;
          enemy.ky += (dy / d) * opts.knockback;
        }
      }
    }

    function fireSword(weapon) {
      const level = clamp(weapon.level, 1, WEAPON_EVOLUTION_LEVEL);
      const evolved = level >= WEAPON_EVOLUTION_LEVEL;
      const count = evolved ? 8 : Math.min(6, 2 + Math.floor((level - 1) / 2));
      const damage = 28 + level * 9.5 + (evolved ? 60 : 0);
      const radius = 122 + level * 10 + (evolved ? 54 : 0);
      const arc = evolved ? 1.35 : 1.15 + level * 0.05;
      const baseAngle = player.moving ? Math.atan2(player.facingY, player.facingX) : weapon.angle;
      if (evolved) {
        areaDamage(player.x, player.y, radius + 22, damage * 1.38, {
          color: "#fff0b0", critChance: 0.32, knockback: 210,
        });
      }
      const slashAngles = [];
      for (let i = 0; i < count; i += 1) {
        const angle = evolved
          ? baseAngle + (i / count) * TAU
          : baseAngle + (i - (count - 1) / 2) * (Math.PI / Math.max(1, count - 1)) + (weapon.swing > 0 ? 0 : Math.PI);
        slashAngles.push(angle);
        if (!evolved) {
          coneDamage(player.x, player.y, angle, radius, arc, damage, {
            color: "#fff0b0", critChance: 0.26, knockback: 150,
          });
        }
        slashes.push({
          x: player.x, y: player.y, angle, radius,
          arc, life: evolved ? 0.34 : 0.28, maxLife: evolved ? 0.34 : 0.28,
          level, evolved, side: i % 2 === 0 ? 1 : -1,
        });
      }
      if (evolved) {
        slashes.push({
          x: player.x, y: player.y, angle: baseAngle + Math.PI / 2,
          radius: radius * 1.18, arc: Math.PI * 1.55,
          life: 0.42, maxLife: 0.42, evolved: true, side: 1, cross: true,
        });
        addRing(player.x, player.y, 24, radius + 34, 0.55, "#ffe8a0", 6);
        addGoldConfetti(player.x, player.y);
        addShake(9);
        flashScreen();
      } else {
        addShake(level >= 4 ? 4 : 2.5);
      }
      tone(evolved ? 1240 : 780, 0.16, "sawtooth", 0.05, 220);
      tone(evolved ? 1568 : 1046, 0.22, "triangle", 0.04, 392, 0.03);
      weapon.angle += 0.6;
      weapon.swing *= -1;
      trySynergy("orbit_sword", player.x, player.y, damage);
      return true;
    }

    function updateDrones(weapon, dt) {
      const level = clamp(weapon.level, 1, WEAPON_EVOLUTION_LEVEL);
      const evolved = level >= WEAPON_EVOLUTION_LEVEL;
      const count = [1, 1, 2, 2, 3, 3, 4, 4, 5, 6][level - 1] || 1;
      const fx = tierFx(level);
      while (weapon.drones.length < count) {
        weapon.drones.push({
          orbitAngle: (weapon.drones.length / count) * TAU,
          dir: weapon.drones.length % 2 === 0 ? 1 : -1,
          fireCd: randomRange(0.2, 0.8),
          x: player.x, y: player.y, bob: Math.random() * TAU,
        });
      }
      if (weapon.drones.length > count) weapon.drones.length = count;
      for (let i = 0; i < weapon.drones.length; i += 1) {
        const drone = weapon.drones[i];
        drone.orbitAngle += dt * (1.25 + level * 0.12) * drone.dir;
        const orbitRadius = 62 + level * 3.5 + (evolved ? 10 : 0);
        drone.x = player.x + Math.cos(drone.orbitAngle) * orbitRadius;
        drone.y = player.y + Math.sin(drone.orbitAngle) * orbitRadius * 0.72 - 16;
        drone.bob += dt * 4.5;
        drone.fireCd -= dt;
        if (drone.fireCd > 0) continue;
        const target = nearestEnemy(drone.x, drone.y, 820);
        if (!target) {
          drone.fireCd = 0.2;
          continue;
        }
        const angle = Math.atan2(target.y - drone.y, target.x - drone.x);
        const damage = 12 + level * 5 + (evolved ? 22 : 0);
        const shots = evolved ? 2 : 1;
        for (let s = 0; s < shots; s += 1) {
          const shotAngle = angle + (s === 0 ? 0 : 0.075);
          droneShots.push({
            x: drone.x, y: drone.y,
            vx: Math.cos(shotAngle) * (evolved ? 980 : 760),
            vy: Math.sin(shotAngle) * (evolved ? 980 : 760),
            angle: shotAngle, life: 1.4, radius: evolved ? 6 : 4.5 + (level >= 4 ? 1 : 0),
            damage: s === 1 ? damage * 0.72 : damage,
            pierce: evolved ? (s === 0 ? 2 : 0) : (level >= 3 ? 1 : 0),
            level, evolved, explosive: evolved && s === 1, missile: evolved && s === 1, hit: new Set(), trail: [],
            color: fx.main,
          });
        }
        drone.fireCd = (evolved ? 0.50 : Math.max(0.46, 1.0 - level * 0.055)) / attackSpeedMult();
        if (evolved) tone(1240, 0.04, "square", 0.018, 780);
        trySynergy("boomerang_drone", drone.x, drone.y, damage);
        trySynergy("orbit_drone", player.x, player.y, damage);
      }
    }

    function fireTornado(weapon) {
      const level = clamp(weapon.level, 1, WEAPON_EVOLUTION_LEVEL);
      const evolved = level >= WEAPON_EVOLUTION_LEVEL;
      const count = evolved ? 3 : (level >= 6 ? 2 : 1);
      const radius = 104 + level * 15 + (evolved ? 68 : 0);
      const fx = tierFx(level);
      for (let i = 0; i < count; i += 1) {
        const angle = count > 1 ? (i / count) * TAU + randomRange(-0.2, 0.2) : randomRange(0, TAU);
        const distance = evolved ? 116 : 92;
        tornadoes.push({
          x: clamp(player.x + Math.cos(angle) * distance, 90, ARENA.w - 90),
          y: clamp(player.y + Math.sin(angle) * distance, 90, ARENA.h - 90),
          radius, life: 3.8 + level * 0.34 + (evolved ? 2.4 : 0),
          maxLife: 3.8 + level * 0.34 + (evolved ? 2.4 : 0),
          age: 0, tick: 0.12, damage: 13 + level * 6.5 + (evolved ? 26 : 0),
          level, evolved, spin: randomRange(0, TAU), driftAngle: angle + Math.PI / 2,
          speed: 24, color: fx.main,
        });
      }
      addRing(player.x, player.y, 22, 98 + level * 9, 0.52, fx.main, 4);
      tone(evolved ? 120 : 210, 0.42, "sawtooth", 0.055, 58);
      tone(evolved ? 520 : 420, 0.35, "sine", 0.035, 140, 0.04);
      if (evolved && !weapon.announced) {
        weapon.announced = true;
        showBanner("🌀 灭世吞噬飓风", "三巨型雷火龙卷席卷战场", 1900);
      }
      return true;
    }

    function fireMeteor(weapon) {
      const level = clamp(weapon.level, 1, WEAPON_EVOLUTION_LEVEL);
      const evolved = level >= WEAPON_EVOLUTION_LEVEL;
      const count = evolved ? 6 : 1 + Math.floor((level - 1) / 2);
      const damage = 32 + level * 10 + (evolved ? 48 : 0);
      const radius = 82 + level * 10 + (evolved ? 52 : 0);
      const fx = tierFx(level);
      let launched = 0;
      for (let i = 0; i < count; i += 1) {
        const target = findCrowdTarget(860) || nearestEnemy(player.x, player.y, 860);
        const tx = target
          ? clamp(target.x + randomRange(-85, 85), 70, ARENA.w - 70)
          : clamp(player.x + randomRange(-280, 280), 70, ARENA.w - 70);
        const ty = target
          ? clamp(target.y + randomRange(-85, 85), 70, ARENA.h - 70)
          : clamp(player.y + randomRange(-220, 220), 70, ARENA.h - 70);
        meteors.push({
          tx, ty, x: tx + 180, y: ty - 420,
          age: 0, duration: 0.48 + i * 0.06,
          radius, damage, level, evolved, color: fx.main,
        });
        launched += 1;
      }
      if (launched) {
        tone(340, 0.16, "sawtooth", 0.04, 120);
        trySynergy("meteor_vortex", player.x, player.y, damage);
        trySynergy("meteor_fireball", player.x, player.y, damage);
      }
      return launched > 0;
    }

    function fireSawblade(weapon) {
      const level = clamp(weapon.level, 1, WEAPON_EVOLUTION_LEVEL);
      const evolved = level >= WEAPON_EVOLUTION_LEVEL;
      const count = evolved ? 6 : 1 + Math.floor((level - 1) / 2);
      const damage = 22 + level * 7 + (evolved ? 30 : 0);
      const fx = tierFx(level);
      const target = nearestEnemy(player.x, player.y, 860);
      const baseAngle = target
        ? Math.atan2(target.y - player.y, target.x - player.x)
        : Math.atan2(player.facingY, player.facingX);
      for (let i = 0; i < count; i += 1) {
        const a = count > 1 ? baseAngle + (i - (count - 1) / 2) * (evolved ? TAU / count : 0.34) : baseAngle;
        const speed = 500 + level * 26;
        sawblades.push({
          x: player.x + Math.cos(a) * 26, y: player.y + Math.sin(a) * 26,
          vx: Math.cos(a) * speed, vy: Math.sin(a) * speed,
          radius: 15 + level * 1.1 + (evolved ? 5 : 0),
          rot: 0, life: 2.8 + level * 0.22, damage, level, evolved, color: fx.main,
          hitCd: new Map(),
        });
      }
      tone(680, 0.09, "sawtooth", 0.035, 980);
      trySynergy("sawblade_sword", player.x, player.y, damage);
      return true;
    }

    function fireVortex(weapon) {
      const level = clamp(weapon.level, 1, WEAPON_EVOLUTION_LEVEL);
      const evolved = level >= WEAPON_EVOLUTION_LEVEL;
      const count = evolved ? 2 : 1;
      const damage = 24 + level * 7.5 + (evolved ? 38 : 0);
      const radius = 115 + level * 14 + (evolved ? 56 : 0);
      const fx = tierFx(level);
      for (let i = 0; i < count; i += 1) {
        const target = findCrowdTarget(820) || nearestEnemy(player.x, player.y, 820);
        const angle = target ? Math.atan2(target.y - player.y, target.x - player.x) + i * 0.6 : randomRange(0, TAU);
        const tx = target ? clamp(target.x + i * 90, 90, ARENA.w - 90) : clamp(player.x + Math.cos(angle) * 220, 90, ARENA.w - 90);
        const ty = target ? clamp(target.y - i * 60, 90, ARENA.h - 90) : clamp(player.y + Math.sin(angle) * 220, 90, ARENA.h - 90);
        vortexes.push({
          x: tx, y: ty, radius, life: 2.6 + level * 0.16, maxLife: 2.6 + level * 0.16,
          tick: 0.15, spin: randomRange(0, TAU), damage, level, evolved, color: fx.main,
        });
      }
      tone(190, 0.25, "sine", 0.045, 75);
      trySynergy("meteor_vortex", player.x, player.y, damage);
      return true;
    }

    function fireLotus(weapon) {
      const level = clamp(weapon.level, 1, WEAPON_EVOLUTION_LEVEL);
      const evolved = level >= WEAPON_EVOLUTION_LEVEL;
      const radius = 128 + level * 16 + (evolved ? 64 : 0);
      const damage = 20 + level * 7 + (evolved ? 36 : 0);
      const petals = evolved ? 9 : 4 + Math.min(5, Math.floor(level / 2));
      const fx = tierFx(level);
      areaDamage(player.x, player.y, radius, damage, { color: fx.main, knockback: 145, critChance: 0.16 });
      const healAmt = evolved ? 6 : 1.5 + level * 0.45;
      player.hp = Math.min(player.maxHp, player.hp + healAmt);
      lotuses.push({
        x: player.x, y: player.y, radius, petals, rot: Math.random() * TAU,
        life: 0.78, maxLife: 0.78, level, evolved, color: fx.main,
      });
      addRing(player.x, player.y, 16, radius, 0.56, fx.main, evolved ? 5 : 3);
      tone(660, 0.16, "sine", 0.04, 990);
      trySynergy("lotus_frost", player.x, player.y, damage);
      return true;
    }

    function updateMeteors(dt) {
      for (let i = meteors.length - 1; i >= 0; i -= 1) {
        const m = meteors[i];
        m.age += dt;
        const t = clamp(m.age / m.duration, 0, 1);
        m.x = lerp(m.tx + 180, m.tx, t);
        m.y = lerp(m.ty - 420, m.ty, t);
        if (t < 1) continue;
        meteors.splice(i, 1);
        areaDamage(m.tx, m.ty, m.radius, m.damage, { color: m.color, critChance: 0.18, knockback: 115 });
        zones.push({
          x: m.tx, y: m.ty, radius: m.radius * 0.72, life: 2.2, maxLife: 2.2,
          tick: 0.34, damage: m.damage * 0.24, color: m.color, follow: false, evolved: m.evolved,
        });
        addRing(m.tx, m.ty, 12, m.radius * 1.15, 0.5, m.color, m.evolved ? 6 : 4);
        burst(m.tx, m.ty, m.color, m.evolved ? 18 : 11, 240, 4);
        tone(135, 0.18, "sawtooth", 0.05, 55);
      }
    }

    function updateSawblades(dt) {
      for (let i = sawblades.length - 1; i >= 0; i -= 1) {
        const s = sawblades[i];
        s.life -= dt;
        s.rot += dt * 16;
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        const minX = camera.x + 28;
        const maxX = camera.x + view.w - 28;
        const minY = camera.y + 28;
        const maxY = camera.y + view.h - 28;
        if (s.x < minX || s.x > maxX) {
          s.vx *= -1;
          s.x = clamp(s.x, minX, maxX);
        }
        if (s.y < minY || s.y > maxY) {
          s.vy *= -1;
          s.y = clamp(s.y, minY, maxY);
        }
        for (const enemy of enemies) {
          if (enemy.dead) continue;
          const d = enemy.radius + s.radius + 4;
          if (distanceSq(s.x, s.y, enemy.x, enemy.y) > d * d) continue;
          if ((s.hitCd.get(enemy.id) || 0) > elapsed) continue;
          s.hitCd.set(enemy.id, elapsed + 0.24);
          hurtEnemy(enemy, s.damage, { color: s.color, critChance: 0.16 });
          burst(s.x, s.y, s.color, 4, 110, 2.2);
        }
        if (s.life <= 0) sawblades.splice(i, 1);
      }
    }

    function updateVortexes(dt) {
      for (let i = vortexes.length - 1; i >= 0; i -= 1) {
        const v = vortexes[i];
        v.life -= dt;
        v.spin += dt * 5.2;
        const pullR = v.radius * 1.55;
        for (const enemy of enemies) {
          if (enemy.dead || enemy.isBoss) continue;
          const dx = v.x - enemy.x;
          const dy = v.y - enemy.y;
          const d = Math.max(1, Math.hypot(dx, dy));
          if (d > pullR) continue;
          const pull = (1 - d / pullR) * 290 * dt;
          enemy.x += (dx / d) * pull;
          enemy.y += (dy / d) * pull;
        }
        v.tick -= dt;
        if (v.tick <= 0) {
          v.tick = 0.3 / (1 + (attackSpeedMult() - 1) * 0.55);
          areaDamage(v.x, v.y, v.radius, v.damage * 0.42, { color: v.color, slow: 0.6, noCrit: true });
        }
        if (v.life <= 0) {
          areaDamage(v.x, v.y, v.radius * 1.25, v.damage * 1.35, { color: v.color, critChance: 0.22, knockback: 140 });
          addRing(v.x, v.y, 16, v.radius * 1.3, 0.52, v.color, 5);
          burst(v.x, v.y, v.color, 16, 230, 3.8);
          vortexes.splice(i, 1);
        }
      }
    }

    function updateLotuses(dt) {
      for (let i = lotuses.length - 1; i >= 0; i -= 1) {
        const l = lotuses[i];
        l.life -= dt;
        l.rot += dt * 1.6;
        l.x = lerp(l.x, player.x, Math.min(1, dt * 8));
        l.y = lerp(l.y, player.y, Math.min(1, dt * 8));
        if (l.life <= 0) lotuses.splice(i, 1);
      }
    }

    function updateWeapons(dt) {
      for (const weapon of weapons.values()) {
        if (!WEAPON_DEFS[weapon.id]) continue;
        if (weapon.id === "orbit") {
          fireOrbit(dt, weapon);
          continue;
        }
        if (weapon.id === "drone") {
          updateDrones(weapon, dt);
          continue;
        }
        weapon.cooldown = Math.max(0, (weapon.cooldown || 0) - dt);
        if (weapon.cooldown > 0) continue;
        if (weapon.id === "missile") fireMissiles(weapon);
        else if (weapon.id === "chain") fireChain(weapon);
        else if (weapon.id === "bamboo") fireBamboo(weapon);
        else if (weapon.id === "fireball") fireFireball(weapon);
        else if (weapon.id === "frost") fireFrost(weapon);
        else if (weapon.id === "boomerang") fireBoomerang(weapon);
        else if (weapon.id === "sword") fireSword(weapon);
        else if (weapon.id === "tornado") fireTornado(weapon);
        else if (weapon.id === "meteor") fireMeteor(weapon);
        else if (weapon.id === "sawblade") fireSawblade(weapon);
        else if (weapon.id === "vortex") fireVortex(weapon);
        else if (weapon.id === "lotus") fireLotus(weapon);
        const table = WEAPON_COOLDOWNS[weapon.id];
        const baseCd = table ? table[clamp(weapon.level, 1, WEAPON_EVOLUTION_LEVEL) - 1] : 1.2;
        weapon.cooldown = Math.max(0.14, baseCd / attackSpeedMult());
      }
    }

    function areaDamage(x, y, radius, damage, options) {
      const opts = options || {};
      if (!opts.skipShotClear) {
        clearEnemyShotsInCircle(x, y, radius + 6, opts.color || "#a8fff0");
      }
      const r2 = radius * radius;
      for (const enemy of enemies) {
        if (enemy.dead) continue;
        if (distanceSq(x, y, enemy.x, enemy.y) > r2) continue;
        if (damage > 0) hurtEnemy(enemy, damage, opts);
        if (enemy.dead) continue;
        if (opts.knockback) {
          const dx = enemy.x - x;
          const dy = enemy.y - y;
          const d = Math.max(1, Math.hypot(dx, dy));
          enemy.kx += (dx / d) * opts.knockback;
          enemy.ky += (dy / d) * opts.knockback;
        }
        if (opts.slow) {
          enemy.slowUntil = Math.max(enemy.slowUntil || 0, elapsed + opts.slow);
        }
        if (opts.freeze) {
          enemy.frozenUntil = Math.max(enemy.frozenUntil || 0, elapsed + opts.freeze);
          addShardBurst(enemy.x, enemy.y, "#bdf4ff", 5);
        }
      }
    }

    function explodeMissile(x, y, radius, damage, evolved) {
      areaDamage(x, y, radius, damage, { color: "#ffd47e", knockback: 78, critChance: 0.12 });
      addRing(x, y, 8, radius, 0.48, evolved ? "#ffe98d" : "#ffc879", evolved ? 4 : 3);
      burst(x, y, evolved ? "#fff2a5" : "#ffb65e", evolved ? 20 : 11, 220, 4);
      addShake(evolved ? 4 : 2.5);
      tone(180, 0.16, "sawtooth", 0.06, 60);
    }

    function updateMissiles(dt) {
      for (let i = missiles.length - 1; i >= 0; i -= 1) {
        const missile = missiles[i];
        missile.life -= dt;
        if (missile.life <= 0) {
          explodeMissile(missile.x, missile.y, missile.blast || 48, missile.damage * 0.7, missile.evolved);
          missiles.splice(i, 1);
          continue;
        }
        let target = missile.targetId ? findEnemyById(missile.targetId) : null;
        if (!target) {
          target = nearestEnemy(missile.x, missile.y, 620);
          missile.targetId = target ? target.id : null;
        }
        if (target) {
          const desired = Math.atan2(target.y - missile.y, target.x - missile.x);
          const delta = ((desired - missile.angle + Math.PI * 3) % TAU) - Math.PI;
          const maxTurn = missile.turn * dt;
          missile.angle += clamp(delta, -maxTurn, maxTurn);
        }
        missile.x += Math.cos(missile.angle) * missile.speed * dt;
        missile.y += Math.sin(missile.angle) * missile.speed * dt;
        missile.trail -= dt;
        if (missile.trail <= 0) {
          missile.trail = 0.03;
          addParticle(missile.x, missile.y, missile.evolved ? "#ffe87b" : "#ffc06a", 2.2, 0.3, 18, missile.angle + Math.PI, 0);
          if (missile.evolved) addStarBurst(missile.x, missile.y, "#fff0a0");
        }
        let hitTarget = null;
        for (const enemy of enemies) {
          if (enemy.dead) continue;
          const d = enemy.radius + missile.radius;
          if (distanceSq(missile.x, missile.y, enemy.x, enemy.y) < d * d) {
            hitTarget = enemy;
            break;
          }
        }
        if (hitTarget) {
          hurtEnemy(hitTarget, missile.damage, { color: "#ffd86f" });
          explodeMissile(hitTarget.x, hitTarget.y, missile.blast || 52, missile.damage * 0.55, missile.evolved);
          if (missile.pierce > 0) {
            missile.pierce -= 1;
            missile.targetId = null;
            missile.x += Math.cos(missile.angle) * 26;
            missile.y += Math.sin(missile.angle) * 26;
          } else {
            missiles.splice(i, 1);
          }
        } else if (missile.x < 0 || missile.x > ARENA.w || missile.y < 0 || missile.y > ARENA.h) {
          missiles.splice(i, 1);
        }
      }
    }

    function updateFireballs(dt) {
      for (let i = fireballs.length - 1; i >= 0; i -= 1) {
        const fireball = fireballs[i];
        fireball.age += dt;
        const progress = clamp(fireball.age / fireball.duration, 0, 1);
        fireball.x = lerp(fireball.sx, fireball.tx, progress);
        fireball.y = lerp(fireball.sy, fireball.ty, progress) - Math.sin(progress * Math.PI) * fireball.arc;
        fireball.trailTimer -= dt;
        if (fireball.trailTimer <= 0) {
          fireball.trailTimer = 0.028;
          addParticle(
            fireball.x + randomRange(-4, 4), fireball.y + randomRange(-5, 5),
            fireball.evolved ? "#ffcf5c" : "#ff9a49", randomRange(3, 5.6),
            randomRange(0.25, 0.5), randomRange(8, 30), Math.random() * TAU, -20,
          );
          addShardParticle(
            fireball.x, fireball.y, fireball.evolved ? "#fff0a0" : "#ffc06a",
            randomRange(1.5, 2.8), 0.35, randomRange(5, 24), Math.random() * TAU, -10, "star",
          );
        }
        if (progress < 1) continue;
        fireballs.splice(i, 1);
        areaDamage(fireball.tx, fireball.ty, fireball.radius * 0.74, fireball.damage, {
          color: "#ffb260", critChance: 0.12,
        });
        zones.push({
          x: fireball.tx, y: fireball.ty, radius: fireball.radius,
          life: 3.5, maxLife: 3.5, tick: 0.3,
          damage: fireball.damage * (fireball.evolved ? 0.36 : 0.27),
          color: "#ff934f", follow: false, evolved: fireball.evolved,
        });
        addRing(fireball.tx, fireball.ty, 12, fireball.radius * 1.16, 0.62,
          fireball.evolved ? "#ffd36a" : "#ff9a51", fireball.evolved ? 6 : 4);
        burst(fireball.tx, fireball.ty, fireball.evolved ? "#ffe28a" : "#ffad5e",
          fireball.evolved ? 26 : 15, 280, 4.5);
        addStarBurst(fireball.tx, fireball.ty, "#ff9a44");
        if (fireball.evolved) {
          addRing(fireball.tx, fireball.ty, fireball.radius * 0.6, fireball.radius * 1.55, 0.8, "#ff7c3c", 4);
        }
        addShake(fireball.evolved ? 6 : 3.5);
        tone(115, 0.26, "sawtooth", 0.09, 48);
        trySynergy("fireball_tornado", fireball.tx, fireball.ty, fireball.damage);
        trySynergy("fireball_chain", fireball.tx, fireball.ty, fireball.damage);
      }
    }

    function updateLasers(dt) {
      for (let i = lasers.length - 1; i >= 0; i -= 1) {
        const laser = lasers[i];
        laser.life -= dt;
        if (laser.life <= 0) {
          lasers.splice(i, 1);
          continue;
        }
        laser.trail.push({ x: laser.x, y: laser.y, life: 0.15 });
        if (laser.trail.length > 8) laser.trail.shift();
        for (const trail of laser.trail) trail.life -= dt;
        laser.x += laser.vx * dt;
        laser.y += laser.vy * dt;
        if (laser.x < -40 || laser.x > ARENA.w + 40 || laser.y < -40 || laser.y > ARENA.h + 40) {
          lasers.splice(i, 1);
          continue;
        }
        for (const enemy of enemies) {
          if (enemy.dead || laser.hit.has(enemy.id)) continue;
          const d = enemy.radius + laser.radius;
          if (distanceSq(laser.x, laser.y, enemy.x, enemy.y) > d * d) continue;
          laser.hit.add(enemy.id);
          hurtEnemy(enemy, laser.damage, { color: "#d7ffb0" });
          burst(laser.x, laser.y, "#ccffae", 5, 130, 2.8);
        }
      }
    }

    function updateBoomerangs(dt) {
      for (let i = boomerangs.length - 1; i >= 0; i -= 1) {
        const boomerang = boomerangs[i];
        boomerang.life -= dt;
        if (boomerang.life <= 0) {
          boomerangs.splice(i, 1);
          continue;
        }
        if (boomerang.phase === "out") {
          const move = boomerang.speed * dt;
          boomerang.x += Math.cos(boomerang.angle) * move;
          boomerang.y += Math.sin(boomerang.angle) * move;
          boomerang.traveled += move;
          if (boomerang.traveled >= boomerang.range) {
            boomerang.phase = "back";
            boomerang.hit.clear();
          }
        } else {
          const desired = Math.atan2(player.y - boomerang.y, player.x - boomerang.x);
          const delta = ((desired - boomerang.angle + Math.PI * 3) % TAU) - Math.PI;
          boomerang.angle += clamp(delta, -5.8 * dt, 5.8 * dt);
          boomerang.x += Math.cos(boomerang.angle) * boomerang.speed * 1.16 * dt;
          boomerang.y += Math.sin(boomerang.angle) * boomerang.speed * 1.16 * dt;
          if (distanceSq(boomerang.x, boomerang.y, player.x, player.y) < 42 * 42) {
            boomerangs.splice(i, 1);
            continue;
          }
        }
        boomerang.rotation += dt * boomerang.spin * (boomerang.phase === "back" ? -1.35 : 1);
        if (boomerang.x < -80 || boomerang.x > ARENA.w + 80 || boomerang.y < -80 || boomerang.y > ARENA.h + 80) {
          boomerangs.splice(i, 1);
          continue;
        }
        for (const enemy of enemies) {
          if (enemy.dead || boomerang.hit.has(enemy.id)) continue;
          const d = enemy.radius + boomerang.radius;
          if (distanceSq(boomerang.x, boomerang.y, enemy.x, enemy.y) > d * d) continue;
          boomerang.hit.add(enemy.id);
          hurtEnemy(enemy, boomerang.damage, { color: "#ffd28a", critChance: 0.16 });
          addStarBurst(boomerang.x, boomerang.y, boomerang.evolved ? "#ffe08a" : "#ffb35c");
          if (boomerang.evolved) {
            areaDamage(boomerang.x, boomerang.y, 54, boomerang.damage * 0.28, { color: "#ffe08a" });
          }
          burst(boomerang.x, boomerang.y, "#ffb35c", 4, 100, 2.4);
        }
      }
    }

    function updateSlashes(dt) {
      for (let i = slashes.length - 1; i >= 0; i -= 1) {
        slashes[i].life -= dt;
        if (slashes[i].life <= 0) slashes.splice(i, 1);
      }
    }

    function updateIceNovas(dt) {
      for (let i = iceNovas.length - 1; i >= 0; i -= 1) {
        const nova = iceNovas[i];
        nova.life -= dt;
        const progress = 1 - Math.max(0, nova.life) / nova.maxLife;
        nova.radius = lerp(24, nova.endRadius, Math.min(1, progress * 1.08));
        if (nova.life <= 0) iceNovas.splice(i, 1);
      }
    }

    function updateBeams(dt) {
      for (let i = beams.length - 1; i >= 0; i -= 1) {
        beams[i].life -= dt;
        if (beams[i].life <= 0) beams.splice(i, 1);
      }
    }

    function updateDroneShots(dt) {
      for (let i = droneShots.length - 1; i >= 0; i -= 1) {
        const shot = droneShots[i];
        shot.life -= dt;
        if (shot.life <= 0) {
          droneShots.splice(i, 1);
          continue;
        }
        shot.trail.push({ x: shot.x, y: shot.y, life: 0.12 });
        if (shot.trail.length > 6) shot.trail.shift();
        for (const trail of shot.trail) trail.life -= dt;
        shot.x += shot.vx * dt;
        shot.y += shot.vy * dt;
        if (shot.x < -30 || shot.x > ARENA.w + 30 || shot.y < -30 || shot.y > ARENA.h + 30) {
          droneShots.splice(i, 1);
          continue;
        }
        let hit = null;
        for (const enemy of enemies) {
          if (enemy.dead || shot.hit.has(enemy.id)) continue;
          const d = enemy.radius + shot.radius + 2;
          if (distanceSq(shot.x, shot.y, enemy.x, enemy.y) < d * d) {
            hit = enemy;
            break;
          }
        }
        if (!hit) continue;
        shot.hit.add(hit.id);
        hurtEnemy(hit, shot.damage, { color: "#bff6ff", critChance: 0.14 });
        if (shot.explosive) {
          areaDamage(shot.x, shot.y, 46, shot.damage * 0.48, { color: "#ffd36e" });
          addRing(shot.x, shot.y, 6, 48, 0.3, "#ffd36e", 2);
        }
        burst(shot.x, shot.y, shot.color, 4, 90, 2.2);
        if (shot.pierce > 0) {
          shot.pierce -= 1;
        } else {
          droneShots.splice(i, 1);
        }
      }
    }

    function updateTornadoes(dt) {
      for (let i = tornadoes.length - 1; i >= 0; i -= 1) {
        const tornado = tornadoes[i];
        tornado.life -= dt;
        tornado.age += dt;
        tornado.spin += dt * (2.8 + (tornado.evolved ? 1.4 : 0));
        tornado.driftAngle += Math.sin(tornado.age * 1.15 + tornado.spin * 0.2) * 0.7 * dt;
        tornado.x += Math.cos(tornado.driftAngle) * tornado.speed * dt;
        tornado.y += Math.sin(tornado.driftAngle) * tornado.speed * dt;
        if (tornado.x < 90 || tornado.x > ARENA.w - 90) {
          tornado.driftAngle = Math.PI - tornado.driftAngle;
          tornado.x = clamp(tornado.x, 90, ARENA.w - 90);
        }
        if (tornado.y < 90 || tornado.y > ARENA.h - 90) {
          tornado.driftAngle = -tornado.driftAngle;
          tornado.y = clamp(tornado.y, 90, ARENA.h - 90);
        }
        const pullRadius = tornado.radius * 1.9;
        for (const enemy of enemies) {
          if (enemy.dead || enemy.isBoss) continue;
          const dx = tornado.x - enemy.x;
          const dy = tornado.y - enemy.y;
          const distance = Math.max(0.001, Math.hypot(dx, dy));
          if (distance > pullRadius) continue;
          const force = (1 - distance / pullRadius) * 250 * dt;
          enemy.x += (dx / distance) * force;
          enemy.y += (dy / distance) * force;
        }
        tornado.tick -= dt;
        if (tornado.tick <= 0) {
          tornado.tick = 0.28 / (1 + (attackSpeedMult() - 1) * 0.6);
          areaDamage(tornado.x, tornado.y, tornado.radius, tornado.damage, {
            color: tornado.evolved ? "#ffb07a" : "#9df5e9",
            slow: 0.45, noCrit: true,
          });
          trySynergy("fireball_tornado", tornado.x, tornado.y, tornado.damage);
          trySynergy("frost_tornado", tornado.x, tornado.y, tornado.damage);
          for (let p = 0; p < 5; p += 1) {
            const a = tornado.spin + (p / 5) * TAU;
            addParticle(
              tornado.x + Math.cos(a) * tornado.radius * 0.55,
              tornado.y + Math.sin(a) * tornado.radius * 0.35,
              tornado.evolved ? "#ffb06b" : "#a5f7ea",
              randomRange(1.5, 3.5), randomRange(0.2, 0.45),
              randomRange(30, 80), a + Math.PI / 2, -20,
            );
          }
          if (tornado.evolved && Math.random() < 0.3) {
            const target = nearestEnemy(tornado.x, tornado.y, tornado.radius * 1.4);
            if (target) {
              bolts.push({
                segments: [{ points: makeBoltPath(tornado.x, tornado.y - 340, target.x, target.y), node: target }],
                life: 0.2, maxLife: 0.2, color: "#ffe16f",
              });
              hurtEnemy(target, tornado.damage * 0.5, { color: "#ffe16f", noCrit: true });
            }
          }
        }
        if (tornado.life <= 0) tornadoes.splice(i, 1);
      }
    }

    function updatePulses(dt) {
      for (let i = pulses.length - 1; i >= 0; i -= 1) {
        pulses[i].life -= dt;
        if (pulses[i].life <= 0) pulses.splice(i, 1);
      }
    }

    function updateRings(dt) {
      for (let i = rings.length - 1; i >= 0; i -= 1) {
        const ring = rings[i];
        ring.life -= dt;
        const progress = 1 - Math.max(0, ring.life) / ring.maxLife;
        ring.radius = lerp(10, ring.endRadius, Math.min(1, progress * 1.1));
        if (ring.life <= 0) rings.splice(i, 1);
      }
    }

    function updateZones(dt) {
      for (let i = zones.length - 1; i >= 0; i -= 1) {
        const zone = zones[i];
        zone.life -= dt;
        if (zone.follow !== false) {
          zone.x = lerp(zone.x, player.x, Math.min(1, dt * 3));
          zone.y = lerp(zone.y, player.y, Math.min(1, dt * 3));
        }
        zone.tick -= dt;
        if (zone.tick <= 0) {
          zone.tick = 0.48 / (1 + (attackSpeedMult() - 1) * 0.6);
          areaDamage(zone.x, zone.y, zone.radius, zone.damage, {
            color: zone.frost ? "#bdf4ff" : "#ffbd70", noCrit: true,
          });
          for (let p = 0; p < 4; p += 1) {
            addParticle(
              zone.x + randomRange(-zone.radius, zone.radius) * 0.7,
              zone.y + randomRange(-zone.radius, zone.radius) * 0.7,
              zone.frost ? "#bdf4ff" : "#ffb45c", randomRange(2, 4), randomRange(0.4, 0.8),
              randomRange(5, 20), -Math.PI / 2, -12,
            );
          }
        }
        if (zone.life <= 0) zones.splice(i, 1);
      }
    }

    function updateBolts(dt) {
      for (let i = bolts.length - 1; i >= 0; i -= 1) {
        bolts[i].life -= dt;
        if (bolts[i].life <= 0) bolts.splice(i, 1);
      }
    }

    function timeSlowFactorNow() {
      return elapsed < timeSlowUntil ? timeSlowFactor : 1;
    }

    function blockEnemyShotAt(index, fxColor) {
      const shot = enemyShots[index];
      if (!shot || shot.dead || shot.friendly) return false;
      const sx = shot.x;
      const sy = shot.y;
      shot.dead = true;
      const col = fxColor || "#b8ffe8";
      burst(sx, sy, col, 7, 135, 2.4);
      addStarBurst(sx, sy, col);
      addRing(sx, sy, 3, 28, 0.22, col, 2);
      if (elapsed - lastBlockSound >= 0.09) {
        lastBlockSound = elapsed;
        playShield();
      }
      if (elapsed - lastBlockFloater >= 0.36) {
        lastBlockFloater = elapsed;
        addFloater(sx, sy - 14, "✨抵挡", col, 11, false);
      }
      const parry = passives.get("parry");
      if (parry && parry.cooldown <= 0) {
        const level = clamp(parry.level, 1, EVOLUTION_LEVEL);
        parry.cooldown = DEFENSE_STATS.parry.cd[level - 1];
        parry.flash = 0.32;
        const blastR = level >= EVOLUTION_LEVEL ? 88 : 54 + level * 6;
        const blastDmg = level >= EVOLUTION_LEVEL ? 34 + level * 6 : 16 + level * 4;
        areaDamage(sx, sy, blastR, blastDmg, { color: "#ffe6a8", critChance: 0.2, skipShotClear: true });
        addRing(sx, sy, 6, blastR, 0.34, "#ffe6a8", 3);
        if (level >= EVOLUTION_LEVEL) addGoldConfetti(sx, sy);
      }
      return true;
    }

    function compactEnemyShots() {
      let write = 0;
      for (let i = 0; i < enemyShots.length; i += 1) {
        const s = enemyShots[i];
        if (s && !s.dead) {
          enemyShots[write] = s;
          write += 1;
        }
      }
      enemyShots.length = write;
    }

    function clearEnemyShotsInCircle(cx, cy, radius, fxColor) {
      let cleared = 0;
      for (let i = enemyShots.length - 1; i >= 0; i -= 1) {
        const shot = enemyShots[i];
        if (shot.friendly) continue;
        const r = radius + shot.radius;
        if (distanceSq(cx, cy, shot.x, shot.y) <= r * r) {
          blockEnemyShotAt(i, fxColor);
          cleared += 1;
        }
      }
      return cleared;
    }

    function clearEnemyShotsInCone(cx, cy, angle, radius, arc, fxColor) {
      const half = arc / 2;
      let cleared = 0;
      for (let i = enemyShots.length - 1; i >= 0; i -= 1) {
        const shot = enemyShots[i];
        if (shot.friendly) continue;
        const dx = shot.x - cx;
        const dy = shot.y - cy;
        const d = Math.hypot(dx, dy);
        if (d > radius + shot.radius) continue;
        const delta = Math.abs(((Math.atan2(dy, dx) - angle + Math.PI * 3) % TAU) - Math.PI);
        if (delta <= half + 0.16) {
          blockEnemyShotAt(i, fxColor);
          cleared += 1;
        }
      }
      return cleared;
    }

    function pointToSegDistSq(px, py, x1, y1, x2, y2) {
      const dx = x2 - x1;
      const dy = y2 - y1;
      const len2 = dx * dx + dy * dy;
      if (len2 <= 1e-6) return distanceSq(px, py, x1, y1);
      const t = clamp(((px - x1) * dx + (py - y1) * dy) / len2, 0, 1);
      return distanceSq(px, py, x1 + t * dx, y1 + t * dy);
    }

    function tryOrbitParry(positions) {
      if (!positions || !positions.length) return;
      for (let s = enemyShots.length - 1; s >= 0; s -= 1) {
        const shot = enemyShots[s];
        if (shot.friendly) continue;
        for (const orb of positions) {
          const d = orb.radius + shot.radius + 8;
          if (distanceSq(orb.x, orb.y, shot.x, shot.y) <= d * d) {
            blockEnemyShotAt(s, "#ffd47a");
            break;
          }
        }
      }
    }

    function interceptEnemyShotsBySkills() {
      if (!enemyShots.length) return;
      const orbitWeapon = weapons.get("orbit");
      const orbitPositions = orbitWeapon && orbitWeapon.positions ? orbitWeapon.positions : null;
      const droneWeapon = weapons.get("drone");
      const drones = droneWeapon && droneWeapon.drones ? droneWeapon.drones : null;

      for (let s = enemyShots.length - 1; s >= 0; s -= 1) {
        const shot = enemyShots[s];
        if (!shot || shot.friendly) continue;
        const sx = shot.x;
        const sy = shot.y;
        const sr = shot.radius;
        let blockedColor = null;

        if (orbitPositions) {
          for (let i = 0; i < orbitPositions.length; i += 1) {
            const orb = orbitPositions[i];
            const d = orb.radius + sr + 8;
            if (distanceSq(orb.x, orb.y, sx, sy) <= d * d) { blockedColor = "#ffd47a"; break; }
          }
        }
        if (!blockedColor && missiles.length) {
          for (let i = 0; i < missiles.length; i += 1) {
            const m = missiles[i];
            const d = (m.radius || 8) + sr + 8;
            if (distanceSq(m.x, m.y, sx, sy) <= d * d) { blockedColor = "#ffd86f"; break; }
          }
        }
        if (!blockedColor && fireballs.length) {
          for (let i = 0; i < fireballs.length; i += 1) {
            const fb = fireballs[i];
            const d = 18 + sr;
            if (distanceSq(fb.x, fb.y, sx, sy) <= d * d) { blockedColor = "#ffb260"; break; }
          }
        }
        if (!blockedColor && lasers.length) {
          for (let i = 0; i < lasers.length; i += 1) {
            const l = lasers[i];
            const d = (l.radius || 8) + sr + 10;
            if (distanceSq(l.x, l.y, sx, sy) <= d * d) { blockedColor = "#d7ffb0"; break; }
          }
        }
        if (!blockedColor && beams.length) {
          for (let i = 0; i < beams.length; i += 1) {
            const b = beams[i];
            const dx = Math.cos(b.angle);
            const dy = Math.sin(b.angle);
            const rx = sx - b.x;
            const ry = sy - b.y;
            const proj = rx * dx + ry * dy;
            if (proj >= -24 && proj <= b.length) {
              const perp = Math.abs(rx * dy - ry * dx);
              if (perp <= (b.width || 54) * 0.72 + sr + 8) { blockedColor = "#ffabf1"; break; }
            }
          }
        }
        if (!blockedColor && boomerangs.length) {
          for (let i = 0; i < boomerangs.length; i += 1) {
            const bm = boomerangs[i];
            const d = (bm.radius || 14) + sr + 8;
            if (distanceSq(bm.x, bm.y, sx, sy) <= d * d) { blockedColor = "#ffd28a"; break; }
          }
        }
        if (!blockedColor && slashes.length) {
          for (let i = 0; i < slashes.length; i += 1) {
            const sl = slashes[i];
            const dx = sx - sl.x;
            const dy = sy - sl.y;
            if (Math.hypot(dx, dy) <= sl.radius + sr + 8) {
              const delta = Math.abs(((Math.atan2(dy, dx) - sl.angle + Math.PI * 3) % TAU) - Math.PI);
              if (delta <= sl.arc / 2 + 0.2) { blockedColor = "#fff0b0"; break; }
            }
          }
        }
        if (!blockedColor && iceNovas.length) {
          for (let i = 0; i < iceNovas.length; i += 1) {
            const n = iceNovas[i];
            const d = n.radius + sr + 6;
            if (distanceSq(n.x, n.y, sx, sy) <= d * d) { blockedColor = "#bdf4ff"; break; }
          }
        }
        if (!blockedColor && tornadoes.length) {
          for (let i = 0; i < tornadoes.length; i += 1) {
            const t = tornadoes[i];
            const d = t.radius + sr + 8;
            if (distanceSq(t.x, t.y, sx, sy) <= d * d) { blockedColor = "#9df5e9"; break; }
          }
        }
        if (!blockedColor && droneShots.length) {
          for (let i = 0; i < droneShots.length; i += 1) {
            const ds = droneShots[i];
            const d = (ds.radius || 5) + sr + 8;
            if (distanceSq(ds.x, ds.y, sx, sy) <= d * d) { blockedColor = "#bff6ff"; break; }
          }
        }
        if (!blockedColor && drones) {
          for (let i = 0; i < drones.length; i += 1) {
            const dr = drones[i];
            const d = 18 + sr;
            if (distanceSq(dr.x, dr.y, sx, sy) <= d * d) { blockedColor = "#bff6ff"; break; }
          }
        }
        if (!blockedColor && zones.length) {
          for (let i = 0; i < zones.length; i += 1) {
            const z = zones[i];
            const d = z.radius + sr;
            if (distanceSq(z.x, z.y, sx, sy) <= d * d) { blockedColor = z.color || "#ffb45c"; break; }
          }
        }
        if (!blockedColor && pulses.length) {
          for (let i = 0; i < pulses.length; i += 1) {
            const pu = pulses[i];
            const d = pu.radius + sr + 6;
            if (distanceSq(pu.x, pu.y, sx, sy) <= d * d) { blockedColor = "#9ffff0"; break; }
          }
        }
        if (!blockedColor && sawblades.length) {
          for (let i = 0; i < sawblades.length; i += 1) {
            const sb = sawblades[i];
            const d = sb.radius + sr + 8;
            if (distanceSq(sb.x, sb.y, sx, sy) <= d * d) { blockedColor = sb.color || "#ffd27d"; break; }
          }
        }
        if (!blockedColor && vortexes.length) {
          for (let i = 0; i < vortexes.length; i += 1) {
            const vx = vortexes[i];
            const d = vx.radius + sr + 4;
            if (distanceSq(vx.x, vx.y, sx, sy) <= d * d) { blockedColor = vx.color || "#c792ff"; break; }
          }
        }
        if (!blockedColor && lotuses.length) {
          for (let i = 0; i < lotuses.length; i += 1) {
            const lt = lotuses[i];
            const d = lt.radius + sr + 4;
            if (distanceSq(lt.x, lt.y, sx, sy) <= d * d) { blockedColor = lt.color || "#ff9ed0"; break; }
          }
        }
        if (!blockedColor && bolts.length) {
          const hitR2 = (22 + sr) * (22 + sr);
          outerBolt:
          for (let i = 0; i < bolts.length; i += 1) {
            const segs = bolts[i].segments || [];
            for (let j = 0; j < segs.length; j += 1) {
              const pts = segs[j].points || [];
              for (let k = 0; k < pts.length - 1; k += 1) {
                if (pointToSegDistSq(sx, sy, pts[k].x, pts[k].y, pts[k + 1].x, pts[k + 1].y) <= hitR2) {
                  blockedColor = "#a6efff";
                  break outerBolt;
                }
              }
            }
          }
        }

        if (blockedColor) {
          blockEnemyShotAt(s, blockedColor);
        }
      }
    }

    function consumeShield(shot) {
      const shield = passives.get("shield");
      if (!shield || shield.charges <= 0) return false;
      const level = clamp(shield.level, 1, EVOLUTION_LEVEL);
      const stats = DEFENSE_STATS.shield;
      const evolved = level >= EVOLUTION_LEVEL;
      shield.maxCharges = stats.charges[level - 1];
      shield.charges = Math.max(0, shield.charges - 1);
      if (shield.charges <= 0) shield.cooldown = stats.cd[level - 1];
      shield.flash = 0.42;
      addRing(player.x, player.y, 24, 100, 0.42, evolved ? "#ffe5a0" : "#a8fff0", 4);
      burst(player.x, player.y, evolved ? "#ffe5a0" : "#a8fff0", 12, 170, 3.2);
      addFloater(player.x, player.y - 52, evolved ? "💎 棱镜反射!" : "🛡️ 护盾格挡!", "#d8fff7", 14, evolved);
      playShield();
      addShake(3);
      if (shot && evolved) {
        shot.friendly = true;
        shot.reflected = true;
        shot.vx *= -1.34;
        shot.vy *= -1.34;
        shot.damage = Math.max(28, shot.damage * 2.7);
        shot.color = "#9ffff0";
        shot.tier = "reflected";
        shot.life = 3.2;
        shot.hit = new Set();
        addStarBurst(shot.x, shot.y, "#ffe8a0");
      }
      return true;
    }

    function triggerPulse(gear) {
      const level = clamp(gear.level, 1, EVOLUTION_LEVEL);
      const stats = DEFENSE_STATS.pulse;
      const cd = stats.cd[level - 1];
      const radius = stats.radius[level - 1];
      const evolved = level >= EVOLUTION_LEVEL;
      gear.cooldown = cd;
      gear.flash = 0.4;
      let cleared = 0;
      for (let i = enemyShots.length - 1; i >= 0; i -= 1) {
        const shot = enemyShots[i];
        if (shot.friendly) continue;
        if (distanceSq(shot.x, shot.y, player.x, player.y) > radius * radius) continue;
        burst(shot.x, shot.y, "#a8ffff", 5, 90, 2.2);
        enemyShots.splice(i, 1);
        cleared += 1;
      }
      areaDamage(player.x, player.y, radius, evolved ? stats.damage[level - 1] : 0, {
        color: "#9ffff0", knockback: 210, freeze: evolved ? 0.85 : 0, noCrit: true,
      });
      pulses.push({
        x: player.x, y: player.y, radius: 20, endRadius: radius,
        life: 0.65, maxLife: 0.65, evolved, color: evolved ? "#c8ffff" : "#8ff8ff",
      });
      addRing(player.x, player.y, 20, radius, 0.65, evolved ? "#d8ffff" : "#8ff8ff", evolved ? 6 : 4);
      playPulse();
      addShake(evolved ? 6 : 3.5);
      if (cleared > 0) {
        addFloater(player.x, player.y - 54, `🌀 清弹 ×${cleared}`, "#b9ffff", 14, true);
      }
    }

    function triggerTimeSlow(gear) {
      const level = clamp(gear.level, 1, EVOLUTION_LEVEL);
      const stats = DEFENSE_STATS.watch;
      const duration = stats.duration[level - 1];
      const slow = stats.slow[level - 1];
      gear.cooldown = stats.cd[level - 1];
      gear.flash = 0.45;
      timeSlowUntil = elapsed + duration;
      timeSlowFactor = 1 - slow;
      timeSlowEvolved = level >= EVOLUTION_LEVEL;
      timeSlowPulse = 1;
      addRing(player.x, player.y, 20, 230, 0.72, "#c9a7ff", 4);
      burst(player.x, player.y, "#c9a7ff", 14, 160, 3);
      addFloater(player.x, player.y - 56, `⏳ 子弹时间 ${Math.round(slow * 100)}%`, "#dcc8ff", 15, true);
      playTimeWarp();
      addShake(3);
      if (timeSlowEvolved && !gear.announced) {
        gear.announced = true;
        showBanner("🌌 永恒时停沙漏", "减速 78% · 范围内敌弹缓慢消散", 1900);
      }
    }

    function updateDefense(dt) {
      const shield = passives.get("shield");
      if (shield) {
        const level = clamp(shield.level, 1, EVOLUTION_LEVEL);
        const stats = DEFENSE_STATS.shield;
        shield.maxCharges = stats.charges[level - 1];
        if (shield.charges === undefined) shield.charges = shield.maxCharges;
        if (shield.cooldown > 0) {
          shield.cooldown = Math.max(0, shield.cooldown - dt);
          if (shield.cooldown <= 0) {
            shield.charges = shield.maxCharges;
            shield.flash = 0.25;
          }
        }
        shield.flash = Math.max(0, (shield.flash || 0) - dt);
      }
      const pulse = passives.get("pulse");
      if (pulse) {
        pulse.flash = Math.max(0, (pulse.flash || 0) - dt);
        pulse.cooldown = Math.max(0, (pulse.cooldown || 0) - dt);
        if (pulse.cooldown <= 0) triggerPulse(pulse);
      }
      const parry = passives.get("parry");
      if (parry) {
        parry.flash = Math.max(0, (parry.flash || 0) - dt);
        parry.cooldown = Math.max(0, (parry.cooldown || 0) - dt);
      }
      const watch = passives.get("watch");
      if (watch) {
        watch.flash = Math.max(0, (watch.flash || 0) - dt);
        watch.cooldown = Math.max(0, (watch.cooldown || 0) - dt);
        if (watch.cooldown <= 0) triggerTimeSlow(watch);
      }
      if (elapsed >= timeSlowUntil) {
        timeSlowUntil = 0;
        timeSlowFactor = 1;
        timeSlowEvolved = false;
      }
      timeSlowPulse = Math.max(0, timeSlowPulse - dt * 1.6);
    }

    function updateEnemyShots(dt) {
      interceptEnemyShotsBySkills();
      const slow = timeSlowFactorNow();
      const snapshotLen = enemyShots.length;
      for (let i = snapshotLen - 1; i >= 0; i -= 1) {
        const shot = enemyShots[i];
        if (!shot || shot.dead) continue;
        shot.life -= dt;
        shot.spin = (shot.spin || 0) + dt * 4.2;
        if (shot.friendly) {
          shot.x += shot.vx * dt;
          shot.y += shot.vy * dt;
          if (shot.life <= 0 || shot.x < -40 || shot.x > ARENA.w + 40 || shot.y < -40 || shot.y > ARENA.h + 40) {
            shot.dead = true;
            continue;
          }
          let hit = null;
          for (const enemy of enemies) {
            if (enemy.dead) continue;
            const d = enemy.radius + shot.radius + 4;
            if (distanceSq(shot.x, shot.y, enemy.x, enemy.y) < d * d) {
              hit = enemy;
              break;
            }
          }
          if (hit) {
            shot.dead = true;
            hurtEnemy(hit, shot.damage, { color: "#ffe8a0", noCrit: true });
            areaDamage(shot.x, shot.y, 54, shot.damage * 0.36, { color: "#ffe8a0", noCrit: true });
            burst(shot.x, shot.y, "#9ffff0", 10, 180, 3);
            addRing(shot.x, shot.y, 5, 58, 0.32, "#b9fff0", 3);
          }
          continue;
        }
        const shotDt = dt * slow;
        shot.x += shot.vx * shotDt;
        shot.y += shot.vy * shotDt;
        if (timeSlowEvolved && distanceSq(shot.x, shot.y, player.x, player.y) < 460 * 460) {
          shot.dissolve = (shot.dissolve || 0) + dt;
          shot.life -= dt * 1.45;
          if (Math.random() < 0.2) {
            addParticle(shot.x, shot.y, "#c9a7ff", 2, 0.3, 12, randomRange(0, TAU), -8);
          }
        }
        if (shot.life <= 0 || shot.x < -40 || shot.x > ARENA.w + 40 || shot.y < -40 || shot.y > ARENA.h + 40) {
          shot.dead = true;
          continue;
        }
        const hitRadius = player.radius + shot.radius + 2;
        if (distanceSq(shot.x, shot.y, player.x, player.y) < hitRadius * hitRadius) {
          if (player.invuln > 0) {
            shot.dead = true;
            continue;
          }
          if (consumeShield(shot)) {
            if (!shot.friendly) shot.dead = true;
            continue;
          }
          damagePlayer(shot.damage, shot.x, shot.y);
          shot.dead = true;
        }
      }
      compactEnemyShots();
    }

    function damagePlayer(amount, sourceX, sourceY) {
      if (state !== "playing" || player.invuln > 0) return;
      if (consumeShield(null)) {
        player.invuln = 0.46;
        return;
      }
      player.hp -= Math.max(1, Math.round(amount));
      player.invuln = 1.15;
      player.hurtFlash = 0.34;
      addShake(2.2, true);
      flashScreen(true);
      addFloater(player.x, player.y - 42, `-${Math.max(1, Math.round(amount))}`, "#ff867b", 17, false);
      burst(player.x, player.y, "#ff705f", 10, 150, 3);
      playThunder();
      if (sourceX !== undefined && sourceY !== undefined) {
        const dx = player.x - sourceX;
        const dy = player.y - sourceY;
        const d = Math.max(1, Math.hypot(dx, dy));
        player.x += (dx / d) * 16;
        player.y += (dy / d) * 16;
      }
      if (player.hp <= 0) {
        player.hp = 0;
        endRun();
      }
    }

    function updateEnemies(dt) {
      const playerR = player.radius;
      const slow = timeSlowFactorNow();
      for (const enemy of enemies) {
        if (enemy.dead) continue;
        enemy.flash = Math.max(0, enemy.flash - dt);
        const frozen = (enemy.frozenUntil || 0) > elapsed;
        const dx = player.x - enemy.x;
        const dy = player.y - enemy.y;
        const distance = Math.max(0.001, Math.hypot(dx, dy));
        const nx = dx / distance;
        const ny = dy / distance;
        const aiDt = dt * (frozen ? 0 : slow);
        let moveSpeed = enemy.speed;
        if (frozen) moveSpeed = 0;
        else if ((enemy.slowUntil || 0) > elapsed) moveSpeed *= 0.48;
        if (enemy.type === "hopper" && !frozen) {
          enemy.chargeTimer = (enemy.chargeTimer || 1.2) - aiDt;
          if (enemy.chargeTimer <= 0) {
            enemy.chargeTimer = randomRange(1.4, 2.2);
            enemy.kx += nx * 240;
            enemy.ky += ny * 240;
            addRing(enemy.x, enemy.y, 4, 26, 0.25, "#5eead4", 2);
          }
        } else if (enemy.type === "spark_bug" && !frozen) {
          const perpX = -ny;
          const perpY = nx;
          const zig = Math.sin(elapsed * 8.5 + enemy.seed) * 0.85;
          enemy.x += perpX * moveSpeed * zig * aiDt;
          enemy.y += perpY * moveSpeed * zig * aiDt;
        } else if (enemy.type === "phantom_fox" && !frozen) {
          enemy.chargeTimer = (enemy.chargeTimer || 2.6) - aiDt;
          if (enemy.chargeTimer <= 0 && distance < 520) {
            enemy.chargeTimer = randomRange(2.8, 4.0);
            addRing(enemy.x, enemy.y, 8, 38, 0.32, "#e879f9", 2);
            enemy.x = clamp(enemy.x + nx * 130 + randomRange(-40, 40), 72, ARENA.w - 72);
            enemy.y = clamp(enemy.y + ny * 130 + randomRange(-40, 40), 72, ARENA.h - 72);
            const aim = Math.atan2(player.y - enemy.y, player.x - enemy.x);
            spawnEnemyShot(enemy.x, enemy.y, aim - 0.16, 225, enemy.damage, "#e879f9", 7, { tier: "orb" });
            spawnEnemyShot(enemy.x, enemy.y, aim + 0.16, 225, enemy.damage, "#e879f9", 7, { tier: "orb" });
          }
        } else if (enemy.type === "warden_golem" && !frozen) {
          enemy.shootTimer = (enemy.shootTimer || 2.8) - aiDt;
          if (enemy.shootTimer <= 0 && distance < 640) {
            enemy.shootTimer = 3.2 / currentDiff().shotRate;
            const base = Math.atan2(dy, dx);
            for (let k = 0; k < 6; k += 1) {
              spawnEnemyShot(enemy.x, enemy.y, base + (k / 6) * TAU, 185, enemy.damage, "#fb923c", 8, { tier: "orb" });
            }
            addRing(enemy.x, enemy.y, 12, 86, 0.45, "#fb923c", 3);
          }
        }
        if (enemy.type === "boar" && !frozen) {
          if (enemy.chargeState === "windup") {
            enemy.chargeTimer -= aiDt;
            moveSpeed = 0;
            if (enemy.chargeTimer <= 0) {
              enemy.chargeState = "charge";
              enemy.chargeTimer = 0.62;
              enemy.chargeX = nx;
              enemy.chargeY = ny;
              addRing(enemy.x, enemy.y, 10, 65, 0.42, "#ffb087", 3);
              tone(150, 0.15, "sawtooth", 0.045, 300);
            }
          } else if (enemy.chargeState === "charge") {
            enemy.chargeTimer -= aiDt;
            enemy.x += enemy.chargeX * enemy.speed * 3.25 * aiDt;
            enemy.y += enemy.chargeY * enemy.speed * 3.25 * aiDt;
            if (enemy.chargeTimer <= 0) {
              enemy.chargeState = "walk";
              enemy.chargeTimer = randomRange(1.8, 3.4);
            }
            if (player.invuln <= 0 && distanceSq(enemy.x, enemy.y, player.x, player.y) < (enemy.radius + playerR) ** 2) {
              damagePlayer(enemy.damage + 2, enemy.x, enemy.y);
            }
            continue;
          } else {
            enemy.chargeTimer -= aiDt;
            if (enemy.chargeTimer <= 0 && distance < 510) {
              enemy.chargeState = "windup";
              enemy.chargeTimer = 0.48;
              addFloater(enemy.x, enemy.y - 32, "冲锋!", "#ffb487", 12, false);
            }
          }
        }
        if ((enemy.type === "imp" || enemy.mage) && !frozen) {
          enemy.shootTimer -= aiDt;
          if (enemy.shootTimer <= 0 && distance < 660) {
            const base = Math.atan2(dy, dx);
            if (enemy.mage) {
              enemy.shootTimer = randomRange(2.7, 3.8);
              for (let s = -1; s <= 1; s += 1) {
                spawnEnemyShot(enemy.x, enemy.y, base + s * 0.17, 205, 11 + bossIndex * 1.5, "#62d8ff", 7, { tier: "cyan" });
              }
            } else {
              enemy.shootTimer = randomRange(2.4, 3.8);
              spawnEnemyShot(enemy.x, enemy.y, base, 205, 9 + bossIndex * 2, "#c79cff", 6, { tier: "purple" });
            }
            tone(520, 0.1, "sawtooth", 0.025, 280);
          }
        }
        if (enemy.isBoss && !frozen) {
          enemy.attackTimer -= aiDt;
          if (enemy.attackTimer <= 0) {
            enemy.attackTimer = Math.max(2.05, 3.7 - bossIndex * 0.14);
            const count = 14 + bossIndex * 2;
            const base = Math.atan2(dy, dx);
            for (let i = 0; i < count; i += 1) {
              const color = i % 3 === 0 ? "#ffb45e" : (i % 3 === 1 ? "#ff7b8f" : "#a98bff");
              spawnEnemyShot(
                enemy.x, enemy.y, base + (i / count) * TAU + Math.random() * 0.06,
                150 + bossIndex * 7, 12 + bossIndex * 2, color, 7, { tier: "boss" },
              );
            }
            addRing(enemy.x, enemy.y, 40, 280, 0.6, "#ff8b7a", 4);
            tone(92, 0.35, "sawtooth", 0.09, 55);
            addShake(7);
          }
          enemy.shootTimer -= aiDt;
          if (enemy.shootTimer <= 0) {
            enemy.shootTimer = 2.4;
            const base = Math.atan2(dy, dx);
            for (let i = -1; i <= 1; i += 1) {
              spawnEnemyShot(enemy.x, enemy.y, base + i * 0.12, 250, 15 + bossIndex * 2, "#8ce7ff", 9, { tier: "cyan" });
            }
          }
        }
        if ((enemy.type !== "boar" || enemy.chargeState !== "charge") && !frozen) {
          enemy.x += nx * moveSpeed * aiDt + (enemy.kx || 0) * dt;
          enemy.y += ny * moveSpeed * aiDt + (enemy.ky || 0) * dt;
        }
        enemy.kx *= Math.pow(0.02, dt);
        enemy.ky *= Math.pow(0.02, dt);
        enemy.x = clamp(enemy.x, enemy.radius + 22, ARENA.w - enemy.radius - 22);
        enemy.y = clamp(enemy.y, enemy.radius + 22, ARENA.h - enemy.radius - 22);
        const touchDistance = enemy.radius + playerR;
        if (!frozen && player.invuln <= 0
          && distanceSq(enemy.x, enemy.y, player.x, player.y) < touchDistance * touchDistance) {
          damagePlayer(enemy.damage, enemy.x, enemy.y);
        }
      }

      for (let i = 0; i < enemies.length; i += 1) {
        const a = enemies[i];
        if (a.dead) continue;
        for (let j = i + 1; j < enemies.length; j += 1) {
          const b = enemies[j];
          if (b.dead) continue;
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const minDistance = (a.radius + b.radius) * 0.7;
          const d2 = dx * dx + dy * dy;
          if (d2 <= 0.001 || d2 >= minDistance * minDistance) continue;
          const d = Math.sqrt(d2);
          const push = (minDistance - d) * 0.16;
          const px = (dx / d) * push;
          const py = (dy / d) * push;
          const aWeight = a.isBoss ? 0.1 : (b.isBoss ? 1 : 0.5);
          const bWeight = b.isBoss ? 0.1 : (a.isBoss ? 1 : 0.5);
          a.x -= px * aWeight;
          a.y -= py * aWeight;
          b.x += px * bWeight;
          b.y += py * bWeight;
        }
      }

      for (let i = enemies.length - 1; i >= 0; i -= 1) {
        const enemy = enemies[i];
        if (enemy.dead) {
          enemies.splice(i, 1);
        } else if (!enemy.isBoss && distanceSq(enemy.x, enemy.y, player.x, player.y) > 3300 * 3300) {
          enemies.splice(i, 1);
        }
      }
    }

    function updateEffects(dt) {
      for (let i = particles.length - 1; i >= 0; i -= 1) {
        const p = particles[i];
        p.life -= dt;
        if (p.life <= 0) {
          particles.splice(i, 1);
          continue;
        }
        p.vy += (p.gravity || 0) * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= Math.pow(0.7, dt);
        if (p.shape) p.rotation = (p.rotation || 0) + (p.spin || 0) * dt;
      }
      for (let i = floaters.length - 1; i >= 0; i -= 1) {
        const f = floaters[i];
        f.life -= dt;
        if (f.life <= 0) {
          floaters.splice(i, 1);
          continue;
        }
        f.y += f.vy * dt;
        f.x += f.drift * dt;
        f.vy *= Math.pow(0.2, dt);
      }
      shake = Math.max(0, shake - dt * 16);
      enemyShake = Math.max(0, enemyShake - dt * 6);
    }

    function updateCamera(dt) {
      const targetX = clamp(player.x - view.w / 2, 0, Math.max(0, ARENA.w - view.w));
      const targetY = clamp(player.y - view.h / 2, 0, Math.max(0, ARENA.h - view.h));
      const smoothing = Math.min(1, dt * 7.5);
      camera.x += (targetX - camera.x) * smoothing;
      camera.y += (targetY - camera.y) * smoothing;
    }

    function update(dt) {
      elapsed += dt;
      score += dt * 3.2;
      updateMovement(dt);
      updateWeapons(dt);
      updateMissiles(dt);
      updateFireballs(dt);
      updateLasers(dt);
      updateBoomerangs(dt);
      updateSlashes(dt);
      updateIceNovas(dt);
      updateBeams(dt);
      updateDroneShots(dt);
      updateTornadoes(dt);
      updateMeteors(dt);
      updateSawblades(dt);
      updateVortexes(dt);
      updateLotuses(dt);
      updateDefense(dt);
      if (state !== "playing") return;
      updateEnemyShots(dt);
      if (state !== "playing") return;
      updateEnemies(dt);
      if (state !== "playing") return;
      updateRings(dt);
      updateZones(dt);
      updateBolts(dt);
      updatePulses(dt);
      updatePickups(dt);
      if (state !== "playing") return;
      updateCamera(dt);

      spawnTimer -= dt;
      if (spawnTimer <= 0) {
        const diff = currentDiff();
        let interval = 2.15;
        let batch = 1;
        let cap = 24;
        if (elapsed >= 160) {
          interval = Math.max(0.24, 0.56 - (elapsed - 160) * 0.0024);
          batch = 4 + Math.min(6, Math.floor((elapsed - 160) / 30));
          cap = 245;
        } else if (elapsed >= 90) {
          interval = Math.max(0.45, 0.92 - (elapsed - 90) * 0.0055);
          batch = 2 + Math.floor((elapsed - 90) / 30);
          cap = 165;
        } else if (elapsed >= 35) {
          interval = Math.max(0.85, 1.55 - (elapsed - 35) * 0.011);
          batch = 1 + Math.floor((elapsed - 35) / 28);
          cap = 95;
        }
        const scaledInterval = Math.max(0.20, interval / diff.spawnRate);
        const scaledBatch = Math.max(1, Math.round(batch * diff.spawnRate));
        const scaledCap = Math.min(255, Math.round(cap * diff.capScale));
        spawnTimer = scaledInterval * randomRange(0.86, 1.14);
        if (enemies.length < scaledCap) {
          for (let i = 0; i < scaledBatch; i += 1) spawnEnemy();
        }
      }
      if (elapsed >= nextHordeAt) {
        spawnHordeRing();
        nextHordeAt += currentDiff().hordeInterval || 32;
      }
      if (elapsed >= nextBossAt) {
        spawnBoss();
        nextBossAt += currentDiff().bossInterval || BOSS_INTERVAL;
      }
      if (pickups.length > 165) {
        let merged = 0;
        let gx = player.x;
        let gy = player.y;
        for (let i = pickups.length - 1; i >= 0 && merged < 5; i -= 1) {
          if (pickups[i].kind === "crystal" && pickups[i].tier === "blue") {
            gx = pickups[i].x;
            gy = pickups[i].y;
            pickups.splice(i, 1);
            merged += 1;
          }
        }
        if (merged >= 5) spawnCrystal(gx, gy, "gold");
      }
      if (particles.length > 220) particles.splice(0, particles.length - 220);
      if (floaters.length > 65) floaters.splice(0, floaters.length - 65);

      if (player.hp <= 0) endRun();
    }

    function updateHud(force) {
      if (!el) return;
      const hpPercent = clamp(player.hp / Math.max(1, player.maxHp), 0, 1);
      const displayEnergy = pendingUpgrades > 0 ? energyNext : energy;
      const energyPercent = clamp(displayEnergy / Math.max(1, energyNext), 0, 1);
      const killSpan = Math.max(1, milestoneTarget - milestoneStart);
      const killPercent = clamp((kills - milestoneStart) / killSpan, 0, 1);
      el.hpFill.style.width = `${(hpPercent * 100).toFixed(2)}%`;
      el.energyFill.style.width = `${(energyPercent * 100).toFixed(2)}%`;
      if (el.energyCurrent) el.energyCurrent.textContent = String(displayEnergy);
      if (el.energyNext) el.energyNext.textContent = String(energyNext);
      if (el.energyPercent) el.energyPercent.textContent = `${Math.floor(energyPercent * 100)}%`;
      if (el.killCurrent) el.killCurrent.textContent = String(kills);
      if (el.killNext) el.killNext.textContent = String(milestoneTarget);
      if (el.milestoneFill) el.milestoneFill.style.width = `${(killPercent * 100).toFixed(2)}%`;
      el.timer.textContent = formatTime(elapsed);
      if (elapsed < 40) el.wave.textContent = "第 1 波 · 温泉热身";
      else if (elapsed < 120) el.wave.textContent = "第 2 波 · 灯笼野猪";
      else el.wave.textContent = `第 ${Math.max(3, Math.floor((elapsed - 120) / 55) + 3)} 波 · 阶梯怪潮`;
      el.kills.textContent = String(kills);
      el.score.textContent = String(Math.floor(score));
      el.hp.textContent = `${Math.ceil(player.hp)} / ${Math.round(player.maxHp)}`;
      el.level.textContent = String(level);
      if (el.magnet) el.magnet.textContent = String(Math.round(player.magnet));
      if (boss && !boss.dead) {
        el.boss.hidden = false;
        const percent = clamp(boss.hp / Math.max(1, boss.maxHp), 0, 1) * 100;
        el.bossFill.style.width = `${percent.toFixed(2)}%`;
        if (el.bossName.textContent !== boss.name) el.bossName.textContent = boss.name;
      } else {
        el.boss.hidden = true;
      }
      updateLoadout(force);
    }

    function gearCooling(gear) {
      if (!gear || !isDefenseId(gear.id)) {
        return { ready: true, remaining: 0, total: 0, percent: 0, text: "" };
      }
      const level = clamp(gear.level, 1, EVOLUTION_LEVEL);
      if (gear.id === "shield") {
        const stats = DEFENSE_STATS.shield;
        const total = stats.cd[level - 1];
        if (gear.charges > 0) return { ready: true, remaining: 0, total, percent: 0, text: "" };
        const remaining = Math.max(0, gear.cooldown || 0);
        return {
          ready: remaining <= 0.001, remaining, total,
          percent: clamp(remaining / Math.max(0.001, total), 0, 1),
          text: remaining > 0.05 ? remaining.toFixed(1) : "",
        };
      }
      const stats = DEFENSE_STATS[gear.id];
      const total = stats.cd[level - 1];
      const remaining = Math.max(0, gear.cooldown || 0);
      return {
        ready: remaining <= 0.001, remaining, total,
        percent: clamp(remaining / Math.max(0.001, total), 0, 1),
        text: remaining > 0.05 ? remaining.toFixed(1) : "",
      };
    }

    function updateLoadout(force) {
      if (!el.weapons || !el.gears) return;
      const weaponRows = [];
      for (const weapon of weapons.values()) {
        const def = WEAPON_DEFS[weapon.id];
        if (!def) continue;
        const evolved = Boolean(weapon.evolved) || weapon.level >= WEAPON_EVOLUTION_LEVEL;
        weaponRows.push({
          id: weapon.id,
          level: weapon.level,
          evolved,
          icon: evolved ? def.evolvedIcon : def.icon,
          title: `${evolved ? def.evolvedName : def.name} ${evolved ? "MAX" : `Lv.${weapon.level}`}`,
        });
      }
      const weaponSignature = weaponRows.map((row) => `${row.id}:${row.level}:${row.evolved ? 1 : 0}`).join("|");
      if (force || weaponSignature !== loadoutSignature) {
        loadoutSignature = weaponSignature;
        el.weapons.replaceChildren();
        for (let i = 0; i < MAX_WEAPON_SLOTS; i += 1) {
          const row = weaponRows[i];
          const slot = doc.createElement("div");
          slot.className = "sv-weapon-slot";
          slot.title = row ? row.title : "空武器槽";
          if (!row) {
            slot.classList.add("is-empty");
            slot.textContent = "·";
          } else {
            if (row.evolved) slot.classList.add("is-evolved");
            const icon = doc.createElement("span");
            icon.className = "sv-slot-icon";
            icon.textContent = row.icon;
            slot.appendChild(icon);
            if (row.evolved) {
              const dot = doc.createElement("i");
              slot.appendChild(dot);
            }
            const levelTag = doc.createElement("small");
            levelTag.textContent = row.evolved ? "MAX" : `Lv.${row.level}`;
            slot.appendChild(levelTag);
          }
          el.weapons.appendChild(slot);
        }
      }
      if (el.weaponCount) el.weaponCount.textContent = `${weapons.size} / ${MAX_WEAPON_SLOTS}`;

      const gearRows = [];
      for (const gear of passives.values()) {
        const defense = isDefenseId(gear.id);
        const def = defense ? DEFENSE_DEFS[gear.id] : PASSIVE_DEFS[gear.id];
        if (!def) continue;
        const evolved = Boolean(gear.evolved) || gear.level >= EVOLUTION_LEVEL;
        gearRows.push({
          id: gear.id,
          level: gear.level,
          evolved,
          defense,
          color: def.color,
          icon: evolved ? def.evolvedIcon : def.icon,
          title: `${evolved ? def.evolvedName : def.name} ${evolved ? "MAX" : `Lv.${gear.level}`}`,
          gear,
          def,
        });
      }
      const gearSignatureNow = gearRows.map((row) => `${row.id}:${row.level}:${row.evolved ? 1 : 0}`).join("|");
      if (force || gearSignatureNow !== gearSignature) {
        gearSignature = gearSignatureNow;
        gearNodes = new Map();
        el.gears.replaceChildren();
        for (let i = 0; i < MAX_GEAR_SLOTS; i += 1) {
          const row = gearRows[i];
          const slot = doc.createElement("div");
          slot.className = "sv-gear-slot";
          slot.title = row ? row.title : "空防具 / 被动槽";
          if (!row) {
            slot.classList.add("is-empty");
            slot.textContent = "·";
            el.gears.appendChild(slot);
            continue;
          }
          if (row.defense) slot.classList.add("is-defense");
          if (row.evolved) slot.classList.add("is-evolved");
          slot.style.setProperty("--sv-cd-color", row.color || "#83f5e0");
          const icon = doc.createElement("span");
          icon.className = "sv-slot-icon";
          icon.textContent = row.icon;
          slot.appendChild(icon);
          const timer = doc.createElement("small");
          timer.className = "sv-gear-timer";
          slot.appendChild(timer);
          const levelTag = doc.createElement("small");
          levelTag.className = "sv-slot-level";
          levelTag.textContent = row.evolved ? "MAX" : `Lv.${row.level}`;
          slot.appendChild(levelTag);
          el.gears.appendChild(slot);
          gearNodes.set(row.id, { slot, timer, row, cooldown: gearCooling(row.gear) });
        }
      }

      for (const [id, node] of gearNodes) {
        const row = node.row;
        const cooling = gearCooling(row.gear);
        node.cooldown = cooling;
        node.slot.classList.toggle("is-cooling", !cooling.ready);
        node.slot.classList.toggle("is-ready", cooling.ready);
        node.slot.style.setProperty("--sv-cd", `${Math.round(cooling.percent * 100)}%`);
        node.timer.textContent = cooling.text;
        if (row.defense) {
          let suffix = "";
          if (row.gear.id === "shield") {
            suffix = ` · 护盾 ${row.gear.charges || 0}/${row.gear.maxCharges || 1}`;
          } else if (!cooling.ready) {
            suffix = ` · CD ${cooling.remaining.toFixed(1)}s`;
          } else {
            suffix = " · 就绪";
          }
          node.slot.title = `${row.title}${suffix}`;
        }
      }
      if (el.gearCount) el.gearCount.textContent = `${passives.size} / ${MAX_GEAR_SLOTS}`;
    }

    function weaponChoice(id) {
      const def = WEAPON_DEFS[id];
      const weapon = weapons.get(id);
      if (!weapon && weapons.size >= MAX_WEAPON_SLOTS) return null;
      const current = weapon ? weapon.level : 0;
      if (current >= WEAPON_NORMAL_MAX) return null;
      const next = current + 1;
      const isFull = next === WEAPON_NORMAL_MAX;
      const fx = tierFx(next);
      const baseDesc = (def.upgrades && def.upgrades[next - 1])
        ? `${def.upgrades[next - 1]}（解锁「${fx.name}」特效）`
        : (isFull
          ? `Lv.9「${fx.name}」满阶形态：全面飞跃并解锁星芒极光，下次三选一必出 Lv.10 圣辉终极进化！`
          : `Lv.${next}「${fx.name}」进阶：伤害、范围与频率全面提升，武器蜕变为全新「${fx.name}」光效！`);
      return {
        key: `weapon:${id}:${next}`, kind: "weapon", id,
        icon: def.icon, title: def.name, desc: baseDesc,
        current, next, unit: "level",
        tag: current > 0 ? (isFull ? "Lv.9 满阶" : `Lv.${next} ${fx.name}`) : "新武器",
        rarity: isFull || next >= 6 ? "epic" : "rare", evolved: false,
      };
    }

    function defenseChoice(id) {
      const def = DEFENSE_DEFS[id];
      const gear = passives.get(id);
      if (!gear && passives.size >= MAX_GEAR_SLOTS) return null;
      const current = gear ? gear.level : 0;
      if (current >= NORMAL_MAX_LEVEL) return null;
      const next = current + 1;
      const isFull = next === NORMAL_MAX_LEVEL;
      return {
        key: `defense:${id}:${next}`, kind: "defense", id,
        icon: def.icon, title: def.name, desc: def.upgrades[next - 1],
        current, next, unit: "level",
        tag: current > 0 ? (isFull ? "Lv.5 满阶" : "防具强化") : "新防具",
        rarity: isFull || next >= 4 ? "epic" : "rare", evolved: false,
      };
    }

    function passiveChoice(id) {
      const def = PASSIVE_DEFS[id];
      const gear = passives.get(id);
      if (!gear && passives.size >= MAX_GEAR_SLOTS) return null;
      const current = gear ? gear.level : 0;
      if (current >= NORMAL_MAX_LEVEL) return null;
      const next = current + 1;
      const isFull = next === NORMAL_MAX_LEVEL;
      return {
        key: `passive:${id}:${next}`, kind: "passive", id,
        icon: def.icon, title: def.name, desc: def.upgrades[next - 1],
        current, next, unit: "level",
        tag: current > 0 ? (isFull ? "Lv.5 满阶" : "被动强化") : "新被动",
        rarity: isFull || next >= 4 ? "epic" : "rare", evolved: false,
      };
    }

    function evolutionChoices() {
      const options = [];
      for (const weapon of weapons.values()) {
        if (weapon.level < WEAPON_NORMAL_MAX || weapon.evolved) continue;
        const def = WEAPON_DEFS[weapon.id];
        if (!def) continue;
        options.push({
          key: `evolution:weapon:${weapon.id}`, kind: "evolution", targetKind: "weapon", id: weapon.id,
          icon: def.evolvedIcon, title: `✨ Lv.10 终极进化 · ${def.evolvedName}`,
          desc: def.evolvedDesc, current: WEAPON_NORMAL_MAX, next: WEAPON_EVOLUTION_LEVEL, unit: "level",
          tag: "✨ Lv.10 圣辉终极", rarity: "legendary", evolved: true,
        });
      }
      for (const gear of passives.values()) {
        if (gear.level < NORMAL_MAX_LEVEL || gear.evolved) continue;
        const def = DEFENSE_DEFS[gear.id];
        if (!def) continue;
        options.push({
          key: `evolution:defense:${gear.id}`, kind: "evolution", targetKind: "defense", id: gear.id,
          icon: def.evolvedIcon, title: `✨ 终极进化 · ${def.evolvedName}`,
          desc: def.evolvedDesc, current: NORMAL_MAX_LEVEL, next: EVOLUTION_LEVEL, unit: "level",
          tag: "✨ 终极进化", rarity: "legendary", evolved: true,
        });
      }
      return options;
    }

    function bonusChoices() {
      return [
        {
          key: "bonus:heal", kind: "bonus", id: "heal", icon: "🍲", title: "热汤大补给",
          desc: "立刻回复 45% 最大生命，并获得 180 分。",
          current: 0, next: 0, unit: "bonus", tag: "紧急补给", rarity: "rare", evolved: false,
        },
        {
          key: "bonus:energy", kind: "bonus", id: "energy", icon: "💎", title: "水晶能量洪流",
          desc: "立刻获得 35 点能量水晶进度，快速逼近下一次升级。",
          current: 0, next: 0, unit: "bonus", tag: "水晶补给", rarity: "epic", evolved: false,
        },
        {
          key: "bonus:score", kind: "bonus", id: "score", icon: "👑", title: "金橘贡品",
          desc: "直接获得 800 分，让这一局战报更加漂亮。",
          current: 0, next: 0, unit: "bonus", tag: "分数补给", rarity: "epic", evolved: false,
        },
        {
          key: "bonus:feast", kind: "bonus", id: "feast", icon: "🍊", title: "温泉金橘宴",
          desc: "回复 25% 生命并额外获得 350 分，甜甜地继续战斗。",
          current: 0, next: 0, unit: "bonus", tag: "甜蜜补给", rarity: "rare", evolved: false,
        },
      ];
    }

    function trySynergy(synergyId, x, y, baseDamage) {
      const syn = SKILL_SYNERGIES.find((item) => item.id === synergyId);
      if (!syn) return false;
      if (!weapons.has(syn.pair[0]) || !weapons.has(syn.pair[1])) return false;
      if ((synergyCooldowns[synergyId] || 0) > elapsed) return false;
      if ((synergyRollGuard[synergyId] || 0) > elapsed) return false;
      synergyRollGuard[synergyId] = elapsed + 0.35;
      if (Math.random() >= SYNERGY_CHANCE) return false;
      synergyCooldowns[synergyId] = elapsed + (syn.cd || 4.0);

      const wA = weapons.get(syn.pair[0]);
      const wB = weapons.get(syn.pair[1]);
      const power = Math.max(24, (baseDamage || 26) * 0.9 + ((wA ? wA.level : 1) + (wB ? wB.level : 1)) * 5);
      const cx = x !== undefined ? x : player.x;
      const cy = y !== undefined ? y : player.y;

      if (synergyId === "fireball_tornado") {
        areaDamage(cx, cy, 138, power * 1.15, { color: "#ff9848", critChance: 0.22, knockback: 90 });
        zones.push({
          x: cx, y: cy, radius: 98, life: 2.2, maxLife: 2.2, tick: 0.34,
          damage: power * 0.32, color: "#ff853d", follow: false, evolved: true,
        });
        addRing(cx, cy, 14, 148, 0.52, "#ff9848", 5);
        burst(cx, cy, "#ffae5c", 16, 220, 4);
      } else if (synergyId === "frost_chain") {
        const targets = [];
        for (const enemy of enemies) {
          if (enemy.dead) continue;
          if (distanceSq(cx, cy, enemy.x, enemy.y) <= 380 * 380) targets.push(enemy);
          if (targets.length >= 4) break;
        }
        const segs = [];
        let prevX = cx;
        let prevY = cy;
        for (const t of targets) {
          segs.push({ points: makeBoltPath(prevX, prevY, t.x, t.y), node: t });
          hurtEnemy(t, power * 1.1, { color: "#8beeff", critChance: 0.22 });
          t.frozenUntil = Math.max(t.frozenUntil || 0, elapsed + 1.1);
          prevX = t.x;
          prevY = t.y;
        }
        if (segs.length) bolts.push({ segments: segs, life: 0.34, maxLife: 0.34, color: "#9ef6ff" });
        areaDamage(cx, cy, 128, power * 0.65, { color: "#8beeff", slow: 2.0 });
        addRing(cx, cy, 12, 135, 0.45, "#9ef6ff", 4);
      } else if (synergyId === "orbit_sword") {
        const target = nearestEnemy(player.x, player.y, 760);
        const baseA = target ? Math.atan2(target.y - player.y, target.x - player.x) : Math.atan2(player.facingY, player.facingX);
        for (let i = -1; i <= 1; i += 1) {
          const a = baseA + i * 0.24;
          lasers.push({
            x: player.x + Math.cos(a) * 26, y: player.y + Math.sin(a) * 26,
            vx: Math.cos(a) * 920, vy: Math.sin(a) * 920,
            angle: a, life: 0.95, radius: 13, damage: power * 1.05,
            evolved: true, hit: new Set(), trail: [],
          });
        }
        addRing(player.x, player.y, 18, 118, 0.36, "#ffd972", 3);
      } else if (synergyId === "missile_bamboo") {
        const target = nearestEnemy(cx, cy, 860);
        const baseA = target ? Math.atan2(target.y - cy, target.x - cx) : Math.random() * TAU;
        for (let i = 0; i < 2; i += 1) {
          const a = baseA + (i === 0 ? -0.22 : 0.22);
          missiles.push({
            x: cx + Math.cos(a) * 20, y: cy + Math.sin(a) * 20,
            angle: a, speed: 560, turn: 5.5,
            targetId: target ? target.id : null,
            life: 3.2, radius: 9, damage: power * 0.95, evolved: true,
            pierce: 1, blast: 68, trail: 0,
          });
        }
        addRing(cx, cy, 10, 96, 0.35, "#a8ffba", 3);
      } else if (synergyId === "boomerang_drone") {
        const target = nearestEnemy(cx, cy, 820);
        const baseA = target ? Math.atan2(target.y - cy, target.x - cx) : Math.random() * TAU;
        for (let i = -1; i <= 1; i += 1) {
          const a = baseA + i * 0.2;
          droneShots.push({
            x: cx, y: cy, vx: Math.cos(a) * 920, vy: Math.sin(a) * 920,
            angle: a, life: 1.25, radius: 7, damage: power * 0.9,
            pierce: 2, evolved: true, explosive: true, missile: true,
            hit: new Set(), trail: [], color: "#ffe17d",
          });
        }
        addStarBurst(cx, cy, "#9ef6ff");
      } else if (synergyId === "fireball_chain") {
        areaDamage(cx, cy, 152, power * 1.2, { color: "#e29cff", critChance: 0.25, knockback: 165 });
        addRing(cx, cy, 16, 160, 0.48, "#e29cff", 5);
        burst(cx, cy, "#f2b8ff", 16, 250, 4);
      } else if (synergyId === "frost_tornado") {
        areaDamage(cx, cy, 165, power * 0.95, { color: "#b4f5ff", slow: 2.8, freeze: 1.05 });
        iceNovas.push({ x: cx, y: cy, radius: 22, endRadius: 165, life: 0.52, maxLife: 0.52, evolved: true });
        addRing(cx, cy, 16, 168, 0.52, "#c6f8ff", 4);
      } else if (synergyId === "orbit_drone") {
        areaDamage(player.x, player.y, 168, power * 1.0, { color: "#ffe48f", critChance: 0.18, knockback: 110 });
        pulses.push({ x: player.x, y: player.y, radius: 18, endRadius: 168, life: 0.46, maxLife: 0.46, evolved: true, color: "#ffe48f" });
        addRing(player.x, player.y, 18, 168, 0.46, "#ffe48f", 4);
      } else if (synergyId === "meteor_vortex") {
        areaDamage(cx, cy, 178, power * 1.28, { color: "#c792ff", critChance: 0.25, knockback: 130 });
        addRing(cx, cy, 18, 185, 0.56, "#c792ff", 5);
        burst(cx, cy, "#e0b8ff", 18, 260, 4.2);
      } else if (synergyId === "sawblade_sword") {
        for (let k = 0; k < 4; k += 1) {
          const a = (k / 4) * TAU + Math.random() * 0.4;
          sawblades.push({
            x: player.x + Math.cos(a) * 28, y: player.y + Math.sin(a) * 28,
            vx: Math.cos(a) * 620, vy: Math.sin(a) * 620,
            radius: 19, rot: 0, life: 1.9, damage: power * 0.95, level: 8, evolved: true,
            color: "#ffd27d", hitCd: new Map(),
          });
        }
        addRing(player.x, player.y, 14, 132, 0.38, "#ffd27d", 4);
      } else if (synergyId === "lotus_frost") {
        areaDamage(player.x, player.y, 182, power * 0.95, { color: "#9cf7ff", slow: 2.6, freeze: 1.2 });
        player.hp = Math.min(player.maxHp, player.hp + 6);
        iceNovas.push({ x: player.x, y: player.y, radius: 22, endRadius: 182, life: 0.54, maxLife: 0.54, level: 9, evolved: true, color: "#9cf7ff" });
        addRing(player.x, player.y, 16, 182, 0.52, "#9cf7ff", 4);
      } else if (synergyId === "meteor_fireball") {
        for (let k = 0; k < 2; k += 1) {
          const mx = clamp(cx + (k === 0 ? -64 : 64), 70, ARENA.w - 70);
          const my = clamp(cy + randomRange(-40, 40), 70, ARENA.h - 70);
          areaDamage(mx, my, 138, power * 1.15, { color: "#ff8a4c", critChance: 0.22 });
          zones.push({ x: mx, y: my, radius: 96, life: 2.4, maxLife: 2.4, tick: 0.34, damage: power * 0.3, color: "#ff7a3c", follow: false, evolved: true });
          addRing(mx, my, 14, 142, 0.48, "#ff8a4c", 5);
        }
      }

      addFloater(cx, cy - 36, `联动·${syn.name}!`, syn.color, 13, true);
      tone(880, 0.08, "triangle", 0.032, 1320);
      return true;
    }

    function evaluateRecommendation(choice) {
      if (!choice) return null;
      const ownedWeaponIds = Array.from(weapons.keys());
      const nonOrbitOpeners = openingPicks.filter((id) => id !== "orbit" && WEAPON_DEFS[id]);

      if (choice.kind === "evolution") {
        return { score: 115, badge: "⭐ 终极推荐", reason: "✨ 流派核心已满阶，立即蜕变终极形态" };
      }

      if (choice.kind === "weapon") {
        const directSynergies = SKILL_SYNERGIES.filter((syn) => {
          if (!syn.pair.includes(choice.id)) return false;
          const other = syn.pair[0] === choice.id ? syn.pair[1] : syn.pair[0];
          return ownedWeaponIds.includes(other);
        });
        if (directSynergies.length) {
          directSynergies.sort((a, b) => {
            const oa = a.pair[0] === choice.id ? a.pair[1] : a.pair[0];
            const ob = b.pair[0] === choice.id ? b.pair[1] : b.pair[0];
            const aOp = nonOrbitOpeners.includes(oa) ? 1 : 0;
            const bOp = nonOrbitOpeners.includes(ob) ? 1 : 0;
            return bOp - aOp;
          });
          const bestSyn = directSynergies[0];
          const partnerId = bestSyn.pair[0] === choice.id ? bestSyn.pair[1] : bestSyn.pair[0];
          const partnerDef = WEAPON_DEFS[partnerId];
          const partnerName = partnerDef ? partnerDef.name : partnerId;
          const isNew = !weapons.has(choice.id);
          const isOpenerMatch = nonOrbitOpeners.includes(partnerId);
          if (isNew) {
            return {
              score: isOpenerMatch ? 110 : 94,
              badge: isOpenerMatch ? "⭐ 开局联动" : "⭐ 联动推荐",
              reason: `✨ 与「${partnerName}」30% 触发「${bestSyn.name}」(CD ${bestSyn.cd}s)`,
            };
          }
          if (nonOrbitOpeners.includes(choice.id) || choice.next >= 4) {
            return {
              score: 82,
              badge: "⭐ 核心强化",
              reason: `✨ 强化「${bestSyn.name}」30% 联动威力 (CD ${bestSyn.cd}s)`,
            };
          }
        }
        if (nonOrbitOpeners.includes(choice.id)) {
          return {
            score: 84,
            badge: "⭐ 开局核心",
            reason: "✨ 延续你的开局路线，冲刺 Lv.5 终极进化",
          };
        }
        if (nonOrbitOpeners.length === 0 && ["sword", "fireball", "frost", "missile", "drone"].includes(choice.id)) {
          const preview = SKILL_SYNERGIES.find((s) => s.pair.includes(choice.id));
          return {
            score: 70,
            badge: "⭐ 开局推荐",
            reason: preview ? `✨ 强力开局流派 · 后续可凑「${preview.name}」` : "✨ 优质开局核心武器",
          };
        }
      }

      if (choice.kind === "defense" || choice.kind === "passive") {
        if (choice.id === "haste" || choice.id === "power") {
          const isHaste = choice.id === "haste";
          return {
            score: choice.current > 0 ? 80 : 77,
            badge: "⭐ 通用神技",
            reason: isHaste
              ? "✨ 全武器攻速叠加（最高 +85%），所有招式同步提速"
              : "✨ 全武器与联动伤害叠加（最高 +115%），越打越猛",
          };
        }
        const anchors = nonOrbitOpeners.length ? nonOrbitOpeners : ["orbit"];
        for (const anchorId of anchors) {
          const list = BUILD_REC_SUPPORT[anchorId];
          if (list && list.includes(choice.id)) {
            const anchorDef = WEAPON_DEFS[anchorId];
            return {
              score: nonOrbitOpeners.length ? 76 : 62,
              badge: "⭐ 适配推荐",
              reason: `✨ 契合开局「${anchorDef ? anchorDef.name : "金橘"}」流派节奏`,
            };
          }
        }
      }
      return null;
    }

    function buildChoices() {
      const chosen = [];
      const evolutionPool = evolutionChoices();
      if (evolutionPool.length) chosen.push(pick(evolutionPool));
      const pool = [];
      for (const id of Object.keys(WEAPON_DEFS)) {
        const option = weaponChoice(id);
        if (option) pool.push(option);
      }
      for (const id of Object.keys(DEFENSE_DEFS)) {
        const option = defenseChoice(id);
        if (option) pool.push(option);
      }
      for (const id of Object.keys(PASSIVE_DEFS)) {
        const option = passiveChoice(id);
        if (option) pool.push(option);
      }
      for (const opt of pool) {
        opt._rec = evaluateRecommendation(opt);
      }
      // Shuffle pool, then gently bubble one high-synergy recommendation near front so players see tailored builds!
      for (let i = pool.length - 1; i > 0; i -= 1) {
        const j = Math.floor(Math.random() * (i + 1));
        [pool[i], pool[j]] = [pool[j], pool[i]];
      }
      const bestIdx = pool.findIndex((o) => o._rec && o._rec.score >= 82);
      if (bestIdx > 0 && Math.random() < 0.78) {
        const [featured] = pool.splice(bestIdx, 1);
        pool.unshift(featured);
      }
      while (chosen.length < 3 && pool.length) chosen.push(pool.shift());
      if (chosen.length < 3) {
        const extras = bonusChoices();
        for (let i = extras.length - 1; i > 0; i -= 1) {
          const j = Math.floor(Math.random() * (i + 1));
          [extras[i], extras[j]] = [extras[j], extras[i]];
        }
        while (chosen.length < 3 && extras.length) chosen.push(extras.shift());
      }
      // Attach visible recommendation tag to the best 1 (or 2 if strong synergy) cards
      const scored = chosen
        .map((c) => ({ c, rec: c._rec || evaluateRecommendation(c) }))
        .filter((x) => x.rec && x.rec.score >= 62)
        .sort((a, b) => b.rec.score - a.rec.score);
      if (scored.length) {
        scored[0].c.recommend = scored[0].rec;
        if (scored.length >= 2 && scored[1].rec.score >= 92) {
          scored[1].c.recommend = scored[1].rec;
        }
      }
      for (let i = chosen.length - 1; i > 0; i -= 1) {
        const j = Math.floor(Math.random() * (i + 1));
        [chosen[i], chosen[j]] = [chosen[j], chosen[i]];
      }
      return chosen.slice(0, 3);
    }

    function renderChoices() {
      currentChoices = buildChoices();
      el.cards.replaceChildren();
      currentChoices.forEach((choice, index) => {
        const card = doc.createElement("button");
        card.type = "button";
        card.className = `sv-card rarity-${choice.rarity || "rare"}${choice.kind === "evolution" ? " is-evolution" : ""}${choice.recommend ? " is-recommended" : ""}`;
        card.setAttribute("aria-label", `选择 ${choice.title}`);
        const tagClass = choice.kind === "weapon"
          ? "weapon"
          : (choice.kind === "defense" ? "defense" : (choice.kind === "passive" ? "passive" : (choice.kind === "evolution" ? "evolution" : "")));
        let currentText = "温泉补给";
        let nextText = "立即生效";
        if (choice.kind === "weapon" || choice.kind === "defense" || choice.kind === "passive" || choice.kind === "evolution") {
          currentText = choice.current > 0 ? `当前 Lv.${choice.current}` : "尚未获得";
          nextText = choice.kind === "evolution" ? "终极 MAX" : `Lv.${choice.next}`;
        }
        const recBadgeHtml = choice.recommend
          ? `<span class="sv-card-rec-badge">${choice.recommend.badge}</span>`
          : "";
        const recReasonHtml = choice.recommend
          ? `<div class="sv-card-rec-reason">${choice.recommend.reason}</div>`
          : "";
        card.innerHTML = `
          <span class="sv-card-index">${index + 1}</span>
          <div class="sv-card-top">
            <span class="sv-card-tag ${tagClass}">${choice.tag}</span>
            ${recBadgeHtml}
          </div>
          <span class="sv-card-icon">${choice.icon}</span>
          <h3>${choice.title}</h3>
          <p>${choice.desc}</p>
          ${recReasonHtml}
          <div class="sv-card-foot">
            <span class="sv-card-levels">${currentText} <b>→ ${nextText}</b></span>
            ${choice.kind === "evolution" ? '<span class="sv-card-evolve">✨ 终极</span>' : ""}
          </div>
        `;
        card.dataset.choiceIndex = String(index);
        el.cards.appendChild(card);
      });
      if (currentChoices.length > 0) {
        const first = el.cards.querySelector(".sv-card");
        clearTimeout(focusTimer);
        if (first) {
          focusTimer = setTimeout(() => {
            if (!destroyed && state === "levelup") first.focus({ preventScroll: true });
          }, 40);
        }
      }
    }

    function openLevelUp() {
      if (state !== "playing") return;
      state = "levelup";
      clearKeys();
      el.levelScreen.hidden = false;
      renderChoices();
      ensureAudio();
      playUpgrade();
      updateHud(true);
    }

    function applyChoice(choice) {
      if (!choice) return;
      if (choice.kind === "evolution") {
        const bag = choice.targetKind === "weapon" ? weapons : passives;
        const item = bag.get(choice.id);
        if (!item) return;
        const def = choice.targetKind === "weapon" ? WEAPON_DEFS[choice.id] : DEFENSE_DEFS[choice.id];
        item.level = choice.targetKind === "weapon" ? WEAPON_EVOLUTION_LEVEL : EVOLUTION_LEVEL;
        item.evolved = true;
        if (choice.id === "orbit") {
          item.count = MAX_ORBS;
          item.positions = [];
          item.orbTrails = [];
        }
        if (choice.id === "shield") {
          item.maxCharges = DEFENSE_STATS.shield.charges[EVOLUTION_LEVEL - 1];
          item.charges = item.maxCharges;
          item.cooldown = 0;
        }
        showUltimate(def.evolvedIcon, def.evolvedName, def.evolvedDesc, def.color);
        showBanner(`✨ 终极进化 · ${def.evolvedName}`, def.evolvedDesc, 3800);
        playEvolution();
        addShake(14);
        addGoldConfetti(player.x, player.y);
        burst(player.x, player.y, def.color || "#ffd36e", 30, 330, 5.5);
        addRing(player.x, player.y, 20, 280, 0.85, "#ffd46a", 7);
        addRing(player.x, player.y, 8, 180, 0.55, def.color || "#fff0a0", 4);
        addFloater(player.x, player.y - 68, "✨ ULTIMATE MAX", "#fff2b0", 21, true);
      } else if (choice.kind === "weapon") {
        let weapon = weapons.get(choice.id);
        const isBrandNew = !weapon;
        if (!weapon) {
          if (weapons.size >= MAX_WEAPON_SLOTS) return;
          weapon = makeWeapon(choice.id);
          weapons.set(choice.id, weapon);
        }
        if (openingPicks.length < 3 && !openingPicks.includes(choice.id)) {
          openingPicks.push(choice.id);
        }
        weapon.level = clamp(choice.next, 1, WEAPON_NORMAL_MAX);
        if (choice.id === "orbit") weapon.count = orbitCount(weapon.level);
        if (!isBrandNew && weapon.level < WEAPON_NORMAL_MAX) {
          const wDef = WEAPON_DEFS[choice.id];
          const fx = tierFx(weapon.level);
          addRing(player.x, player.y, 18, 108 + weapon.level * 10, 0.48, fx.main, 3 + Math.floor(weapon.level / 3));
          burst(player.x, player.y, fx.main, 10 + weapon.level * 2, 180, 3.2);
          addFloater(player.x, player.y - 52, `✨ ${wDef ? wDef.name : ""} Lv.${weapon.level} · ${fx.name}`, fx.main, 14, weapon.level >= 5);
        }
        if (isBrandNew) {
          const unlockedSyn = SKILL_SYNERGIES.find((s) => s.pair.includes(choice.id)
            && weapons.has(s.pair[0]) && weapons.has(s.pair[1]));
          if (unlockedSyn) {
            showBanner(`⚡ 激活 30% 技能联动 · ${unlockedSyn.name}`, unlockedSyn.desc, 2600);
          }
        }
        if (weapon.level === WEAPON_NORMAL_MAX) {
          showBanner("⚡ Lv.9 满阶 · 极光琉璃", "下次三选一必出金色「✨ Lv.10 圣辉终极进化」卡片", 2800);
          addGoldConfetti(player.x, player.y);
        } else if (choice.id === "orbit" && weapon.level === 5) {
          addRing(player.x, player.y, 30, 158, 0.6, "#ff7b3d", 4);
          addFloater(player.x, player.y - 50, "🍊 双环反相旋转解锁", "#ff9e5e", 15, true);
        }
      } else if (choice.kind === "defense") {
        let gear = passives.get(choice.id);
        if (!gear) {
          if (passives.size >= MAX_GEAR_SLOTS) return;
          gear = makeGear(choice.id);
          passives.set(choice.id, gear);
        }
        gear.level = clamp(choice.next, 1, NORMAL_MAX_LEVEL);
        if (choice.id === "shield") {
          gear.maxCharges = DEFENSE_STATS.shield.charges[gear.level - 1];
          gear.charges = gear.maxCharges;
          gear.cooldown = 0;
        }
        if (gear.level === NORMAL_MAX_LEVEL) {
          showBanner("⚡ Lv.5 满阶", "下次三选一必出金色「✨ 终极进化」卡片", 2800);
          addRing(player.x, player.y, 22, 128, 0.52, DEFENSE_DEFS[choice.id].color, 4);
          addGoldConfetti(player.x, player.y);
        }
      } else if (choice.kind === "passive") {
        let gear = passives.get(choice.id);
        if (!gear) {
          if (passives.size >= MAX_GEAR_SLOTS) return;
          gear = makeGear(choice.id);
          passives.set(choice.id, gear);
        }
        gear.level = clamp(choice.next, 1, NORMAL_MAX_LEVEL);
        recalcStats();
        if (choice.id === "soup") {
          const heal = player.maxHp * 0.35;
          player.hp = Math.min(player.maxHp, player.hp + heal);
          addFloater(player.x, player.y - 46, `🍲 +${Math.round(heal)} 生命 · 上限提升`, "#ffdda0", 16, true);
          addRing(player.x, player.y, 20, 118, 0.58, "#ffcb83", 4);
        } else {
          addFloater(player.x, player.y - 48, `${PASSIVE_DEFS[choice.id].icon} ${PASSIVE_DEFS[choice.id].name} Lv.${gear.level}`, "#ffe6a8", 15, false);
        }
      } else if (choice.kind === "bonus" && choice.id === "heal") {
        player.hp = Math.min(player.maxHp, player.hp + player.maxHp * 0.45);
        score += 180;
        addRing(player.x, player.y, 20, 100, 0.55, "#ffcf87", 4);
        addFloater(player.x, player.y - 42, "♨️ +45% 生命", "#ffd998", 16, false);
      } else if (choice.kind === "bonus" && choice.id === "energy") {
        addEnergy(35);
        addFloater(player.x, player.y - 42, "💎 +35 水晶能量", "#b9f3ff", 16, true);
      } else if (choice.kind === "bonus" && choice.id === "score") {
        score += 800;
        addFloater(player.x, player.y - 42, "👑 +800", "#ffe08a", 18, true);
      } else if (choice.kind === "bonus" && choice.id === "feast") {
        player.hp = Math.min(player.maxHp, player.hp + player.maxHp * 0.25);
        score += 350;
        addRing(player.x, player.y, 18, 82, 0.48, "#ffd08a", 3);
        addFloater(player.x, player.y - 42, "🍊 +25% 生命 +350", "#ffe3a4", 16, true);
      }
      level += 1;
      recalcStats();
      updateLoadout(true);
      updateHud(true);
    }

    function chooseCard(index) {
      if (state !== "levelup") return;
      const choice = currentChoices[index];
      if (!choice) return;
      applyChoice(choice);
      pendingUpgrades = Math.max(0, pendingUpgrades - 1);
      if (pendingUpgrades > 0) {
        renderChoices();
        playUpgrade();
        return;
      }
      el.levelScreen.hidden = true;
      state = "playing";
      lastFrame = nowMs();
      el.canvas.focus({ preventScroll: true });
    }

    function drawBackground(time) {
      const { w, h } = view;
      const gradient = ctx.createLinearGradient(0, 0, 0, h);
      gradient.addColorStop(0, palette.sky);
      gradient.addColorStop(0.56, palette.skyGlow);
      gradient.addColorStop(1, "#061017");
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, w, h);
      ctx.save();
      for (const star of scene.stars) {
        const twinkle = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(time * star.speed + star.phase));
        ctx.globalAlpha = twinkle * 0.75;
        ctx.fillStyle = palette.star;
        ctx.beginPath();
        ctx.arc(star.x * w, star.y * h, star.size, 0, TAU);
        ctx.fill();
      }
      ctx.restore();
      const glow = ctx.createRadialGradient(w * 0.63, h * 0.08, 0, w * 0.63, h * 0.08, h * 0.7);
      glow.addColorStop(0, "rgba(255, 182, 104, .11)");
      glow.addColorStop(0.42, "rgba(91, 207, 198, .045)");
      glow.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, w, h);
    }

    function drawArena(time) {
      if (floorPattern) ctx.fillStyle = floorPattern;
      else ctx.fillStyle = palette.floor;
      ctx.fillRect(0, 0, ARENA.w, ARENA.h);

      for (let i = 0; i < scene.pools.length; i += 1) {
        const pool = scene.pools[i];
        const water = i % 2 === 0 ? palette.water : (i % 3 === 0 ? "#62d7c5" : palette.waterDeep);
        ctx.save();
        ctx.translate(pool.x, pool.y);
        ctx.scale(1, pool.ry / pool.rx);
        const waterGradient = ctx.createRadialGradient(0, 0, pool.rx * 0.04, 0, 0, pool.rx);
        waterGradient.addColorStop(0, "rgba(225, 255, 241, .34)");
        waterGradient.addColorStop(0.14, water);
        waterGradient.addColorStop(0.58, "rgba(24, 128, 133, .74)");
        waterGradient.addColorStop(1, "rgba(5, 34, 40, .1)");
        ctx.beginPath();
        ctx.arc(0, 0, pool.rx, 0, TAU);
        ctx.fillStyle = waterGradient;
        ctx.fill();
        ctx.lineWidth = 12;
        ctx.strokeStyle = "rgba(92, 139, 129, .23)";
        ctx.stroke();
        ctx.lineWidth = 2;
        ctx.strokeStyle = "rgba(231, 255, 237, .16)";
        ctx.beginPath();
        ctx.arc(0, 0, pool.rx * 0.78, 0, TAU);
        ctx.stroke();
        ctx.restore();

        ctx.save();
        ctx.translate(pool.x, pool.y);
        ctx.strokeStyle = "rgba(186, 255, 237, .15)";
        ctx.lineWidth = 1.4;
        for (let ring = 0; ring < 3; ring += 1) {
          const p = (time * 9 + ring * 31 + i * 14) % 100;
          ctx.globalAlpha = (1 - p / 100) * 0.28;
          ctx.beginPath();
          ctx.ellipse(0, 0, pool.rx * (0.18 + p * 0.006), pool.ry * (0.18 + p * 0.006), 0, 0, TAU);
          ctx.stroke();
        }
        ctx.restore();
        ctx.globalAlpha = 1;

        for (let steam = 0; steam < 3; steam += 1) {
          const phase = (time * (0.08 + steam * 0.012) + i * 0.23 + steam * 0.3) % 1;
          const x = pool.x + Math.sin(time * 0.4 + steam * 2 + i) * pool.rx * 0.3;
          const y = pool.y - pool.ry * 0.22 - phase * 150;
          ctx.globalAlpha = (1 - phase) * 0.11;
          ctx.fillStyle = palette.fog;
          ctx.beginPath();
          ctx.ellipse(x, y, 40 + phase * 42, 18 + phase * 19, -0.25, 0, TAU);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
      }

      for (const shrub of scene.shrubs) {
        if (shrub.x < camera.x - 60 || shrub.x > camera.x + view.w + 60 || shrub.y < camera.y - 60 || shrub.y > camera.y + view.h + 60) continue;
        const sway = Math.sin(time * 1.3 + shrub.phase) * 2;
        ctx.fillStyle = "rgba(30, 63, 47, .85)";
        ctx.beginPath();
        ctx.ellipse(shrub.x + sway, shrub.y, shrub.r, shrub.r * 0.55, 0, 0, TAU);
        ctx.fill();
        ctx.fillStyle = "rgba(104, 137, 79, .55)";
        ctx.beginPath();
        ctx.ellipse(shrub.x - shrub.r * 0.22 + sway, shrub.y - shrub.r * 0.18, shrub.r * 0.56, shrub.r * 0.31, -0.2, 0, TAU);
        ctx.fill();
      }

      for (const rock of scene.rocks) {
        if (rock.x < camera.x - 80 || rock.x > camera.x + view.w + 80 || rock.y < camera.y - 80 || rock.y > camera.y + view.h + 80) continue;
        ctx.fillStyle = "rgba(4, 13, 17, .35)";
        ctx.beginPath();
        ctx.ellipse(rock.x + 4, rock.y + rock.r * 0.5, rock.r * 1.02, rock.r * 0.42, 0, 0, TAU);
        ctx.fill();
        ctx.fillStyle = "#253e3c";
        ctx.beginPath();
        ctx.ellipse(rock.x, rock.y, rock.r, rock.r * rock.squash, -0.2, 0, TAU);
        ctx.fill();
        ctx.fillStyle = "rgba(102, 143, 129, .24)";
        ctx.beginPath();
        ctx.ellipse(rock.x - rock.r * 0.18, rock.y - rock.r * 0.18, rock.r * 0.46, rock.r * 0.23, -0.3, 0, TAU);
        ctx.fill();
      }

      for (const lantern of scene.lanterns) {
        if (lantern.x < camera.x - 80 || lantern.x > camera.x + view.w + 80 || lantern.y < camera.y - 80 || lantern.y > camera.y + view.h + 80) continue;
        const pulse = 0.78 + Math.sin(time * 2.4 + lantern.phase) * 0.16;
        ctx.save();
        ctx.translate(lantern.x, lantern.y);
        ctx.scale(lantern.scale, lantern.scale);
        ctx.fillStyle = "rgba(7, 20, 20, .58)";
        ctx.beginPath();
        ctx.ellipse(0, 15, 18, 5, 0, 0, TAU);
        ctx.fill();
        ctx.strokeStyle = "#3b4b40";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(0, 13);
        ctx.lineTo(0, -22);
        ctx.stroke();
        const halo = ctx.createRadialGradient(0, -34, 2, 0, -34, 48 * pulse);
        halo.addColorStop(0, "rgba(255, 220, 147, .46)");
        halo.addColorStop(0.26, "rgba(255, 163, 78, .18)");
        halo.addColorStop(1, "rgba(255, 143, 69, 0)");
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(0, -34, 48 * pulse, 0, TAU);
        ctx.fill();
        ctx.fillStyle = palette.ember;
        ctx.strokeStyle = "rgba(255, 239, 192, .55)";
        ctx.lineWidth = 1.4;
        roundedRectPath(ctx, -7, -45, 14, 20, 6);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      for (const fly of scene.fireflies) {
        if (fly.x < camera.x - 40 || fly.x > camera.x + view.w + 40 || fly.y < camera.y - 40 || fly.y > camera.y + view.h + 40) continue;
        const x = fly.x + Math.sin(time * fly.speed + fly.phase) * 17;
        const y = fly.y + Math.cos(time * fly.speed * 0.8 + fly.phase) * 12;
        const alpha = 0.4 + 0.4 * (0.5 + 0.5 * Math.sin(time * 2 + fly.phase));
        ctx.globalAlpha = alpha;
        ctx.fillStyle = "#ffe4a2";
        ctx.shadowColor = "#ffbf66";
        ctx.shadowBlur = 10;
        ctx.beginPath();
        ctx.arc(x, y, 1.7, 0, TAU);
        ctx.fill();
        ctx.shadowBlur = 0;
      }
      ctx.globalAlpha = 1;

      ctx.save();
      ctx.strokeStyle = palette.borderSoft;
      ctx.lineWidth = 10;
      ctx.shadowColor = palette.border;
      ctx.shadowBlur = 32;
      ctx.strokeRect(5, 5, ARENA.w - 10, ARENA.h - 10);
      ctx.shadowBlur = 0;
      ctx.strokeStyle = "rgba(255, 241, 207, .42)";
      ctx.lineWidth = 2;
      ctx.strokeRect(17, 17, ARENA.w - 34, ARENA.h - 34);
      ctx.restore();
    }

    function drawPickups(time) {
      for (const item of pickups) {
        if (item.x < camera.x - 80 || item.x > camera.x + view.w + 80 || item.y < camera.y - 80 || item.y > camera.y + view.h + 80) continue;
        const bob = Math.sin(item.bob) * 3;
        ctx.save();
        ctx.translate(item.x, item.y + bob);
        if (item.kind === "crystal") {
          const isGold = item.tier === "gold";
          const isRainbow = item.tier === "rainbow";
          const size = item.radius || 9;
          ctx.shadowColor = item.color;
          ctx.shadowBlur = isGold || isRainbow ? 26 : 16;
          const glow = ctx.createRadialGradient(0, 0, 1, 0, 0, size * 3.2);
          glow.addColorStop(0, item.color);
          glow.addColorStop(0.34, `${item.color}77`);
          glow.addColorStop(1, "rgba(255,255,255,0)");
          ctx.fillStyle = glow;
          ctx.beginPath();
          ctx.arc(0, 0, size * 3.2, 0, TAU);
          ctx.fill();
          ctx.shadowBlur = 0;
          if (isRainbow || isGold) {
            ctx.globalAlpha = 0.42 + 0.28 * Math.sin(time * 3.2 + item.bob);
            ctx.strokeStyle = isRainbow ? "#ffd2ff" : "#ffe79a";
            ctx.lineWidth = 1.4;
            ctx.beginPath();
            ctx.arc(0, 0, size * 1.8, 0, TAU);
            ctx.stroke();
            ctx.globalAlpha = 1;
          }
          ctx.rotate(Math.sin(time * 2 + item.bob) * 0.18);
          ctx.beginPath();
          ctx.moveTo(0, -size * 1.35);
          ctx.lineTo(size * 0.82, -size * 0.2);
          ctx.lineTo(size * 0.52, size);
          ctx.lineTo(-size * 0.52, size);
          ctx.lineTo(-size * 0.82, -size * 0.2);
          ctx.closePath();
          const gemGradient = ctx.createLinearGradient(-size, -size, size, size);
          if (isRainbow) {
            gemGradient.addColorStop(0, "#ffffff");
            gemGradient.addColorStop(0.18, "#ffb3f0");
            gemGradient.addColorStop(0.38, "#8fe8ff");
            gemGradient.addColorStop(0.58, "#b6ffb1");
            gemGradient.addColorStop(0.78, "#ffe08a");
            gemGradient.addColorStop(1, "#a97cff");
          } else {
            gemGradient.addColorStop(0, "#ffffff");
            gemGradient.addColorStop(0.28, item.color);
            gemGradient.addColorStop(1, item.dark || "#2374b8");
          }
          ctx.fillStyle = gemGradient;
          ctx.fill();
          ctx.strokeStyle = "rgba(255,255,255,.65)";
          ctx.lineWidth = 1;
          ctx.stroke();
          ctx.fillStyle = "rgba(255,255,255,.55)";
          ctx.beginPath();
          ctx.moveTo(-size * 0.28, -size * 0.78);
          ctx.lineTo(size * 0.2, -size * 0.32);
          ctx.lineTo(-size * 0.08, size * 0.1);
          ctx.closePath();
          ctx.fill();
          if (isRainbow) {
            for (let i = 0; i < 6; i += 1) {
              const a = time * 2.4 + (i / 6) * TAU;
              ctx.fillStyle = ["#ff9cff", "#92f3ff", "#b8ff9f", "#ffe47a"][i % 4];
              ctx.beginPath();
              ctx.arc(Math.cos(a) * size * 2.1, Math.sin(a) * size * 1.55, 2.1, 0, TAU);
              ctx.fill();
            }
          }
        } else if (item.kind === "rainbow") {
          ctx.shadowColor = "#ff9cf5";
          ctx.shadowBlur = 34;
          const bossGlow = ctx.createRadialGradient(0, 0, 2, 0, 0, 58);
          bossGlow.addColorStop(0, "rgba(255,255,255,.65)");
          bossGlow.addColorStop(0.25, "rgba(255,169,247,.4)");
          bossGlow.addColorStop(0.62, "rgba(125,205,255,.17)");
          bossGlow.addColorStop(1, "rgba(120,80,255,0)");
          ctx.fillStyle = bossGlow;
          ctx.beginPath();
          ctx.arc(0, 0, 58, 0, TAU);
          ctx.fill();
          ctx.shadowBlur = 0;
          ctx.rotate(time * 0.5);
          ctx.fillStyle = "rgba(255,255,255,.22)";
          ctx.beginPath();
          for (let i = 0; i < 12; i += 1) {
            const a = (i / 12) * TAU;
            const radius = i % 2 === 0 ? 42 : 30;
            const px = Math.cos(a) * radius;
            const py = Math.sin(a) * radius;
            if (i === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.closePath();
          ctx.fill();
          ctx.rotate(-time * 0.5);
          const bigGradient = ctx.createLinearGradient(-22, -22, 22, 22);
          bigGradient.addColorStop(0, "#ffffff");
          bigGradient.addColorStop(0.2, "#ffb4f1");
          bigGradient.addColorStop(0.4, "#8fe8ff");
          bigGradient.addColorStop(0.62, "#bcffa5");
          bigGradient.addColorStop(0.82, "#ffe080");
          bigGradient.addColorStop(1, "#9a7bff");
          ctx.fillStyle = bigGradient;
          ctx.beginPath();
          ctx.moveTo(0, -28);
          ctx.lineTo(18, -10);
          ctx.lineTo(14, 20);
          ctx.lineTo(0, 30);
          ctx.lineTo(-14, 20);
          ctx.lineTo(-18, -10);
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = "rgba(255,255,255,.82)";
          ctx.lineWidth = 1.5;
          ctx.stroke();
          ctx.fillStyle = "#fff8d8";
          ctx.beginPath();
          ctx.arc(0, 0, 4.5, 0, TAU);
          ctx.fill();
          for (let i = 0; i < 3; i += 1) {
            const p = (time * 0.7 + i / 3) % 1;
            ctx.globalAlpha = (1 - p) * 0.55;
            ctx.strokeStyle = i % 2 ? "#ffb5ff" : "#9ff6ff";
            ctx.beginPath();
            ctx.arc(0, 0, 20 + p * 34, 0, TAU);
            ctx.stroke();
          }
          ctx.globalAlpha = 1;
        } else if (item.kind === "elitechest") {
          ctx.shadowColor = "#ffd36a";
          ctx.shadowBlur = 28;
          const chestGlow = ctx.createRadialGradient(0, 0, 2, 0, 0, 48);
          chestGlow.addColorStop(0, "rgba(255,224,140,.5)");
          chestGlow.addColorStop(1, "rgba(255,171,53,0)");
          ctx.fillStyle = chestGlow;
          ctx.beginPath();
          ctx.arc(0, 0, 48, 0, TAU);
          ctx.fill();
          ctx.fillStyle = "#b96b2e";
          ctx.strokeStyle = "#ffe0a0";
          ctx.lineWidth = 2.4;
          roundedRectPath(ctx, -21, -15, 42, 30, 6);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = "#ffd36a";
          ctx.fillRect(-5, -15, 10, 30);
          ctx.fillRect(-21, -5, 42, 5);
          ctx.fillStyle = "#fff2c6";
          ctx.beginPath();
          ctx.arc(0, 0, 4.5, 0, TAU);
          ctx.fill();
          ctx.fillStyle = "#ffefb0";
          for (let i = 0; i < 3; i += 1) {
            const a = time * 2 + i * 2.1;
            ctx.beginPath();
            ctx.arc(Math.cos(a) * 27, Math.sin(a) * 20, 1.8, 0, TAU);
            ctx.fill();
          }
          ctx.shadowBlur = 0;
        } else if (item.kind === "magnet") {
          ctx.shadowColor = "#ff9d94";
          ctx.shadowBlur = 22;
          ctx.fillStyle = "#ffb1a3";
          ctx.beginPath();
          ctx.arc(0, 0, 16, 0, TAU);
          ctx.fill();
          ctx.shadowBlur = 0;
          ctx.fillStyle = "#6e2e31";
          ctx.font = "bold 20px system-ui, sans-serif";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText("🧲", 0, 1);
        }
        if (item.milestone) {
          ctx.globalAlpha = 0.4 + 0.3 * Math.sin(time * 4 + item.bob);
          ctx.strokeStyle = item.kind === "rainbow" ? "#ffd4ff" : "#ffe29a";
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(0, 0, item.kind === "rainbow" ? 44 : 36, 0, TAU);
          ctx.stroke();
          ctx.globalAlpha = 1;
        }
        ctx.restore();
      }
    }

    function drawEnemy(enemy, time) {
      if (enemy.x < camera.x - 120 || enemy.x > camera.x + view.w + 120 || enemy.y < camera.y - 120 || enemy.y > camera.y + view.h + 120) return;
      const flash = enemy.flash > 0;
      const frozen = (enemy.frozenUntil || 0) > elapsed;
      ctx.save();
      ctx.translate(enemy.x, enemy.y);
      const shadowScale = enemy.isBoss ? 1.35 : 1;
      ctx.fillStyle = "rgba(0, 0, 0, .38)";
      ctx.beginPath();
      ctx.ellipse(0, enemy.radius * 0.72, enemy.radius * 1.05 * shadowScale, enemy.radius * 0.32 * shadowScale, 0, 0, TAU);
      ctx.fill();

      if ((enemy.slowUntil || 0) > elapsed) {
        ctx.strokeStyle = "rgba(126, 244, 224, .26)";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, 0, enemy.radius + 9, 0, TAU);
        ctx.stroke();
      }

      if (enemy.isBoss) {
        const pulse = 0.5 + 0.5 * Math.sin(time * 2.2 + enemy.seed);
        ctx.strokeStyle = `rgba(255, 123, 80, ${0.15 + pulse * 0.17})`;
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.arc(0, 0, enemy.radius + 18 + pulse * 5, 0, TAU);
        ctx.stroke();
        const bossGradient = ctx.createRadialGradient(-enemy.radius * 0.3, -enemy.radius * 0.4, 4, 0, 0, enemy.radius);
        bossGradient.addColorStop(0, "#ffd09a");
        bossGradient.addColorStop(0.38, enemy.color);
        bossGradient.addColorStop(1, enemy.dark);
        ctx.fillStyle = flash ? "#fff3dc" : bossGradient;
        ctx.beginPath();
        ctx.ellipse(0, 0, enemy.radius, enemy.radius * 0.86, 0, 0, TAU);
        ctx.fill();
        ctx.strokeStyle = "rgba(255, 231, 180, .4)";
        ctx.lineWidth = 2.5;
        ctx.stroke();
        ctx.fillStyle = "#3e1420";
        ctx.beginPath();
        ctx.moveTo(-enemy.radius * 0.55, -enemy.radius * 0.58);
        ctx.lineTo(-enemy.radius * 0.78, -enemy.radius * 1.2);
        ctx.lineTo(-enemy.radius * 0.25, -enemy.radius * 0.84);
        ctx.closePath();
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(enemy.radius * 0.55, -enemy.radius * 0.58);
        ctx.lineTo(enemy.radius * 0.78, -enemy.radius * 1.2);
        ctx.lineTo(enemy.radius * 0.25, -enemy.radius * 0.84);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = "#fff1bd";
        ctx.beginPath();
        ctx.ellipse(-enemy.radius * 0.25, -enemy.radius * 0.08, 7, 5, 0, 0, TAU);
        ctx.ellipse(enemy.radius * 0.25, -enemy.radius * 0.08, 7, 5, 0, 0, TAU);
        ctx.fill();
        ctx.fillStyle = "#5b1f2a";
        ctx.beginPath();
        ctx.ellipse(-enemy.radius * 0.25, -enemy.radius * 0.06, 3, 3, 0, 0, TAU);
        ctx.ellipse(enemy.radius * 0.25, -enemy.radius * 0.06, 3, 3, 0, 0, TAU);
        ctx.fill();
        ctx.fillStyle = "#ffd56f";
        ctx.beginPath();
        ctx.moveTo(-20, -enemy.radius * 0.9);
        ctx.lineTo(-13, -enemy.radius * 1.22);
        ctx.lineTo(-3, -enemy.radius * 0.93);
        ctx.lineTo(6, -enemy.radius * 1.25);
        ctx.lineTo(19, -enemy.radius * 0.92);
        ctx.lineTo(10, -enemy.radius * 0.7);
        ctx.lineTo(-12, -enemy.radius * 0.7);
        ctx.closePath();
        ctx.fill();
      } else if (EXPANSION && EXPANSION.drawExtraEnemy && EXPANSION.drawExtraEnemy(ctx, enemy, time)) {
        /* rendered by survivor_expansion.js */
      } else if (enemy.type === "slime" || enemy.type === "split" || enemy.type === "splitling") {
        const squash = 0.9 + Math.sin(time * 5 + enemy.seed) * 0.08;
        const gradient = ctx.createRadialGradient(-enemy.radius * 0.32, -enemy.radius * 0.38, 2, 0, 0, enemy.radius);
        gradient.addColorStop(0, "rgba(255,255,255,.85)");
        gradient.addColorStop(0.22, enemy.color);
        gradient.addColorStop(1, enemy.dark);
        ctx.fillStyle = flash ? "#fff6eb" : gradient;
        ctx.beginPath();
        ctx.ellipse(0, enemy.radius * 0.08, enemy.radius * (1.02 / squash), enemy.radius * squash, 0, 0, TAU);
        ctx.fill();
        ctx.fillStyle = "rgba(255,255,255,.44)";
        ctx.beginPath();
        ctx.ellipse(-enemy.radius * 0.3, -enemy.radius * 0.3, enemy.radius * 0.2, enemy.radius * 0.13, -0.5, 0, TAU);
        ctx.fill();
        if (enemy.type === "split" || enemy.type === "splitling") {
          ctx.strokeStyle = "rgba(255,255,255,.3)";
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(-enemy.radius * 0.48, -enemy.radius * 0.2);
          ctx.quadraticCurveTo(0, enemy.radius * 0.1, enemy.radius * 0.48, -enemy.radius * 0.2);
          ctx.stroke();
          ctx.fillStyle = "rgba(255,255,255,.28)";
          ctx.beginPath();
          ctx.arc(enemy.radius * 0.3, enemy.radius * 0.25, enemy.radius * 0.14, 0, TAU);
          ctx.arc(-enemy.radius * 0.35, enemy.radius * 0.32, enemy.radius * 0.1, 0, TAU);
          ctx.fill();
        }
        ctx.fillStyle = "#17423b";
        ctx.beginPath();
        ctx.arc(-5, -2, 2.2, 0, TAU);
        ctx.arc(5, -2, 2.2, 0, TAU);
        ctx.fill();
      } else if (enemy.type === "boar") {
        const bob = Math.sin(time * 7 + enemy.seed) * 1.7;
        ctx.translate(0, bob);
        const gradient = ctx.createLinearGradient(0, -enemy.radius, 0, enemy.radius);
        gradient.addColorStop(0, "#e5b184");
        gradient.addColorStop(0.55, enemy.color);
        gradient.addColorStop(1, enemy.dark);
        ctx.fillStyle = flash ? "#fff2dd" : gradient;
        ctx.beginPath();
        ctx.ellipse(0, 0, enemy.radius * 1.2, enemy.radius * 0.73, -0.08, 0, TAU);
        ctx.fill();
        ctx.fillStyle = "#7b4b37";
        ctx.beginPath();
        ctx.ellipse(enemy.radius * 0.85, 2, enemy.radius * 0.35, enemy.radius * 0.28, 0.1, 0, TAU);
        ctx.fill();
        ctx.fillStyle = "#fff1d6";
        ctx.beginPath();
        ctx.moveTo(enemy.radius * 0.88, -3);
        ctx.lineTo(enemy.radius * 1.17, 0);
        ctx.lineTo(enemy.radius * 0.83, 4);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = "#21140f";
        ctx.beginPath();
        ctx.arc(enemy.radius * 0.05, -enemy.radius * 0.26, 2.5, 0, TAU);
        ctx.fill();
        ctx.strokeStyle = "#5c3425";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(-enemy.radius * 0.6, enemy.radius * 0.45);
        ctx.lineTo(-enemy.radius * 0.52, enemy.radius * 0.82);
        ctx.moveTo(enemy.radius * 0.35, enemy.radius * 0.43);
        ctx.lineTo(enemy.radius * 0.43, enemy.radius * 0.82);
        ctx.stroke();
        if (enemy.chargeState === "windup") {
          ctx.strokeStyle = "rgba(255, 177, 112, .7)";
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(0, 0, enemy.radius + 8 + Math.sin(time * 18) * 2, 0, TAU);
          ctx.stroke();
        }
      } else if (enemy.type === "imp") {
        const hover = Math.sin(time * 3.4 + enemy.seed) * 4;
        ctx.translate(0, hover - 4);
        const aura = ctx.createRadialGradient(0, 0, 4, 0, 0, enemy.radius + 11);
        aura.addColorStop(0, "rgba(164, 112, 255, .2)");
        aura.addColorStop(1, "rgba(164, 112, 255, 0)");
        ctx.fillStyle = aura;
        ctx.beginPath();
        ctx.arc(0, 0, enemy.radius + 11, 0, TAU);
        ctx.fill();
        ctx.fillStyle = flash ? "#fff4ff" : enemy.dark;
        ctx.beginPath();
        ctx.moveTo(-enemy.radius * 0.8, enemy.radius * 0.4);
        ctx.quadraticCurveTo(-enemy.radius * 0.4, -enemy.radius, 0, -enemy.radius * 0.72);
        ctx.quadraticCurveTo(enemy.radius * 0.52, -enemy.radius, enemy.radius * 0.84, enemy.radius * 0.38);
        ctx.quadraticCurveTo(0, enemy.radius * 1.08, -enemy.radius * 0.8, enemy.radius * 0.4);
        ctx.fill();
        ctx.fillStyle = enemy.color;
        ctx.beginPath();
        ctx.arc(0, 0, enemy.radius * 0.63, 0, TAU);
        ctx.fill();
        ctx.fillStyle = "#2b1646";
        ctx.beginPath();
        ctx.arc(-5, -2, 2.4, 0, TAU);
        ctx.arc(5, -2, 2.4, 0, TAU);
        ctx.fill();
        ctx.strokeStyle = "#ffdf95";
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(0, 5, 5, 0.15, Math.PI - 0.15);
        ctx.stroke();
        ctx.fillStyle = "#ffd56f";
        ctx.beginPath();
        ctx.arc(0, -enemy.radius - 5, 3.5, 0, TAU);
        ctx.fill();
      } else if (enemy.type === "mage") {
        const hover = Math.sin(time * 3 + enemy.seed) * 3;
        ctx.translate(0, hover - 7);
        const aura = ctx.createRadialGradient(0, 0, 3, 0, 0, enemy.radius + 16);
        aura.addColorStop(0, "rgba(99, 216, 255, .25)");
        aura.addColorStop(1, "rgba(99, 216, 255, 0)");
        ctx.fillStyle = aura;
        ctx.beginPath();
        ctx.arc(0, 0, enemy.radius + 16, 0, TAU);
        ctx.fill();
        ctx.fillStyle = flash ? "#f0feff" : enemy.dark;
        ctx.beginPath();
        ctx.moveTo(-enemy.radius * 0.72, enemy.radius * 0.88);
        ctx.quadraticCurveTo(-enemy.radius * 0.55, -enemy.radius * 0.5, 0, -enemy.radius * 0.86);
        ctx.quadraticCurveTo(enemy.radius * 0.62, -enemy.radius * 0.44, enemy.radius * 0.74, enemy.radius * 0.9);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = enemy.color;
        ctx.beginPath();
        ctx.arc(0, -enemy.radius * 0.15, enemy.radius * 0.48, 0, TAU);
        ctx.fill();
        ctx.fillStyle = "#102d43";
        ctx.beginPath();
        ctx.arc(-6, -enemy.radius * 0.2, 2.5, 0, TAU);
        ctx.arc(6, -enemy.radius * 0.2, 2.5, 0, TAU);
        ctx.fill();
        ctx.strokeStyle = "#d8fbff";
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(enemy.radius * 0.63, enemy.radius * 0.22);
        ctx.lineTo(enemy.radius * 0.94, -enemy.radius * 0.46);
        ctx.stroke();
        ctx.fillStyle = "#8ff5ff";
        ctx.shadowColor = "#63d8ff";
        ctx.shadowBlur = 15;
        ctx.beginPath();
        ctx.arc(enemy.radius * 0.98, -enemy.radius * 0.5, 4.4 + Math.sin(time * 4) * 0.8, 0, TAU);
        ctx.fill();
        ctx.shadowBlur = 0;
      } else if (enemy.type === "crab") {
        const wobble = Math.sin(time * 4 + enemy.seed) * 2;
        ctx.fillStyle = enemy.dark;
        ctx.beginPath();
        ctx.ellipse(0, 2, enemy.radius * 1.1, enemy.radius * 0.72, 0, 0, TAU);
        ctx.fill();
        ctx.fillStyle = flash ? "#fff1e7" : enemy.color;
        ctx.beginPath();
        ctx.ellipse(0, 0, enemy.radius, enemy.radius * 0.58, 0.05, 0, TAU);
        ctx.fill();
        ctx.strokeStyle = "rgba(255, 235, 218, .4)";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(0, 0, enemy.radius * 0.7, 0.1, Math.PI - 0.1);
        ctx.stroke();
        for (const side of [-1, 1]) {
          const clawX = side * (enemy.radius * 0.92 + wobble * 0.4);
          ctx.fillStyle = enemy.dark;
          ctx.beginPath();
          ctx.ellipse(clawX, 2, enemy.radius * 0.34, enemy.radius * 0.23, side * 0.3, 0, TAU);
          ctx.fill();
          ctx.fillStyle = "#f1af82";
          ctx.beginPath();
          ctx.arc(clawX + side * 4, 1, 3.2, 0, TAU);
          ctx.fill();
        }
        ctx.fillStyle = "#3b1822";
        ctx.beginPath();
        ctx.arc(-7, -5, 2.3, 0, TAU);
        ctx.arc(7, -5, 2.3, 0, TAU);
        ctx.fill();
        ctx.strokeStyle = "rgba(255, 222, 186, .28)";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, enemy.radius + 5, 0.15, Math.PI - 0.15);
        ctx.stroke();
      }

      if (frozen) {
        ctx.fillStyle = "rgba(164, 236, 255, .25)";
        ctx.beginPath();
        ctx.ellipse(0, 0, enemy.radius * 1.05, enemy.radius * 0.92, 0, 0, TAU);
        ctx.fill();
        ctx.strokeStyle = "rgba(220, 251, 255, .75)";
        ctx.lineWidth = 1.5;
        for (let i = 0; i < 4; i += 1) {
          const a = (i / 4) * TAU + time * 0.4;
          ctx.beginPath();
          ctx.moveTo(Math.cos(a) * enemy.radius * 0.4, Math.sin(a) * enemy.radius * 0.4);
          ctx.lineTo(Math.cos(a) * enemy.radius * 1.15, Math.sin(a) * enemy.radius * 1.15);
          ctx.stroke();
        }
      }

      if (enemy.elite) {
        const pulse = 0.6 + 0.4 * Math.sin(time * 4 + enemy.seed);
        ctx.strokeStyle = `rgba(255, 207, 111, ${0.3 + pulse * 0.3})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, enemy.radius + 8, 0, TAU);
        ctx.stroke();
      }
      if (enemy.hp < enemy.maxHp && !enemy.isBoss) {
        drawEnemyHealth(enemy, -enemy.radius - 14, enemy.radius * 1.75, 4);
      }
      ctx.restore();
      if (enemy.isBoss && enemy.hp < enemy.maxHp) {
        ctx.save();
        ctx.translate(enemy.x, enemy.y);
        drawEnemyHealth(enemy, -enemy.radius - 22, enemy.radius * 1.75, 7);
        ctx.restore();
      }
    }

    function drawEnemyHealth(enemy, y, width, height) {
      const percent = clamp(enemy.hp / Math.max(1, enemy.maxHp), 0, 1);
      ctx.fillStyle = "rgba(5, 12, 14, .7)";
      roundedRectPath(ctx, -width / 2, y, width, height, height / 2);
      ctx.fill();
      ctx.fillStyle = enemy.isBoss ? "#ff795f" : "#ffd16d";
      roundedRectPath(ctx, -width / 2 + 1, y + 1, Math.max(0, (width - 2) * percent), height - 2, (height - 2) / 2);
      ctx.fill();
    }

    function drawPlayer(time) {
      const blink = player.invuln > 0 && Math.floor(time * 18) % 2 === 0;
      const bob = player.moving ? Math.sin(player.bob) * 2.4 : Math.sin(time * 2.1) * 1.1;
      ctx.save();
      ctx.translate(player.x, player.y + bob);
      ctx.fillStyle = "rgba(0, 0, 0, .42)";
      ctx.beginPath();
      ctx.ellipse(0, 30, 30, 10, 0, 0, TAU);
      ctx.fill();

      const aura = ctx.createRadialGradient(0, 0, 20, 0, 0, 57);
      aura.addColorStop(0, "rgba(255, 190, 90, .16)");
      aura.addColorStop(0.62, "rgba(255, 145, 63, .2)");
      aura.addColorStop(1, "rgba(255, 133, 55, 0)");
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(0, 0, 57, 0, TAU);
      ctx.fill();

      ctx.strokeStyle = "rgba(255, 221, 155, .58)";
      ctx.lineWidth = 1.5;
      ctx.setLineDash([10, 9]);
      ctx.lineDashOffset = -time * 18;
      ctx.beginPath();
      ctx.arc(0, 0, 39, 0, TAU);
      ctx.stroke();
      ctx.setLineDash([]);

      const faceFlip = player.facingX < -0.05 ? -1 : 1;
      ctx.save();
      if (blink) ctx.globalAlpha = 0.7;
      ctx.scale(faceFlip, 1);
      const ring = ctx.createRadialGradient(-9, -12, 4, 0, 0, 30);
      ring.addColorStop(0, "#ffd89b");
      ring.addColorStop(0.52, "#e5813e");
      ring.addColorStop(1, "#6d2f1c");
      ctx.fillStyle = ring;
      ctx.beginPath();
      ctx.arc(0, 0, 28, 0, TAU);
      ctx.fill();
      ctx.save();
      ctx.beginPath();
      ctx.arc(0, 0, 25, 0, TAU);
      ctx.clip();
      if (avatar.ready && !avatar.failed) {
        ctx.drawImage(avatar.image, -32, -32, 64, 64);
      } else {
        ctx.fillStyle = "#b86b3d";
        ctx.fillRect(-30, -30, 60, 60);
        ctx.fillStyle = "#fff0cb";
        ctx.font = "bold 25px system-ui, sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("噜", 0, 2);
      }
      if (player.hurtFlash > 0) {
        ctx.fillStyle = `rgba(255, 69, 48, ${Math.min(0.7, player.hurtFlash * 2)})`;
        ctx.fillRect(-30, -30, 60, 60);
      }
      ctx.restore();
      ctx.strokeStyle = "rgba(255, 244, 210, .86)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 25, 0, TAU);
      ctx.stroke();
      ctx.restore();

      ctx.save();
      ctx.rotate(Math.atan2(player.moveY, player.moveX));
      ctx.fillStyle = player.moving ? "rgba(255, 173, 88, .74)" : "rgba(255, 173, 88, .3)";
      ctx.beginPath();
      ctx.moveTo(-22, -8);
      ctx.lineTo(-43 - (player.moving ? Math.sin(time * 12) * 5 : 0), 0);
      ctx.lineTo(-22, 8);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      const shieldAngle = time * 1.3;
      ctx.strokeStyle = "rgba(131, 245, 224, .35)";
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(0, 0, 32, shieldAngle, shieldAngle + 1.25);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, 32, shieldAngle + Math.PI, shieldAngle + Math.PI + 0.8);
      ctx.stroke();
      ctx.restore();
    }

    function drawOrbitWeapons(time) {
      const weapon = weapons.get("orbit");
      if (!weapon) return;
      const level = clamp(weapon.level || 1, 1, WEAPON_EVOLUTION_LEVEL);
      const count = orbitCount(level);
      const evolved = level >= WEAPON_EVOLUTION_LEVEL;
      const dual = level >= 5;
      const radius = 74 + level * 4.2 + (evolved ? 12 : 0);
      const parry = passives.get("parry");
      const parryReady = Boolean(parry && parry.cooldown <= 0);
      const fx = tierFx(level);

      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      ctx.strokeStyle = fx.main;
      ctx.globalAlpha = 0.2 + level * 0.015;
      ctx.lineWidth = 1.1 + level * 0.14;
      if (dual) {
        ctx.beginPath();
        ctx.arc(player.x, player.y, radius * 1.08, 0, TAU);
        ctx.stroke();
        ctx.strokeStyle = "rgba(255, 225, 154, .09)";
        ctx.beginPath();
        ctx.arc(player.x, player.y, radius * 0.72, 0, TAU);
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.arc(player.x, player.y, radius, 0, TAU);
        ctx.stroke();
      }
      ctx.restore();

      if (evolved && weapon.positions.length >= 6) {
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        ctx.beginPath();
        for (let i = 0; i < weapon.positions.length; i += 1) {
          const orb = weapon.positions[i];
          if (i === 0) ctx.moveTo(orb.x, orb.y);
          else ctx.lineTo(orb.x, orb.y);
        }
        ctx.closePath();
        ctx.strokeStyle = `rgba(255, 146, 66, ${0.26 + Math.sin(time * 5) * 0.08})`;
        ctx.lineWidth = 2;
        ctx.shadowColor = "#ff7a2f";
        ctx.shadowBlur = 18;
        ctx.stroke();
        const starFill = ctx.createRadialGradient(player.x, player.y, 24, player.x, player.y, radius * 1.25);
        starFill.addColorStop(0, "rgba(255, 194, 88, .045)");
        starFill.addColorStop(0.72, "rgba(255, 108, 43, .09)");
        starFill.addColorStop(1, "rgba(255, 84, 32, 0)");
        ctx.fillStyle = starFill;
        ctx.fill();
        ctx.restore();
      }

      for (const orb of weapon.positions) {
        const trail = orb.trail || [];
        if (trail.length > 1) {
          ctx.save();
          ctx.globalCompositeOperation = "lighter";
          ctx.lineCap = "round";
          ctx.lineJoin = "round";
          const head = trail[trail.length - 1];
          const tail = trail[0];
          const gradient = ctx.createLinearGradient(tail.x, tail.y, head.x, head.y);
          gradient.addColorStop(0, "rgba(255, 255, 255, 0)");
          gradient.addColorStop(0.45, fx.glow);
          gradient.addColorStop(1, fx.rainbow ? `hsl(${(time * 200 + level * 35) % 360}, 95%, 72%)` : fx.main);
          ctx.strokeStyle = gradient;
          ctx.shadowColor = fx.glow;
          ctx.shadowBlur = 10 + level * 1.4;
          for (let width = 3; width >= 1; width -= 1) {
            ctx.globalAlpha = width === 3 ? 0.18 : (width === 2 ? 0.38 : 0.7);
            ctx.lineWidth = width * 3.1;
            ctx.beginPath();
            for (let i = 0; i < trail.length; i += 1) {
              const point = trail[i];
              if (i === 0) ctx.moveTo(point.x, point.y);
              else {
                const prev = trail[i - 1];
                ctx.quadraticCurveTo(prev.x, prev.y, (prev.x + point.x) / 2, (prev.y + point.y) / 2);
              }
            }
            ctx.lineTo(head.x, head.y);
            ctx.stroke();
          }
          ctx.globalAlpha = 1;
          for (let i = 0; i < trail.length; i += 1) {
            const point = trail[i];
            const fade = (i + 1) / trail.length;
            ctx.fillStyle = i % 2 === 0 ? "#ffe8a2" : (evolved ? "#ff9c4f" : "#ffb95c");
            ctx.globalAlpha = fade * fade * (evolved ? 0.52 : 0.34);
            ctx.beginPath();
            ctx.arc(point.x, point.y, 1.3 + fade * 2.2, 0, TAU);
            ctx.fill();
          }
          ctx.restore();
        }

        ctx.save();
        ctx.translate(orb.x, orb.y);
        const bodyRadius = orb.radius || 11;
        const glow = ctx.createRadialGradient(0, 0, 1, 0, 0, bodyRadius * (evolved ? 3.5 : 2.8));
        glow.addColorStop(0, evolved ? "rgba(255, 250, 204, .98)" : "rgba(255, 234, 157, .94)");
        glow.addColorStop(0.24, evolved ? "rgba(255, 170, 72, .82)" : "rgba(255, 177, 71, .62)");
        glow.addColorStop(0.62, "rgba(255, 113, 37, .24)");
        glow.addColorStop(1, "rgba(255, 103, 32, 0)");
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(0, 0, bodyRadius * (evolved ? 3.4 : 2.9), 0, TAU);
        ctx.fill();

        if (parryReady) {
          ctx.strokeStyle = `rgba(184, 255, 232, ${0.55 + Math.sin(time * 6) * 0.2})`;
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.arc(0, 0, bodyRadius + 5.2, 0, TAU);
          ctx.stroke();
          ctx.fillStyle = "rgba(210, 255, 245, .16)";
          ctx.beginPath();
          ctx.arc(0, 0, bodyRadius + 4.5, 0, TAU);
          ctx.fill();
        }

        const body = ctx.createRadialGradient(-bodyRadius * 0.38, -bodyRadius * 0.46, 1, 0, 0, bodyRadius * 1.15);
        body.addColorStop(0, "#fffce0");
        body.addColorStop(0.2, evolved ? "#ffe477" : "#ffd56e");
        body.addColorStop(0.58, evolved ? "#ff8d3f" : "#ffa62f");
        body.addColorStop(1, evolved ? "#8e2d16" : "#a95313");
        ctx.fillStyle = body;
        ctx.beginPath();
        ctx.arc(0, 0, bodyRadius, 0, TAU);
        ctx.fill();
        ctx.strokeStyle = evolved ? "rgba(255, 243, 177, .95)" : "rgba(255, 240, 184, .75)";
        ctx.lineWidth = 1.6;
        ctx.stroke();
        ctx.fillStyle = "rgba(255,255,255,.86)";
        ctx.beginPath();
        ctx.ellipse(-bodyRadius * 0.32, -bodyRadius * 0.36, bodyRadius * 0.25, bodyRadius * 0.16, -0.55, 0, TAU);
        ctx.fill();
        ctx.strokeStyle = "rgba(111, 43, 10, .22)";
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(bodyRadius * 0.18, bodyRadius * 0.1, bodyRadius * 0.63, 0.2, Math.PI * 1.35);
        ctx.stroke();

        if (evolved) {
          ctx.strokeStyle = "rgba(255, 207, 92, .65)";
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(0, 0, bodyRadius + 4 + Math.sin(time * 8 + orb.angle) * 1.6, 0, TAU);
          ctx.stroke();
          for (let i = 0; i < 4; i += 1) {
            const a = time * 3.4 + orb.angle + (i / 4) * TAU;
            ctx.fillStyle = i % 2 ? "rgba(255, 111, 46, .75)" : "rgba(255, 215, 106, .85)";
            ctx.beginPath();
            ctx.ellipse(Math.cos(a) * (bodyRadius + 5), Math.sin(a) * (bodyRadius + 5), 3, 1.6, a, 0, TAU);
            ctx.fill();
          }
        }
        ctx.restore();
      }
    }

    function drawMissiles() {
      for (const missile of missiles) {
        const lvl = missile.level || 1;
        const fx = tierFx(lvl);
        const mainCol = fx.rainbow ? `hsl(${(visualTime * 220) % 360}, 95%, 70%)` : fx.main;
        ctx.save();
        ctx.translate(missile.x, missile.y);
        ctx.rotate(missile.angle);
        const glowR = 16 + lvl * 1.4;
        const glow = ctx.createRadialGradient(0, 0, 1, 0, 0, glowR);
        glow.addColorStop(0, fx.core);
        glow.addColorStop(0.45, mainCol);
        glow.addColorStop(1, "rgba(0,0,0,0)");
        ctx.globalAlpha = 0.65;
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(0, 0, glowR, 0, TAU);
        ctx.fill();
        ctx.globalAlpha = 1;
        if (fx.star >= 4) {
          const pts = fx.star * 2;
          ctx.rotate(-missile.angle + visualTime * 5);
          ctx.fillStyle = fx.rim;
          ctx.beginPath();
          for (let i = 0; i < pts; i += 1) {
            const a = (i / pts) * TAU;
            const radius = i % 2 === 0 ? (8.5 + lvl * 0.45) : 3.8;
            const x = Math.cos(a) * radius;
            const y = Math.sin(a) * radius;
            if (i === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          ctx.closePath();
          ctx.fill();
          ctx.rotate(missile.angle - visualTime * 5);
        }
        ctx.fillStyle = mainCol;
        ctx.beginPath();
        ctx.ellipse(0, 0, 8.2 + lvl * 0.35, 5.8 + lvl * 0.25, 0, 0, TAU);
        ctx.fill();
        ctx.fillStyle = fx.core;
        ctx.beginPath();
        ctx.arc(2, -1.8, 2.7, 0, TAU);
        ctx.fill();
        ctx.strokeStyle = fx.rim;
        ctx.lineWidth = 1.4 + lvl * 0.16;
        ctx.beginPath();
        ctx.moveTo(-7, 0);
        ctx.lineTo(-15 - lvl * 1.8, 0);
        ctx.stroke();
        ctx.restore();
      }
    }

    function drawFireballs(time) {
      for (const fireball of fireballs) {
        const height = Math.sin(clamp(fireball.age / fireball.duration, 0, 1) * Math.PI) * fireball.arc;
        ctx.save();
        ctx.globalAlpha = 0.23;
        ctx.fillStyle = "#060b0d";
        ctx.beginPath();
        ctx.ellipse(fireball.x, fireball.ty, 17 + height * 0.08, 6, 0, 0, TAU);
        ctx.fill();
        ctx.restore();

        ctx.save();
        ctx.translate(fireball.x, fireball.y);
        ctx.rotate(time * fireball.spin);
        const lvl = fireball.level || 1;
        const fx = tierFx(lvl);
        const mainCol = fx.rainbow ? `hsl(${(time * 200) % 360}, 95%, 68%)` : fx.main;
        const glowR = 20 + lvl * 2.2;
        const glow = ctx.createRadialGradient(0, 0, 1, 0, 0, glowR);
        glow.addColorStop(0, fx.core);
        glow.addColorStop(0.32, mainCol);
        glow.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(0, 0, glowR, 0, TAU);
        ctx.fill();
        const bodyR = 9 + lvl * 0.6;
        const body = ctx.createRadialGradient(-3, -4, 1, 0, 0, bodyR);
        body.addColorStop(0, fx.core);
        body.addColorStop(0.45, mainCol);
        body.addColorStop(1, fx.glow);
        ctx.fillStyle = body;
        ctx.beginPath();
        ctx.arc(0, 0, bodyR, 0, TAU);
        ctx.fill();
        for (let r = 0; r < fx.rings; r += 1) {
          ctx.strokeStyle = r === 0 ? fx.rim : mainCol;
          ctx.lineWidth = Math.max(1.2, 2.2 - r * 0.4);
          ctx.beginPath();
          ctx.arc(0, 0, bodyR + 3 + r * 4.5 + Math.sin(time * 12 + r) * 1.4, time * (3 + r), time * (3 + r) + Math.PI * (r === 0 ? 2 : 1.25));
          ctx.stroke();
        }
        ctx.restore();
      }
    }

    function drawLasers() {
      for (const laser of lasers) {
        const lvl = laser.level || (laser.evolved ? 10 : 1);
        const fx = tierFx(lvl);
        const mainCol = fx.rainbow ? `hsl(${(visualTime * 260) % 360}, 95%, 72%)` : fx.main;
        const len = 30 + lvl * 3.8;
        ctx.save();
        ctx.strokeStyle = mainCol;
        ctx.lineWidth = 2.8 * fx.widthMul;
        ctx.shadowColor = fx.glow;
        ctx.shadowBlur = 12 + lvl * 1.8;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(laser.x - Math.cos(laser.angle) * len, laser.y - Math.sin(laser.angle) * len);
        ctx.lineTo(laser.x, laser.y);
        ctx.stroke();
        if (lvl >= 2 || laser.evolved) {
          ctx.strokeStyle = fx.core;
          ctx.lineWidth = Math.max(1.4, 2.8 * fx.widthMul * 0.38);
          ctx.beginPath();
          ctx.moveTo(laser.x - Math.cos(laser.angle) * (len * 0.85), laser.y - Math.sin(laser.angle) * (len * 0.85));
          ctx.lineTo(laser.x, laser.y);
          ctx.stroke();
        }
        for (const trail of laser.trail) {
          if (trail.life <= 0) continue;
          ctx.globalAlpha = (trail.life / 0.15) * 0.36;
          ctx.fillStyle = fx.rim;
          ctx.beginPath();
          ctx.arc(trail.x, trail.y, 2.5 + lvl * 0.32, 0, TAU);
          ctx.fill();
        }
        ctx.restore();
      }
    }

    function drawBolts() {
      for (const bolt of bolts) {
        const alpha = clamp(bolt.life / bolt.maxLife, 0, 1);
        const lvl = bolt.level || (bolt.evolved ? 6 : 1);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.strokeStyle = bolt.color;
        ctx.lineWidth = bolt.evolved ? 5.2 : 2.3 + lvl * 0.55;
        ctx.shadowColor = bolt.color;
        ctx.shadowBlur = 14 + lvl * 3;
        ctx.lineCap = "round";
        for (const segment of bolt.segments) {
          if (!segment.points || segment.points.length < 2) continue;
          ctx.beginPath();
          ctx.moveTo(segment.points[0].x, segment.points[0].y);
          for (let i = 1; i < segment.points.length; i += 1) {
            ctx.lineTo(segment.points[i].x, segment.points[i].y);
          }
          ctx.stroke();
          if (lvl >= 2) {
            ctx.save();
            ctx.strokeStyle = "#ffffff";
            ctx.lineWidth = Math.max(1.1, (2.3 + lvl * 0.55) * 0.34);
            ctx.stroke();
            ctx.restore();
          }
        }
        ctx.restore();
      }
    }

    function drawRings() {
      for (const ring of rings) {
        const alpha = clamp(ring.life / ring.maxLife, 0, 1);
        ctx.save();
        ctx.globalAlpha = alpha * 0.78;
        ctx.strokeStyle = ring.color;
        ctx.lineWidth = ring.width;
        ctx.shadowColor = ring.color;
        ctx.shadowBlur = 16;
        ctx.beginPath();
        ctx.arc(ring.x, ring.y, Math.max(2, ring.radius), 0, TAU);
        ctx.stroke();
        ctx.restore();
      }
    }

    function drawZones(time) {
      for (const zone of zones) {
        const alpha = clamp(zone.life / zone.maxLife, 0, 1);
        const gradient = ctx.createRadialGradient(zone.x, zone.y, 12, zone.x, zone.y, zone.radius);
        if (zone.frost) {
          gradient.addColorStop(0, `rgba(235, 253, 255, ${0.2 * alpha})`);
          gradient.addColorStop(0.52, `rgba(126, 230, 255, ${0.15 * alpha})`);
          gradient.addColorStop(0.86, `rgba(88, 174, 255, ${0.08 * alpha})`);
          gradient.addColorStop(1, "rgba(80, 166, 255, 0)");
        } else {
          gradient.addColorStop(0, `rgba(255, 230, 149, ${0.17 * alpha})`);
          gradient.addColorStop(0.52, `rgba(255, 135, 63, ${0.14 * alpha})`);
          gradient.addColorStop(0.86, `rgba(255, 81, 50, ${0.08 * alpha})`);
          gradient.addColorStop(1, "rgba(255, 90, 40, 0)");
        }
        ctx.fillStyle = gradient;
        ctx.beginPath();
        ctx.arc(zone.x, zone.y, zone.radius, 0, TAU);
        ctx.fill();
        ctx.strokeStyle = zone.frost ? `rgba(196, 247, 255, ${0.33 * alpha})` : `rgba(255, 206, 119, ${0.3 * alpha})`;
        ctx.lineWidth = 2;
        ctx.setLineDash([14, 11]);
        ctx.lineDashOffset = -time * 24;
        ctx.beginPath();
        ctx.arc(zone.x, zone.y, zone.radius - 5, 0, TAU);
        ctx.stroke();
        ctx.setLineDash([]);
      }
    }

    function drawParticles() {
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      for (const p of particles) {
        const alpha = clamp(p.life / p.maxLife, 0, 1);
        const size = p.size * (0.4 + alpha * 0.6);
        ctx.globalAlpha = alpha;
        ctx.fillStyle = p.color;
        if (p.shape === "star") {
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rotation || 0);
          ctx.beginPath();
          for (let i = 0; i < 8; i += 1) {
            const radius = i % 2 === 0 ? size * 2.1 : size * 0.58;
            const angle = (i / 8) * TAU;
            const px = Math.cos(angle) * radius;
            const py = Math.sin(angle) * radius;
            if (i === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        } else if (p.shape === "shard") {
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rotation || 0);
          ctx.beginPath();
          ctx.moveTo(0, -size * 1.7);
          ctx.lineTo(size * 0.85, 0);
          ctx.lineTo(0, size * 1.7);
          ctx.lineTo(-size * 0.85, 0);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        } else {
          ctx.beginPath();
          ctx.arc(p.x, p.y, size, 0, TAU);
          ctx.fill();
        }
      }
      ctx.restore();
      ctx.globalAlpha = 1;
    }

    function drawFloaters() {
      for (const f of floaters) {
        const alpha = clamp(f.life / f.maxLife, 0, 1);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.font = `${f.crit ? "900" : "800"} ${f.size}px "Microsoft YaHei UI", "PingFang SC", system-ui, sans-serif`;
        ctx.lineWidth = f.crit ? 4 : 3;
        ctx.strokeStyle = "rgba(15, 20, 18, .68)";
        ctx.strokeText(f.text, f.x, f.y);
        ctx.fillStyle = f.color;
        if (f.crit) {
          ctx.shadowColor = "rgba(255, 197, 72, .9)";
          ctx.shadowBlur = 15;
        }
        ctx.fillText(f.text, f.x, f.y);
        ctx.restore();
      }
    }

    function drawEnemyShots() {
      for (const shot of enemyShots) {
        ctx.save();
        ctx.translate(shot.x, shot.y);
        const friendly = shot.friendly;
        const radius = shot.radius || 6;
        const glow = ctx.createRadialGradient(0, 0, 1, 0, 0, radius * 4);
        glow.addColorStop(0, friendly ? "rgba(204, 255, 246, .96)" : "rgba(255, 244, 255, .8)");
        glow.addColorStop(0.34, shot.color);
        glow.addColorStop(1, friendly ? "rgba(124, 255, 228, 0)" : "rgba(108, 35, 150, 0)");
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(0, 0, radius * 3.7, 0, TAU);
        ctx.fill();
        ctx.rotate(shot.spin || 0);
        ctx.beginPath();
        ctx.moveTo(0, -radius * 1.35);
        ctx.lineTo(radius * 0.88, -radius * 0.25);
        ctx.lineTo(radius * 0.48, radius);
        ctx.lineTo(-radius * 0.48, radius);
        ctx.lineTo(-radius * 0.88, -radius * 0.25);
        ctx.closePath();
        const gem = ctx.createLinearGradient(-radius, -radius, radius, radius);
        gem.addColorStop(0, "#ffffff");
        gem.addColorStop(0.3, shot.color);
        gem.addColorStop(1, friendly ? "#2d8f86" : "#49176f");
        ctx.fillStyle = gem;
        ctx.fill();
        ctx.strokeStyle = "rgba(255,255,255,.6)";
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.fillStyle = "rgba(255,255,255,.8)";
        ctx.beginPath();
        ctx.arc(0, 0, radius * 0.27, 0, TAU);
        ctx.fill();
        ctx.restore();
      }
    }

    function drawBoomerangs() {
      for (const boomerang of boomerangs) {
        ctx.save();
        ctx.translate(boomerang.x, boomerang.y);
        ctx.rotate(boomerang.rotation);
        const bfx = tierFx(boomerang.level || (boomerang.evolved ? 10 : 1));
        const bMain = bfx.rainbow ? `hsl(${(visualTime * 230) % 360}, 95%, 70%)` : bfx.main;
        ctx.shadowColor = bfx.glow;
        ctx.shadowBlur = 12 + (boomerang.level || 1) * 1.6;
        const gradient = ctx.createLinearGradient(-boomerang.radius, 0, boomerang.radius, 0);
        gradient.addColorStop(0, bfx.core);
        gradient.addColorStop(0.45, bMain);
        gradient.addColorStop(1, bfx.glow);
        ctx.strokeStyle = gradient;
        ctx.lineWidth = 4.6 * bfx.widthMul;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.arc(0, 0, boomerang.radius, -1.15, 1.15);
        ctx.stroke();
        ctx.strokeStyle = "rgba(255,255,255,.55)";
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.arc(0, 0, boomerang.radius + 2.5, -0.95, 0.95);
        ctx.stroke();
        ctx.strokeStyle = boomerang.evolved ? "rgba(255, 220, 112, .5)" : "rgba(255, 177, 88, .38)";
        ctx.lineWidth = 1.2;
        for (let i = -2; i <= 2; i += 1) {
          const a = i * 0.38;
          ctx.beginPath();
          ctx.moveTo(Math.cos(a) * (boomerang.radius - 4), Math.sin(a) * (boomerang.radius - 4));
          ctx.lineTo(Math.cos(a) * (boomerang.radius + 4), Math.sin(a) * (boomerang.radius + 4));
          ctx.stroke();
        }
        if (boomerang.evolved) {
          ctx.strokeStyle = "rgba(255, 235, 160, .5)";
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.arc(0, 0, boomerang.radius + 8, -2.4, 2.4);
          ctx.stroke();
        }
        ctx.restore();
      }
    }

    function drawSlashes() {
      for (const slash of slashes) {
        const alpha = clamp(slash.life / slash.maxLife, 0, 1);
        ctx.save();
        ctx.translate(slash.x, slash.y);
        ctx.rotate(slash.angle);
        ctx.globalAlpha = alpha * 0.9;
        ctx.globalCompositeOperation = "lighter";
        const lvl = slash.level || (slash.evolved ? 10 : 1);
        const fx = tierFx(lvl);
        const color = fx.rainbow ? `hsl(${(visualTime * 240) % 360}, 95%, 74%)` : fx.main;
        ctx.strokeStyle = color;
        ctx.shadowColor = fx.glow;
        ctx.shadowBlur = 12 + lvl * 1.8;
        ctx.lineCap = "round";
        for (let pass = 0; pass < Math.min(3, fx.rings + 1); pass += 1) {
          ctx.lineWidth = pass === 0 ? (5.8 * fx.widthMul) : (pass === 1 ? 2.6 : 1.5);
          ctx.globalAlpha = alpha * (pass === 0 ? 0.44 : (pass === 1 ? 0.92 : 0.7));
          ctx.strokeStyle = pass === 1 ? fx.core : (pass === 2 ? fx.rim : color);
          ctx.beginPath();
          ctx.arc(0, 0, Math.max(12, slash.radius - pass * 5), -slash.arc / 2, slash.arc / 2);
          ctx.stroke();
        }
        ctx.globalAlpha = alpha * 0.6;
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(0, 0, slash.radius - 10, -slash.arc * 0.38, slash.arc * 0.38);
        ctx.stroke();
        if (slash.cross) {
          ctx.rotate(Math.PI / 2);
          ctx.strokeStyle = "rgba(255, 234, 165, .8)";
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.arc(0, 0, slash.radius - 2, -slash.arc * 0.35, slash.arc * 0.35);
          ctx.stroke();
        }
        ctx.restore();
      }
    }

    function drawIceNovas(time) {
      for (const nova of iceNovas) {
        const alpha = clamp(nova.life / nova.maxLife, 0, 1);
        ctx.save();
        ctx.translate(nova.x, nova.y);
        const gradient = ctx.createRadialGradient(0, 0, nova.radius * 0.45, 0, 0, nova.radius);
        gradient.addColorStop(0, "rgba(210, 250, 255, 0)");
        gradient.addColorStop(0.7, `rgba(145, 230, 255, ${0.1 * alpha})`);
        gradient.addColorStop(1, `rgba(214, 251, 255, ${0.04 * alpha})`);
        ctx.fillStyle = gradient;
        ctx.beginPath();
        ctx.arc(0, 0, nova.radius, 0, TAU);
        ctx.fill();
        ctx.globalCompositeOperation = "lighter";
        ctx.strokeStyle = nova.evolved ? "rgba(213, 251, 255, .92)" : "rgba(156, 237, 255, .8)";
        ctx.lineWidth = nova.evolved ? 5 : 3;
        ctx.shadowColor = "#a8edff";
        ctx.shadowBlur = 18;
        ctx.beginPath();
        ctx.arc(0, 0, nova.radius, 0, TAU);
        ctx.stroke();
        ctx.lineWidth = 1.4;
        for (let i = 0; i < 14; i += 1) {
          const a = (i / 14) * TAU + time * 0.3;
          const inner = nova.radius * 0.7;
          const outer = nova.radius * (1 + (i % 3) * 0.035);
          ctx.beginPath();
          ctx.moveTo(Math.cos(a) * inner, Math.sin(a) * inner);
          ctx.lineTo(Math.cos(a) * outer, Math.sin(a) * outer);
          ctx.stroke();
        }
        ctx.restore();
      }
    }

    function drawBeams() {
      for (const beam of beams) {
        const alpha = clamp(beam.life / beam.maxLife, 0, 1);
        ctx.save();
        ctx.translate(beam.x, beam.y);
        ctx.rotate(beam.angle);
        ctx.globalCompositeOperation = "lighter";
        ctx.globalAlpha = alpha;
        const lineGradient = ctx.createLinearGradient(0, 0, beam.length, 0);
        lineGradient.addColorStop(0, "rgba(255,255,255,.98)");
        lineGradient.addColorStop(0.16, "rgba(255,190,255,.92)");
        lineGradient.addColorStop(0.38, "rgba(132,240,255,.72)");
        lineGradient.addColorStop(0.64, "rgba(190,255,170,.62)");
        lineGradient.addColorStop(0.86, "rgba(255,226,124,.48)");
        lineGradient.addColorStop(1, "rgba(255,150,236,0)");
        ctx.strokeStyle = lineGradient;
        ctx.shadowColor = "#ff9cf0";
        ctx.shadowBlur = 30;
        ctx.lineCap = "round";
        for (let pass = 0; pass < 3; pass += 1) {
          ctx.globalAlpha = alpha * (pass === 0 ? 0.24 : (pass === 1 ? 0.55 : 0.95));
          ctx.lineWidth = pass === 0 ? beam.width : (pass === 1 ? beam.width * 0.42 : 6);
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(beam.length, 0);
          ctx.stroke();
        }
        ctx.globalAlpha = alpha * 0.8;
        ctx.strokeStyle = "rgba(255,255,255,.85)";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(beam.length, 0);
        ctx.stroke();
        for (let i = 0; i < 10; i += 1) {
          const x = 90 + i * (beam.length / 11);
          const y = Math.sin(i * 2.4 + visualTime * 8) * beam.width * 0.34;
          ctx.fillStyle = i % 2 ? "#fff6bd" : "#bff6ff";
          ctx.beginPath();
          ctx.arc(x, y, 2.2 + (i % 3), 0, TAU);
          ctx.fill();
        }
        ctx.restore();
      }
    }

    function drawDrones(time) {
      const weapon = weapons.get("drone");
      if (!weapon) return;
      const evolved = weapon.level >= WEAPON_EVOLUTION_LEVEL;
      for (const drone of weapon.drones) {
        ctx.save();
        ctx.strokeStyle = "rgba(148, 238, 255, .12)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(player.x, player.y - 4);
        ctx.lineTo(drone.x, drone.y);
        ctx.stroke();
        ctx.translate(drone.x, drone.y + Math.sin(drone.bob + time * 4) * 1.8);
        const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, evolved ? 30 : 22);
        glow.addColorStop(0, evolved ? "rgba(255, 226, 128, .32)" : "rgba(148, 238, 255, .24)");
        glow.addColorStop(1, "rgba(148, 238, 255, 0)");
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(0, 0, evolved ? 30 : 22, 0, TAU);
        ctx.fill();
        ctx.strokeStyle = evolved ? "rgba(255, 223, 126, .7)" : "rgba(175, 246, 255, .62)";
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(-13, -7);
        ctx.lineTo(13, -7);
        ctx.stroke();
        ctx.fillStyle = evolved ? "#d9a52d" : "#4a8da1";
        roundedRectPath(ctx, -10, -5, 20, 12, 5);
        ctx.fill();
        ctx.fillStyle = evolved ? "#ffe8a0" : "#aeeeff";
        ctx.beginPath();
        ctx.arc(0, -1, 6.2, 0, TAU);
        ctx.fill();
        ctx.fillStyle = evolved ? "#6d4310" : "#1f5360";
        ctx.beginPath();
        ctx.arc(-2.2, -1.8, 1.4, 0, TAU);
        ctx.arc(2.2, -1.8, 1.4, 0, TAU);
        ctx.fill();
        ctx.fillStyle = evolved ? "#ffd45e" : "#7ee8ff";
        ctx.beginPath();
        ctx.arc(-13, -7, 3.4, 0, TAU);
        ctx.arc(13, -7, 3.4, 0, TAU);
        ctx.fill();
        ctx.strokeStyle = evolved ? "rgba(255, 244, 183, .95)" : "rgba(198, 250, 255, .85)";
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(-5, 7);
        ctx.lineTo(-8, 10);
        ctx.moveTo(5, 7);
        ctx.lineTo(8, 10);
        ctx.stroke();
        if (evolved) {
          ctx.strokeStyle = "rgba(255, 212, 94, .5)";
          ctx.beginPath();
          ctx.arc(0, 0, 17 + Math.sin(time * 4) * 1.8, 0, TAU);
          ctx.stroke();
        }
        ctx.restore();
      }
    }

    function drawDroneShots() {
      for (const shot of droneShots) {
        ctx.save();
        for (const trail of shot.trail) {
          if (trail.life <= 0) continue;
          ctx.globalAlpha = (trail.life / 0.12) * 0.45;
          ctx.fillStyle = shot.color;
          ctx.beginPath();
          ctx.arc(trail.x, trail.y, 2.2, 0, TAU);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
        ctx.translate(shot.x, shot.y);
        ctx.rotate(shot.angle);
        ctx.strokeStyle = shot.color;
        ctx.lineWidth = shot.evolved ? 3.2 : 2.3;
        ctx.shadowColor = shot.color;
        ctx.shadowBlur = 14;
        if (shot.missile) {
          ctx.fillStyle = "#ffd05c";
          ctx.beginPath();
          ctx.moveTo(10, 0);
          ctx.lineTo(0, -4.5);
          ctx.lineTo(-8, -3.2);
          ctx.lineTo(-8, 3.2);
          ctx.lineTo(0, 4.5);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = "#fff3b0";
          ctx.beginPath();
          ctx.arc(3, 0, 1.8, 0, TAU);
          ctx.fill();
          ctx.fillStyle = "rgba(255, 157, 62, .85)";
          ctx.beginPath();
          ctx.moveTo(-8, -2.5);
          ctx.lineTo(-16 - Math.random() * 4, 0);
          ctx.lineTo(-8, 2.5);
          ctx.closePath();
          ctx.fill();
        } else {
          ctx.beginPath();
          ctx.moveTo(-12, 0);
          ctx.lineTo(7, 0);
          ctx.stroke();
          ctx.fillStyle = "#ffffff";
          ctx.beginPath();
          ctx.arc(5, 0, shot.evolved ? 2.8 : 2, 0, TAU);
          ctx.fill();
        }
        ctx.restore();
      }
    }

    function drawMeteors(time) {
      for (const m of meteors) {
        const fx = tierFx(m.level || 1);
        const col = fx.rainbow ? `hsl(${(time * 240) % 360}, 95%, 70%)` : fx.main;
        const t = clamp(m.age / m.duration, 0, 1);
        ctx.save();
        ctx.strokeStyle = col;
        ctx.globalAlpha = 0.28 + t * 0.42;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(m.tx, m.ty, m.radius * (1 - t * 0.35), 0, TAU);
        ctx.stroke();
        ctx.globalAlpha = 1;
        ctx.strokeStyle = fx.rim;
        ctx.lineWidth = 4 * fx.widthMul;
        ctx.beginPath();
        ctx.moveTo(m.x + 28, m.y - 62);
        ctx.lineTo(m.x, m.y);
        ctx.stroke();
        ctx.fillStyle = col;
        ctx.shadowColor = fx.glow;
        ctx.shadowBlur = 18;
        ctx.beginPath();
        ctx.arc(m.x, m.y, 11 + (m.level || 1) * 0.7, 0, TAU);
        ctx.fill();
        ctx.fillStyle = fx.core;
        ctx.beginPath();
        ctx.arc(m.x, m.y, 5.5, 0, TAU);
        ctx.fill();
        ctx.restore();
      }
    }

    function drawSawblades(time) {
      for (const s of sawblades) {
        const fx = tierFx(s.level || 1);
        const col = fx.rainbow ? `hsl(${(time * 250) % 360}, 95%, 72%)` : fx.main;
        ctx.save();
        ctx.translate(s.x, s.y);
        ctx.rotate(s.rot);
        ctx.shadowColor = fx.glow;
        ctx.shadowBlur = 14 + (s.level || 1);
        ctx.fillStyle = col;
        ctx.beginPath();
        const teeth = 10;
        for (let i = 0; i < teeth * 2; i += 1) {
          const a = (i / (teeth * 2)) * TAU;
          const r = i % 2 === 0 ? s.radius : s.radius * 0.68;
          if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
          else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
        }
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = fx.core;
        ctx.beginPath();
        ctx.arc(0, 0, s.radius * 0.34, 0, TAU);
        ctx.fill();
        ctx.restore();
      }
    }

    function drawVortexes(time) {
      for (const v of vortexes) {
        const fx = tierFx(v.level || 1);
        const col = fx.rainbow ? `hsl(${(time * 210) % 360}, 95%, 68%)` : fx.main;
        const alpha = clamp(v.life / v.maxLife, 0.25, 1);
        ctx.save();
        ctx.translate(v.x, v.y);
        ctx.globalAlpha = alpha * 0.75;
        const g = ctx.createRadialGradient(0, 0, 8, 0, 0, v.radius);
        g.addColorStop(0, "#0b0718");
        g.addColorStop(0.55, col);
        g.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(0, 0, v.radius, 0, TAU);
        ctx.fill();
        ctx.strokeStyle = fx.rim;
        ctx.lineWidth = 2.2;
        for (let r = 0; r < 3; r += 1) {
          ctx.beginPath();
          ctx.arc(0, 0, v.radius * (0.35 + r * 0.25), v.spin + r * 2, v.spin + r * 2 + Math.PI * 1.25);
          ctx.stroke();
        }
        ctx.restore();
      }
    }

    function drawLotuses(time) {
      for (const l of lotuses) {
        const fx = tierFx(l.level || 1);
        const col = fx.rainbow ? `hsl(${(time * 220) % 360}, 95%, 74%)` : fx.main;
        const progress = 1 - clamp(l.life / l.maxLife, 0, 1);
        const alpha = clamp(l.life / l.maxLife, 0, 1);
        const rNow = l.radius * (0.35 + progress * 0.72);
        ctx.save();
        ctx.translate(l.x, l.y);
        ctx.rotate(l.rot);
        ctx.globalAlpha = alpha * 0.85;
        ctx.globalCompositeOperation = "lighter";
        for (let p = 0; p < l.petals; p += 1) {
          ctx.save();
          ctx.rotate((p / l.petals) * TAU);
          ctx.fillStyle = col;
          ctx.strokeStyle = fx.core;
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.ellipse(rNow * 0.56, 0, rNow * 0.44, rNow * 0.19, 0, 0, TAU);
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        }
        ctx.restore();
      }
    }

    function drawTornadoes(time) {
      for (const tornado of tornadoes) {
        const alpha = clamp(tornado.life / tornado.maxLife, 0, 1);
        ctx.save();
        ctx.translate(tornado.x, tornado.y);
        const glow = ctx.createRadialGradient(0, 0, 6, 0, 0, tornado.radius * 1.3);
        glow.addColorStop(0, tornado.evolved ? `rgba(255, 193, 108, ${0.2 * alpha})` : `rgba(151, 245, 236, ${0.16 * alpha})`);
        glow.addColorStop(0.68, tornado.evolved ? `rgba(255, 115, 57, ${0.1 * alpha})` : `rgba(100, 219, 213, ${0.08 * alpha})`);
        glow.addColorStop(1, "rgba(100, 219, 213, 0)");
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(0, 0, tornado.radius * 1.3, 0, TAU);
        ctx.fill();
        ctx.globalAlpha = alpha;
        ctx.globalCompositeOperation = "lighter";
        for (let layer = 0; layer < 6; layer += 1) {
          const ratio = 1 - layer * 0.12;
          const phase = tornado.spin + layer * 0.7 + time * (1.2 + layer * 0.1);
          ctx.strokeStyle = tornado.evolved
            ? (layer % 2 === 0 ? "rgba(255, 178, 89, .52)" : "rgba(255, 115, 71, .42)")
            : (layer % 2 === 0 ? "rgba(163, 250, 241, .44)" : "rgba(105, 222, 217, .3)");
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          for (let i = 0; i <= 28; i += 1) {
            const t = i / 28;
            const angle = phase + t * TAU * 1.7;
            const r = tornado.radius * ratio * (0.12 + t * 0.86);
            const x = Math.cos(angle) * r;
            const y = Math.sin(angle) * r * 0.54 + (0.5 - t) * tornado.radius * 0.35;
            if (i === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          ctx.stroke();
        }
        for (let i = 0; i < (tornado.evolved ? 10 : 6); i += 1) {
          const a = time * 2 + (i / (tornado.evolved ? 10 : 6)) * TAU;
          const r = tornado.radius * (0.3 + (i % 4) * 0.16);
          ctx.fillStyle = tornado.evolved ? (i % 2 ? "#ffd177" : "#ff9b5c") : "#b6fff5";
          ctx.globalAlpha = alpha * (0.3 + (i % 3) * 0.18);
          ctx.beginPath();
          ctx.arc(Math.cos(a) * r, Math.sin(a) * r * 0.48, 2 + (i % 2), 0, TAU);
          ctx.fill();
        }
        ctx.restore();
      }
    }

    function drawPulses() {
      for (const pulse of pulses) {
        const progress = 1 - pulse.life / pulse.maxLife;
        const radius = lerp(20, pulse.endRadius, Math.min(1, progress * 1.12));
        const alpha = 1 - progress;
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        ctx.globalAlpha = alpha;
        ctx.strokeStyle = pulse.color;
        ctx.lineWidth = pulse.evolved ? 7 : 4;
        ctx.shadowColor = pulse.color;
        ctx.shadowBlur = 22;
        ctx.beginPath();
        ctx.arc(pulse.x, pulse.y, radius, 0, TAU);
        ctx.stroke();
        ctx.lineWidth = 1.5;
        ctx.globalAlpha = alpha * 0.65;
        ctx.beginPath();
        ctx.arc(pulse.x, pulse.y, radius * 0.82, 0, TAU);
        ctx.stroke();
        ctx.restore();
      }
    }

    function drawDefenseAuras(time) {
      const shield = passives.get("shield");
      if (shield) {
        const level = clamp(shield.level, 1, EVOLUTION_LEVEL);
        const evolved = level >= EVOLUTION_LEVEL;
        const ready = shield.charges > 0;
        const flash = clamp((shield.flash || 0) / 0.42, 0, 1);
        ctx.save();
        ctx.translate(player.x, player.y);
        ctx.rotate(time * 0.55);
        ctx.globalCompositeOperation = "lighter";
        ctx.strokeStyle = evolved
          ? `rgba(255, 232, 155, ${0.24 + flash * 0.55 + (ready ? 0.1 : 0)})`
          : `rgba(145, 255, 233, ${0.18 + flash * 0.55 + (ready ? 0.08 : 0)})`;
        ctx.lineWidth = 2.2 + flash * 2;
        ctx.setLineDash([20, 10, 4, 10]);
        ctx.lineDashOffset = -time * 24;
        ctx.beginPath();
        ctx.arc(0, 0, 42 + flash * 6, 0, TAU);
        ctx.stroke();
        ctx.setLineDash([]);
        for (let i = 0; i < 3; i += 1) {
          const a = (i / 3) * TAU;
          ctx.fillStyle = ready ? (evolved ? "#ffe49a" : "#b8fff2") : "rgba(160,200,200,.3)";
          ctx.beginPath();
          ctx.arc(Math.cos(a) * 42, Math.sin(a) * 42, 3.2, 0, TAU);
          ctx.fill();
        }
        ctx.restore();
      }
      const watch = passives.get("watch");
      if (watch && elapsed < timeSlowUntil) {
        ctx.save();
        ctx.translate(player.x, player.y);
        ctx.rotate(-time * 0.8);
        ctx.globalCompositeOperation = "lighter";
        ctx.strokeStyle = timeSlowEvolved ? "rgba(255, 221, 143, .55)" : "rgba(201, 167, 255, .5)";
        ctx.lineWidth = 2;
        ctx.setLineDash([6, 8]);
        ctx.beginPath();
        ctx.arc(0, 0, 58, 0, TAU);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.strokeStyle = timeSlowEvolved ? "rgba(255, 238, 183, .8)" : "rgba(222, 203, 255, .72)";
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(0, -35);
        ctx.moveTo(0, 0);
        ctx.lineTo(24, 12);
        ctx.stroke();
        ctx.restore();
      }
      const pulse = passives.get("pulse");
      if (pulse && pulse.cooldown <= 0.001) {
        ctx.save();
        ctx.translate(player.x, player.y);
        ctx.rotate(-time * 0.9);
        ctx.globalCompositeOperation = "lighter";
        ctx.strokeStyle = pulse.level >= EVOLUTION_LEVEL ? "rgba(209, 255, 255, .56)" : "rgba(143, 248, 255, .38)";
        ctx.lineWidth = 1.6;
        ctx.setLineDash([9, 12]);
        ctx.beginPath();
        ctx.arc(0, 0, 51, 0, TAU);
        ctx.stroke();
        ctx.setLineDash([]);
        for (let i = 0; i < 4; i += 1) {
          const a = (i / 4) * TAU;
          ctx.fillStyle = "rgba(190, 255, 255, .65)";
          ctx.beginPath();
          ctx.arc(Math.cos(a) * 51, Math.sin(a) * 51, 1.8, 0, TAU);
          ctx.fill();
        }
        ctx.restore();
      }
    }

    function drawVignette() {
      const { w, h } = view;
      const vignette = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.32, w / 2, h / 2, Math.max(w, h) * 0.72);
      vignette.addColorStop(0, "rgba(0,0,0,0)");
      vignette.addColorStop(0.72, "rgba(2, 8, 12, .12)");
      vignette.addColorStop(1, "rgba(2, 8, 12, .58)");
      ctx.fillStyle = vignette;
      ctx.fillRect(0, 0, w, h);
      const topGlow = ctx.createLinearGradient(0, 0, 0, 110);
      topGlow.addColorStop(0, "rgba(4, 15, 22, .55)");
      topGlow.addColorStop(1, "rgba(4, 15, 22, 0)");
      ctx.fillStyle = topGlow;
      ctx.fillRect(0, 0, w, 110);
    }

    function drawTimeSlowOverlay(time) {
      if (elapsed >= timeSlowUntil) return;
      const { w, h } = view;
      const remaining = clamp((timeSlowUntil - elapsed) / 2.5, 0, 1);
      ctx.save();
      const edge = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.28, w / 2, h / 2, Math.max(w, h) * 0.72);
      edge.addColorStop(0, "rgba(80, 40, 120, 0)");
      edge.addColorStop(0.72, timeSlowEvolved ? "rgba(134, 95, 210, .1)" : "rgba(132, 99, 206, .07)");
      edge.addColorStop(1, timeSlowEvolved ? "rgba(207, 162, 255, .3)" : "rgba(157, 126, 236, .2)");
      ctx.fillStyle = edge;
      ctx.fillRect(0, 0, w, h);
      ctx.globalCompositeOperation = "lighter";
      ctx.strokeStyle = timeSlowEvolved ? "rgba(255, 222, 145, .28)" : "rgba(205, 174, 255, .26)";
      ctx.lineWidth = 2;
      ctx.globalAlpha = 0.7 + Math.sin(time * 3) * 0.2;
      ctx.beginPath();
      ctx.arc(w / 2, h / 2, Math.min(w, h) * 0.38 + Math.sin(time * 2) * 4, 0, TAU);
      ctx.stroke();
      ctx.setLineDash([4, 18]);
      ctx.lineDashOffset = -time * 15;
      ctx.strokeStyle = "rgba(255, 239, 190, .18)";
      ctx.beginPath();
      ctx.arc(w / 2, h / 2, Math.min(w, h) * 0.43, 0, TAU);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
      if (remaining > 0) {
        ctx.save();
        ctx.globalAlpha = 0.65;
        ctx.fillStyle = "#ead8ff";
        ctx.font = '900 10px "Microsoft YaHei UI", system-ui, sans-serif';
        ctx.textAlign = "center";
        ctx.fillText("⏳ TIME SLOW", w / 2, h - 24);
        ctx.restore();
      }
    }

    function render(time) {
      if (!ctx) return;
      const { w, h, dpr } = view;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      drawBackground(time);
      const allowShake = state === "playing" && !(reducedMotionQuery && reducedMotionQuery.matches);
      const shakeX = allowShake && shake > 0.05 ? Math.sin(time * 38) * shake : 0;
      const shakeY = allowShake && shake > 0.05 ? Math.cos(time * 43) * shake * 0.7 : 0;
      ctx.save();
      ctx.translate(-camera.x + shakeX, -camera.y + shakeY);
      drawArena(time);
      drawZones(time);
      drawVortexes(time);
      drawTornadoes(time);
      drawLotuses(time);
      drawRings();
      drawPulses();
      drawPickups(time);
      for (const enemy of enemies) drawEnemy(enemy, time);
      drawPlayer(time);
      drawDefenseAuras(time);
      drawOrbitWeapons(time);
      drawMissiles();
      drawFireballs(time);
      drawMeteors(time);
      drawSawblades(time);
      drawLasers();
      drawBeams();
      drawBoomerangs();
      drawSlashes();
      drawDrones(time);
      drawDroneShots();
      drawIceNovas(time);
      drawEnemyShots();
      drawBolts();
      drawParticles();
      drawFloaters();
      ctx.restore();
      drawVignette();
      drawTimeSlowOverlay(time);
    }

    function loop(now) {
      if (destroyed) return;
      raf = global.requestAnimationFrame(loop);
      const rawDt = lastFrame ? (now - lastFrame) / 1000 : 0;
      lastFrame = now;
      const dt = clamp(rawDt, 0, 0.05);
      visualTime += dt;
      if (state === "playing") {
        update(dt);
        updateEffects(dt);
      } else if (state === "gameover" || state === "ready") {
        updateEffects(dt);
      }
      render(visualTime);
      if (state !== "paused" && state !== "levelup") updateHud(false);
    }

    resize();
    setDifficulty(difficultyId);
    resetGame();
    syncBest();
    state = "ready";

    const unsubscribeSfx = global.CapybaraArcadeAudio?.subscribe?.(syncAudioGain);
    for (const type of ["pointerdown", "pointerup", "click", "contextmenu", "touchstart"]) {
      root.addEventListener(type, unlockAudio, { ...listenerOptions, capture: true });
    }
    if (el.diffPicker) {
      el.diffPicker.addEventListener("click", (event) => {
        const btn = event.target.closest("[data-difficulty]");
        if (btn) {
          setDifficulty(btn.dataset.difficulty);
          tone(760, 0.06, "triangle", 0.03, 980);
        }
      }, listenerOptions);
    }
    el.startButton.addEventListener("click", startRun, listenerOptions);
    el.restartButton.addEventListener("click", startRun, listenerOptions);
    el.pauseButton.addEventListener("click", togglePause, listenerOptions);
    el.resumeButton.addEventListener("click", () => setPaused(false), listenerOptions);
    el.soundButton.addEventListener("click", toggleSound, listenerOptions);
    el.cards.addEventListener("click", (event) => {
      const card = event.target.closest("[data-choice-index]");
      if (card) chooseCard(Number(card.dataset.choiceIndex));
    }, listenerOptions);
    el.canvas.addEventListener("pointerdown", () => {
      ensureAudio();
      if (state === "ready") {
        startRun();
        return;
      }
      if (state === "playing") el.canvas.focus({ preventScroll: true });
    }, listenerOptions);
    global.addEventListener("keydown", onKeyDown, { ...listenerOptions, passive: false });
    global.addEventListener("keyup", onKeyUp, listenerOptions);
    global.addEventListener("blur", clearKeys, listenerOptions);
    doc.addEventListener("visibilitychange", onVisibility, listenerOptions);

    let resizeObserver = null;
    if (typeof global.ResizeObserver === "function") {
      resizeObserver = new global.ResizeObserver(() => resize());
      resizeObserver.observe(root);
    }
    global.addEventListener("resize", resize, listenerOptions);

    lastFrame = performance.now();
    raf = global.requestAnimationFrame(loop);
    focusTimer = setTimeout(() => {
      if (!destroyed && state === "ready") el.startButton.focus({ preventScroll: true });
    }, 80);

    return {
      destroy() {
        if (destroyed) return;
        destroyed = true;
        global.cancelAnimationFrame(raf);
        listeners.abort();
        unsubscribeSfx?.();
        if (resizeObserver) resizeObserver.disconnect();
        clearTimeout(bannerTimer);
        clearTimeout(toastTimer);
        clearTimeout(screenFlashTimer);
        clearTimeout(focusTimer);
        clearTimeout(evoBannerTimer);
        if (el.ultimate) {
          el.ultimate.classList.remove("show");
          el.ultimate.hidden = true;
        }
        avatar.image.onload = null;
        avatar.image.onerror = null;
        avatar.image.removeAttribute("src");
        if (audioContext) {
          try {
            if (audioContext.state !== "closed") audioContext.close().catch(() => {});
          } catch {
            /* 浏览器可能在页面关闭阶段拒绝关闭音频上下文。 */
          }
          audioContext = null;
          audioMaster = null;
        }
        root.remove();
      },
      onThemeChange(themeName) {
        if (!destroyed) applyTheme(themeName);
      },
    };
  }

  registerPlugin();
})(typeof window !== "undefined" ? window : globalThis);
