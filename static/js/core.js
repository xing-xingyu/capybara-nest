/**
 * 水豚小窝 · 前端交互主脚本（static/js/app.js）
 * 功能模块：
 * 1. 页面路由切换、4 套水豚主题皮肤持久化、隐私演示模式一键切换
 * 2. 真实 3D 水豚噜噜互动小宠（点击切换多张真实 3D 图片/GIF 与元气对话）
 * 3. 水豚总览仪表盘（实时课程倒计时、月度预算预警、学习/跑步概览、学委首页速查）
 * 4. 消费账单管理 & 微信/支付宝截图离线 OCR 拖拽上传 + 确认勾选弹窗 + 导出 Excel/CSV
 * 5. 学习打卡（含 3D 噜噜专注番茄钟）& 跑步打卡（实时配速预览 + 学期里程目标）
 * 6. 本学期 1-18 周课表（自动按国庆前后切换夏/冬作息时间 + 课程增删改弹窗）
 * 7. 学习委员班级点名册（严格学号从小到大排序、不含宿舍号、一键复制/导入导出）
 */

"use strict";

// 真实 3D 水豚噜噜表情互动列表（全本地静态图片/GIF，离线与打包后均可用）
const LULU_PET_MOODS = [
  { img: "/static/img/lulu/lulu3d_13_xiaonie03.gif", text: "扭扭加油！今天每一项打卡都要稳稳拿下呀 🍊" },
  { img: "/static/img/lulu/lulu3d_03_laugh.jpg", text: "哇哈哈，被哥哥戳到痒痒肉啦～继续冲鸭 ✨" },
  { img: "/static/img/lulu/lulu3d_02_shy.jpg", text: "嘿嘿被夸得有点不好意思啦，噜噜陪你写代码 💛" },
  { img: "/static/img/lulu/lulu3d_07_balloon.jpg", text: "给你比个大大大大的心！记得按时吃饭早点睡 ♨️" },
  { img: "/static/img/lulu/lulu3d_08_capbag.jpg", text: "背上小书包酷酷出发！别忘了看今天在哪间教室上课 🎒" },
  { img: "/static/img/lulu/lulu3d_09_phone.jpg", text: "收到账单热线！把微信/支付宝截图扔给我就自动识别 📸" },
  { img: "/static/img/lulu/lulu3d_10_bamboofan.jpg", text: "摇摇小扇子不内耗，水豚情绪永远稳如泰山 🌿" },
  { img: "/static/img/lulu/lulu3d_11_sohu01.webp", text: "专注模式开启！瞄准期末高分和 Python 大作业满分 🎯" },
  { img: "/static/img/lulu/lulu3d_extra_07.webp", text: "贴贴蹭蹭～写累了就起来伸个懒腰喝口水吧 🦫" },
  { img: "/static/img/lulu/lulu3d_extra_16.webp", text: "开心摇摆！学委大人今天也把班级安排得井井有条 🎉" },
];

const state = {
  currentPage: "overview",
  categories: [],
  settings: {},
  pokeCount: 0,
  moodIndex: 0,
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

async function apiJson(url, options = {}) {
  const res = await fetch(url, options);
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
  document.querySelectorAll(".page").forEach((sec) => {
    sec.classList.toggle("active", sec.id === `page-${pageName}`);
  });
  $("sidebar").classList.remove("open");

  const loader = CapybaraRegistry.pages[pageName];
  if (typeof loader === "function") loader();
}
