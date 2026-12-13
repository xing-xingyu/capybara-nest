/*
 * 🫧 橘子泡泡龙 · 4399 经典弹射消除
 * 独立 HTML5 Canvas 游戏插件：六边形吸附网格、反弹瞄线、连锁悬空坠落与特殊泡泡。
 * 仅注册 window.CapybaraGames，不依赖项目内其他模块。
 */
"use strict";

(function initBubbleGame(global) {
  if (!global || !global.document) return;

  const doc = global.document;
  const GAME_ID = "bubble";
  const W = 620;
  const H = 900;
  const TAU = Math.PI * 2;
  const COLS = 11;
  const BUBBLE_R = 23;
  const BUBBLE_D = BUBBLE_R * 2;
  const ROW_H = (BUBBLE_D * Math.sqrt(3)) / 2;
  const BOARD_W = COLS * BUBBLE_D;
  const BOARD_LEFT = (W - BOARD_W) / 2;
  const BOARD_RIGHT = BOARD_LEFT + BOARD_W;
  const CEILING_Y = 94;
  const DANGER_Y = 724;
  const SHOOTER_X = W / 2;
  const SHOOTER_Y = 824;
  const SHOOTER_PIVOT_Y = 812;
  const LAUNCH_LENGTH = 64;
  const MAX_ROWS = 16;
  const SHIFT_STEP = 30;
  const MAX_AIM_BOUNCES = 2;
  const MISSES_BY_LEVEL = [8, 8, 7, 7, 6];
  const FREEZE_TURNS = 5;
  const PRIMARY_AVATAR = "/static/img/lulu/lulu3d_10_bamboofan.jpg";
  const FALLBACK_AVATAR = "/static/img/lulu/lulu3d_03_laugh.jpg";

  const HANDCRAFTED_LEVELS = [
    {
      name: "温泉泡泡", hint: "圆圆汤池 · 温柔起手",
      shape: "onsen", palette: ["orange", "peach", "matcha"],
    },
    {
      name: "双塔迷阵", hint: "左右双塔 · 中间取巧",
      shape: "towers", palette: ["blueberry", "grape", "orange"],
    },
    {
      name: "金橘皇冠", hint: "皇冠尖顶 · 连片坠落",
      shape: "crown", palette: ["orange", "matcha", "strawberry", "peach"],
    },
    {
      name: "彩虹瀑布", hint: "彩带倾泻 · 斜向穿针",
      shape: "rainbow", palette: ["orange", "peach", "matcha", "blueberry", "grape"],
    },
    {
      name: "星夜菱阵", hint: "菱格星阵 · 精准拆解",
      shape: "diamond", palette: ["blueberry", "grape", "strawberry", "orange", "matcha"],
    },
  ];

  const registry = global.CapybaraGames || (function createFallbackRegistry() {
    const map = new Map();
    return {
      register(plugin) { map.set(plugin.id, plugin); },
      getAll() { return Array.from(map.values()); },
      get(id) { return map.get(id); },
    };
  })();
  global.CapybaraGames = registry;

  const FRUITS = [
    { id: "orange", name: "金橘", emoji: "🍊", base: "#ff9f2f", light: "#ffe5a5", dark: "#b84b08", glow: "#ffb84f" },
    { id: "peach", name: "蜜桃", emoji: "🍑", base: "#ff8da2", light: "#ffe1e4", dark: "#b93e5f", glow: "#ffb3c1" },
    { id: "matcha", name: "抹茶", emoji: "🍵", base: "#8ecf63", light: "#e8ffc2", dark: "#427a31", glow: "#b8ee86" },
    { id: "blueberry", name: "蓝莓", emoji: "🫐", base: "#5ba9f8", light: "#d7efff", dark: "#2558a5", glow: "#8fcaff" },
    { id: "grape", name: "葡萄", emoji: "🍇", base: "#a983f2", light: "#eadcff", dark: "#5b359c", glow: "#c9a8ff" },
    { id: "strawberry", name: "草莓", emoji: "🍓", base: "#ff5a72", light: "#ffd7dc", dark: "#a7243e", glow: "#ff8fa1" },
  ];
  const FRUIT_BY_ID = Object.fromEntries(FRUITS.map((fruit) => [fruit.id, fruit]));
  const SPECIAL_RAINBOW = { type: "rainbow", name: "彩虹万能泡", emoji: "🌈", color: "#ffd36c" };
  const SPECIAL_BOMB = { type: "bomb", name: "温泉炸弹泡", emoji: "💣", color: "#ff9c57" };
  const SPECIAL_LIGHTNING = { type: "lightning", name: "横排闪电泡", emoji: "⚡", color: "#8fe8ff" };
  const SPECIAL_FREEZE = { type: "freeze", name: "冰霜冻结泡", emoji: "❄️", color: "#a8e9ff" };

  const THEMES = {
    onsen: {
      bg0: "#06121d", bg1: "#0c2630", bg2: "#123b40", panel: "rgba(6, 20, 27, .58)",
      glow: "#58dfd1", accent: "#ffb55e", accentSoft: "#ffdca0", danger: "#ff625b",
      star: "#ffe3b0", steam: "rgba(166, 250, 237, .13)", ink: "#fff4e4",
    },
    milk: {
      bg0: "#0d1720", bg1: "#182b35", bg2: "#24434b", panel: "rgba(12, 28, 34, .56)",
      glow: "#67ddd1", accent: "#ffc583", accentSoft: "#ffe6bc", danger: "#ff7166",
      star: "#fff0ce", steam: "rgba(200, 250, 240, .14)", ink: "#fff7ec",
    },
    sakura: {
      bg0: "#150f21", bg1: "#2b203a", bg2: "#493447", panel: "rgba(24, 18, 34, .58)",
      glow: "#ffa8c6", accent: "#ffc0d0", accentSoft: "#ffe0e8", danger: "#ff675e",
      star: "#ffe5ee", steam: "rgba(255, 191, 214, .13)", ink: "#fff2f7",
    },
    night: {
      bg0: "#040a15", bg1: "#0c1c35", bg2: "#163a4f", panel: "rgba(4, 12, 24, .62)",
      glow: "#45d4ee", accent: "#ffad65", accentSoft: "#ffdca3", danger: "#ff5b5b",
      star: "#ffe9c6", steam: "rgba(142, 207, 255, .12)", ink: "#f6f4eb",
    },
  };

  function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
  }

  function lerp(a, b, amount) {
    return a + (b - a) * amount;
  }

  function pick(array) {
    return array[Math.floor(Math.random() * array.length)];
  }

  function randomRange(min, max) {
    return min + Math.random() * (max - min);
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

  function registerPlugin() {
    registry.register({
      id: GAME_ID,
      name: "橘子泡泡龙",
      icon: "🫧",
      subtitle: "双段反弹 · 水晶果冻泡 · 彩虹炸弹闪电冰封",
      controlsHint: "移动鼠标或 ←/→ 瞄准，点击或空格发射，右键/S 切换泡泡",
      mount(container, hostApi) {
        return mountGame(container, hostApi || {});
      },
    });
  }

  function mountGame(container, hostApi) {
    const root = doc.createElement("div");
    root.className = "bb-root";
    root.dataset.theme = doc.body?.getAttribute("data-theme") || "onsen";
    root.innerHTML = `
      <div class="bb-frame" data-frame>
        <canvas class="bb-canvas" tabindex="0" aria-label="橘子泡泡龙弹射消除游戏"></canvas>
        <div class="bb-hud">
          <header class="bb-top">
            <div class="bb-level-chip"><span>LEVEL</span><b data-level>1</b><i data-level-name>温泉泡泡</i></div>
            <div class="bb-brand">
              <span class="bb-brand-icon">🫧</span>
              <div><b>橘子泡泡龙</b><small>ONSEN BUBBLE</small></div>
            </div>
            <div class="bb-actions">
              <button class="bb-icon-btn" type="button" data-pause aria-label="暂停游戏">Ⅱ</button>
              <button class="bb-icon-btn" type="button" data-sound aria-label="关闭声音">🔊</button>
            </div>
          </header>
          <div class="bb-score-row">
            <span>得分 <b data-score>0</b></span>
            <span>消除 <b data-popped>0</b></span>
            <span>下压 <b data-shift>0 / 8</b></span>
          </div>
          <div class="bb-combo" data-combo hidden>COMBO <b>×1</b></div>
          <div class="bb-freeze" data-freeze hidden>❄️ 冰封中 <b data-freeze-turns>5</b></div>
          <button class="bb-swap" type="button" data-swap><span>⇄</span>换泡泡<kbd>S</kbd></button>
        </div>
        <div class="bb-banner" data-banner><strong></strong><span></span></div>
        <div class="bb-overlay" data-start-screen>
          <div class="bb-modal bb-start-modal">
            <div class="bb-eyebrow">♨️ 4399 CLASSIC · ONSEN POP</div>
            <h2>🫧 橘子泡泡龙</h2>
            <p class="bb-lead">噜噜抱着温泉泡泡炮台来啦！利用左右墙壁最多两次反弹，把三颗以上同色水晶果冻泡连在一起。前期 8 发未消除才下压一行，从容算角度；悬空泡泡坠落时还能触发双倍连击！</p>
            <div class="bb-feature-row">
              <span>💎 水晶果冻泡</span><span>🌈 彩虹万能泡</span><span>💣 炸弹泡</span><span>⚡ 横排闪电</span><span>❄️ 冰封 5 回合</span><span>🎯 双段反弹</span>
            </div>
            <div class="bb-record"><span>历史最高分</span><b data-best>0</b></div>
            <button class="bb-primary" type="button" data-start>开始弹射 <kbd>Enter</kbd></button>
            <p class="bb-small">鼠标 / ← → 瞄准 · 点击 / 空格发射 · 右键 / S 换泡泡 · 前 8 发未消除才下压</p>
          </div>
        </div>
        <div class="bb-overlay" data-pause-screen hidden>
          <div class="bb-modal bb-small-modal">
            <div class="bb-eyebrow">♨️ TAKING A BREATH</div>
            <h2>泡泡小憩</h2>
            <p class="bb-lead">炮台正在温泉里咕嘟咕嘟冒泡，准备好再继续吧。</p>
            <button class="bb-primary" type="button" data-resume>继续弹射 <kbd>Esc</kbd></button>
          </div>
        </div>
        <div class="bb-overlay" data-over-screen hidden>
          <div class="bb-modal bb-over-modal">
            <div class="bb-eyebrow">♨️ ROUND COMPLETE</div>
            <h2>泡泡龙战报</h2>
            <div class="bb-over-grid">
              <div><span>最终得分</span><b data-over-score>0</b></div>
              <div><span>到达关卡</span><b data-over-level>1</b></div>
              <div><span>消除泡泡</span><b data-over-popped>0</b></div>
              <div><span>最高连击</span><b data-over-combo>0</b></div>
            </div>
            <p class="bb-new-record" data-new-record hidden>🎉 新纪录！噜噜的泡泡炮台冒出了金色蒸汽。</p>
            <button class="bb-primary" type="button" data-restart>再来一局 <kbd>Enter</kbd></button>
            <p class="bb-small">成绩已上报 · 下一局试试制造更多悬空坠落</p>
          </div>
        </div>
        <div class="bb-flash" data-flash></div>
      </div>
    `;
    container.replaceChildren(root);

    const style = doc.createElement("style");
    style.textContent = `
      .bb-root {
        --bb-ink: #fff4e4; --bb-muted: #cbbba2; --bb-line: rgba(255, 232, 198, .16);
        position: relative; width: 100%; height: clamp(540px, 82vh, 900px); min-height: 540px;
        display: flex; align-items: center; justify-content: center; padding: 10px;
        overflow: hidden; border-radius: 25px; isolation: isolate;
        background:
          radial-gradient(ellipse at 14% 16%, rgba(76, 220, 201, .16), transparent 42%),
          radial-gradient(ellipse at 88% 84%, rgba(255, 160, 91, .16), transparent 45%),
          linear-gradient(145deg, #06121d, #0b2029 54%, #071018);
        border: 1px solid rgba(255, 219, 173, .16);
        box-shadow: 0 24px 70px rgba(2, 8, 13, .48), inset 0 1px 0 rgba(255,255,255,.07);
        color: var(--bb-ink);
        font-family: "PingFang SC", "Microsoft YaHei UI", "Microsoft YaHei", "Segoe UI", system-ui, sans-serif;
        user-select: none; -webkit-user-select: none;
      }
      .bb-root *, .bb-root *::before, .bb-root *::after { box-sizing: border-box; }
      .bb-root [hidden] { display: none !important; }
      .bb-root::before {
        content: ""; position: absolute; inset: 0; pointer-events: none; opacity: .7;
        background-image:
          radial-gradient(circle at 12% 24%, rgba(255,255,255,.12) 0 1px, transparent 1.5px),
          radial-gradient(circle at 76% 36%, rgba(255,255,255,.08) 0 1px, transparent 1.5px),
          radial-gradient(circle at 39% 82%, rgba(255,255,255,.09) 0 1px, transparent 1.5px);
        background-size: 170px 190px, 230px 210px, 190px 260px;
      }
      .bb-root::after {
        content: "♨  ONSEN  BUBBLE  ARCADE  ♨"; position: absolute; left: 18px; bottom: 16px;
        color: rgba(255, 218, 169, .18); font-size: 8px; letter-spacing: .25em; pointer-events: none;
        writing-mode: vertical-rl; text-orientation: mixed;
      }
      .bb-frame {
        position: relative; flex: 0 0 auto; width: 420px; height: 610px; overflow: hidden;
        border-radius: 22px; border: 1px solid rgba(255, 226, 185, .22);
        background: #07131e;
        box-shadow: 0 22px 55px rgba(0,0,0,.42), 0 0 0 5px rgba(255, 215, 166, .035), inset 0 1px 0 rgba(255,255,255,.07);
        touch-action: none;
      }
      .bb-canvas { display: block; width: 100%; height: 100%; outline: none; touch-action: none; }
      .bb-hud { position: absolute; inset: 0; z-index: 3; pointer-events: none; }
      .bb-hud button { pointer-events: auto; }
      .bb-top {
        display: flex; align-items: flex-start; justify-content: space-between; gap: 8px;
        padding: 13px 13px 0;
      }
      .bb-level-chip, .bb-brand, .bb-icon-btn, .bb-score-row, .bb-combo {
        border: 1px solid var(--bb-line); background: rgba(7, 21, 29, .66);
        backdrop-filter: blur(11px); box-shadow: inset 0 1px 0 rgba(255,255,255,.07);
      }
      .bb-level-chip {
        display: flex; align-items: center; gap: 5px; height: 34px; padding: 0 10px; border-radius: 11px;
        color: #cebca4; font-size: 8px; letter-spacing: .12em;
      }
      .bb-level-chip b { color: #ffe0a0; font-size: 19px; line-height: 1; font-variant-numeric: tabular-nums; }
      .bb-level-chip i {
        margin-left: 2px; padding-left: 6px; border-left: 1px solid rgba(255,255,255,.12);
        color: #d8c7ab; font-style: normal; font-size: 7px; letter-spacing: .04em;
        max-width: 52px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
      }
      .bb-freeze {
        position: absolute; top: 58px; left: 13px; display: inline-flex; align-items: center; gap: 5px;
        padding: 5px 9px; border-radius: 999px;
        border: 1px solid rgba(158, 235, 255, .52);
        background: linear-gradient(160deg, rgba(31, 96, 123, .88), rgba(8, 35, 54, .82));
        color: #d8f7ff; font-size: 9px; font-weight: 800; letter-spacing: .06em;
        box-shadow: 0 0 18px rgba(115, 220, 255, .26), inset 0 1px 0 rgba(255,255,255,.2);
        backdrop-filter: blur(8px); animation: bbFreezePulse 1.4s ease-in-out infinite;
      }
      .bb-freeze b { color: #ffffff; font-size: 12px; font-variant-numeric: tabular-nums; }
      .bb-brand {
        display: flex; align-items: center; gap: 8px; padding: 6px 12px 7px 7px;
        border-radius: 14px; background: linear-gradient(180deg, rgba(25, 55, 57, .82), rgba(8, 23, 29, .69));
      }
      .bb-brand-icon {
        display: grid; place-items: center; width: 32px; height: 32px; border-radius: 10px;
        background: radial-gradient(circle at 30% 20%, #fff8dd, #ffc872 48%, #d9793d);
        box-shadow: 0 0 16px rgba(255, 183, 94, .4), inset 0 1px 0 #fffbea; font-size: 17px;
      }
      .bb-brand b { display: block; font-size: 13px; letter-spacing: .04em; line-height: 1.25; }
      .bb-brand small { display: block; margin-top: 2px; color: #bfae96; font-size: 7px; letter-spacing: .18em; }
      .bb-actions { display: flex; gap: 5px; }
      .bb-icon-btn {
        width: 34px; height: 34px; border-radius: 10px; color: var(--bb-ink); font: inherit;
        font-size: 13px; cursor: pointer; transition: background .16s ease, transform .16s ease;
      }
      .bb-icon-btn:hover { background: rgba(49, 91, 86, .78); transform: translateY(-1px); }
      .bb-score-row {
        position: absolute; top: 57px; right: 13px; display: flex; gap: 9px;
        padding: 5px 9px; border-radius: 9px; color: #baa990; font-size: 8px; letter-spacing: .05em;
      }
      .bb-score-row b { margin-left: 3px; color: #ffe3ad; font-size: 11px; font-variant-numeric: tabular-nums; }
      .bb-combo {
        position: absolute; top: 58px; left: 50%; transform: translateX(-50%);
        padding: 6px 12px; border-color: rgba(255, 201, 107, .38); border-radius: 999px;
        color: #ffd37d; font-size: 9px; font-weight: 800; letter-spacing: .12em;
        background: linear-gradient(160deg, rgba(71, 50, 21, .86), rgba(22, 30, 26, .8));
        box-shadow: 0 0 16px rgba(255, 170, 66, .14); animation: bbComboPulse .55s ease;
      }
      .bb-combo b { font-size: 13px; color: #ffe7a7; }
      .bb-swap {
        position: absolute; left: 13px; bottom: 13px; display: inline-flex; align-items: center; gap: 6px;
        min-height: 35px; padding: 7px 11px; border: 1px solid rgba(255, 220, 170, .2); border-radius: 10px;
        background: linear-gradient(160deg, rgba(41, 66, 57, .86), rgba(10, 25, 28, .78));
        color: #ffe3b4; font: inherit; font-size: 9px; font-weight: 750; cursor: pointer;
        backdrop-filter: blur(10px); box-shadow: 0 5px 13px rgba(0,0,0,.22), inset 0 1px 0 rgba(255,255,255,.07);
        transition: transform .15s ease, background .15s ease;
      }
      .bb-swap span { font-size: 14px; color: #ffcf76; }
      .bb-swap kbd {
        padding: 1px 4px; border-radius: 4px; background: rgba(255,255,255,.1);
        color: #d9c2a2; font: inherit; font-size: 7px;
      }
      .bb-swap:hover:not(:disabled) { transform: translateY(-1px); background: rgba(52, 87, 75, .9); }
      .bb-swap:disabled { opacity: .38; cursor: not-allowed; }
      .bb-swap:focus-visible, .bb-primary:focus-visible, .bb-icon-btn:focus-visible { outline: 2px solid #ffd68b; outline-offset: 3px; }
      .bb-banner {
        position: absolute; top: 170px; left: 50%; z-index: 5; width: min(470px, 86%);
        transform: translate(-50%, -12px); text-align: center; pointer-events: none;
        opacity: 0; transition: opacity .2s ease, transform .2s ease;
      }
      .bb-banner.show { opacity: 1; transform: translate(-50%, 0); }
      .bb-banner strong {
        display: inline-block; padding: 7px 15px; border-radius: 999px;
        border: 1px solid rgba(255, 214, 154, .26); background: rgba(10, 25, 29, .78);
        color: #ffe0a0; font-size: 15px; letter-spacing: .05em; backdrop-filter: blur(10px);
        box-shadow: 0 10px 26px rgba(0,0,0,.3);
      }
      .bb-banner span { display: block; margin-top: 4px; color: #dbc4a4; font-size: 9px; letter-spacing: .07em; }
      .bb-overlay {
        position: absolute; inset: 0; z-index: 10; display: flex; align-items: center; justify-content: center;
        padding: 18px; background: radial-gradient(ellipse at 50% 44%, rgba(11, 36, 40, .28), rgba(2, 8, 13, .82));
        backdrop-filter: blur(7px);
      }
      .bb-overlay[data-start-screen] {
        background:
          radial-gradient(ellipse at 50% 38%, rgba(44, 139, 126, .26), transparent 57%),
          linear-gradient(180deg, rgba(2, 10, 16, .54), rgba(2, 8, 13, .87));
      }
      .bb-modal {
        width: min(475px, 100%); max-height: 100%; overflow: auto; padding: clamp(20px, 4vw, 32px);
        border: 1px solid rgba(255, 222, 177, .22); border-radius: 23px;
        background:
          radial-gradient(ellipse at 82% 5%, rgba(255, 174, 94, .15), transparent 43%),
          linear-gradient(155deg, rgba(25, 50, 50, .94), rgba(7, 19, 25, .95));
        box-shadow: 0 26px 75px rgba(0,0,0,.5), inset 0 1px 0 rgba(255,255,255,.08);
        text-align: center; animation: bbModalIn .3s ease both;
      }
      .bb-small-modal { width: min(360px, 100%); }
      .bb-eyebrow { color: #e3b872; font-size: 8px; font-weight: 800; letter-spacing: .25em; }
      .bb-modal h2 { margin: 8px 0 9px; color: #fff0d6; font-size: clamp(27px, 5vw, 38px); line-height: 1.2; }
      .bb-start-modal h2 { font-size: clamp(34px, 7vw, 48px); text-shadow: 0 4px 26px rgba(255, 151, 77, .2); }
      .bb-lead { margin: 0 auto; color: #d1bea4; font-size: 11px; line-height: 1.8; }
      .bb-feature-row { display: flex; flex-wrap: wrap; justify-content: center; gap: 6px; margin: 16px 0 14px; }
      .bb-feature-row span {
        padding: 5px 8px; border-radius: 999px; border: 1px solid rgba(255, 215, 166, .15);
        background: rgba(255, 233, 193, .055); color: #f2d5a8; font-size: 8px;
      }
      .bb-record {
        display: inline-flex; align-items: baseline; gap: 7px; margin-bottom: 14px;
        padding: 5px 11px; border-radius: 9px; border: 1px solid rgba(255,255,255,.07);
        background: rgba(0,0,0,.2);
      }
      .bb-record span { color: #a99a87; font-size: 8px; letter-spacing: .08em; }
      .bb-record b { color: #ffe0a2; font-size: 15px; font-variant-numeric: tabular-nums; }
      .bb-primary {
        display: inline-flex; align-items: center; justify-content: center; gap: 8px;
        min-height: 44px; padding: 10px 20px; border: 1px solid #ffd38f; border-radius: 13px;
        background: linear-gradient(165deg, #ffe0a5, #ffad5d 48%, #e57b36);
        color: #431d0d; font: inherit; font-size: 13px; font-weight: 850; letter-spacing: .03em;
        cursor: pointer; box-shadow: inset 0 1px 0 #fff8e8, 0 4px 0 #a94e22, 0 9px 22px rgba(209, 104, 39, .3);
        transition: transform .14s ease, filter .14s ease;
      }
      .bb-primary:hover { transform: translateY(-1px); filter: brightness(1.05); }
      .bb-primary:active { transform: translateY(2px); box-shadow: inset 0 1px 0 #fff8e8, 0 2px 0 #a94e22; }
      .bb-primary kbd {
        padding: 2px 5px; border-radius: 4px; border: 1px solid rgba(68, 32, 13, .28);
        background: rgba(255,255,255,.22); font: inherit; font-size: 8px;
      }
      .bb-small { margin: 12px 0 0; color: #a89987; font-size: 8px; line-height: 1.6; }
      .bb-over-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 7px; margin: 17px 0 13px; }
      .bb-over-grid > div { padding: 10px 7px; border-radius: 10px; border: 1px solid rgba(255,255,255,.08); background: rgba(0,0,0,.2); }
      .bb-over-grid span { display: block; color: #a99a87; font-size: 8px; letter-spacing: .06em; }
      .bb-over-grid b { display: block; margin-top: 4px; color: #ffe1a2; font-size: 18px; font-variant-numeric: tabular-nums; }
      .bb-new-record { margin: 0 0 13px; color: #ffd480; font-size: 11px; line-height: 1.6; }
      .bb-flash {
        position: absolute; inset: 0; z-index: 9; pointer-events: none; opacity: 0;
        background: radial-gradient(circle at 50% 50%, transparent 27%, rgba(255, 95, 80, .20));
      }
      .bb-flash.active { animation: bbFlash .3s ease-out; }
      @keyframes bbModalIn { from { opacity: 0; transform: translateY(16px) scale(.985); } to { opacity: 1; transform: none; } }
      @keyframes bbFlash { 0% { opacity: 1; } 100% { opacity: 0; } }
      @keyframes bbComboPulse { 0% { transform: translateX(-50%) scale(.9); } 65% { transform: translateX(-50%) scale(1.06); } 100% { transform: translateX(-50%) scale(1); } }
      @keyframes bbFreezePulse { 0%, 100% { box-shadow: 0 0 14px rgba(115, 220, 255, .2), inset 0 1px 0 rgba(255,255,255,.2); } 50% { box-shadow: 0 0 24px rgba(130, 228, 255, .42), inset 0 1px 0 rgba(255,255,255,.3); } }
      @media (max-width: 520px) {
        .bb-root { height: clamp(520px, 80vh, 780px); border-radius: 18px; padding: 6px; }
        .bb-frame { border-radius: 17px; }
        .bb-brand small { display: none; }
        .bb-brand { padding: 5px 8px 6px 6px; }
        .bb-brand b { font-size: 11px; }
        .bb-brand-icon { width: 27px; height: 27px; font-size: 14px; }
        .bb-level-chip { height: 30px; padding: 0 7px; }
        .bb-level-chip b { font-size: 16px; }
        .bb-level-chip i { display: none; }
        .bb-freeze { top: 49px; left: 9px; font-size: 8px; padding: 4px 7px; }
        .bb-icon-btn { width: 30px; height: 30px; font-size: 11px; }
        .bb-top { padding: 10px 9px 0; }
        .bb-score-row { top: 48px; right: 9px; font-size: 7px; }
        .bb-combo { top: 49px; }
        .bb-swap { left: 9px; bottom: 9px; font-size: 8px; padding: 6px 8px; }
        .bb-banner { top: 150px; }
        .bb-banner span { display: none; }
        .bb-overlay { padding: 10px; }
        .bb-modal { padding: 18px 14px; }
        .bb-lead { font-size: 10px; line-height: 1.65; }
        .bb-feature-row { margin: 11px 0; }
        .bb-modal h2 { font-size: 26px; }
        .bb-start-modal h2 { font-size: 32px; }
        .bb-small { display: none; }
        .bb-over-grid b { font-size: 16px; }
      }
      @media (max-height: 660px) and (min-width: 521px) {
        .bb-root { padding: 6px; }
        .bb-modal { padding: 18px 20px; }
        .bb-lead { line-height: 1.55; }
        .bb-feature-row { margin: 10px 0; }
        .bb-modal h2 { font-size: 27px; }
      }
      @media (prefers-reduced-motion: reduce) {
        .bb-modal, .bb-combo, .bb-flash.active, .bb-freeze { animation: none !important; }
        .bb-primary, .bb-icon-btn, .bb-swap, .bb-banner { transition: none !important; }
        .bb-primary:hover, .bb-icon-btn:hover, .bb-swap:hover:not(:disabled) { transform: none; }
      }
    `;
    root.appendChild(style);

    const el = {
      frame: root.querySelector("[data-frame]"),
      canvas: root.querySelector(".bb-canvas"),
      level: root.querySelector("[data-level]"),
      levelName: root.querySelector("[data-level-name]"),
      score: root.querySelector("[data-score]"),
      popped: root.querySelector("[data-popped]"),
      shift: root.querySelector("[data-shift]"),
      combo: root.querySelector("[data-combo]"),
      comboValue: root.querySelector("[data-combo] b"),
      freeze: root.querySelector("[data-freeze]"),
      freezeTurns: root.querySelector("[data-freeze-turns]"),
      pauseButton: root.querySelector("[data-pause]"),
      soundButton: root.querySelector("[data-sound]"),
      swapButton: root.querySelector("[data-swap]"),
      banner: root.querySelector("[data-banner]"),
      bannerTitle: root.querySelector("[data-banner] strong"),
      bannerSub: root.querySelector("[data-banner] span"),
      startScreen: root.querySelector("[data-start-screen]"),
      startButton: root.querySelector("[data-start]"),
      best: root.querySelector("[data-best]"),
      pauseScreen: root.querySelector("[data-pause-screen]"),
      resumeButton: root.querySelector("[data-resume]"),
      overScreen: root.querySelector("[data-over-screen]"),
      overScore: root.querySelector("[data-over-score]"),
      overLevel: root.querySelector("[data-over-level]"),
      overPopped: root.querySelector("[data-over-popped]"),
      overCombo: root.querySelector("[data-over-combo]"),
      newRecord: root.querySelector("[data-new-record]"),
      restartButton: root.querySelector("[data-restart]"),
      flash: root.querySelector("[data-flash]"),
    };

    const ctx = el.canvas.getContext("2d");
    if (!ctx) {
      root.remove();
      return { destroy() {}, onThemeChange() {} };
    }
    const dpr = Math.min(global.devicePixelRatio || 1, 2);
    el.canvas.width = Math.round(W * dpr);
    el.canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.imageSmoothingEnabled = true;

    const avatar = {
      image: new Image(),
      ready: false,
      failed: false,
      sourceIndex: 0,
      sources: [PRIMARY_AVATAR, FALLBACK_AVATAR],
    };
    avatar.image.decoding = "async";
    avatar.image.alt = "";
    avatar.image.onload = () => { avatar.ready = true; };
    avatar.image.onerror = () => {
      if (avatar.sourceIndex < avatar.sources.length - 1) {
        avatar.sourceIndex += 1;
        avatar.image.src = avatar.sources[avatar.sourceIndex];
      } else {
        avatar.failed = true;
      }
    };
    avatar.image.src = avatar.sources[0];

    let destroyed = false;
    const listeners = new AbortController();
    const listenerOptions = { signal: listeners.signal };
    let raf = 0;
    let lastFrame = 0;
    let visualTime = 0;
    let state = "ready";
    let palette = THEMES[root.dataset.theme] || THEMES.onsen;
    let board = new Map();
    let current = null;
    let next = null;
    let shot = null;
    let shotCooldown = 0;
    let aimAngle = -Math.PI / 2;
    let ceilingShift = 0;
    let shotsSincePop = 0;
    let freezeTurns = 0;
    let level = 1;
    let score = 0;
    let popped = 0;
    let combo = 0;
    let maxCombo = 0;
    let falling = [];
    let particles = [];
    let floats = [];
    let shockwaves = [];
    let lightningFx = [];
    let fireworks = [];
    let keys = Object.create(null);
    let warningFlash = 0;
    let freezeFlash = 0;
    let swapPulse = 0;
    let bannerTimer = 0;
    let levelClearTimer = 0;
    let focusTimer = 0;
    let flashTimer = 0;
    let reportSent = false;
    let runId = 0;
    let lastHudCombo = -1;
    let audioContext = null;
    let audioMaster = null;
    let soundOn = true;
    const spriteCache = new Map();
    const scene = buildScene();

    function buildScene() {
      let seed = 891237;
      const rnd = () => {
        seed = (seed * 1664525 + 1013904223) >>> 0;
        return seed / 4294967296;
      };
      const stars = [];
      for (let i = 0; i < 52; i += 1) {
        stars.push({ x: rnd() * W, y: rnd() * H * 0.72, size: 0.6 + rnd() * 1.6, phase: rnd() * TAU, speed: 0.31 + rnd() * 0.8 });
      }
      const ambient = [];
      for (let i = 0; i < 18; i += 1) {
        ambient.push({
          x: rnd() * W, y: rnd() * H, r: 5 + rnd() * 15,
          phase: rnd() * TAU, speed: 0.15 + rnd() * 0.4, alpha: 0.03 + rnd() * 0.07,
        });
      }
      return { stars, ambient };
    }

    function fitFrame() {
      if (destroyed) return;
      const rect = root.getBoundingClientRect();
      const availW = Math.max(240, (rect.width || W) - 20);
      const availH = Math.max(360, (rect.height || H) - 20);
      let frameWidth = availW;
      let frameHeight = frameWidth * (H / W);
      if (frameHeight > availH) {
        frameHeight = availH;
        frameWidth = frameHeight * (W / H);
      }
      el.frame.style.width = `${Math.floor(frameWidth)}px`;
      el.frame.style.height = `${Math.floor(frameHeight)}px`;
    }

    function applyTheme(themeName) {
      const name = THEMES[themeName] ? themeName : "onsen";
      root.dataset.theme = name;
      palette = THEMES[name];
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
      const dur = Math.max(0.03, duration || 0.1);
      try {
        const osc = ac.createOscillator();
        const gain = ac.createGain();
        osc.type = type || "sine";
        osc.frequency.setValueAtTime(Math.max(24, frequency), start);
        if (endFrequency && endFrequency !== frequency) {
          osc.frequency.exponentialRampToValueAtTime(Math.max(24, endFrequency), start + dur);
        }
        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.exponentialRampToValueAtTime(volume ? Math.min(0.42, volume * 2.8) : 0.28, start + 0.01);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);
        osc.connect(gain);
        gain.connect(audioMaster);
        osc.start(start);
        osc.stop(start + dur + 0.02);
      } catch {
        /* 某些浏览器在音频上下文切换时会拒绝创建节点，静默忽略即可。 */
      }
    }

    function playLaunch() {
      tone(680, 0.09, "triangle", 0.035, 380);
    }

    function playBounce() {
      tone(900, 0.045, "square", 0.025, 690);
    }

    function playPop() {
      tone(randomRange(560, 760), 0.07, "triangle", 0.045, randomRange(780, 980));
      tone(randomRange(940, 1180), 0.05, "sine", 0.028, randomRange(1200, 1500), 0.025);
    }

    function playBomb() {
      tone(140, 0.32, "sawtooth", 0.11, 46);
      tone(390, 0.12, "square", 0.055, 110, 0.02);
      tone(900, 0.18, "triangle", 0.04, 480, 0.05);
    }

    function playRainbow() {
      [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((frequency, index) => {
        tone(frequency, 0.23, "sine", 0.06, frequency * 1.01, index * 0.045);
      });
    }

    function playLightning() {
      tone(1240, 0.08, "square", 0.06, 240);
      tone(620, 0.14, "sawtooth", 0.06, 160, 0.02);
      tone(1760, 0.1, "triangle", 0.04, 740, 0.05);
      tone(94, 0.22, "sawtooth", 0.07, 48, 0.04);
    }

    function playFreeze() {
      [1046.5, 1318.51, 1567.98, 2093].forEach((frequency, index) => {
        tone(frequency, 0.28, "sine", 0.05, frequency * 1.01, index * 0.055);
      });
      tone(196, 0.5, "triangle", 0.035, 130);
    }

    function playDrop() {
      [659.25, 830.61, 987.77, 1318.51].forEach((frequency, index) => {
        tone(frequency, 0.2, "triangle", 0.055, frequency * 1.01, index * 0.055);
      });
    }

    function playLevel() {
      [523.25, 659.25, 783.99, 1046.5, 1318.51].forEach((frequency, index) => {
        tone(frequency, 0.3, "triangle", 0.075, frequency * 1.01, index * 0.085);
      });
      tone(261.63, 0.55, "sine", 0.05, 392, 0.03);
    }

    function playShift() {
      tone(96, 0.34, "sawtooth", 0.09, 58);
      tone(180, 0.18, "square", 0.045, 105, 0.1);
    }

    function playFail() {
      tone(220, 0.6, "sawtooth", 0.1, 58);
      tone(146.83, 0.7, "triangle", 0.08, 48, 0.08);
    }

    function playSwap() {
      tone(480, 0.07, "triangle", 0.04, 720);
      tone(720, 0.06, "sine", 0.035, 960, 0.04);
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
      }, duration || 2200);
    }

    function flashScreen() {
      if (!el.flash) return;
      el.flash.classList.remove("active");
      void el.flash.offsetWidth;
      el.flash.classList.add("active");
      clearTimeout(flashTimer);
      flashTimer = setTimeout(() => {
        if (!destroyed) el.flash.classList.remove("active");
      }, 340);
    }

    function activeColorIds() {
      const config = levelConfig(level);
      const colors = config.palette.slice();
      for (const fruit of FRUITS) {
        if (colors.length >= 3 + config.cycle) break;
        if (!colors.includes(fruit.id)) colors.push(fruit.id);
      }
      return colors;
    }

    function levelConfig(targetLevel) {
      const levelValue = Math.max(1, targetLevel || 1);
      const base = HANDCRAFTED_LEVELS[(levelValue - 1) % HANDCRAFTED_LEVELS.length];
      const cycle = Math.floor((levelValue - 1) / HANDCRAFTED_LEVELS.length);
      return { ...base, cycle, number: levelValue };
    }

    function patternRows(shape) {
      if (shape === "onsen") return 5;
      if (shape === "towers") return 7;
      if (shape === "crown") return 6;
      if (shape === "rainbow") return 8;
      return 8;
    }

    function patternAllows(shape, row, col, slots, extraRows) {
      const center = (slots - 1) / 2;
      if (row >= patternRows(shape)) {
        const bonus = row - patternRows(shape);
        if (bonus >= extraRows) return false;
        return Math.abs(col - center) <= center - 0.5 - bonus * 0.8;
      }
      if (shape === "onsen") {
        const radius = 5.8 - Math.abs(row - 1.7) * 1.15;
        return Math.abs(col - center) <= radius && row <= 5;
      }
      if (shape === "towers") {
        if (row === 0) return col >= 1 && col <= slots - 2;
        if (row <= 5) return (col >= 1 && col <= 3) || (col >= 7 && col <= 9);
        return (col >= 2 && col <= 4) || (col >= 6 && col <= 8);
      }
      if (shape === "crown") {
        if (row === 0) return (col >= 1 && col <= 2) || (col >= 4 && col <= 6) || (col >= 8 && col <= 9);
        if (row === 1) return col >= 1 && col <= slots - 2;
        if (row === 2) return col >= 0 && col <= slots - 1;
        if (row === 3) return col >= 0 && col <= slots - 1;
        if (row === 4) return col >= 1 && col <= slots - 2;
        return col >= 2 && col <= slots - 3;
      }
      if (shape === "rainbow") {
        const start = Math.max(0, row - 2);
        const end = Math.min(slots - 1, row + 5);
        return col >= start && col <= end;
      }
      const half = Math.min(5, row + 1, 8 - row + 1);
      return Math.abs(col - center) <= half - 0.5;
    }

    function patternColor(config, row, col, colors) {
      let colorId;
      if (config.shape === "rainbow") {
        colorId = config.palette[(col - row + config.palette.length * 2) % config.palette.length];
      } else if (config.shape === "crown") {
        colorId = row <= 1 ? "orange" : config.palette[(row + col) % config.palette.length];
      } else if (config.shape === "towers") {
        colorId = col < 5 ? config.palette[0] : config.palette[1];
        if (row % 4 === 3 && Math.abs(col - 5) <= 1) colorId = config.palette[2] || colorId;
      } else if (config.shape === "diamond") {
        colorId = (row + col) % 3 === 0 ? "orange" : config.palette[(row + col) % config.palette.length];
      } else {
        colorId = config.palette[(row * 2 + col) % config.palette.length];
      }
      return colors.includes(colorId) ? colorId : colors[(row + col) % colors.length];
    }

    function fruitColor(id) {
      return FRUIT_BY_ID[id] || FRUITS[0];
    }

    function bubbleColor(bubble) {
      if (!bubble) return palette.accent;
      if (bubble.type === "rainbow") return "#ffd76b";
      if (bubble.type === "bomb") return "#ff9e58";
      if (bubble.type === "lightning") return "#8fe8ff";
      if (bubble.type === "freeze") return "#b6ecff";
      return fruitColor(bubble.colorId).glow;
    }

    function makeShotBubble() {
      const roll = Math.random();
      if (roll < 0.024) return { type: "rainbow", colorId: null };
      if (roll < 0.052) return { type: "bomb", colorId: null };
      if (roll < 0.084) return { type: "lightning", colorId: null };
      if (roll < 0.112) return { type: "freeze", colorId: null };
      return { type: "fruit", colorId: pick(activeColorIds()) };
    }

    function makeBoardBubble(row, col, colorId) {
      return { row, col, type: "fruit", colorId };
    }

    function cellKey(row, col) {
      return `${row},${col}`;
    }

    function rowSlots(row) {
      return row % 2 === 0 ? COLS : COLS - 1;
    }

    function cellX(row, col) {
      return BOARD_LEFT + BUBBLE_R + col * BUBBLE_D + (row % 2 ? BUBBLE_R : 0);
    }

    function cellY(row) {
      return CEILING_Y + ceilingShift + BUBBLE_R + row * ROW_H;
    }

    function cellCenter(row, col) {
      return { x: cellX(row, col), y: cellY(row) };
    }

    function inBounds(row, col) {
      return row >= 0 && row < MAX_ROWS && col >= 0 && col < rowSlots(row);
    }

    function getNeighborCells(row, col) {
      const deltas = row % 2 === 0
        ? [[0, -1], [0, 1], [-1, -1], [-1, 0], [1, -1], [1, 0]]
        : [[0, -1], [0, 1], [-1, 0], [-1, 1], [1, 0], [1, 1]];
      const result = [];
      for (const [dr, dc] of deltas) {
        const nextRow = row + dr;
        const nextCol = col + dc;
        if (inBounds(nextRow, nextCol)) result.push({ row: nextRow, col: nextCol });
      }
      return result;
    }

    function getMuzzle() {
      return {
        x: SHOOTER_X + Math.cos(aimAngle) * LAUNCH_LENGTH,
        y: SHOOTER_PIVOT_Y + Math.sin(aimAngle) * LAUNCH_LENGTH,
      };
    }

    function setupBoard(keepEffects) {
      board = new Map();
      ceilingShift = 0;
      shotsSincePop = 0;
      freezeTurns = 0;
      freezeFlash = 0;
      shot = null;
      shotCooldown = 0.1;
      combo = 0;
      warningFlash = 0;
      lightningFx = [];
      fireworks = [];
      if (!keepEffects) {
        falling = [];
        particles = [];
        floats = [];
        shockwaves = [];
      }
      const config = levelConfig(level);
      const colors = activeColorIds();
      const extraRows = Math.min(3, config.cycle);
      const rows = Math.min(MAX_ROWS - 2, patternRows(config.shape) + extraRows);
      for (let row = 0; row < rows; row += 1) {
        const slots = rowSlots(row);
        for (let col = 0; col < slots; col += 1) {
          if (!patternAllows(config.shape, row, col, slots, extraRows)) continue;
          const colorId = patternColor(config, row, col, colors);
          const bubble = makeBoardBubble(row, col, colorId);
          board.set(cellKey(row, col), bubble);
        }
      }
      if (board.size === 0) {
        for (let col = 0; col < COLS; col += 1) {
          board.set(cellKey(0, col), makeBoardBubble(0, col, pick(colors)));
        }
      }
      current = makeShotBubble();
      next = makeShotBubble();
      aimAngle = -Math.PI / 2;
      updateHud(true);
    }

    function resetRun() {
      clearTimeout(levelClearTimer);
      levelClearTimer = 0;
      level = 1;
      score = 0;
      popped = 0;
      combo = 0;
      maxCombo = 0;
      reportSent = false;
      falling = [];
      particles = [];
      floats = [];
      shockwaves = [];
      warningFlash = 0;
      swapPulse = 0;
      keys = Object.create(null);
      ceilingShift = 0;
      shotsSincePop = 0;
      setupBoard(false);
      el.newRecord.hidden = true;
      el.overScreen.hidden = true;
      el.pauseScreen.hidden = true;
      el.flash.classList.remove("active");
      if (el.pauseButton) el.pauseButton.textContent = "Ⅱ";
    }

    function startRun() {
      ensureAudio();
      clearTimeout(focusTimer);
      runId += 1;
      resetRun();
      el.startScreen.hidden = true;
      state = "playing";
      lastFrame = performance.now();
      clearTimeout(levelClearTimer);
      const openingLevel = levelConfig(1);
      showBanner(`🫧 第 1 关 · ${openingLevel.name}`, `${openingLevel.hint} · 前 8 发未消除才下压`, 2500);
      el.canvas.focus({ preventScroll: true });
      tone(392, 0.2, "triangle", 0.065, 523.25);
      tone(523.25, 0.22, "triangle", 0.06, 659.25, 0.1);
      updateHud(true);
    }

    function endGame() {
      if (state === "gameover" || reportSent) return;
      state = "gameover";
      reportSent = true;
      shot = null;
      clearKeys();
      clearTimeout(levelClearTimer);
      levelClearTimer = 0;
      const roundedScore = Math.max(0, Math.round(score));
      const finalScore = Number.isSafeInteger(roundedScore) ? roundedScore : 0;
      const finishedRunId = runId;
      el.overScore.textContent = String(finalScore);
      el.overLevel.textContent = String(level);
      el.overPopped.textContent = String(popped);
      el.overCombo.textContent = String(maxCombo);
      el.newRecord.hidden = true;
      el.overScreen.hidden = false;
      el.pauseScreen.hidden = true;
      el.startScreen.hidden = true;
      warningFlash = 0;
      playFail();
      flashScreen();
      updateHud(true);
      if (typeof hostApi.reportScore === "function") {
        try {
          Promise.resolve(hostApi.reportScore(finalScore, {
            level,
            popped,
            maxCombo,
          })).then((result) => {
            if (!destroyed && result && result.is_new_record) {
              updateBest(result.best_score);
              if (finishedRunId === runId) el.newRecord.hidden = false;
            }
          }).catch(() => {});
        } catch {
          /* 上报失败不影响本局战报。 */
        }
      }
      focusTimer = setTimeout(() => {
        if (!destroyed && state === "gameover") el.restartButton.focus({ preventScroll: true });
      }, 60);
    }

    function updateBest(value) {
      if (!el.best) return;
      el.best.textContent = String(Math.max(0, Math.floor(Number(value) || 0)));
    }

    function syncBest() {
      if (typeof hostApi.getBestScore !== "function") return;
      try {
        updateBest(hostApi.getBestScore(GAME_ID));
      } catch {
        updateBest(0);
      }
    }

    function updateHud(force) {
      if (!el) return;
      el.level.textContent = String(level);
      if (el.levelName) el.levelName.textContent = levelConfig(level).name;
      el.score.textContent = String(Math.max(0, Math.floor(score)));
      el.popped.textContent = String(popped);
      if (el.shift) el.shift.textContent = freezeTurns > 0 ? "冰封" : `${shotsSincePop} / ${missesPerShift()}`;
      if (el.freeze) {
        el.freeze.hidden = freezeTurns <= 0;
        if (freezeTurns > 0 && el.freezeTurns) el.freezeTurns.textContent = String(freezeTurns);
      }
      if (combo >= 2) {
        el.combo.hidden = false;
        if (lastHudCombo !== combo) {
          el.comboValue.textContent = `×${combo}`;
          el.combo.style.animation = "none";
          void el.combo.offsetWidth;
          el.combo.style.animation = "";
          lastHudCombo = combo;
        }
      } else {
        el.combo.hidden = true;
        lastHudCombo = combo;
      }
      const canSwap = state === "playing" && !shot;
      el.swapButton.disabled = !canSwap;
      if (force) {
        el.level.textContent = String(level);
        if (el.levelName) el.levelName.textContent = levelConfig(level).name;
        el.score.textContent = String(Math.max(0, Math.floor(score)));
        el.popped.textContent = String(popped);
        if (el.shift) el.shift.textContent = freezeTurns > 0 ? "冰封" : `${shotsSincePop} / ${missesPerShift()}`;
        if (el.freeze) el.freeze.hidden = freezeTurns <= 0;
      }
    }

    function clearKeys() {
      keys = Object.create(null);
    }

    function setPaused(paused) {
      if (paused && state === "playing") {
        state = "paused";
        clearKeys();
        el.pauseScreen.hidden = false;
        if (el.pauseButton) el.pauseButton.textContent = "▶";
        if (!doc.hidden) el.resumeButton.focus({ preventScroll: true });
        return;
      }
      if (!paused && state === "paused") {
        state = "playing";
        el.pauseScreen.hidden = true;
        if (el.pauseButton) el.pauseButton.textContent = "Ⅱ";
        lastFrame = performance.now();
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
        tone(660, 0.09, "sine", 0.05, 880);
      } else {
        el.soundButton.textContent = "🔇";
        el.soundButton.setAttribute("aria-label", "开启声音");
      }
    }

    function updateComboDisplay() {
      updateHud(false);
    }

    function addParticle(x, y, color, size, life, speed, angle, gravity) {
      if (particles.length > 520) particles.shift();
      const a = angle === undefined ? Math.random() * TAU : angle;
      const s = speed === undefined ? randomRange(20, 110) : speed;
      const duration = life || randomRange(0.3, 0.7);
      particles.push({
        x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s,
        color, size: size || randomRange(2, 5), life: duration, maxLife: duration,
        gravity: gravity === undefined ? 90 : gravity,
      });
    }

    function burst(x, y, color, count, speed, size) {
      const total = Math.min(26, count || 8);
      for (let i = 0; i < total; i += 1) {
        addParticle(
          x, y, color, size || randomRange(1.8, 4.8),
          randomRange(0.28, 0.72), randomRange(40, speed || 150),
          Math.random() * TAU, randomRange(40, 170),
        );
      }
    }

    function addFloat(x, y, text, color, size) {
      if (floats.length > 26) floats.shift();
      floats.push({
        x, y, text, color: color || "#fff0ce", size: size || 15,
        life: 0.95, maxLife: 0.95, vy: -42, drift: randomRange(-10, 10),
      });
    }

    function findFirstBubbleHit(x, y, dx, dy, maxDistance) {
      let bestT = Infinity;
      let bestBubble = null;
      const radius = BUBBLE_D;
      const radiusSq = radius * radius;
      for (const bubble of board.values()) {
        const cx = cellX(bubble.row, bubble.col);
        const cy = cellY(bubble.row);
        const ox = x - cx;
        const oy = y - cy;
        const b = ox * dx + oy * dy;
        const c = ox * ox + oy * oy - radiusSq;
        const disc = b * b - c;
        if (disc < 0) continue;
        const root = Math.sqrt(disc);
        let t = -b - root;
        if (t < 0.0001) t = -b + root;
        if (t < 0.0001) continue;
        if (t <= maxDistance && t < bestT) {
          bestT = t;
          bestBubble = bubble;
        }
      }
      if (!bestBubble) return null;
      return { t: bestT, bubble: bestBubble };
    }

    function findNearestEmptyCell(x, y, onlyRow) {
      let best = null;
      let bestDistance = Infinity;
      const startRow = onlyRow === undefined ? 0 : onlyRow;
      const endRow = onlyRow === undefined ? MAX_ROWS - 1 : onlyRow;
      for (let row = startRow; row <= endRow; row += 1) {
        const slots = rowSlots(row);
        for (let col = 0; col < slots; col += 1) {
          if (board.has(cellKey(row, col))) continue;
          const cx = cellX(row, col);
          const cy = cellY(row);
          const dx = cx - x;
          const dy = cy - y;
          const distance = dx * dx + dy * dy;
          if (distance < bestDistance) {
            bestDistance = distance;
            best = { row, col };
          }
        }
      }
      return best;
    }

    function findAttachCell(hitBubble, impactX, impactY) {
      let best = null;
      let bestDistance = Infinity;
      for (const neighbor of getNeighborCells(hitBubble.row, hitBubble.col)) {
        if (board.has(cellKey(neighbor.row, neighbor.col))) continue;
        const cx = cellX(neighbor.row, neighbor.col);
        const cy = cellY(neighbor.row);
        const dx = cx - impactX;
        const dy = cy - impactY;
        const distance = dx * dx + dy * dy;
        if (distance < bestDistance) {
          bestDistance = distance;
          best = neighbor;
        }
      }
      if (best) return best;
      return findNearestEmptyCell(impactX, impactY);
    }

    function traceAim() {
      const muzzle = getMuzzle();
      let x = muzzle.x;
      let y = muzzle.y;
      let dx = Math.cos(aimAngle);
      let dy = Math.sin(aimAngle);
      const segments = [];
      for (let bounce = 0; bounce <= MAX_AIM_BOUNCES; bounce += 1) {
        let wallT = Infinity;
        if (dx > 0.0001) wallT = (BOARD_RIGHT - BUBBLE_R - x) / dx;
        else if (dx < -0.0001) wallT = (BOARD_LEFT + BUBBLE_R - x) / dx;
        if (wallT < 0) wallT = Infinity;
        const topLimit = CEILING_Y + ceilingShift + BUBBLE_R;
        let ceilingT = Infinity;
        if (dy < -0.0001) {
          ceilingT = (topLimit - y) / dy;
          if (ceilingT < 0) ceilingT = Infinity;
        }
        const limit = Math.min(wallT, ceilingT);
        const hit = findFirstBubbleHit(x, y, dx, dy, limit);
        if (hit) {
          const endX = x + dx * hit.t;
          const endY = y + dy * hit.t;
          segments.push({ x1: x, y1: y, x2: endX, y2: endY });
          return {
            segments,
            cell: findAttachCell(hit.bubble, endX, endY),
            hit: true,
          };
        }
        if (ceilingT <= wallT && ceilingT < Infinity) {
          const endX = x + dx * ceilingT;
          const endY = y + dy * ceilingT;
          segments.push({ x1: x, y1: y, x2: endX, y2: endY });
          const cell = findNearestEmptyCell(endX, endY, 0) || findNearestEmptyCell(endX, endY);
          return { segments, cell, hit: false };
        }
        if (wallT < Infinity) {
          const endX = x + dx * wallT;
          const endY = y + dy * wallT;
          segments.push({ x1: x, y1: y, x2: endX, y2: endY });
          x = endX;
          y = endY;
          dx = -dx;
          continue;
        }
        break;
      }
      return segments.length ? { segments, cell: null, hit: false } : null;
    }

    function updateShot(dt) {
      if (!shot) return;
      let remaining = shot.speed * dt;
      if (remaining <= 0) return;
      shot.trailTimer -= dt;
      if (shot.trailTimer <= 0) {
        shot.trailTimer = 0.035;
        addParticle(
          shot.x, shot.y, bubbleColor(shot.data), randomRange(1.2, 2.6), 0.32,
          randomRange(5, 22), shot.angle + Math.PI, -8,
        );
      }
      for (let bounce = 0; bounce < 8 && remaining > 0.001 && shot; bounce += 1) {
        const dx = Math.cos(shot.angle);
        const dy = Math.sin(shot.angle);
        let wallT = Infinity;
        if (dx > 0.0001) wallT = (BOARD_RIGHT - BUBBLE_R - shot.x) / dx;
        else if (dx < -0.0001) wallT = (BOARD_LEFT + BUBBLE_R - shot.x) / dx;
        if (wallT < 0) wallT = Infinity;
        const topLimit = CEILING_Y + ceilingShift + BUBBLE_R;
        let ceilingT = Infinity;
        if (dy < -0.0001) {
          ceilingT = (topLimit - shot.y) / dy;
          if (ceilingT < 0) ceilingT = Infinity;
        }
        const limit = Math.min(remaining, wallT, ceilingT);
        const hit = findFirstBubbleHit(shot.x, shot.y, dx, dy, limit);
        if (hit) {
          const endX = shot.x + dx * hit.t;
          const endY = shot.y + dy * hit.t;
          shot.x = endX;
          shot.y = endY;
          landShot(hit.bubble, endX, endY);
          return;
        }
        if (ceilingT <= wallT && ceilingT <= limit + 0.0001) {
          shot.x += dx * ceilingT;
          shot.y += dy * ceilingT;
          landShot(null, shot.x, shot.y);
          return;
        }
        if (wallT <= limit + 0.0001) {
          shot.x += dx * wallT;
          shot.y += dy * wallT;
          shot.angle = Math.atan2(dy, -dx);
          remaining -= wallT;
          burst(shot.x, shot.y, "#b9f5e7", 4, 60, 1.8);
          playBounce();
        } else {
          shot.x += dx * remaining;
          shot.y += dy * remaining;
          remaining = 0;
        }
      }
      if (shot && (shot.x < BOARD_LEFT - 30 || shot.x > BOARD_RIGHT + 30 || shot.y < 0)) {
        landShot(null, clamp(shot.x, BOARD_LEFT + BUBBLE_R, BOARD_RIGHT - BUBBLE_R), CEILING_Y + ceilingShift + BUBBLE_R);
      }
    }

    function popBubbles(list) {
      let count = 0;
      for (const bubble of list) {
        const key = cellKey(bubble.row, bubble.col);
        if (!board.has(key)) continue;
        board.delete(key);
        count += 1;
        popped += 1;
        const center = cellCenter(bubble.row, bubble.col);
        const colorDef = bubble.type === "fruit" ? fruitColor(bubble.colorId) : null;
        const color = colorDef ? colorDef.glow : bubbleColor(bubble);
        for (let i = 0; i < (bubble.type === "bomb" ? 10 : 6); i += 1) {
          addParticle(
            center.x + randomRange(-7, 7), center.y + randomRange(-7, 7),
            color, randomRange(1.8, 4.5), randomRange(0.28, 0.7),
            randomRange(35, 150), Math.random() * TAU, randomRange(70, 190),
          );
        }
      }
      if (count > 0) playPop();
      return count;
    }

    function findGroup(startBubble) {
      const result = [];
      const visited = new Set();
      const queue = [startBubble];
      visited.add(cellKey(startBubble.row, startBubble.col));
      while (queue.length) {
        const bubble = queue.shift();
        result.push(bubble);
        for (const neighbor of getNeighborCells(bubble.row, bubble.col)) {
          const key = cellKey(neighbor.row, neighbor.col);
          if (visited.has(key)) continue;
          const candidate = board.get(key);
          if (!candidate || candidate.type !== "fruit" || candidate.colorId !== startBubble.colorId) continue;
          visited.add(key);
          queue.push(candidate);
        }
      }
      return result;
    }

    function detonateBomb(placed) {
      const result = [];
      const visited = new Set([cellKey(placed.row, placed.col)]);
      let frontier = [{ row: placed.row, col: placed.col, depth: 0 }];
      while (frontier.length) {
        const nextFrontier = [];
        for (const cell of frontier) {
          const bubble = board.get(cellKey(cell.row, cell.col));
          if (bubble) result.push(bubble);
          if (cell.depth >= 2) continue;
          for (const neighbor of getNeighborCells(cell.row, cell.col)) {
            const key = cellKey(neighbor.row, neighbor.col);
            if (visited.has(key)) continue;
            visited.add(key);
            if (board.has(key)) nextFrontier.push({ row: neighbor.row, col: neighbor.col, depth: cell.depth + 1 });
          }
        }
        frontier = nextFrontier;
      }
      const center = cellCenter(placed.row, placed.col);
      const count = popBubbles(result);
      shockwaves.push({ x: center.x, y: center.y, radius: 18, endRadius: 132, life: 0.6, maxLife: 0.6, color: "#ffb05e", width: 5 });
      burst(center.x, center.y, "#ffd07a", 28, 260, 5);
      burst(center.x, center.y, "#ff8a56", 18, 190, 4);
      playBomb();
      return count;
    }

    function detonateRainbow(placed) {
      const neighborColors = new Map();
      for (const neighbor of getNeighborCells(placed.row, placed.col)) {
        const bubble = board.get(cellKey(neighbor.row, neighbor.col));
        if (bubble && bubble.type === "fruit") {
          neighborColors.set(bubble.colorId, (neighborColors.get(bubble.colorId) || 0) + 1);
        }
      }
      let targetColor = null;
      let bestCount = 0;
      for (const [colorId, count] of neighborColors) {
        if (count > bestCount) {
          targetColor = colorId;
          bestCount = count;
        }
      }
      if (!targetColor) {
        const allColors = new Map();
        for (const bubble of board.values()) {
          if (bubble.type === "fruit") allColors.set(bubble.colorId, (allColors.get(bubble.colorId) || 0) + 1);
        }
        for (const [colorId, count] of allColors) {
          if (count > bestCount) {
            targetColor = colorId;
            bestCount = count;
          }
        }
      }
      const result = [placed];
      if (targetColor) {
        for (const bubble of board.values()) {
          if (bubble.type === "fruit" && bubble.colorId === targetColor) result.push(bubble);
        }
      }
      const center = cellCenter(placed.row, placed.col);
      const count = popBubbles(result);
      shockwaves.push({ x: center.x, y: center.y, radius: 24, endRadius: 260, life: 0.8, maxLife: 0.8, color: "#ffd46e", width: 4 });
      shockwaves.push({ x: center.x, y: center.y, radius: 8, endRadius: 190, life: 0.65, maxLife: 0.65, color: "#ff9ed6", width: 3 });
      burst(center.x, center.y, "#ffe290", 32, 280, 5);
      burst(center.x, center.y, "#ffa4d9", 18, 210, 4);
      playRainbow();
      return count;
    }

    function detonateLightning(placed) {
      const row = placed.row;
      const result = [];
      for (const bubble of board.values()) {
        if (bubble.row === row) result.push(bubble);
      }
      const center = cellCenter(placed.row, placed.col);
      const count = popBubbles(result);
      lightningFx.push({
        row, y: cellY(row), life: 0.55, maxLife: 0.55,
        seed: Math.random() * 100, x: center.x,
      });
      shockwaves.push({
        x: W / 2, y: cellY(row), radius: 28, endRadius: BOARD_W * 0.6,
        life: 0.42, maxLife: 0.42, color: "#9beeff", width: 4,
      });
      burst(center.x, center.y, "#bff8ff", 28, 290, 4);
      burst(center.x, center.y, "#ffe38a", 14, 220, 3);
      playLightning();
      return count;
    }

    function detonateFreeze(placed) {
      const center = cellCenter(placed.row, placed.col);
      const count = popBubbles([placed]);
      freezeTurns = FREEZE_TURNS;
      freezeFlash = 1.6;
      shockwaves.push({
        x: center.x, y: center.y, radius: 18, endRadius: 220,
        life: 0.8, maxLife: 0.8, color: "#bcefff", width: 4,
      });
      for (let i = 0; i < 26; i += 1) {
        addParticle(
          center.x + randomRange(-18, 18), center.y + randomRange(-18, 18),
          i % 3 === 0 ? "#ffffff" : "#a9e9ff", randomRange(2, 5),
          randomRange(0.45, 0.9), randomRange(30, 140), Math.random() * TAU, randomRange(-25, 45),
        );
      }
      playFreeze();
      addFloat(SHOOTER_X, SHOOTER_PIVOT_Y - 152, "❄️ 冰封 5 回合 · 下压暂停", "#cdf5ff", 16);
      return count;
    }

    function detachFloating(multiplier) {
      const anchored = new Set();
      const queue = [];
      for (const bubble of board.values()) {
        if (bubble.row === 0) {
          const key = cellKey(bubble.row, bubble.col);
          anchored.add(key);
          queue.push(bubble);
        }
      }
      while (queue.length) {
        const bubble = queue.shift();
        for (const neighbor of getNeighborCells(bubble.row, bubble.col)) {
          const key = cellKey(neighbor.row, neighbor.col);
          if (anchored.has(key) || !board.has(key)) continue;
          anchored.add(key);
          queue.push(board.get(key));
        }
      }
      const floatingBubbles = [];
      for (const bubble of board.values()) {
        if (!anchored.has(cellKey(bubble.row, bubble.col))) floatingBubbles.push(bubble);
      }
      if (floatingBubbles.length === 0) return 0;
      let centerX = 0;
      let centerY = 0;
      for (const bubble of floatingBubbles) {
        const center = cellCenter(bubble.row, bubble.col);
        centerX += center.x;
        centerY += center.y;
        board.delete(cellKey(bubble.row, bubble.col));
        popped += 1;
        const data = bubble.type === "fruit" ? { type: "fruit", colorId: bubble.colorId } : { type: bubble.type, colorId: null };
        falling.push({
          x: center.x, y: center.y,
          vx: randomRange(-65, 65), vy: randomRange(-40, 45),
          rot: 0, vr: randomRange(-4, 4), data,
          life: 2.4, scale: 1,
        });
        burst(center.x, center.y, bubbleColor(bubble), 4, 95, 2.5);
      }
      centerX /= floatingBubbles.length;
      centerY /= floatingBubbles.length;
      const bonus = floatingBubbles.length * 45 * 2 * Math.max(1, multiplier);
      score += bonus;
      addFloat(centerX, centerY, `坠落 ×${floatingBubbles.length} · 双倍 +${bonus}`, "#ffe18d", 17);
      shockwaves.push({
        x: centerX, y: centerY, radius: 10, endRadius: 90 + floatingBubbles.length * 3,
        life: 0.55, maxLife: 0.55, color: "#8cf4e4", width: 3,
      });
      playDrop();
      return floatingBubbles.length;
    }

    function missesPerShift() {
      return MISSES_BY_LEVEL[Math.min(MISSES_BY_LEVEL.length - 1, Math.max(0, level - 1))];
    }

    function registerMiss() {
      if (freezeTurns > 0) {
        addFloat(SHOOTER_X, SHOOTER_PIVOT_Y - 138, "❄️ 冰封护盾", "#bdefff", 13);
        return;
      }
      shotsSincePop += 1;
      const limit = missesPerShift();
      if (shotsSincePop >= limit) {
        shotsSincePop = 0;
        shiftCeiling();
      } else if (shotsSincePop === Math.max(2, limit - 2)) {
        showBanner("⚠️ 天花板开始松动", `再连续 ${limit - shotsSincePop} 发未消除，汤池顶棚会下移`, 1500);
      }
    }

    function shiftCeiling() {
      ceilingShift += SHIFT_STEP;
      for (let i = 0; i < 18; i += 1) {
        addParticle(
          randomRange(BOARD_LEFT, BOARD_RIGHT), CEILING_Y + ceilingShift - 15,
          "#d4c2a1", randomRange(1.5, 3.5), randomRange(0.3, 0.8),
          randomRange(10, 40), Math.PI / 2 + randomRange(-0.45, 0.45), 160,
        );
      }
      playShift();
      if (checkDanger()) return;
      warningFlash = 1.4;
      showBanner("⚠️ 天花板下移！", "连续未消除，泡泡正在逼近警戒线", 1800);
    }

    function checkDanger() {
      if (state !== "playing") return false;
      for (const bubble of board.values()) {
        if (cellY(bubble.row) + BUBBLE_R >= DANGER_Y - 2) {
          endGame();
          return true;
        }
      }
      return false;
    }

    function launchFireworks() {
      fireworks = [];
      const colors = ["#ffe28a", "#8cf5e1", "#ff9fd7", "#a8d8ff", "#ffc272", "#cdb2ff"];
      for (let i = 0; i < 8; i += 1) {
        fireworks.push({
          x: randomRange(BOARD_LEFT + 70, BOARD_RIGHT - 70),
          y: randomRange(150, 520),
          delay: i * 0.105,
          age: 0,
          life: 1.05,
          color: colors[i % colors.length],
          rays: 9 + Math.floor(Math.random() * 5),
          spin: randomRange(0, TAU),
          size: randomRange(42, 74),
        });
      }
    }

    function completeLevel() {
      if (state !== "playing") return;
      state = "clearing";
      shot = null;
      clearKeys();
      const bonus = 600 * level + 400;
      score += bonus;
      const center = { x: W / 2, y: 390 };
      shockwaves.push({ x: center.x, y: center.y, radius: 20, endRadius: 330, life: 0.9, maxLife: 0.9, color: "#ffe08c", width: 5 });
      burst(center.x, center.y, "#ffe492", 34, 300, 5);
      burst(center.x, center.y, "#8cf5e1", 22, 240, 4);
      launchFireworks();
      addFloat(center.x, center.y - 18, `关卡奖励 +${bonus}`, "#ffe7a7", 20);
      showBanner(`✨ 第 ${level} 关清空！`, `烟花庆祝 · 关卡奖励 +${bonus} · 悬空坠落翻倍`, 2300);
      playLevel();
      updateHud(true);
      clearTimeout(levelClearTimer);
      levelClearTimer = setTimeout(() => {
        if (destroyed || state !== "clearing") return;
        level += 1;
        setupBoard(true);
        state = "playing";
        lastFrame = performance.now();
        const nextLevel = levelConfig(level);
        showBanner(`🫧 第 ${level} 关 · ${nextLevel.name}`, `${nextLevel.hint} · 连续 ${missesPerShift()} 发未消除才下压`, 2300);
        updateHud(true);
        if (doc.hidden) setPaused(true);
        else if (root.contains(doc.activeElement)) el.canvas.focus({ preventScroll: true });
      }, 1850);
    }

    function landShot(hitBubble, impactX, impactY) {
      if (!shot) return;
      const data = shot.data;
      const wasFrozen = freezeTurns > 0;
      shot = null;
      let cell = null;
      if (hitBubble) cell = findAttachCell(hitBubble, impactX, impactY);
      else cell = findNearestEmptyCell(impactX, impactY, 0) || findNearestEmptyCell(impactX, impactY);
      if (!cell) {
        endGame();
        return;
      }
      const placed = {
        row: cell.row, col: cell.col, type: data.type,
        colorId: data.type === "fruit" ? data.colorId : null,
      };
      board.set(cellKey(cell.row, cell.col), placed);
      const center = cellCenter(cell.row, cell.col);
      let removedCount = 0;
      if (data.type === "bomb") {
        removedCount = detonateBomb(placed);
      } else if (data.type === "rainbow") {
        removedCount = detonateRainbow(placed);
      } else if (data.type === "lightning") {
        removedCount = detonateLightning(placed);
      } else if (data.type === "freeze") {
        removedCount = detonateFreeze(placed);
      } else {
        const group = findGroup(placed);
        if (group.length >= 3) removedCount = popBubbles(group);
      }

      if (removedCount > 0) {
        combo += 1;
        const multiplier = Math.max(1, combo);
        if (data.type === "bomb") score += removedCount * 28 * multiplier;
        else if (data.type === "rainbow") score += removedCount * 24 * multiplier;
        else if (data.type === "lightning") score += removedCount * 26 * multiplier;
        else if (data.type === "freeze") score += 180 * multiplier;
        else score += removedCount * 18 * multiplier;
        maxCombo = Math.max(maxCombo, combo);
        if (data.type === "fruit") {
          addFloat(center.x, center.y, `+${removedCount * 18 * multiplier}`, "#fff0b7", 15);
        } else if (data.type === "lightning") {
          addFloat(W / 2, cellY(cell.row) - 20, `⚡ 整排电光 ×${removedCount}`, "#b6f5ff", 17);
        } else if (data.type === "freeze") {
          addFloat(W / 2, cellY(cell.row) + 26, "❄️ 下压暂停 5 回合", "#d5f7ff", 17);
        }
        const floatingCount = detachFloating(multiplier);
        if (floatingCount > 0) {
          combo = Math.min(99, combo + Math.max(1, combo));
          maxCombo = Math.max(maxCombo, combo);
          addFloat(W / 2, 520, `悬空连击 ×${combo}`, "#9ff6e8", 17);
        }
        shotsSincePop = 0;
        if (board.size === 0) {
          completeLevel();
          return;
        }
        checkDanger();
      } else {
        combo = 0;
        registerMiss();
        checkDanger();
      }
      if (wasFrozen && data.type !== "freeze") freezeTurns = Math.max(0, freezeTurns - 1);
      shotCooldown = 0.13;
      updateHud(true);
    }

    function fireBubble() {
      if (state !== "playing" || shot) return;
      if (!current) return;
      const muzzle = getMuzzle();
      shot = {
        x: muzzle.x, y: muzzle.y, angle: aimAngle, speed: 1160,
        data: { type: current.type, colorId: current.colorId },
        trailTimer: 0,
      };
      current = next;
      next = makeShotBubble();
      shotCooldown = 0.08;
      playLaunch();
      updateHud(true);
    }

    function swapBubbles() {
      if (state !== "playing" || shot || !current || !next) return;
      const temp = current;
      current = next;
      next = temp;
      swapPulse = 1;
      playSwap();
      addFloat(SHOOTER_X, SHOOTER_PIVOT_Y - 96, "⇄ 交换", "#ffe5a9", 13);
      updateHud(true);
    }

    function calculateAim(x, y) {
      let angle = Math.atan2(y - SHOOTER_PIVOT_Y, x - SHOOTER_X);
      if (angle >= 0) angle = angle < Math.PI / 2 ? -0.12 : -Math.PI + 0.12;
      return clamp(angle, -Math.PI + 0.12, -0.12);
    }

    function canvasPoint(event) {
      const rect = el.canvas.getBoundingClientRect();
      return {
        x: ((event.clientX - rect.left) / Math.max(1, rect.width)) * W,
        y: ((event.clientY - rect.top) / Math.max(1, rect.height)) * H,
      };
    }

    function onPointerMove(event) {
      if (state !== "playing") return;
      const point = canvasPoint(event);
      aimAngle = calculateAim(point.x, point.y);
    }

    function onPointerDown(event) {
      ensureAudio();
      el.canvas.focus({ preventScroll: true });
      if (event.button === 2) return;
      if (event.button !== 0) return;
      event.preventDefault();
      if (state === "ready") {
        startRun();
        return;
      }
      if (state !== "playing" || shot) return;
      const point = canvasPoint(event);
      aimAngle = calculateAim(point.x, point.y);
      if (shotCooldown <= 0) fireBubble();
    }

    function onContextMenu(event) {
      event.preventDefault();
      if (state === "playing") swapBubbles();
    }

    function keyName(event) {
      return event.code || event.key;
    }

    function onKeyDown(event) {
      const code = keyName(event);
      const key = event.key;
      const target = event.target;
      if (!root.contains(target)) return;
      const tag = target && target.tagName ? target.tagName : "";
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      const controlActivation = tag === "BUTTON" && (code === "Space" || key === "Enter");
      if (controlActivation) return;
      if (!event.repeat) unlockAudio();
      if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Space"].includes(code)) {
        if (["playing", "ready", "paused", "gameover"].includes(state)) event.preventDefault();
      }

      if (state === "ready") {
        if (!event.repeat && (code === "Space" || key === "Enter")) startRun();
        return;
      }
      if (state === "gameover") {
        if (!event.repeat && (code === "Space" || key === "Enter")) startRun();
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
      if (state !== "playing") return;
      if (code === "ArrowLeft") {
        keys.ArrowLeft = true;
        event.preventDefault();
      } else if (code === "ArrowRight") {
        keys.ArrowRight = true;
        event.preventDefault();
      } else if (code === "ArrowUp") {
        keys.ArrowUp = true;
        event.preventDefault();
      } else if (code === "ArrowDown") {
        keys.ArrowDown = true;
        event.preventDefault();
      } else if (code === "Space") {
        event.preventDefault();
        if (!event.repeat && shotCooldown <= 0) fireBubble();
      } else if (code === "KeyS") {
        event.preventDefault();
        if (!event.repeat) swapBubbles();
      }
    }

    function onKeyUp(event) {
      const code = keyName(event);
      keys[code] = false;
    }

    function onWindowBlur() {
      clearKeys();
    }

    function onVisibilityChange() {
      if (doc.hidden && state === "playing") setPaused(true);
    }

    function onResize() {
      fitFrame();
    }

    function updateGame(dt) {
      shotCooldown = Math.max(0, shotCooldown - dt);
      if (keys.ArrowLeft) aimAngle = clamp(aimAngle - 2.15 * dt, -Math.PI + 0.12, -0.12);
      if (keys.ArrowRight) aimAngle = clamp(aimAngle + 2.15 * dt, -Math.PI + 0.12, -0.12);
      if (shot) updateShot(dt);
      updateHud(false);
    }

    function updateEffects(dt) {
      for (let i = falling.length - 1; i >= 0; i -= 1) {
        const bubble = falling[i];
        bubble.life -= dt;
        bubble.vy += 900 * dt;
        bubble.x += bubble.vx * dt;
        bubble.y += bubble.vy * dt;
        bubble.rot += bubble.vr * dt;
        if (bubble.life <= 0 || bubble.y > H + 70 || bubble.x < -80 || bubble.x > W + 80) {
          falling.splice(i, 1);
        }
      }
      for (let i = particles.length - 1; i >= 0; i -= 1) {
        const p = particles[i];
        p.life -= dt;
        if (p.life <= 0) {
          particles.splice(i, 1);
          continue;
        }
        p.vy += p.gravity * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= Math.pow(0.7, dt);
      }
      for (let i = floats.length - 1; i >= 0; i -= 1) {
        const f = floats[i];
        f.life -= dt;
        if (f.life <= 0) {
          floats.splice(i, 1);
          continue;
        }
        f.y += f.vy * dt;
        f.x += f.drift * dt;
        f.vy *= Math.pow(0.45, dt);
      }
      for (let i = shockwaves.length - 1; i >= 0; i -= 1) {
        const wave = shockwaves[i];
        wave.life -= dt;
        const progress = 1 - Math.max(0, wave.life) / wave.maxLife;
        wave.radius = lerp(8, wave.endRadius, Math.min(1, progress));
        if (wave.life <= 0) shockwaves.splice(i, 1);
      }
      for (let i = lightningFx.length - 1; i >= 0; i -= 1) {
        lightningFx[i].life -= dt;
        if (lightningFx[i].life <= 0) lightningFx.splice(i, 1);
      }
      for (let i = fireworks.length - 1; i >= 0; i -= 1) {
        const firework = fireworks[i];
        firework.age += dt;
        if (firework.age - firework.delay > firework.life) fireworks.splice(i, 1);
      }
      warningFlash = Math.max(0, warningFlash - dt);
      freezeFlash = Math.max(0, freezeFlash - dt);
      swapPulse = Math.max(0, swapPulse - dt * 3.2);
    }

    function getBubbleSprite(bubble) {
      const key = bubble.type === "fruit" ? bubble.colorId : bubble.type;
      if (spriteCache.has(key)) return spriteCache.get(key);
      const sprite = doc.createElement("canvas");
      sprite.width = 144;
      sprite.height = 144;
      const g = sprite.getContext("2d");
      if (!g) return sprite;
      g.scale(2, 2);
      const center = 36;
      const radius = BUBBLE_R;
      const fruit = bubble.type === "fruit" ? fruitColor(bubble.colorId) : null;
      let edge = "rgba(255, 255, 255, .64)";
      let icon = fruit ? fruit.emoji : SPECIAL_RAINBOW.emoji;
      g.save();
      if (bubble.type === "rainbow") {
        const gradient = g.createLinearGradient(center - radius, center - radius, center + radius, center + radius);
        gradient.addColorStop(0, "#ff7b88");
        gradient.addColorStop(0.2, "#ffc75d");
        gradient.addColorStop(0.4, "#f5ee65");
        gradient.addColorStop(0.6, "#74e5a5");
        gradient.addColorStop(0.8, "#61c8ff");
        gradient.addColorStop(1, "#bd87ff");
        g.fillStyle = gradient;
        g.beginPath();
        g.arc(center, center, radius, 0, TAU);
        g.fill();
        edge = "rgba(255, 255, 255, .82)";
        icon = SPECIAL_RAINBOW.emoji;
      } else if (bubble.type === "bomb") {
        const gradient = g.createRadialGradient(center - 8, center - 9, 2, center, center, radius);
        gradient.addColorStop(0, "#fff0b1");
        gradient.addColorStop(0.28, "#ffbd5b");
        gradient.addColorStop(0.65, "#d75d2f");
        gradient.addColorStop(1, "#5f1b22");
        g.fillStyle = gradient;
        g.beginPath();
        g.arc(center, center, radius, 0, TAU);
        g.fill();
        edge = "rgba(255, 233, 174, .72)";
        icon = SPECIAL_BOMB.emoji;
        g.strokeStyle = "#fff0a3";
        g.lineWidth = 1.6;
        g.beginPath();
        g.moveTo(center + 9, center - 19);
        g.quadraticCurveTo(center + 19, center - 28, center + 14, center - 33);
        g.stroke();
        g.fillStyle = "#fff3a1";
        g.beginPath();
        g.arc(center + 14, center - 33, 2.6, 0, TAU);
        g.fill();
      } else if (bubble.type === "lightning") {
        const gradient = g.createRadialGradient(center - 8, center - 10, 2, center, center, radius);
        gradient.addColorStop(0, "#f4ffff");
        gradient.addColorStop(0.25, "#a8f1ff");
        gradient.addColorStop(0.66, "#36b9e8");
        gradient.addColorStop(1, "#0e4f86");
        g.fillStyle = gradient;
        g.beginPath();
        g.arc(center, center, radius, 0, TAU);
        g.fill();
        edge = "rgba(219, 253, 255, .86)";
        icon = SPECIAL_LIGHTNING.emoji;
        g.strokeStyle = "rgba(255, 251, 181, .9)";
        g.lineWidth = 2;
        g.shadowColor = "#fff7a8";
        g.shadowBlur = 7;
        g.beginPath();
        g.moveTo(center + 2, center - 18);
        g.lineTo(center - 5, center - 3);
        g.lineTo(center + 2, center - 2);
        g.lineTo(center - 3, center + 15);
        g.lineTo(center + 9, center - 5);
        g.lineTo(center + 2, center - 5);
        g.closePath();
        g.stroke();
        g.shadowBlur = 0;
      } else if (bubble.type === "freeze") {
        const gradient = g.createRadialGradient(center - 8, center - 10, 2, center, center, radius);
        gradient.addColorStop(0, "#ffffff");
        gradient.addColorStop(0.22, "#d9f8ff");
        gradient.addColorStop(0.62, "#82d8f5");
        gradient.addColorStop(1, "#2d6fa6");
        g.fillStyle = gradient;
        g.beginPath();
        g.arc(center, center, radius, 0, TAU);
        g.fill();
        edge = "rgba(232, 253, 255, .9)";
        icon = SPECIAL_FREEZE.emoji;
        g.strokeStyle = "rgba(255, 255, 255, .82)";
        g.lineWidth = 1.4;
        for (let i = 0; i < 6; i += 1) {
          const angle = (i / 6) * TAU;
          g.beginPath();
          g.moveTo(center + Math.cos(angle) * 7, center + Math.sin(angle) * 7);
          g.lineTo(center + Math.cos(angle) * 17, center + Math.sin(angle) * 17);
          g.stroke();
          g.beginPath();
          g.moveTo(center + Math.cos(angle) * 12, center + Math.sin(angle) * 12);
          g.lineTo(center + Math.cos(angle + 0.6) * 16, center + Math.sin(angle + 0.6) * 16);
          g.stroke();
        }
      } else {
        const color = fruit;
        const outer = g.createRadialGradient(center - 9, center - 11, 2, center, center, radius * 1.04);
        outer.addColorStop(0, color.light);
        outer.addColorStop(0.24, color.base);
        outer.addColorStop(0.78, color.base);
        outer.addColorStop(1, color.dark);
        g.fillStyle = outer;
        g.beginPath();
        g.arc(center, center, radius, 0, TAU);
        g.fill();
        edge = "rgba(255, 255, 255, .68)";
        icon = color.emoji;
        g.globalAlpha = 0.6;
        g.strokeStyle = color.light;
        g.lineWidth = 1.5;
        g.beginPath();
        g.arc(center, center, radius - 6, 3.55, 5.75);
        g.stroke();
        g.globalAlpha = 1;
      }

      g.save();
      g.beginPath();
      g.arc(center, center, radius - 0.8, 0, TAU);
      g.clip();
      const bottomShade = g.createRadialGradient(center - 3, center + 13, 2, center, center + 13, radius * 0.92);
      bottomShade.addColorStop(0, "rgba(255, 255, 255, .32)");
      bottomShade.addColorStop(0.38, "rgba(255, 255, 255, .08)");
      bottomShade.addColorStop(1, "rgba(5, 24, 45, .28)");
      g.fillStyle = bottomShade;
      g.fillRect(center - radius, center - radius, radius * 2, radius * 2);
      const rimLight = g.createLinearGradient(center - radius, center, center + radius, center + radius);
      rimLight.addColorStop(0, "rgba(255,255,255,.22)");
      rimLight.addColorStop(0.45, "rgba(255,255,255,0)");
      rimLight.addColorStop(1, "rgba(255,255,255,.18)");
      g.fillStyle = rimLight;
      g.fillRect(center - radius, center - radius, radius * 2, radius * 2);
      g.restore();

      g.strokeStyle = edge;
      g.lineWidth = 1.8;
      g.beginPath();
      g.arc(center, center, radius, 0, TAU);
      g.stroke();
      g.strokeStyle = "rgba(7, 27, 40, .26)";
      g.lineWidth = 1;
      g.beginPath();
      g.arc(center, center, radius - 0.5, 0.18, Math.PI - 0.28);
      g.stroke();
      g.fillStyle = "rgba(255, 255, 255, .78)";
      g.beginPath();
      g.ellipse(center - 7.5, center - 9.5, 5.4, 3.1, -0.55, 0, TAU);
      g.fill();
      g.fillStyle = "rgba(255, 255, 255, .3)";
      g.beginPath();
      g.arc(center + 8, center + 11, 2.4, 0, TAU);
      g.fill();
      g.strokeStyle = "rgba(255, 255, 255, .34)";
      g.lineWidth = 1.3;
      g.beginPath();
      g.arc(center, center, radius - 5.5, 0.18, 1.4);
      g.stroke();
      g.beginPath();
      g.arc(center, center, radius - 9.5, 3.3, 4.2);
      g.stroke();

      g.font = "15px \"Segoe UI Emoji\", \"Apple Color Emoji\", \"Noto Color Emoji\", sans-serif";
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.globalAlpha = 0.96;
      g.shadowColor = "rgba(8, 20, 28, .38)";
      g.shadowBlur = 2.5;
      g.fillText(icon, center, center + 1);
      g.shadowBlur = 0;
      g.globalAlpha = 1;
      g.restore();
      spriteCache.set(key, sprite);
      return sprite;
    }

    function drawBubbleSprite(x, y, bubble, scale, alpha, rotation) {
      const sprite = getBubbleSprite(bubble);
      const size = 72 * (scale || 1);
      ctx.save();
      ctx.translate(x, y);
      if (rotation) ctx.rotate(rotation);
      ctx.globalAlpha = alpha === undefined ? 1 : alpha;
      ctx.drawImage(sprite, -size / 2, -size / 2, size, size);
      ctx.restore();
    }

    function drawBackground(time) {
      const gradient = ctx.createLinearGradient(0, 0, 0, H);
      gradient.addColorStop(0, palette.bg0);
      gradient.addColorStop(0.5, palette.bg1);
      gradient.addColorStop(0.82, palette.bg2);
      gradient.addColorStop(1, "#050e14");
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, W, H);

      const moonGlow = ctx.createRadialGradient(W * 0.77, H * 0.1, 4, W * 0.77, H * 0.1, 290);
      moonGlow.addColorStop(0, "rgba(255, 222, 161, .2)");
      moonGlow.addColorStop(0.35, "rgba(255, 174, 96, .07)");
      moonGlow.addColorStop(1, "rgba(255, 155, 83, 0)");
      ctx.fillStyle = moonGlow;
      ctx.fillRect(0, 0, W, H);

      for (const star of scene.stars) {
        const twinkle = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(time * star.speed + star.phase));
        ctx.globalAlpha = twinkle * 0.58;
        ctx.fillStyle = palette.star;
        ctx.beginPath();
        ctx.arc(star.x, star.y, star.size, 0, TAU);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      const bottomGlow = ctx.createLinearGradient(0, H - 240, 0, H);
      bottomGlow.addColorStop(0, "rgba(16, 59, 65, 0)");
      bottomGlow.addColorStop(0.58, "rgba(26, 104, 105, .22)");
      bottomGlow.addColorStop(1, "rgba(60, 174, 158, .16)");
      ctx.fillStyle = bottomGlow;
      ctx.fillRect(0, H - 240, W, 240);

      ctx.save();
      for (const bubble of scene.ambient) {
        const y = (bubble.y - time * 9 * bubble.speed + H * 2) % (H + 160) - 80;
        const x = bubble.x + Math.sin(time * bubble.speed + bubble.phase) * 18;
        ctx.globalAlpha = bubble.alpha;
        ctx.strokeStyle = palette.glow;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(x, y, bubble.r, 0, TAU);
        ctx.stroke();
        ctx.fillStyle = "rgba(255,255,255,.05)";
        ctx.beginPath();
        ctx.arc(x - bubble.r * 0.25, y - bubble.r * 0.3, bubble.r * 0.25, 0, TAU);
        ctx.fill();
      }
      ctx.restore();
      ctx.globalAlpha = 1;

      for (let i = 0; i < 4; i += 1) {
        const phase = (time * 0.08 + i * 0.21) % 1;
        const x = BOARD_LEFT - 27 + i * 130 + Math.sin(time * 0.3 + i) * 20;
        const y = H - 150 - phase * 310;
        ctx.globalAlpha = (1 - phase) * 0.11;
        ctx.fillStyle = palette.steam;
        ctx.beginPath();
        ctx.ellipse(x, y, 28 + phase * 40, 12 + phase * 20, -0.2, 0, TAU);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }

    function drawBoardPanel(time) {
      const panelTop = CEILING_Y - 14;
      const panelHeight = DANGER_Y - panelTop + 24;
      ctx.save();
      ctx.fillStyle = palette.panel;
      ctx.strokeStyle = "rgba(161, 240, 228, .1)";
      ctx.lineWidth = 1.2;
      roundedRectPath(ctx, BOARD_LEFT - 17, panelTop, BOARD_W + 34, panelHeight, 20);
      ctx.fill();
      ctx.stroke();

      ctx.strokeStyle = "rgba(255, 255, 255, .026)";
      ctx.lineWidth = 1;
      for (let row = 0; row < MAX_ROWS; row += 1) {
        const y = cellY(row);
        if (y > DANGER_Y + 24) break;
        for (let col = 0; col < rowSlots(row); col += 1) {
          if (board.has(cellKey(row, col))) continue;
          ctx.beginPath();
          ctx.arc(cellX(row, col), y, 1.15, 0, TAU);
          ctx.fillStyle = "rgba(203, 249, 238, .1)";
          ctx.fill();
        }
      }

      const wallTop = CEILING_Y + ceilingShift - 8;
      const wallGradient = ctx.createLinearGradient(0, wallTop, 0, DANGER_Y);
      wallGradient.addColorStop(0, "rgba(140, 234, 215, .3)");
      wallGradient.addColorStop(0.8, "rgba(74, 151, 143, .16)");
      wallGradient.addColorStop(1, "rgba(255, 122, 91, .2)");
      ctx.strokeStyle = wallGradient;
      ctx.lineWidth = 2;
      ctx.shadowColor = palette.glow;
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.moveTo(BOARD_LEFT + 1, wallTop);
      ctx.lineTo(BOARD_LEFT + 1, DANGER_Y + 10);
      ctx.moveTo(BOARD_RIGHT - 1, wallTop);
      ctx.lineTo(BOARD_RIGHT - 1, DANGER_Y + 10);
      ctx.stroke();
      ctx.shadowBlur = 0;

      const topY = CEILING_Y + ceilingShift;
      const barGradient = ctx.createLinearGradient(0, topY - 20, 0, topY + 2);
      barGradient.addColorStop(0, "#6f7057");
      barGradient.addColorStop(0.45, "#c4a46e");
      barGradient.addColorStop(0.7, "#756446");
      barGradient.addColorStop(1, "#2c342e");
      ctx.fillStyle = barGradient;
      ctx.strokeStyle = "rgba(255, 232, 184, .35)";
      ctx.lineWidth = 1;
      roundedRectPath(ctx, BOARD_LEFT - 20, topY - 20, BOARD_W + 40, 19, 8);
      ctx.fill();
      ctx.stroke();
      for (let i = 0; i < 7; i += 1) {
        const x = BOARD_LEFT + 20 + i * ((BOARD_W - 40) / 6);
        ctx.fillStyle = "rgba(43, 50, 42, .7)";
        ctx.beginPath();
        ctx.arc(x, topY - 10.5, 2.4, 0, TAU);
        ctx.fill();
      }
      for (const side of [-1, 1]) {
        const x = side < 0 ? BOARD_LEFT - 12 : BOARD_RIGHT + 12;
        const glow = ctx.createRadialGradient(x, topY - 4, 1, x, topY - 4, 30);
        glow.addColorStop(0, "rgba(255, 218, 135, .44)");
        glow.addColorStop(1, "rgba(255, 158, 67, 0)");
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(x, topY - 4, 30, 0, TAU);
        ctx.fill();
        ctx.fillStyle = "#ffd27e";
        ctx.beginPath();
        ctx.arc(x, topY - 4, 4.2, 0, TAU);
        ctx.fill();
      }

      if (ceilingShift > 0) {
        ctx.globalAlpha = 0.32 + Math.sin(time * 2.4) * 0.1;
        ctx.fillStyle = "#ffcf77";
        ctx.font = "bold 8px \"Microsoft YaHei UI\", sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("TOP ↓", W / 2, topY - 26);
        ctx.globalAlpha = 1;
      }

      let closest = 0;
      for (const bubble of board.values()) {
        closest = Math.max(closest, cellY(bubble.row) + BUBBLE_R);
      }
      const dangerProximity = clamp((closest - (DANGER_Y - 150)) / 150, 0, 1);
      const lineAlpha = 0.45 + dangerProximity * 0.38 + Math.sin(time * 3.6) * 0.07;
      ctx.save();
      ctx.strokeStyle = `rgba(255, 98, 89, ${lineAlpha})`;
      ctx.lineWidth = 1.6 + dangerProximity * 1.4;
      ctx.setLineDash([8, 7]);
      ctx.lineDashOffset = -time * 22;
      ctx.shadowColor = palette.danger;
      ctx.shadowBlur = 10 + dangerProximity * 15;
      ctx.beginPath();
      ctx.moveTo(BOARD_LEFT - 5, DANGER_Y);
      ctx.lineTo(BOARD_RIGHT + 5, DANGER_Y);
      ctx.stroke();
      ctx.restore();
      ctx.fillStyle = `rgba(255, 145, 120, ${0.48 + dangerProximity * 0.38})`;
      ctx.font = "bold 8px \"Microsoft YaHei UI\", sans-serif";
      ctx.textAlign = "left";
      ctx.fillText("⚠ 警戒线", BOARD_LEFT - 15, DANGER_Y - 7);

      if (warningFlash > 0) {
        ctx.globalAlpha = Math.min(0.5, warningFlash * 0.34);
        ctx.strokeStyle = "#ffd074";
        ctx.lineWidth = 3;
        ctx.strokeRect(BOARD_LEFT - 14, CEILING_Y - 12, BOARD_W + 28, DANGER_Y - CEILING_Y + 24);
        ctx.globalAlpha = 1;
      }
      if (freezeTurns > 0 || freezeFlash > 0) {
        const intensity = freezeTurns > 0 ? 0.72 : Math.min(1, freezeFlash);
        ctx.save();
        const frostGradient = ctx.createLinearGradient(0, topY - 24, 0, topY + 56);
        frostGradient.addColorStop(0, `rgba(174, 240, 255, ${0.2 * intensity})`);
        frostGradient.addColorStop(1, "rgba(140, 227, 255, 0)");
        ctx.fillStyle = frostGradient;
        ctx.fillRect(BOARD_LEFT - 18, topY - 24, BOARD_W + 36, 80);
        ctx.strokeStyle = `rgba(190, 246, 255, ${0.55 * intensity})`;
        ctx.shadowColor = "#9feaff";
        ctx.shadowBlur = 18;
        ctx.lineWidth = 2;
        ctx.setLineDash([11, 8]);
        ctx.lineDashOffset = time * 22;
        ctx.beginPath();
        ctx.moveTo(BOARD_LEFT - 16, topY + 2);
        ctx.lineTo(BOARD_RIGHT + 16, topY + 2);
        ctx.stroke();
        ctx.setLineDash([]);
        for (let i = 0; i < 11; i += 1) {
          const x = BOARD_LEFT + 16 + i * ((BOARD_W - 32) / 10);
          const sway = Math.sin(time * 1.8 + i * 0.8) * 8;
          ctx.globalAlpha = (0.25 + (i % 3) * 0.12) * intensity;
          ctx.strokeStyle = "#d7f8ff";
          ctx.lineWidth = 1.1;
          ctx.beginPath();
          ctx.moveTo(x + sway, topY - 12);
          ctx.lineTo(x + sway + 4, topY - 4);
          ctx.moveTo(x + sway + 4, topY - 4);
          ctx.lineTo(x + sway - 2, topY + 1);
          ctx.stroke();
        }
        ctx.restore();
      }
      ctx.restore();
    }

    function drawBoardBubbles(time) {
      for (const bubble of board.values()) {
        const x = cellX(bubble.row, bubble.col);
        const y = cellY(bubble.row);
        if (y < CEILING_Y - 70 || y > DANGER_Y + 60) continue;
        const float = Math.sin(time * 2.1 + bubble.row * 0.6 + bubble.col * 0.45) * 0.55;
        ctx.save();
        ctx.fillStyle = "rgba(2, 12, 18, .23)";
        ctx.beginPath();
        ctx.ellipse(x + 1.5, y + BUBBLE_R * 0.84, BUBBLE_R * 0.82, 4.2, 0, 0, TAU);
        ctx.fill();
        ctx.restore();
        if (bubble.type !== "fruit") {
          const color = bubbleColor(bubble);
          ctx.save();
          const aura = ctx.createRadialGradient(x, y + float, 4, x, y + float, BUBBLE_R * 1.7);
          aura.addColorStop(0, "rgba(255,255,255,.15)");
          aura.addColorStop(0.42, `${color}33`);
          aura.addColorStop(1, "rgba(255,255,255,0)");
          ctx.fillStyle = aura;
          ctx.beginPath();
          ctx.arc(x, y + float, BUBBLE_R * 1.7, 0, TAU);
          ctx.fill();
          ctx.restore();
        }
        drawBubbleSprite(x, y + float, bubble, 1, 1, 0);
      }
    }

    function drawAim(time) {
      if (state !== "playing" || shot || !current) return;
      const path = traceAim();
      if (!path || path.segments.length === 0) return;
      const currentColor = bubbleColor(current);
      ctx.save();
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.strokeStyle = current.type === "fruit" ? currentColor : "#ffdda0";
      ctx.globalAlpha = 0.16;
      ctx.lineWidth = 7.5;
      ctx.shadowColor = currentColor;
      ctx.shadowBlur = 22;
      for (const segment of path.segments) {
        ctx.beginPath();
        ctx.moveTo(segment.x1, segment.y1);
        ctx.lineTo(segment.x2, segment.y2);
        ctx.stroke();
      }
      ctx.globalAlpha = 0.86;
      ctx.lineWidth = 2;
      ctx.setLineDash([7, 9]);
      ctx.lineDashOffset = -time * 52;
      ctx.shadowBlur = 15;
      for (const segment of path.segments) {
        ctx.beginPath();
        ctx.moveTo(segment.x1, segment.y1);
        ctx.lineTo(segment.x2, segment.y2);
        ctx.stroke();
      }
      ctx.setLineDash([]);
      for (let i = 1; i < path.segments.length; i += 1) {
        const segment = path.segments[i];
        ctx.globalAlpha = 0.72;
        ctx.fillStyle = "#fff1c2";
        ctx.shadowColor = "#ffe4a3";
        ctx.shadowBlur = 13;
        ctx.beginPath();
        ctx.arc(segment.x1, segment.y1, 3.4, 0, TAU);
        ctx.fill();
        ctx.globalAlpha = 0.38;
        ctx.beginPath();
        ctx.arc(segment.x1, segment.y1, 7.5, 0, TAU);
        ctx.strokeStyle = "#ffe1a1";
        ctx.lineWidth = 1;
        ctx.stroke();
      }
      if (path.segments.length > 1) {
        const last = path.segments[path.segments.length - 1];
        ctx.globalAlpha = 0.26 + Math.sin(time * 4.2) * 0.07;
        ctx.fillStyle = currentColor;
        ctx.beginPath();
        ctx.arc(last.x2, last.y2, 7.5, 0, TAU);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      if (path.cell) {
        const center = cellCenter(path.cell.row, path.cell.col);
        const pulse = 1 + Math.sin(time * 5.4) * 0.075;
        const halo = ctx.createRadialGradient(center.x, center.y, 3, center.x, center.y, BUBBLE_R * 2);
        halo.addColorStop(0, "rgba(255,255,255,.13)");
        halo.addColorStop(0.52, "rgba(255,220,150,.09)");
        halo.addColorStop(1, "rgba(255,220,150,0)");
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(center.x, center.y, BUBBLE_R * 2, 0, TAU);
        ctx.fill();
        ctx.strokeStyle = currentColor;
        ctx.shadowColor = currentColor;
        ctx.shadowBlur = 19;
        ctx.lineWidth = 2.2;
        ctx.setLineDash([5, 4]);
        ctx.lineDashOffset = -time * 20;
        ctx.beginPath();
        ctx.arc(center.x, center.y, BUBBLE_R * 1.13 * pulse, 0, TAU);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.globalAlpha = 0.47;
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.arc(center.x, center.y, BUBBLE_R * 1.45 * pulse, 0, TAU);
        ctx.stroke();
        ctx.globalAlpha = 1;
        drawBubbleSprite(center.x, center.y, current, 0.9, 0.4, Math.sin(time * 2.5) * 0.08);
        for (let i = 0; i < 6; i += 1) {
          const angle = (i / 6) * TAU + Math.PI / 6;
          ctx.globalAlpha = 0.5;
          ctx.fillStyle = "#fff3cf";
          ctx.beginPath();
          ctx.arc(
            center.x + Math.cos(angle) * BUBBLE_R * 1.58,
            center.y + Math.sin(angle) * BUBBLE_R * 1.58,
            1.7, 0, TAU,
          );
          ctx.fill();
        }
      }
      ctx.globalAlpha = 1;
      ctx.restore();
    }

    function drawShot() {
      if (!shot) return;
      const bob = Math.sin(visualTime * 18) * 0.5;
      drawBubbleSprite(shot.x, shot.y + bob, shot.data, 0.98, 1, visualTime * 2.5);
      ctx.save();
      ctx.globalAlpha = 0.32;
      ctx.strokeStyle = bubbleColor(shot.data);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(shot.x, shot.y, BUBBLE_R + 3, 0, TAU);
      ctx.stroke();
      ctx.restore();
    }

    function drawShooter(time) {
      const avatarX = SHOOTER_X;
      const avatarY = 856;
      const pulse = 0.5 + Math.sin(time * 2.4) * 0.5;

      ctx.save();
      ctx.fillStyle = "rgba(1, 8, 12, .48)";
      ctx.beginPath();
      ctx.ellipse(avatarX, 873, 86, 22, 0, 0, TAU);
      ctx.fill();

      const basin = ctx.createLinearGradient(0, 783, 0, 870);
      basin.addColorStop(0, "rgba(96, 221, 201, .23)");
      basin.addColorStop(0.5, "rgba(25, 111, 112, .4)");
      basin.addColorStop(1, "rgba(8, 34, 42, .72)");
      ctx.fillStyle = basin;
      ctx.strokeStyle = "rgba(255, 221, 165, .26)";
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.ellipse(avatarX, 844, 96, 44, 0, 0, TAU);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = "rgba(142, 255, 232, .2)";
      ctx.lineWidth = 1;
      for (let i = 0; i < 3; i += 1) {
        const rr = 75 + i * 6 + pulse * 2;
        ctx.beginPath();
        ctx.ellipse(avatarX, 844, rr, rr * 0.43, 0, 0.15, Math.PI - 0.15);
        ctx.stroke();
      }

      const aura = ctx.createRadialGradient(avatarX, avatarY, 10, avatarX, avatarY, 64);
      aura.addColorStop(0, "rgba(255, 204, 129, .18)");
      aura.addColorStop(0.5, "rgba(255, 166, 83, .15)");
      aura.addColorStop(1, "rgba(255, 143, 75, 0)");
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(avatarX, avatarY, 64, 0, TAU);
      ctx.fill();

      ctx.save();
      ctx.beginPath();
      ctx.arc(avatarX, avatarY, 39, 0, TAU);
      ctx.clip();
      if (avatar.ready && !avatar.failed) {
        ctx.drawImage(avatar.image, avatarX - 43, avatarY - 43, 86, 86);
      } else {
        ctx.fillStyle = "#b56a43";
        ctx.fillRect(avatarX - 44, avatarY - 44, 88, 88);
        ctx.fillStyle = "#fff0c9";
        ctx.font = "bold 30px \"Microsoft YaHei UI\", sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("噜", avatarX, avatarY + 2);
      }
      ctx.restore();
      ctx.strokeStyle = "rgba(255, 238, 198, .88)";
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(avatarX, avatarY, 39, 0, TAU);
      ctx.stroke();
      ctx.strokeStyle = "rgba(255, 187, 100, .46)";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(avatarX, avatarY, 45, -0.6, 1.4);
      ctx.stroke();

      const barrelAngle = aimAngle + Math.PI / 2;
      ctx.save();
      ctx.translate(SHOOTER_X, SHOOTER_PIVOT_Y);
      ctx.rotate(barrelAngle);
      const barrelGlow = ctx.createRadialGradient(0, -44, 4, 0, -44, 50);
      barrelGlow.addColorStop(0, "rgba(255, 209, 132, .28)");
      barrelGlow.addColorStop(1, "rgba(255, 150, 72, 0)");
      ctx.fillStyle = barrelGlow;
      ctx.beginPath();
      ctx.arc(0, -44, 50, 0, TAU);
      ctx.fill();
      const barrel = ctx.createLinearGradient(-11, 0, 11, 0);
      barrel.addColorStop(0, "#2a4e4a");
      barrel.addColorStop(0.24, "#b7ecd5");
      barrel.addColorStop(0.52, "#4a8f7c");
      barrel.addColorStop(0.76, "#e7bd7b");
      barrel.addColorStop(1, "#3b3223");
      ctx.fillStyle = barrel;
      ctx.strokeStyle = "rgba(255, 240, 191, .46)";
      ctx.lineWidth = 1.1;
      roundedRectPath(ctx, -10, -57, 20, 54, 8);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#ffd694";
      ctx.beginPath();
      ctx.ellipse(0, -58, 12.5, 5.2, 0, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = "#7b5937";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, -58, 7.5, 0, TAU);
      ctx.stroke();
      ctx.fillStyle = "rgba(255, 240, 189, .56)";
      ctx.beginPath();
      ctx.ellipse(0, -22, 5.2, 15, 0, 0, TAU);
      ctx.fill();
      ctx.restore();

      const muzzle = getMuzzle();
      if (current) {
        const pulseScale = 0.92 + Math.sin(time * 4.2) * 0.025;
        drawBubbleSprite(muzzle.x, muzzle.y, current, pulseScale, 1, 0);
      }
      if (swapPulse > 0) {
        ctx.globalAlpha = swapPulse * 0.55;
        ctx.strokeStyle = "#ffd47e";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(muzzle.x, muzzle.y, 34 + (1 - swapPulse) * 20, 0, TAU);
        ctx.stroke();
        ctx.globalAlpha = 1;
      }

      const nextX = 531;
      const nextY = 852;
      ctx.fillStyle = "rgba(7, 25, 28, .68)";
      ctx.strokeStyle = "rgba(255, 223, 167, .17)";
      ctx.lineWidth = 1;
      roundedRectPath(ctx, nextX - 39, nextY - 39, 78, 78, 14);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "rgba(255, 222, 166, .46)";
      ctx.font = "bold 7px \"Microsoft YaHei UI\", sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("NEXT", nextX, nextY - 47);
      if (next) drawBubbleSprite(nextX, nextY, next, 0.82, 0.92, 0);

      ctx.restore();
    }

    function drawFalling() {
      for (const bubble of falling) {
        drawBubbleSprite(bubble.x, bubble.y, bubble.data, bubble.scale, clamp(bubble.life / 1.2, 0, 1), bubble.rot);
      }
    }

    function drawLightningFx(time) {
      for (const fx of lightningFx) {
        const alpha = clamp(fx.life / fx.maxLife, 0, 1);
        const y = fx.y;
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        ctx.strokeStyle = `rgba(154, 242, 255, ${alpha * 0.95})`;
        ctx.shadowColor = "#8feaff";
        ctx.shadowBlur = 22;
        ctx.lineWidth = 4.2;
        ctx.beginPath();
        const startX = BOARD_LEFT + 12;
        const endX = BOARD_RIGHT - 12;
        ctx.moveTo(startX, y + Math.sin(time * 24 + fx.seed) * 3);
        const steps = 10;
        for (let i = 1; i <= steps; i += 1) {
          const x = lerp(startX, endX, i / steps);
          const jitter = i === 0 || i === steps ? 0 : randomRange(-11, 11);
          ctx.lineTo(x, y + jitter);
        }
        ctx.stroke();
        ctx.strokeStyle = `rgba(255, 255, 218, ${alpha * 0.9})`;
        ctx.lineWidth = 1.5;
        ctx.shadowBlur = 8;
        ctx.stroke();
        ctx.strokeStyle = `rgba(180, 248, 255, ${alpha * 0.6})`;
        ctx.lineWidth = 1.6;
        for (let b = 0; b < 3; b += 1) {
          const bx = randomRange(BOARD_LEFT + 50, BOARD_RIGHT - 50);
          ctx.beginPath();
          ctx.moveTo(bx, y);
          ctx.lineTo(bx + randomRange(-28, 28), y + randomRange(18, 48));
          ctx.lineTo(bx + randomRange(-40, 40), y + randomRange(50, 86));
          ctx.stroke();
        }
        ctx.restore();
      }
    }

    function drawFireworks(time) {
      for (const firework of fireworks) {
        const active = firework.age - firework.delay;
        if (active < 0 || active > firework.life) continue;
        const progress = active / firework.life;
        const alpha = Math.sin(Math.min(1, progress) * Math.PI);
        const radius = firework.size * (0.28 + progress * 1.08);
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        ctx.translate(firework.x, firework.y);
        ctx.rotate(firework.spin + time * 0.35);
        ctx.globalAlpha = alpha * 0.85;
        ctx.strokeStyle = firework.color;
        ctx.shadowColor = firework.color;
        ctx.shadowBlur = 16;
        ctx.lineWidth = 2.1;
        for (let i = 0; i < firework.rays; i += 1) {
          const angle = (i / firework.rays) * TAU;
          ctx.beginPath();
          ctx.moveTo(Math.cos(angle) * radius * 0.22, Math.sin(angle) * radius * 0.22);
          ctx.lineTo(Math.cos(angle) * radius, Math.sin(angle) * radius);
          ctx.stroke();
          ctx.fillStyle = "#fff8d2";
          ctx.beginPath();
          ctx.arc(Math.cos(angle) * radius, Math.sin(angle) * radius, 1.8, 0, TAU);
          ctx.fill();
        }
        ctx.globalAlpha = alpha * 0.32;
        ctx.fillStyle = firework.color;
        ctx.beginPath();
        ctx.arc(0, 0, radius * 0.22, 0, TAU);
        ctx.fill();
        ctx.restore();
      }
    }

    function drawShockwaves() {
      for (const wave of shockwaves) {
        const alpha = clamp(wave.life / wave.maxLife, 0, 1);
        ctx.save();
        ctx.globalAlpha = alpha * 0.7;
        ctx.strokeStyle = wave.color;
        ctx.lineWidth = wave.width;
        ctx.shadowColor = wave.color;
        ctx.shadowBlur = 18;
        ctx.beginPath();
        ctx.arc(wave.x, wave.y, Math.max(3, wave.radius), 0, TAU);
        ctx.stroke();
        ctx.restore();
      }
    }

    function drawParticles() {
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      for (const p of particles) {
        const alpha = clamp(p.life / p.maxLife, 0, 1);
        ctx.globalAlpha = alpha;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * (0.35 + alpha * 0.65), 0, TAU);
        ctx.fill();
      }
      ctx.restore();
      ctx.globalAlpha = 1;
    }

    function drawFloats() {
      for (const f of floats) {
        const alpha = clamp(f.life / f.maxLife, 0, 1);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.font = `800 ${f.size}px "Microsoft YaHei UI", "PingFang SC", system-ui, sans-serif`;
        ctx.lineWidth = 3;
        ctx.strokeStyle = "rgba(6, 18, 20, .68)";
        ctx.strokeText(f.text, f.x, f.y);
        ctx.fillStyle = f.color;
        ctx.shadowColor = "rgba(255, 195, 93, .55)";
        ctx.shadowBlur = 9;
        ctx.fillText(f.text, f.x, f.y);
        ctx.restore();
      }
    }

    function drawVignette() {
      const vignette = ctx.createRadialGradient(W / 2, H / 2, H * 0.28, W / 2, H / 2, H * 0.72);
      vignette.addColorStop(0, "rgba(0,0,0,0)");
      vignette.addColorStop(0.72, "rgba(1, 7, 10, .08)");
      vignette.addColorStop(1, "rgba(1, 7, 10, .58)");
      ctx.fillStyle = vignette;
      ctx.fillRect(0, 0, W, H);
      const top = ctx.createLinearGradient(0, 0, 0, 90);
      top.addColorStop(0, "rgba(2, 10, 15, .58)");
      top.addColorStop(1, "rgba(2, 10, 15, 0)");
      ctx.fillStyle = top;
      ctx.fillRect(0, 0, W, 90);
    }

    function render(time) {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
      drawBackground(time);
      ctx.save();
      drawBoardPanel(time);
      drawBoardBubbles(time);
      drawLightningFx(time);
      drawAim(time);
      drawShot();
      drawFalling();
      drawShockwaves();
      drawFireworks(time);
      drawShooter(time);
      drawParticles();
      drawFloats();
      ctx.restore();
      drawVignette();
    }

    function loop(now) {
      if (destroyed) return;
      raf = global.requestAnimationFrame(loop);
      const rawDt = lastFrame ? (now - lastFrame) / 1000 : 0;
      lastFrame = now;
      const dt = clamp(rawDt, 0, 0.05);
      visualTime += dt;
      if (state === "playing") updateGame(dt);
      if (state !== "paused") updateEffects(dt);
      render(visualTime);
    }

    fitFrame();
    applyTheme(root.dataset.theme);
    resetRun();
    state = "ready";
    syncBest();

    const unsubscribeSfx = global.CapybaraArcadeAudio?.subscribe?.(syncAudioGain);
    for (const type of ["pointerdown", "pointerup", "click", "contextmenu"]) {
      root.addEventListener(type, unlockAudio, { ...listenerOptions, capture: true });
    }
    el.startButton.addEventListener("click", startRun, listenerOptions);
    el.restartButton.addEventListener("click", startRun, listenerOptions);
    el.pauseButton.addEventListener("click", togglePause, listenerOptions);
    el.resumeButton.addEventListener("click", () => setPaused(false), listenerOptions);
    el.soundButton.addEventListener("click", () => {
      toggleSound();
      if (state === "playing") el.canvas.focus({ preventScroll: true });
    }, listenerOptions);
    el.swapButton.addEventListener("click", () => {
      swapBubbles();
      if (state === "playing") el.canvas.focus({ preventScroll: true });
    }, listenerOptions);
    el.canvas.addEventListener("pointermove", onPointerMove, listenerOptions);
    el.canvas.addEventListener("pointerdown", onPointerDown, listenerOptions);
    el.canvas.addEventListener("contextmenu", onContextMenu, listenerOptions);
    global.addEventListener("keydown", onKeyDown, { ...listenerOptions, passive: false });
    global.addEventListener("keyup", onKeyUp, listenerOptions);
    global.addEventListener("blur", onWindowBlur, listenerOptions);
    doc.addEventListener("visibilitychange", onVisibilityChange, listenerOptions);
    global.addEventListener("resize", onResize, listenerOptions);

    let resizeObserver = null;
    if (typeof global.ResizeObserver === "function") {
      resizeObserver = new global.ResizeObserver(() => fitFrame());
      resizeObserver.observe(root);
    }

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
        clearTimeout(levelClearTimer);
        clearTimeout(focusTimer);
        clearTimeout(flashTimer);
        avatar.image.onload = null;
        avatar.image.onerror = null;
        avatar.image.removeAttribute("src");
        if (audioContext) {
          try {
            if (audioContext.state !== "closed") audioContext.close().catch(() => {});
          } catch {
            /* 页面关闭阶段部分浏览器会拒绝关闭音频上下文。 */
          }
          audioContext = null;
          audioMaster = null;
        }
        root.remove();
      },
      onThemeChange(themeName) {
        applyTheme(themeName);
      },
    };
  }

  registerPlugin();
})(typeof window !== "undefined" ? window : globalThis);
