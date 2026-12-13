/**
 * 水豚小窝 · 前端交互主脚本（static/js/app.js）
 * 功能模块：
 * 1. 页面路由切换、4 套水豚主题皮肤持久化、隐私演示模式一键切换
 * 2. 真实 3D 水豚噜噜互动小宠（点击切换多张真实 3D 图片/GIF 与元气对话）
 * 3. 水豚总览仪表盘（实时课程倒计时、月度预算预警、学习/跑步概览、学委首页速查）
 * 4. 消费账单管理 & 微信/支付宝截图离线 OCR 拖拽上传 + 确认勾选弹窗 + 导出 Excel/CSV
 * 5. 学习打卡（含 3D 噜噜专注番茄钟）& 跑步打卡（实时配速预览 + 学期里程目标）
 * 6. 本学期 1-18 周课表（自动按国庆前后切换夏/冬作息时间 + 课程增删改弹窗）
 * 7. 学习委员 25级软件工程二班点名册（严格学号从小到大排序、不含宿舍号、一键复制/导入导出）
 */

"use strict";

// 真实 3D 水豚噜噜表情互动列表（全本地静态图片/GIF，离线与打包后均可用，供戳一戳循环轮换）
const LULU_PET_MOODS = [
  { img: "/static/img/lulu/lulu3d_13_xiaonie03.gif", text: "扭扭加油！今天每一项打卡都要稳稳拿下呀 🍊" },
  { img: "/static/img/lulu/lulu3d_extra_03.gif", text: "摇摆开心！劳逸结合去水豚游乐场放松一局吧 🎮" },
  { img: "/static/img/lulu/lulu3d_03_laugh.jpg", text: "哇哈哈，被哥哥戳到痒痒肉啦～继续冲鸭 ✨" },
  { img: "/static/img/lulu/lulu3d_02_shy.jpg", text: "嘿嘿被夸得有点不好意思啦，噜噜陪你写代码 💛" },
  { img: "/static/img/lulu/lulu3d_05_standing.jpg", text: "乖巧站好等夸夸！哥哥今天也超级厉害 🦫" },
  { img: "/static/img/lulu/lulu3d_07_balloon.jpg", text: "给你比个大大大大的心！记得按时吃饭早点睡 ♨️" },
  { img: "/static/img/lulu/lulu3d_08_capbag.jpg", text: "背上小书包酷酷出发！别忘了看今天在哪间教室上课 🎒" },
  { img: "/static/img/lulu/lulu3d_09_phone.jpg", text: "收到账单热线！把微信/支付宝截图扔给我就自动识别 📸" },
  { img: "/static/img/lulu/lulu3d_10_bamboofan.jpg", text: "摇摇小扇子不内耗，水豚情绪永远稳如泰山 🌿" },
  { img: "/static/img/lulu/lulu3d_11_sohu01.webp", text: "专注模式开启！瞄准四级高分和专业课满绩 🎯" },
  { img: "/static/img/lulu/lulu3d_extra_01.gif", text: "元气小步跑起来！坚持每天背单词和打卡哦 🏃" },
  { img: "/static/img/lulu/lulu3d_extra_02.gif", text: "泡着暖暖温泉刷一局游乐场，心情瞬间明朗起来 ♨️" },
  { img: "/static/img/lulu/lulu3d_extra_04.gif", text: "给你比心转圈圈！勋章墙又离幻彩满级更近一步啦 💎" },
  { img: "/static/img/lulu/lulu3d_extra_05.gif", text: "小尾巴摇呀摇～今天也是被橘子包围的好日子 🍊" },
  { img: "/static/img/lulu/lulu3d_01_toygun.jpg", text: "盯紧哥哥不许摸鱼太久，写完任务再来打塔防 🏰" },
  { img: "/static/img/lulu/lulu3d_04_sleepy.jpg", text: "熬夜写代码会变困豚的，差不多就早点休息呐 🌙" },
  { img: "/static/img/lulu/lulu3d_extra_07.webp", text: "贴贴蹭蹭～写累了就起来伸个懒腰喝口水吧 🦫" },
  { img: "/static/img/lulu/lulu3d_extra_08.webp", text: "微醺开心！在温泉池里和噜噜一起放空五分钟 ♨️" },
  { img: "/static/img/lulu/lulu3d_extra_11.webp", text: "哇哦惊讶！哥哥的新纪录又刷新啦，太强了吧 🌟" },
  { img: "/static/img/lulu/lulu3d_extra_16.webp", text: "开心摇摆！学委大人今天也把班级安排得井井有条 🎉" },
];

// 噜噜情绪状态系统配置（按亲密度分 5 档 + 超过 24 小时未互动触发「想你了」）
const LULU_LAST_INTERACTION_KEY = "lulu_last_interaction_at";
const LULU_CACHED_PROFILE_KEY = "lulu_cached_profile";
const LULU_MISS_THRESHOLD_MS = 24 * 60 * 60 * 1000; // 24 小时

const LULU_MOOD_TIERS = [
  {
    key: "shy",
    min: 0,
    max: 19,
    badge: "🌸 今天噜噜：有点害羞",
    title: "噜噜探头张望中",
    img: "/static/img/lulu/lulu3d_02_shy.jpg",
    text: "刚认识还有点不好意思呀，多来戳戳我或去秘密基地投喂小橘子，我们很快就会熟起来哒 🍊",
  },
  {
    key: "curious",
    min: 20,
    max: 59,
    badge: "✨ 今天噜噜：好奇贴贴",
    title: "噜噜好奇陪伴中",
    img: "/static/img/lulu/lulu3d_08_capbag.jpg",
    text: "背上小书包好奇张望！今天有什么新鲜事或小目标，快和噜噜一起打卡吧 🎒",
  },
  {
    key: "happy",
    min: 60,
    max: 119,
    badge: "🍊 今天噜噜：开心亲密",
    title: "噜噜元气陪伴中",
    img: "/static/img/lulu/lulu3d_03_laugh.jpg",
    text: "看到你来就好开心呀～和你一起泡汤打卡的日子，连风都是甜甜的橘子味 ✨",
  },
  {
    key: "family",
    min: 120,
    max: 199,
    badge: "♨️ 今天噜噜：超亲密",
    title: "噜噜暖心守护中",
    img: "/static/img/lulu/lulu3d_07_balloon.jpg",
    text: "给你比个大大大大的心！不管写代码还是忙班级事务，累了就来噜噜这儿歇会儿 💛",
  },
  {
    key: "best",
    min: 200,
    max: Infinity,
    badge: "💛 今天噜噜：头号老铁",
    title: "噜噜头号老铁在线",
    img: "/static/img/lulu/lulu3d_13_xiaonie03.gif",
    text: "头号老铁上线啦！头顶小橘子永远向着你，今天也要一起把日子过得闪闪发光 🦫",
  },
];

const LULU_MISS_MOOD = {
  key: "miss",
  badge: "💌 今天噜噜：想你了",
  title: "噜噜在等你回来",
  img: "/static/img/lulu/lulu3d_09_phone.jpg",
  getText(elapsedMs) {
    const hours = Math.max(24, Math.floor(elapsedMs / (60 * 60 * 1000)));
    if (hours >= 48) {
      const days = Math.floor(hours / 24);
      return `已经 ${days} 天没来戳我啦～噜噜抱着手机一直在温泉边等你，快点我一下贴贴吧 💌`;
    }
    return `已经 ${hours} 小时没互动啦～噜噜抱着小橘子好想你，快戳我一下唤醒好心情吧 💌`;
  },
};

const state = {
  currentPage: "overview",
  categories: [],
  settings: {},
  pokeCount: 0,
  moodIndex: 0,
  luluProfile: { intimacy: 0, oranges: 0, level_name: "" },
  luluCurrentMoodKey: "shy",
  luluIsMissing: false,
  // 消费页状态
  expenseMonth: "",
  expensesCache: [],
  ocrDraftItems: [],
  // 课表页状态
  activeSemesterId: 1,
  semestersList: [],
  totalWeeks: 18,
  currentWeek: 14,
  viewingWeek: 14,
  seasonMode: "auto",
  schOcrDraftItems: [],
  schOcrWeekNumHint: null,
  // 绩点与综测状态（单学期三步向导 + 学年三步向导）
  gpaActiveTab: "single",
  singleStep: 1,
  singleGradeFile: null,
  singleQuantFile: null,
  singleCourses: [],
  singleStudents: [],
  singleHasQuant: false,
  singleQuantMonths: [],
  singleLastResult: null,
  annualStep: 1,
  annualFile1Obj: null,
  annualFile2Obj: null,
  annualS1Data: null,
  annualS2Data: null,
  annualFailedItems: [],
  annualMakeupPassed: new Set(),
  annualLastResult: null,
  docxPendingMode: "semester",
  simRows: [
    { name: "Python程序设计", credit: 3.0, score: "92" },
    { name: "数据结构", credit: 4.0, score: "88" },
    { name: "数据库系统", credit: 3.5, score: "" },
    { name: "计算机组成原理", credit: 4.0, score: "" },
  ],
  // Phase 2 状态：作业查漏 / 量化照片墙 / 树洞日记 / 学期战报
  hwTasks: [],
  hwActiveTaskId: null,
  hwCurrentStatus: null,
  quantTag: "全部",
  quantPendingFiles: [],
  // 点名册状态
  rosterGender: "全部",
  // 番茄钟状态
  pomoTotalSec: 25 * 60,
  pomoRemainSec: 25 * 60,
  pomoTimer: null,
};

// ==================== 通用工具函数 ====================

function $(id) {
  return document.getElementById(id);
}

function escapeHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * 统一 JSON 请求封装：
 * - 默认 cache:'no-store'，GET 请求再拼接 _t=Date.now() 防缓存时间戳，
 *   彻底避免「新增/删除后浏览器仍返回缓存旧列表、刷新才更新」的问题。
 */
async function apiJson(url, options = {}) {
  const opts = { cache: "no-store", ...options };
  const method = String(opts.method || "GET").toUpperCase();
  if (method === "GET") {
    const sep = url.includes("?") ? (url.endsWith("?") || url.endsWith("&") ? "" : "&") : "?";
    url = `${url}${sep}_t=${Date.now()}`;
  }
  const res = await fetch(url, opts);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `请求失败 (${res.status})`);
  }
  return data;
}

function showToast(msg) {
  const box = $("toastBox");
  const el = document.createElement("div");
  el.className = "toast";
  el.textContent = msg;
  box.appendChild(el);
  setTimeout(() => {
    el.style.opacity = "0";
    el.style.transition = "opacity 0.25s";
    setTimeout(() => el.remove(), 260);
  }, 2600);
}

function setLoading(open, text = "噜噜正在用离线 OCR 认真读取账单截图...") {
  $("loadingText").textContent = text;
  $("loadingOverlay").classList.toggle("open", open);
}

function openModal(id) {
  $(id).classList.add("open");
}

function closeModal(id) {
  $(id).classList.remove("open");
}

/**
 * 全局美化「小宇提示」确认弹窗（彻底取代原生丑弹窗，支持警告标签 + 两步二次确认）
 * @param {string} message 提示内容
 * @param {object} opts { doubleConfirm?: boolean, danger?: boolean, tag?: string, okText?: string }
 * @returns {Promise<boolean>}
 */
function showConfirmDialog(message, opts = {}) {
  const {
    doubleConfirm = true,
    danger = true,
    tag = danger ? "⚠️ 危险操作 · 需二次确认" : "💡 操作确认",
    okText = "确认执行",
  } = opts;

  return new Promise((resolve) => {
    const modal = $("customConfirmModal");
    const warnTag = $("confirmWarnTag");
    const stepHint = $("confirmStepHint");
    const msgBox = $("confirmMessageBox");
    const secondBanner = $("confirmSecondBanner");
    const okBtn = $("confirmOkBtn");
    const cancelBtn = $("confirmCancelBtn");
    const closeBtn = $("confirmCloseBtn");
    const imgEl = $("confirmLuluImg");

    let step = 1;
    warnTag.textContent = tag;
    warnTag.classList.toggle("level-info", !danger);
    stepHint.textContent = doubleConfirm ? "第 1 / 2 步：请核对提示内容" : "请确认是否继续";
    msgBox.textContent = message;
    secondBanner.style.display = "none";
    imgEl.src = danger ? "/static/img/lulu/lulu3d_11_sohu01.webp" : "/static/img/lulu/lulu3d_02_shy.jpg";

    okBtn.className = danger ? "btn btn-primary" : "btn btn-primary";
    okBtn.textContent = doubleConfirm ? "我已知晓，下一步" : okText;

    const cleanup = (result) => {
      modal.classList.remove("open");
      okBtn.onclick = null;
      cancelBtn.onclick = null;
      closeBtn.onclick = null;
      resolve(result);
    };

    okBtn.onclick = () => {
      if (doubleConfirm && step === 1) {
        step = 2;
        stepHint.textContent = "第 2 / 2 步：最终二次确认";
        warnTag.textContent = "🚨 最终二次确认";
        secondBanner.style.display = "block";
        okBtn.className = "btn btn-danger-solid";
        okBtn.textContent = `再次确认：${okText}`;
        return;
      }
      cleanup(true);
    };
    cancelBtn.onclick = () => cleanup(false);
    closeBtn.onclick = () => cleanup(false);
    modal.classList.add("open");
  });
}

/**
 * 全局美化「小宇提示」输入弹窗（彻底取代原生 prompt）
 */
function showPromptDialog(label, defaultVal = "", inputType = "number") {
  return new Promise((resolve) => {
    const modal = $("customPromptModal");
    const form = $("customPromptForm");
    const lbl = $("promptLabel");
    const inp = $("promptInput");
    const cancelBtn = $("promptCancelBtn");
    const closeBtn = $("promptCloseBtn");

    lbl.textContent = label;
    inp.type = inputType;
    if (inputType === "number") inp.step = "any";
    inp.value = String(defaultVal ?? "");

    const cleanup = (val) => {
      modal.classList.remove("open");
      form.onsubmit = null;
      cancelBtn.onclick = null;
      closeBtn.onclick = null;
      resolve(val);
    };

    form.onsubmit = (e) => {
      e.preventDefault();
      cleanup(inp.value);
    };
    cancelBtn.onclick = () => cleanup(null);
    closeBtn.onclick = () => cleanup(null);
    modal.classList.add("open");
    setTimeout(() => inp.focus(), 80);
  });
}

async function copyText(text, label = "内容") {
  try {
    await navigator.clipboard.writeText(text);
    showToast(`已复制${label}：${text}`);
  } catch {
    const ta = document.createElement("textarea");
    ta.value = text;
    document.body.appendChild(ta);
    ta.select();
    document.execCommand("copy");
    ta.remove();
    showToast(`已复制${label}：${text}`);
  }
}

function todayIso() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function updateTimeGreetingChip() {
  const chip = $("timeGreetChip");
  if (!chip) return;
  const h = new Date().getHours();
  if (h >= 5 && h < 11) chip.textContent = "🌅 早安";
  else if (h >= 11 && h < 14) chip.textContent = "☀️ 午安";
  else if (h >= 14 && h < 18) chip.textContent = "🍊 午后";
  else if (h >= 18 && h < 23) chip.textContent = "♨️ 傍晚";
  else chip.textContent = "🌙 护眼";
}

function playGentleChime() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    [523.25, 659.25, 783.99].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = freq;
      const t0 = ctx.currentTime + idx * 0.14;
      gain.gain.setValueAtTime(0.001, t0);
      gain.gain.exponentialRampToValueAtTime(0.14, t0 + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.55);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t0);
      osc.stop(t0 + 0.6);
    });
  } catch {
    // 浏览器未授权音频时静默忽略
  }
}

function animateNumber(el, targetVal, formatter, duration = 420) {
  if (!el || isNaN(targetVal)) return;
  const start = performance.now();
  const step = (now) => {
    const p = Math.min(1, (now - start) / duration);
    const eased = 1 - Math.pow(1 - p, 3);
    el.textContent = formatter(targetVal * eased);
    if (p < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

// ==================== 主题与导航控制 ====================

function applyTheme(themeName, persist = false) {
  const valid = ["onsen", "milk", "sakura", "night"].includes(themeName) ? themeName : "onsen";
  document.body.setAttribute("data-theme", valid);
  document.querySelectorAll("[data-theme-pick]").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.themePick === valid);
  });
  localStorage.setItem("capybara_theme", valid);
  if (persist) {
    apiJson("/api/settings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ theme: valid }),
    }).catch(() => {});
  }
}

// ==================== 可扩展模块注册表（插积木式页面与初始化挂载） ====================
const CapybaraRegistry = {
  pages: {},
  inits: [],
  registerPage(pageName, loaderFn) {
    this.pages[pageName] = loaderFn;
  },
  registerInit(initFn) {
    this.inits.push(initFn);
  },
  runInits() {
    this.inits.forEach((fn) => fn());
  },
};

function switchPage(pageName) {
  state.currentPage = pageName;
  document.querySelectorAll(".nav-item").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.page === pageName);
  });
  if (typeof window.syncCollapsibleNavForPage === "function") {
    window.syncCollapsibleNavForPage(pageName);
  }
  document.querySelectorAll(".page").forEach((sec) => {
    sec.classList.toggle("active", sec.id === `page-${pageName}`);
  });
  $("sidebar").classList.remove("open");

  const loader = CapybaraRegistry.pages[pageName];
  if (typeof loader === "function") loader();
}

// ==================== 噜噜情绪状态系统（纯前端 + localStorage + 复用 /api/lulu/chat） ====================

/**
 * 读取上次互动时间戳；首次使用时初始化为当前时间，避免刚打开就误判为「久未互动」
 */
function getLuluLastInteraction() {
  try {
    const raw = localStorage.getItem(LULU_LAST_INTERACTION_KEY);
    const parsed = Number(raw);
    if (Number.isFinite(parsed) && parsed > 0) return parsed;
    const now = Date.now();
    localStorage.setItem(LULU_LAST_INTERACTION_KEY, String(now));
    return now;
  } catch {
    return Date.now();
  }
}

/**
 * 记录一次互动（戳一戳、投喂、聊天、树洞日记等）
 */
function recordLuluInteraction(ts = Date.now()) {
  try {
    localStorage.setItem(LULU_LAST_INTERACTION_KEY, String(ts));
  } catch {
    // 隐私模式或禁用存储时静默降级
  }
  return ts;
}

function loadCachedLuluProfile() {
  try {
    const raw = localStorage.getItem(LULU_CACHED_PROFILE_KEY);
    if (!raw) return state.luluProfile;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === "object") {
      state.luluProfile = {
        intimacy: Number(parsed.intimacy) || 0,
        oranges: Number(parsed.oranges) || 0,
        level_name: parsed.level_name || "",
      };
    }
  } catch {
    // 缓存解析失败时忽略
  }
  return state.luluProfile;
}

function saveCachedLuluProfile(profile) {
  if (!profile || typeof profile !== "object") return state.luluProfile;
  state.luluProfile = {
    intimacy: Math.max(0, Number(profile.intimacy) || 0),
    oranges: Math.max(0, Number(profile.oranges) || 0),
    level_name: profile.level_name || state.luluProfile.level_name || "",
  };
  try {
    localStorage.setItem(LULU_CACHED_PROFILE_KEY, JSON.stringify(state.luluProfile));
  } catch {
    // 静默忽略存储异常
  }
  return state.luluProfile;
}

/**
 * 根据亲密度数值映射到对应的情绪档位
 */
function getLuluIntimacyTier(intimacy) {
  const score = Math.max(0, Number(intimacy) || 0);
  return (
    LULU_MOOD_TIERS.find((tier) => score >= tier.min && score <= tier.max) ||
    LULU_MOOD_TIERS[0]
  );
}

/**
 * 综合「久不互动时长」与「亲密度档位」计算当前噜噜情绪
 */
function resolveLuluMoodState(now = Date.now()) {
  const lastTs = getLuluLastInteraction();
  const elapsedMs = Math.max(0, now - lastTs);
  const isMissing = elapsedMs > LULU_MISS_THRESHOLD_MS;
  const tier = getLuluIntimacyTier(state.luluProfile?.intimacy || 0);
  const mood = isMissing
    ? {
        key: LULU_MISS_MOOD.key,
        badge: LULU_MISS_MOOD.badge,
        title: LULU_MISS_MOOD.title,
        img: LULU_MISS_MOOD.img,
        text: LULU_MISS_MOOD.getText(elapsedMs),
      }
    : tier;
  return { isMissing, elapsedMs, tier, mood };
}

/**
 * 将情绪状态渲染到宠物卡片与秘密基地情绪徽章
 * @param {object} options { applyVisual?: boolean } 为 true 时同步刷新宠物头像和气泡文案
 */
function renderLuluMoodUI(options = {}) {
  const { applyVisual = true } = options;
  const { isMissing, mood } = resolveLuluMoodState();
  const intimacy = Math.max(0, Number(state.luluProfile?.intimacy) || 0);

  state.luluCurrentMoodKey = mood.key;
  state.luluIsMissing = isMissing;

  const card = $("luluPetCard");
  if (card) {
    card.dataset.mood = mood.key;
    card.classList.toggle("is-missing", isMissing);
    card.title = isMissing
      ? "噜噜好想你呀，快点我戳一戳互动吧~"
      : `${mood.badge}（亲密度 ${intimacy} 分）· 点我戳一戳换表情~`;
  }

  const badgeEl = $("petMoodBadge");
  if (badgeEl) {
    badgeEl.textContent = mood.badge;
    badgeEl.className = `pet-mood-badge mood-${mood.key}`;
  }

  const titleEl = $("petTitleText");
  if (titleEl) {
    titleEl.textContent = mood.title;
  }

  const secretBadgeEl = $("secretMoodBadge");
  if (secretBadgeEl) {
    secretBadgeEl.textContent = mood.badge;
    secretBadgeEl.className = `pet-mood-badge secret-mood-badge mood-${mood.key}`;
  }

  if (applyVisual) {
    const imgEl = $("petLuluImg");
    const bubbleEl = $("petBubbleText");
    if (imgEl && mood.img) imgEl.src = mood.img;
    if (bubbleEl && mood.text) bubbleEl.textContent = mood.text;
    const idx = LULU_PET_MOODS.findIndex((m) => m.img === mood.img);
    if (idx >= 0) state.moodIndex = idx;
  }
}

/**
 * 供各互动入口同步亲密度与互动状态
 */
function syncLuluProfile(profile, options = {}) {
  const { markInteracted = false, applyVisual = false } = options;
  if (markInteracted) recordLuluInteraction();
  if (profile) saveCachedLuluProfile(profile);
  renderLuluMoodUI({ applyVisual });
}

/**
 * 启动时静默复用 /api/lulu/chat 拉取亲密度并渲染噜噜初始情绪
 */
async function syncLuluMoodFromServer(applyVisual = true) {
  loadCachedLuluProfile();
  renderLuluMoodUI({ applyVisual });
  try {
    const data = await apiJson("/api/lulu/chat");
    if (data && data.profile) {
      saveCachedLuluProfile(data.profile);
      renderLuluMoodUI({ applyVisual: applyVisual && state.pokeCount === 0 });
    }
  } catch {
    // 后端未就绪或请求异常时保持本地缓存展示，不干扰主流程
  }
}
