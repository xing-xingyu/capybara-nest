/*
 * ♨️ 水豚跳一跳 · 无尽温泉版
 * 独立 Canvas 2.5D 等距投影小游戏模块（零外部依赖）
 *
 * 玩法：按住鼠标 / 空格 / 触屏蓄力，松手沿 45° 等距方向跃向下一块温泉底座。
 * 多形状底座、彩蛋停留加分、中心连击、Web Audio 合成音效、4 套主题自适应。
 *
 * 本文件只注册 window.CapybaraGames，不依赖项目里的其他业务全局。
 */
"use strict";

(function initCapybaraJumpGame(global) {
  const GAME_ID = "jump";
  const LOCAL_BEST_KEY = "capybara_jump_best";
  const LOCAL_MUTE_KEY = "capybara_jump_muted";
  const TAU = Math.PI * 2;
  const ISO_X = 0.78;
  const ISO_Y = 0.62;
  const COMPACT_DISTANCE = Math.hypot(ISO_X, ISO_Y);
  const CHARGE_FULL_SEC = 1.18;
  const BONUS_HOLD_SEC = 1.8;
  const MAX_TRAVEL = 402;
  const MIN_TRAVEL = 72;
  const LULU_IMAGE_SRC = "/static/img/lulu/lulu3d_05_standing.jpg";

  const COMBO_SCALE = [
    523.25, 587.33, 659.25, 698.46, 783.99, 880.0, 987.77, 1046.5,
  ];

  const BONUS_KINDS = ["signCrate", "orangeBarrel", "duckTub"];

  const NORMAL_WEIGHTS = [
    { type: "tub", weight: 24 },
    { type: "crate", weight: 21 },
    { type: "stone", weight: 18 },
    { type: "lotus", weight: 19 },
    { type: "orangeCrate", weight: 18 },
  ];

  const PLATFORM_META = {
    tub: { label: "圆木泡澡盆", radius: 65, height: 34 },
    crate: { label: "方形澡堂木箱", radius: 70, height: 32 },
    stone: { label: "八角温泉石阶", radius: 78, height: 34 },
    lotus: { label: "翠绿大荷叶", radius: 76, height: 17 },
    orangeCrate: { label: "橘子板条木箱", radius: 62, height: 30 },
    signCrate: { label: "温泉招牌木箱", radius: 67, height: 32, bonus: true },
    orangeBarrel: { label: "大橘子木桶", radius: 68, height: 39, bonus: true },
    duckTub: { label: "小黄鸭浴盆", radius: 63, height: 33, bonus: true },
  };

  const THEME_SKINS = {
    onsen: {
      skyTop: "#FFF9F1",
      skyMid: "#FBE8D5",
      skyBottom: "#DCEFE8",
      waterTop: "#A9DED5",
      waterDeep: "#5E9E9B",
      glow: "#FFD18A",
      mist: "#FFF7EA",
    },
    milk: {
      skyTop: "#FFFDF9",
      skyMid: "#F7EBDC",
      skyBottom: "#E8F0E6",
      waterTop: "#CFE6DC",
      waterDeep: "#7FAFA8",
      glow: "#FFD9A0",
      mist: "#FFFBF4",
    },
    sakura: {
      skyTop: "#FFF8FB",
      skyMid: "#FBE3EC",
      skyBottom: "#F1E4F2",
      waterTop: "#F5C8D8",
      waterDeep: "#C7809B",
      glow: "#FFC3D8",
      mist: "#FFF6FA",
    },
    night: {
      skyTop: "#0F1326",
      skyMid: "#1A2240",
      skyBottom: "#0B1526",
      waterTop: "#27406A",
      waterDeep: "#0A1120",
      glow: "#FFC178",
      mist: "#8FA7D8",
    },
  };

  const JUMP_CSS = `
.capy-jump,
.capy-jump * {
  box-sizing: border-box;
}
.capy-jump {
  --jump-accent: #E87A35;
  --jump-accent-deep: #C95B1C;
  --jump-accent-soft: #FFE6C8;
  --jump-accent-ink: #FFF8EE;
  --jump-text: #462A19;
  --jump-muted: #866045;
  --jump-surface: rgba(255, 251, 245, 0.88);
  --jump-panel: rgba(255, 252, 247, 0.96);
  --jump-border: #E7C9A5;
  --jump-shadow: 0 16px 40px rgba(124, 72, 34, 0.12);
  --jump-glow: rgba(232, 122, 53, 0.2);
  --jump-gold: #F4BE55;
  width: 100%;
  color: var(--jump-text);
  font-family: "PingFang SC", "Microsoft YaHei UI", "Microsoft YaHei", "Segoe UI", system-ui, sans-serif;
  -webkit-font-smoothing: antialiased;
}
.capy-jump__shell {
  position: relative;
  width: 100%;
  padding: 13px;
  border: 1px solid var(--jump-border);
  border-radius: 27px;
  background:
    radial-gradient(120% 80% at 10% 0%, var(--jump-glow), transparent 58%),
    linear-gradient(150deg, var(--jump-panel), var(--jump-surface));
  box-shadow: var(--jump-shadow);
  isolation: isolate;
}
.capy-jump__hud {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  min-height: 36px;
  margin: 0 auto 10px;
  padding: 5px 7px 5px 9px;
  max-width: 780px;
  border: 1px solid rgba(255,255,255,.52);
  border-radius: 999px;
  background: rgba(255,255,255,.5);
  box-shadow: 0 8px 22px rgba(86, 52, 28, .07), inset 0 1px 0 rgba(255,255,255,.7);
  backdrop-filter: blur(16px) saturate(150%);
  -webkit-backdrop-filter: blur(16px) saturate(150%);
}
.capy-jump[data-jump-theme="night"] .capy-jump__hud {
  border-color: rgba(160, 186, 255, .2);
  background: rgba(17, 23, 44, .55);
  box-shadow: 0 8px 22px rgba(0, 0, 0, .26), inset 0 1px 0 rgba(255, 255, 255, .07);
}
.capy-jump__brand {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}
.capy-jump__brand-icon {
  display: grid;
  place-items: center;
  flex: 0 0 auto;
  width: 31px;
  height: 31px;
  border: 1px solid var(--jump-border);
  border-radius: 10px;
  background:
    radial-gradient(circle at 35% 25%, rgba(255,255,255,.75), transparent 45%),
    var(--jump-accent-soft);
  font-size: 16px;
  box-shadow: inset 0 1px 0 rgba(255,255,255,.65), 0 3px 8px rgba(124, 72, 34, .08);
}
.capy-jump__brand-copy {
  display: flex;
  flex-direction: column;
  gap: 0;
  min-width: 0;
}
.capy-jump__brand-copy strong {
  overflow: hidden;
  color: var(--jump-text);
  font-size: 14px;
  font-weight: 800;
  letter-spacing: .02em;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.capy-jump__brand-copy small {
  color: var(--jump-muted);
  font-size: 9.5px;
  font-weight: 600;
  letter-spacing: .1em;
  opacity: .82;
}
.capy-jump__stats {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 5px;
  flex-wrap: wrap;
  min-width: 0;
}
.capy-jump__stat {
  display: inline-flex;
  align-items: baseline;
  gap: 5px;
  height: 29px;
  padding: 0 9px;
  border: 1px solid rgba(255,255,255,.5);
  border-radius: 999px;
  background: color-mix(in srgb, var(--jump-surface) 74%, transparent);
  background: rgba(255, 255, 255, .36);
  box-shadow: inset 0 1px 0 rgba(255,255,255,.42);
  white-space: nowrap;
}
.capy-jump[data-jump-theme="night"] .capy-jump__stat {
  border-color: rgba(160, 186, 255, .16);
  background: rgba(12, 17, 34, .36);
}
.capy-jump__stat span {
  color: var(--jump-muted);
  font-size: 9px;
  font-weight: 600;
  letter-spacing: .02em;
}
.capy-jump__stat b {
  color: var(--jump-text);
  font-size: 14px;
  font-variant-numeric: tabular-nums;
  font-weight: 800;
  line-height: 29px;
}
.capy-jump__stat--score b {
  color: var(--jump-accent-deep);
}
.capy-jump__combo {
  display: inline-flex;
  align-items: center;
  height: 27px;
  padding: 0 9px;
  border: 1px solid rgba(255,255,255,.28);
  border-radius: 999px;
  background: linear-gradient(135deg, var(--jump-accent), var(--jump-accent-deep));
  color: var(--jump-accent-ink);
  font-size: 10.5px;
  font-weight: 800;
  letter-spacing: .01em;
  white-space: nowrap;
  box-shadow: 0 5px 14px var(--jump-glow), inset 0 1px 0 rgba(255,255,255,.28);
}
.capy-jump__combo[hidden] { display: none !important; }
.capy-jump__combo.is-pulse {
  animation: capy-jump-combo .32s ease-out;
}
.capy-jump__icon-btn,
.capy-jump__restart {
  appearance: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  height: 29px;
  border: 1px solid rgba(255,255,255,.52);
  border-radius: 999px;
  background: rgba(255,255,255,.38);
  color: var(--jump-text);
  font: inherit;
  font-size: 11px;
  font-weight: 700;
  cursor: pointer;
  transition: transform .16s ease, border-color .16s ease, background .16s ease, box-shadow .16s ease;
  -webkit-tap-highlight-color: transparent;
}
.capy-jump[data-jump-theme="night"] .capy-jump__icon-btn,
.capy-jump[data-jump-theme="night"] .capy-jump__restart {
  border-color: rgba(160, 186, 255, .18);
  background: rgba(12, 17, 34, .34);
}
.capy-jump__icon-btn {
  width: 29px;
  padding: 0;
  font-size: 14px;
}
.capy-jump__restart {
  gap: 4px;
  padding: 0 10px;
  color: var(--jump-accent-deep);
}
.capy-jump__icon-btn:hover,
.capy-jump__restart:hover {
  transform: translateY(-1px);
  border-color: var(--jump-accent);
  box-shadow: 0 5px 13px var(--jump-glow);
}
.capy-jump__icon-btn:active,
.capy-jump__restart:active { transform: translateY(0) scale(.97); }
.capy-jump__icon-btn:focus-visible,
.capy-jump__restart:focus-visible,
.capy-jump__replay:focus-visible {
  outline: 3px solid var(--jump-accent);
  outline-offset: 2px;
}
.capy-jump__stage {
  position: relative;
  width: 100%;
  height: clamp(500px, 58vh, 560px);
  min-height: 500px;
  overflow: hidden;
  border: 1px solid rgba(255,255,255,.42);
  border-radius: 21px;
  background: var(--jump-surface);
  box-shadow:
    inset 0 1px 0 rgba(255,255,255,.5),
    inset 0 -22px 64px rgba(45, 31, 20, .07),
    0 12px 24px rgba(66, 37, 19, .06);
  touch-action: none;
  isolation: isolate;
}
.capy-jump__canvas {
  display: block;
  width: 100%;
  height: 100%;
  border: 0;
  outline: 0;
  cursor: pointer;
  touch-action: none;
  user-select: none;
  -webkit-user-select: none;
  -webkit-tap-highlight-color: transparent;
}
.capy-jump__canvas:active { cursor: grabbing; }
.capy-jump__canvas:focus-visible {
  box-shadow: inset 0 0 0 3px var(--jump-accent);
}
.capy-jump__top-hint {
  position: absolute;
  top: 11px;
  left: 12px;
  z-index: 3;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  max-width: calc(100% - 24px);
  padding: 5px 10px;
  border: 1px solid rgba(255,255,255,.46);
  border-radius: 999px;
  background: rgba(255, 255, 255, .42);
  color: var(--jump-text);
  font-size: 10px;
  font-weight: 600;
  letter-spacing: .02em;
  pointer-events: none;
  backdrop-filter: blur(12px) saturate(150%);
  -webkit-backdrop-filter: blur(12px) saturate(150%);
  box-shadow: 0 5px 14px rgba(64, 42, 27, .06);
}
.capy-jump[data-jump-theme="night"] .capy-jump__top-hint {
  border-color: rgba(176, 198, 255, .2);
  background: rgba(15, 21, 42, .45);
  color: #EAF0FF;
  text-shadow: 0 1px 4px rgba(0,0,0,.28);
}
.capy-jump__top-hint i {
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background: var(--jump-gold);
  box-shadow: 0 0 8px var(--jump-gold);
  animation: capy-jump-breathe 1.7s ease-in-out infinite;
}
.capy-jump__start-tip {
  position: absolute;
  left: 50%;
  bottom: 18px;
  z-index: 3;
  transform: translateX(-50%);
  display: flex;
  align-items: center;
  gap: 7px;
  width: max-content;
  max-width: calc(100% - 28px);
  padding: 7px 13px;
  border: 1px solid rgba(255,255,255,.55);
  border-radius: 999px;
  background: rgba(255, 255, 255, .5);
  color: var(--jump-text);
  font-size: 11px;
  font-weight: 600;
  pointer-events: none;
  backdrop-filter: blur(14px) saturate(150%);
  -webkit-backdrop-filter: blur(14px) saturate(150%);
  box-shadow: 0 8px 22px rgba(64, 42, 27, .08);
  transition: opacity .32s ease, transform .32s ease;
}
.capy-jump[data-jump-theme="night"] .capy-jump__start-tip {
  border-color: rgba(176, 198, 255, .2);
  background: rgba(15, 21, 42, .5);
  color: #F1F5FF;
}
.capy-jump__start-tip.is-hidden {
  opacity: 0;
  transform: translate(-50%, 8px);
}
.capy-jump__start-tip span {
  font-size: 14px;
  filter: drop-shadow(0 1px 3px rgba(0,0,0,.12));
}
.capy-jump__bonus-callout {
  position: absolute;
  left: 50%;
  top: 52px;
  z-index: 4;
  transform: translateX(-50%);
  display: inline-flex;
  align-items: center;
  gap: 8px;
  max-width: calc(100% - 28px);
  padding: 8px 12px;
  border: 1px solid rgba(255, 211, 112, .65);
  border-radius: 14px;
  background: rgba(35, 25, 17, .55);
  color: #FFF4CB;
  font-size: 11px;
  font-weight: 700;
  letter-spacing: .01em;
  pointer-events: none;
  backdrop-filter: blur(8px);
  box-shadow: 0 8px 24px rgba(246, 181, 65, .16);
  animation: capy-jump-fade-up .28s ease-out;
}
.capy-jump__bonus-callout[hidden] { display: none !important; }
.capy-jump__bonus-callout b {
  color: #FFE08B;
  font-size: 13px;
}
.capy-jump__gameover {
  position: absolute;
  inset: 0;
  z-index: 8;
  display: grid;
  place-items: center;
  padding: 17px;
  background: rgba(23, 16, 13, .32);
  backdrop-filter: blur(7px);
}
.capy-jump__gameover[hidden] { display: none !important; }
.capy-jump__result {
  width: min(360px, 100%);
  max-height: calc(100% - 4px);
  overflow: auto;
  padding: 21px 21px 18px;
  border: 1px solid var(--jump-border);
  border-radius: 24px;
  background:
    radial-gradient(100% 70% at 50% 0%, var(--jump-glow), transparent 60%),
    var(--jump-panel);
  color: var(--jump-text);
  text-align: center;
  box-shadow: 0 26px 60px rgba(19, 11, 6, .28), inset 0 1px 0 rgba(255,255,255,.55);
  animation: capy-jump-result-in .34s cubic-bezier(.2,.9,.3,1.25);
}
.capy-jump__result-icon {
  display: grid;
  place-items: center;
  width: 54px;
  height: 54px;
  margin: 0 auto 8px;
  border: 1px solid var(--jump-border);
  border-radius: 18px;
  background: var(--jump-accent-soft);
  font-size: 27px;
  box-shadow: 0 7px 16px var(--jump-glow);
}
.capy-jump__result-kicker {
  margin-bottom: 3px;
  color: var(--jump-muted);
  font-size: 9px;
  font-weight: 800;
  letter-spacing: .2em;
}
.capy-jump__result h2 {
  margin: 0;
  color: var(--jump-text);
  font-size: 21px;
  font-weight: 800;
  letter-spacing: .02em;
}
.capy-jump__result-reason {
  margin: 5px 0 13px;
  color: var(--jump-muted);
  font-size: 11.5px;
  line-height: 1.55;
}
.capy-jump__result-score {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 1px;
  min-height: 78px;
  margin-bottom: 10px;
  border: 1px solid var(--jump-border);
  border-radius: 17px;
  background: var(--jump-surface);
}
.capy-jump__result-score span {
  color: var(--jump-muted);
  font-size: 10px;
  font-weight: 600;
}
.capy-jump__result-score strong {
  color: var(--jump-accent-deep);
  font-size: 36px;
  font-variant-numeric: tabular-nums;
  font-weight: 900;
  line-height: 1.08;
}
.capy-jump__result-score em {
  position: absolute;
  top: 8px;
  right: 9px;
  padding: 3px 7px;
  border-radius: 999px;
  background: var(--jump-accent);
  color: var(--jump-accent-ink);
  font-size: 8px;
  font-style: normal;
  font-weight: 800;
  letter-spacing: .07em;
}
.capy-jump__result-score em[hidden] { display: none; }
.capy-jump__result-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 6px;
  margin-bottom: 14px;
}
.capy-jump__result-grid > div {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 8px 5px;
  border: 1px solid var(--jump-border);
  border-radius: 12px;
  background: var(--jump-surface);
}
.capy-jump__result-grid span {
  color: var(--jump-muted);
  font-size: 9px;
  font-weight: 600;
}
.capy-jump__result-grid b {
  color: var(--jump-text);
  font-size: 16px;
  font-variant-numeric: tabular-nums;
  font-weight: 800;
}
.capy-jump__replay {
  appearance: none;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 7px;
  width: 100%;
  height: 43px;
  border: 0;
  border-radius: 14px;
  background: linear-gradient(135deg, var(--jump-accent), var(--jump-accent-deep));
  color: var(--jump-accent-ink);
  font: inherit;
  font-size: 13px;
  font-weight: 800;
  letter-spacing: .02em;
  cursor: pointer;
  box-shadow: 0 10px 22px var(--jump-glow), inset 0 1px 0 rgba(255,255,255,.25);
  transition: transform .16s ease, filter .16s ease;
}
.capy-jump__replay:hover { filter: brightness(1.05); transform: translateY(-1px); }
.capy-jump__replay:active { transform: translateY(0) scale(.985); }
.capy-jump__replay span { font-size: 17px; }
.capy-jump__result small {
  display: block;
  margin-top: 8px;
  color: var(--jump-muted);
  font-size: 9.5px;
}
.capy-jump__footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 9px 4px 0;
  color: var(--jump-muted);
  font-size: 10.5px;
  font-weight: 500;
  line-height: 1.45;
}
.capy-jump__footer span:last-child {
  color: var(--jump-muted);
  font-size: 9.5px;
  white-space: nowrap;
  opacity: .8;
}
.capy-jump__sr {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border: 0;
}
.capy-jump__fallback {
  display: grid;
  place-items: center;
  width: 100%;
  height: 100%;
  padding: 24px;
  color: var(--jump-text);
  text-align: center;
}
.capy-jump__fallback[hidden] { display: none !important; }

@media (max-width: 720px) {
  .capy-jump__shell { padding: 10px; border-radius: 23px; }
  .capy-jump__hud {
    flex-wrap: wrap;
    justify-content: center;
    gap: 6px;
    padding: 5px 8px;
    border-radius: 18px;
  }
  .capy-jump__brand { margin-right: auto; gap: 6px; }
  .capy-jump__brand-icon { width: 28px; height: 28px; font-size: 15px; }
  .capy-jump__brand-copy strong { font-size: 13px; }
  .capy-jump__brand-copy small { display: none; }
  .capy-jump__stats {
    width: auto;
    justify-content: flex-end;
    gap: 4px;
  }
  .capy-jump__stat { height: 27px; padding: 0 8px; gap: 4px; }
  .capy-jump__stat b { font-size: 13px; line-height: 27px; }
  .capy-jump__stat span { font-size: 8.5px; }
  .capy-jump__combo { height: 25px; padding: 0 8px; font-size: 9.5px; }
  .capy-jump__icon-btn { width: 27px; height: 27px; font-size: 13px; }
  .capy-jump__restart { height: 27px; padding: 0 8px; }
  .capy-jump__restart .capy-jump__restart-label { display: none; }
  .capy-jump__stage {
    height: min(70vh, 530px);
    min-height: 435px;
    border-radius: 17px;
  }
  .capy-jump__footer { font-size: 9.5px; }
  .capy-jump__footer span:last-child { display: none; }
}
@media (max-width: 390px) {
  .capy-jump__brand-copy strong { font-size: 13.5px; }
  .capy-jump__brand-copy small { font-size: 9.5px; }
  .capy-jump__combo { height: 27px; padding: 0 8px; font-size: 10px; }
  .capy-jump__result { padding: 17px 15px 15px; }
  .capy-jump__result h2 { font-size: 19px; }
  .capy-jump__result-score strong { font-size: 32px; }
}
@media (prefers-reduced-motion: reduce) {
  .capy-jump__top-hint i,
  .capy-jump__combo.is-pulse,
  .capy-jump__start-tip,
  .capy-jump__result { animation: none !important; transition: none !important; }
}
@keyframes capy-jump-combo {
  0% { transform: scale(1); }
  42% { transform: scale(1.16) rotate(-2deg); }
  100% { transform: scale(1); }
}
@keyframes capy-jump-breathe {
  0%, 100% { opacity: .45; transform: scale(.85); }
  50% { opacity: 1; transform: scale(1.15); }
}
@keyframes capy-jump-fade-up {
  from { opacity: 0; transform: translate(-50%, 7px); }
  to { opacity: 1; transform: translate(-50%, 0); }
}
@keyframes capy-jump-result-in {
  from { opacity: 0; transform: translateY(12px) scale(.94); }
  to { opacity: 1; transform: translateY(0) scale(1); }
}
`;

  // ==================== 基础工具 ====================

  function clamp(value, min, max) {
    return Math.min(max, Math.max(min, value));
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function randomBetween(min, max) {
    return min + Math.random() * (max - min);
  }

  function pickWeighted(items) {
    let total = 0;
    for (const item of items) total += item.weight;
    let roll = Math.random() * total;
    for (const item of items) {
      roll -= item.weight;
      if (roll <= 0) return item.type;
    }
    return items[items.length - 1].type;
  }

  function hash01(seed) {
    const value = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
    return value - Math.floor(value);
  }

  function safeStorageGet(key) {
    try {
      return global.localStorage ? global.localStorage.getItem(key) : null;
    } catch {
      return null;
    }
  }

  function safeStorageSet(key, value) {
    try {
      if (global.localStorage) global.localStorage.setItem(key, String(value));
    } catch {
      // 隐私模式下 localStorage 可能不可写，静默降级。
    }
  }

  function readStoredNumber(key, fallback = 0) {
    const raw = safeStorageGet(key);
    const n = Number(raw);
    return Number.isFinite(n) && n >= 0 ? n : fallback;
  }

  function readStoredBool(key, fallback = false) {
    const raw = safeStorageGet(key);
    if (raw === "1" || raw === "true") return true;
    if (raw === "0" || raw === "false") return false;
    return fallback;
  }

  function parseColor(input) {
    if (!input) return null;
    const value = String(input).trim();
    if (!value || value === "transparent") return null;
    if (value[0] === "#") {
      let hex = value.slice(1);
      if (hex.length === 3 || hex.length === 4) {
        hex = hex
          .split("")
          .map((ch) => ch + ch)
          .join("");
      }
      if (hex.length === 6 || hex.length === 8) {
        const r = parseInt(hex.slice(0, 2), 16);
        const g = parseInt(hex.slice(2, 4), 16);
        const b = parseInt(hex.slice(4, 6), 16);
        const a = hex.length === 8 ? parseInt(hex.slice(6, 8), 16) / 255 : 1;
        if ([r, g, b, a].every((n) => Number.isFinite(n))) return { r, g, b, a };
      }
      return null;
    }
    const rgbMatch = value.match(/^rgba?\(([^)]+)\)$/i);
    if (rgbMatch) {
      const parts = rgbMatch[1]
        .replace(/\//g, " ")
        .split(/[\s,]+/)
        .filter(Boolean)
        .map((part) => {
          const n = parseFloat(part);
          return part.endsWith("%") ? (n / 100) * 255 : n;
        });
      if (parts.length >= 3 && parts.slice(0, 3).every((n) => Number.isFinite(n))) {
        const r = clamp(Math.round(parts[0]), 0, 255);
        const g = clamp(Math.round(parts[1]), 0, 255);
        const b = clamp(Math.round(parts[2]), 0, 255);
        const a = parts.length >= 4 && Number.isFinite(parts[3]) ? clamp(parts[3], 0, 1) : 1;
        return { r, g, b, a };
      }
    }
    return null;
  }

  function withAlpha(color, alpha) {
    const c = parseColor(color);
    if (!c) return "rgba(255,255,255,0)";
    return `rgba(${c.r}, ${c.g}, ${c.b}, ${clamp(alpha, 0, 1)})`;
  }

  function mixColor(colorA, colorB, amount) {
    const a = parseColor(colorA);
    const b = parseColor(colorB);
    if (!a) return colorB;
    if (!b) return colorA;
    const t = clamp(amount, 0, 1);
    return `rgb(${Math.round(lerp(a.r, b.r, t))}, ${Math.round(lerp(a.g, b.g, t))}, ${Math.round(
      lerp(a.b, b.b, t)
    )})`;
  }

  function shadeColor(color, amount) {
    const c = parseColor(color);
    if (!c) return color;
    const target = amount < 0 ? { r: 0, g: 0, b: 0 } : { r: 255, g: 255, b: 255 };
    const t = Math.min(1, Math.abs(amount));
    return `rgb(${Math.round(lerp(c.r, target.r, t))}, ${Math.round(lerp(c.g, target.g, t))}, ${Math.round(
      lerp(c.b, target.b, t)
    )})`;
  }

  function luminance(color) {
    const c = parseColor(color);
    if (!c) return 0.5;
    return (0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b) / 255;
  }

  function roundedRectPath(ctx, x, y, width, height, radius) {
    const r = Math.min(radius, Math.abs(width) / 2, Math.abs(height) / 2);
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

  function ellipsePath(ctx, x, y, rx, ry) {
    ctx.beginPath();
    ctx.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), 0, 0, TAU);
  }

  function readThemePalette() {
    const doc = global.document;
    let rootStyle = null;
    let bodyStyle = null;
    try {
      rootStyle = doc && doc.documentElement ? global.getComputedStyle(doc.documentElement) : null;
      bodyStyle = doc && doc.body ? global.getComputedStyle(doc.body) : null;
    } catch {
      // getComputedStyle 在极早期或卸载阶段可能抛错。
    }

    const readVar = (name, fallback) => {
      let value = "";
      try {
        if (bodyStyle) value = bodyStyle.getPropertyValue(name).trim();
        if (!value && rootStyle) value = rootStyle.getPropertyValue(name).trim();
      } catch {
        value = "";
      }
      return value || fallback;
    };

    let theme = "onsen";
    try {
      const htmlTheme = doc && doc.documentElement ? doc.documentElement.dataset.theme : "";
      const bodyTheme = doc && doc.body ? doc.body.dataset.theme : "";
      theme = htmlTheme || bodyTheme || safeStorageGet("capybara_theme") || "onsen";
    } catch {
      theme = "onsen";
    }
    if (!THEME_SKINS[theme]) theme = "onsen";

    const skin = THEME_SKINS[theme];
    const accent = readVar("--accent", "#E87A35");
    const accentDeep = readVar("--accent-deep", shadeColor(accent, -0.22));
    const text = readVar("--text", "#462A19");
    const muted = readVar("--text-muted", readVar("--muted", "#866045"));
    const surface = readVar("--surface", "rgba(255, 251, 245, 0.88)");
    const surfaceStrong = readVar("--surface-strong", surface);
    const border = readVar("--border", "#E7C9A5");
    const accentSoft = readVar("--accent-soft", mixColor(accent, "#FFFFFF", 0.78));
    const cssBgTopRaw = readVar("--bg", readVar("--bg-top", ""));
    const cssBgMidRaw = readVar("--bg-mid", "");
    const cssBgBottomRaw = readVar("--bg-bottom", "");
    const cssBgTop = parseColor(cssBgTopRaw) ? cssBgTopRaw : "";
    const cssBgMid = parseColor(cssBgMidRaw) ? cssBgMidRaw : "";
    const cssBgBottom = parseColor(cssBgBottomRaw) ? cssBgBottomRaw : "";
    const mutedColor = parseColor(muted);
    const isNight = theme === "night" || luminance(skin.waterDeep) < 0.22;
    const accentInk = luminance(accent) > 0.6 ? "#3A2114" : "#FFF8EF";
    const foam = mixColor(skin.waterTop, "#FFFFFF", 0.68);
    const waterEdge = mixColor(skin.waterTop, skin.waterDeep, 0.18);

    return {
      theme,
      isNight,
      accent,
      accentDeep,
      accentSoft,
      accentInk,
      text,
      muted,
      mutedColor,
      surface,
      surfaceStrong,
      border,
      gold: "#F4BE55",
      goldDeep: "#D99528",
      cream: "#FFF4DE",
      wood: isNight ? "#8A6148" : "#C98F5A",
      woodLight: isNight ? "#A87A5C" : "#E4B77E",
      woodDark: isNight ? "#51392A" : "#8C5733",
      stone: isNight ? "#6D7F80" : "#8AA6A0",
      stoneLight: isNight ? "#91A3A1" : "#B8CDC5",
      stoneDark: isNight ? "#495B5D" : "#5F7B76",
      moss: isNight ? "#5D724D" : "#88A06A",
      leaf: isNight ? "#4F7D5A" : "#6FBE72",
      leafDark: isNight ? "#2D4E3E" : "#3F8052",
      leafLight: isNight ? "#7EA881" : "#A9DE91",
      skyTop: cssBgTop || skin.skyTop,
      skyMid: cssBgMid || skin.skyMid,
      skyBottom: cssBgBottom || skin.skyBottom || "",
      waterTop: skin.waterTop,
      waterDeep: skin.waterDeep,
      waterEdge,
      glow: skin.glow,
      mist: skin.mist,
      foam,
      shadow: isNight ? "rgba(0,0,0,0.38)" : "rgba(63, 35, 20, 0.18)",
    };
  }

  // ==================== Web Audio 合成音效 ====================

  function createJumpAudio(initialMuted) {
    const AudioCtor =
      typeof global !== "undefined" ? global.AudioContext || global.webkitAudioContext : null;
    let ctx = null;
    let master = null;
    let compressor = null;
    let noiseBuffer = null;
    let chargeVoice = null;
    let muted = Boolean(initialMuted);
    let destroyed = false;

    function isSfxEnabled() {
      return !muted && global.CapybaraArcadeAudio?.isSfxEnabled?.() !== false;
    }

    function syncGain() {
      if (master) master.gain.value = isSfxEnabled() ? 0.88 : 0;
    }

    function unlockFromGesture() {
      global.CapybaraArcadeAudio?.unlock?.();
      ensureAudio();
    }

    const unsubscribeSfx = global.CapybaraArcadeAudio?.subscribe?.(syncGain);

    function ensureAudio() {
      if (destroyed || !AudioCtor) return false;
      if (ctx && ctx.state === "closed") {
        ctx = null;
        master = null;
        compressor = null;
        noiseBuffer = null;
      }
      if (!ctx) {
        try {
          ctx = new AudioCtor();
          master = ctx.createGain();
          syncGain();
          compressor = ctx.createDynamicsCompressor();
          compressor.threshold.setValueAtTime(-16, ctx.currentTime);
          compressor.knee.setValueAtTime(18, ctx.currentTime);
          compressor.ratio.setValueAtTime(4, ctx.currentTime);
          compressor.attack.setValueAtTime(0.004, ctx.currentTime);
          compressor.release.setValueAtTime(0.22, ctx.currentTime);
          master.connect(compressor);
          const peakGuard = ctx.createWaveShaper();
          peakGuard.curve = Float32Array.from({ length: 257 }, (_, i) =>
            0.72 * Math.tanh((i / 128 - 1) / 0.72)
          );
          compressor.connect(peakGuard);
          peakGuard.connect(ctx.destination);
        } catch {
          ctx = null;
          master = null;
          compressor = null;
          return false;
        }
      }
      if (ctx.state === "suspended" || ctx.state === "interrupted") {
        try {
          const resumed = ctx.resume();
          if (resumed && typeof resumed.catch === "function") resumed.catch(() => {});
        } catch {
          // 某些浏览器必须在更严格的用户手势里恢复，忽略即可。
        }
      }
      return true;
    }

    function getNoiseBuffer() {
      if (!ctx) return null;
      if (!noiseBuffer) {
        const length = Math.max(1, Math.floor(ctx.sampleRate * 1.2));
        noiseBuffer = ctx.createBuffer(1, length, ctx.sampleRate);
        const data = noiseBuffer.getChannelData(0);
        for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1;
      }
      return noiseBuffer;
    }

    function tone(startFreq, endFreq, duration, type, gain, delay) {
      if (!isSfxEnabled() || !ensureAudio()) return;
      try {
        const t0 = ctx.currentTime + (delay || 0);
        const safeDuration = Math.max(0.035, duration);
        const osc = ctx.createOscillator();
        const env = ctx.createGain();
        osc.type = type || "sine";
        osc.frequency.setValueAtTime(Math.max(1, startFreq), t0);
        if (endFreq && Math.abs(endFreq - startFreq) > 0.1) {
          osc.frequency.exponentialRampToValueAtTime(Math.max(1, endFreq), t0 + safeDuration);
        }
        env.gain.setValueAtTime(0.0001, t0);
        env.gain.exponentialRampToValueAtTime(Math.min(0.42, gain * 2.2), t0 + Math.min(0.024, safeDuration * 0.24));
        env.gain.exponentialRampToValueAtTime(0.0001, t0 + safeDuration);
        osc.connect(env);
        env.connect(master);
        osc.start(t0);
        osc.stop(t0 + safeDuration + 0.035);
        osc.onended = () => {
          try {
            osc.disconnect();
            env.disconnect();
          } catch {
            // 节点已断开。
          }
        };
      } catch {
        // 音频合成失败不影响玩法。
      }
    }

    function noise(duration, filterType, startFreq, endFreq, gain, delay) {
      if (!isSfxEnabled() || !ensureAudio()) return;
      try {
        const buffer = getNoiseBuffer();
        if (!buffer) return;
        const t0 = ctx.currentTime + (delay || 0);
        const safeDuration = Math.max(0.04, duration);
        const src = ctx.createBufferSource();
        const filter = ctx.createBiquadFilter();
        const env = ctx.createGain();
        src.buffer = buffer;
        filter.type = filterType || "lowpass";
        filter.frequency.setValueAtTime(Math.max(30, startFreq), t0);
        if (endFreq && Math.abs(endFreq - startFreq) > 0.1) {
          filter.frequency.exponentialRampToValueAtTime(Math.max(30, endFreq), t0 + safeDuration);
        }
        env.gain.setValueAtTime(0.0001, t0);
        env.gain.exponentialRampToValueAtTime(Math.min(0.38, gain * 2.2), t0 + Math.min(0.02, safeDuration * 0.3));
        env.gain.exponentialRampToValueAtTime(0.0001, t0 + safeDuration);
        src.connect(filter);
        filter.connect(env);
        env.connect(master);
        src.start(t0);
        src.stop(t0 + safeDuration + 0.03);
        src.onended = () => {
          try {
            src.disconnect();
            filter.disconnect();
            env.disconnect();
          } catch {
            // 节点已断开。
          }
        };
      } catch {
        // 忽略音频合成异常。
      }
    }

    function stopCharge() {
      const voice = chargeVoice;
      chargeVoice = null;
      if (!voice || !ctx) return;
      try {
        const now = ctx.currentTime;
        voice.gain.gain.cancelScheduledValues(now);
        voice.gain.gain.setTargetAtTime(0.0001, now, 0.035);
        voice.osc1.stop(now + 0.17);
        voice.osc2.stop(now + 0.17);
        voice.osc1.onended = () => {
          try {
            voice.osc1.disconnect();
            voice.osc2.disconnect();
            voice.filter.disconnect();
            voice.mix.disconnect();
            voice.gain.disconnect();
          } catch {
            // 节点已断开。
          }
        };
      } catch {
        // 上下文可能刚好被关闭。
      }
    }

    function startCharge() {
      if (!isSfxEnabled() || !ensureAudio()) return;
      stopCharge();
      try {
        const now = ctx.currentTime;
        const gain = ctx.createGain();
        const filter = ctx.createBiquadFilter();
        const mix = ctx.createGain();
        const osc1 = ctx.createOscillator();
        const osc2 = ctx.createOscillator();
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.exponentialRampToValueAtTime(0.105, now + 0.14);
        filter.type = "lowpass";
        filter.frequency.setValueAtTime(520, now);
        filter.Q.value = 0.8;
        mix.gain.value = 0.34;
        osc1.type = "sine";
        osc2.type = "triangle";
        osc1.frequency.setValueAtTime(150, now);
        osc2.frequency.setValueAtTime(225, now);
        osc1.connect(filter);
        osc2.connect(mix);
        mix.connect(filter);
        filter.connect(gain);
        gain.connect(master);
        osc1.start(now);
        osc2.start(now);
        chargeVoice = { osc1, osc2, filter, mix, gain };
      } catch {
        chargeVoice = null;
      }
    }

    function updateCharge(power) {
      if (!chargeVoice || !ctx) return;
      try {
        const now = ctx.currentTime;
        const p = clamp(power, 0, 1);
        const freq = 152 + p * 590;
        chargeVoice.osc1.frequency.setTargetAtTime(freq, now, 0.035);
        chargeVoice.osc2.frequency.setTargetAtTime(freq * 1.5, now, 0.035);
        chargeVoice.filter.frequency.setTargetAtTime(520 + p * 1550, now, 0.06);
        chargeVoice.gain.gain.setTargetAtTime(0.10 + p * 0.065, now, 0.07);
      } catch {
        // 忽略参数更新异常。
      }
    }

    function jump(power) {
      stopCharge();
      const p = clamp(power, 0, 1);
      tone(660 + p * 260, 158, 0.18, "sine", 0.1, 0);
      tone(280 + p * 120, 620 + p * 300, 0.08, "triangle", 0.032, 0.012);
      noise(0.14, "highpass", 680, 2400, 0.036, 0);
    }

    function land() {
      tone(214, 92, 0.15, "triangle", 0.11, 0);
      noise(0.22, "lowpass", 1180, 260, 0.062, 0);
      tone(1060, 1460, 0.1, "sine", 0.03, 0.016);
    }

    function combo(count) {
      const n = clamp(Math.round(count), 1, COMBO_SCALE.length);
      for (let i = 0; i < n; i += 1) {
        tone(COMBO_SCALE[i], COMBO_SCALE[i], 0.23, "triangle", 0.052, i * 0.062);
        tone(COMBO_SCALE[i] * 2, COMBO_SCALE[i] * 2, 0.14, "sine", 0.014, i * 0.062);
      }
      tone(COMBO_SCALE[Math.min(n, COMBO_SCALE.length - 1)] * 2, 0, 0.28, "sine", 0.022, n * 0.062);
    }

    function bonus() {
      const chord = [659.25, 783.99, 987.77, 1318.51, 1567.98];
      chord.forEach((freq, index) => {
        tone(freq, freq, 0.36, index % 2 === 0 ? "triangle" : "sine", 0.042, index * 0.065);
      });
      noise(0.34, "highpass", 2600, 7600, 0.026, 0.03);
      tone(2093, 3136, 0.3, "sine", 0.017, 0.26);
    }

    function splash() {
      noise(0.46, "lowpass", 1450, 220, 0.115, 0);
      tone(118, 48, 0.38, "sine", 0.12, 0);
      tone(680, 1180, 0.14, "sine", 0.035, 0.06);
      tone(940, 520, 0.12, "triangle", 0.024, 0.15);
    }

    function setMuted(value) {
      muted = Boolean(value);
      if (muted) stopCharge();
      syncGain();
    }

    function destroy() {
      destroyed = true;
      unsubscribeSfx?.();
      stopCharge();
      if (ctx) {
        try {
          const closing = ctx.close();
          if (closing && typeof closing.catch === "function") closing.catch(() => {});
        } catch {
          // 忽略关闭异常。
        }
      }
      ctx = null;
      master = null;
      compressor = null;
      noiseBuffer = null;
      chargeVoice = null;
    }

    return {
      unlockFromGesture,
      startCharge,
      updateCharge,
      stopCharge,
      jump,
      land,
      combo,
      bonus,
      splash,
      setMuted,
      destroy,
    };
  }

  // ==================== mount：一局完整游戏 ====================

  function mountJumpGame(containerEl, hostApi) {
    if (!containerEl || typeof containerEl.appendChild !== "function") {
      return {
        destroy() {},
        pause() {},
        resume() {},
        onThemeChange() {},
      };
    }

    const host = hostApi && typeof hostApi === "object" ? hostApi : {};
    const doc = global.document;
    let palette = readThemePalette();
    let audio = null;

    const state = {
      destroyed: false,
      paused: false,
      manualPaused: false,
      hiddenPaused: false,
      phase: "ready",
      score: 0,
      best: readStoredNumber(LOCAL_BEST_KEY, 0),
      combo: 0,
      maxCombo: 0,
      bonusHits: 0,
      time: 0,
      current: null,
      next: null,
      previous: null,
      camera: { x: 0, y: 0 },
      charge: null,
      jump: null,
      fall: null,
      landBounce: null,
      shake: 0,
      activePointerId: null,
      muted: readStoredBool(LOCAL_MUTE_KEY, false),
      reported: false,
      hasStarted: false,
      bonusCalloutVisible: false,
      particles: [],
      ripples: [],
      floats: [],
      ambient: [],
      platformSerial: 0,
      lastLiveText: "",
    };

    const view = {
      stage: null,
      canvas: null,
      ctx: null,
      width: 0,
      height: 0,
      dpr: 1,
      zoom: 1,
      rafId: null,
      lastTs: 0,
      resizeObserver: null,
      themeObserver: null,
      luluImage: null,
      luluReady: false,
    };

    const els = {};
    const cleanups = [];
    let shell = null;
    let styleEl = null;
    let startTipTimer = null;
    let announceTimer = null;

    function listen(target, type, handler, options) {
      if (!target || typeof target.addEventListener !== "function") return;
      target.addEventListener(type, handler, options);
      cleanups.push(() => {
        try {
          target.removeEventListener(type, handler, options);
        } catch {
          // 忽略。
        }
      });
    }

    function notify(message) {
      try {
        if (host && typeof host.showToast === "function") host.showToast(message);
      } catch {
        // hostApi 失败时静默。
      }
    }

    function announce(message) {
      if (!els.live || !message) return;
      if (announceTimer != null) {
        global.clearTimeout(announceTimer);
        announceTimer = null;
      }
      els.live.textContent = "";
      announceTimer = global.setTimeout(() => {
        announceTimer = null;
        if (!state.destroyed && els.live) els.live.textContent = message;
      }, 20);
    }

    function applyPaletteVars() {
      if (!shell) return;
      shell.style.setProperty("--jump-accent", palette.accent);
      shell.style.setProperty("--jump-accent-deep", palette.accentDeep);
      shell.style.setProperty("--jump-accent-soft", palette.accentSoft);
      shell.style.setProperty("--jump-accent-ink", palette.accentInk);
      shell.style.setProperty("--jump-text", palette.text);
      shell.style.setProperty("--jump-muted", palette.muted);
      shell.style.setProperty("--jump-surface", palette.surface);
      shell.style.setProperty("--jump-panel", palette.surfaceStrong);
      shell.style.setProperty("--jump-border", palette.border);
      shell.style.setProperty("--jump-gold", palette.gold);
      shell.style.setProperty("--jump-glow", withAlpha(palette.accent, palette.isNight ? 0.2 : 0.16));
      shell.dataset.jumpTheme = palette.theme;
    }

    function buildDom() {
      styleEl = doc.createElement("style");
      styleEl.setAttribute("data-capy-jump-style", "true");
      styleEl.textContent = JUMP_CSS;

      shell = doc.createElement("div");
      shell.className = "capy-jump";
      shell.setAttribute("data-game", GAME_ID);
      shell.innerHTML = `
        <div class="capy-jump__shell">
          <header class="capy-jump__hud">
            <div class="capy-jump__brand">
              <span class="capy-jump__brand-icon" aria-hidden="true">♨️</span>
              <div class="capy-jump__brand-copy">
                <strong>水豚跳一跳</strong>
                <small>无尽温泉版</small>
              </div>
            </div>
            <div class="capy-jump__stats">
              <div class="capy-jump__stat capy-jump__stat--score" title="本局得分">
                <span>本局</span><b data-jump-score>0</b>
              </div>
              <div class="capy-jump__stat" title="历史最高分">
                <span>最高</span><b data-jump-best>0</b>
              </div>
              <span class="capy-jump__combo" data-jump-combo hidden>🔥 连击 x0</span>
              <button class="capy-jump__icon-btn" type="button" data-jump-sound aria-pressed="true" aria-label="关闭音效" title="音效开关">🔊</button>
              <button class="capy-jump__restart" type="button" data-jump-restart aria-label="重新开始" title="重新开始">
                <span aria-hidden="true">↻</span><span class="capy-jump__restart-label">重开</span>
              </button>
            </div>
          </header>
          <div class="capy-jump__stage" data-jump-stage>
            <canvas class="capy-jump__canvas" data-jump-canvas tabindex="0" aria-label="水豚跳一跳游戏画面，按住鼠标、空格或触屏蓄力，松手跳跃"></canvas>
            <div class="capy-jump__top-hint" aria-hidden="true"><i></i>按住蓄力 · 松手起跳</div>
            <div class="capy-jump__start-tip" data-jump-start-tip><span aria-hidden="true">🦫</span>长按任意处蓄力，瞄准下一块温泉底座</div>
            <div class="capy-jump__bonus-callout" data-jump-bonus-callout hidden></div>
            <div class="capy-jump__gameover" data-jump-gameover hidden>
              <section class="capy-jump__result" role="dialog" aria-modal="true" aria-labelledby="capyJumpResultTitle">
                <div class="capy-jump__result-icon" data-jump-result-icon aria-hidden="true">♨️</div>
                <div class="capy-jump__result-kicker">GAME OVER · 温泉水暖</div>
                <h2 id="capyJumpResultTitle" data-jump-result-title>扑通～泡温泉啦</h2>
                <p class="capy-jump__result-reason" data-jump-result-reason>再瞄准一点点，下一局一定稳稳落盆。</p>
                <div class="capy-jump__result-score">
                  <span>本局得分</span>
                  <strong data-jump-final-score>0</strong>
                  <em data-jump-new-record hidden>NEW BEST</em>
                </div>
                <div class="capy-jump__result-grid">
                  <div><span>历史最高</span><b data-jump-final-best>0</b></div>
                  <div><span>最大连击</span><b data-jump-final-combo>0</b></div>
                  <div><span>彩蛋次数</span><b data-jump-final-bonus>0</b></div>
                </div>
                <button class="capy-jump__replay" type="button" data-jump-replay>再泡一局 <span aria-hidden="true">↻</span></button>
                <small>按 Enter 也可快速重开</small>
              </section>
            </div>
            <div class="capy-jump__fallback" data-jump-fallback hidden>
              <div>
                <div style="font-size:36px;margin-bottom:8px;">🦫</div>
                <strong>当前浏览器暂不支持 Canvas 2D</strong>
                <p style="margin:6px 0 0;font-size:12px;opacity:.72;">换一个现代浏览器，就能陪水豚一起泡温泉跳一跳啦。</p>
              </div>
            </div>
            <div class="capy-jump__sr" data-jump-live aria-live="polite"></div>
          </div>
          <footer class="capy-jump__footer">
            <span>🖱️ 按住鼠标 / 空格 / 触屏蓄力，松手跳跃 · 正中靶心连击 +2 / +4 / +6…</span>
            <span>♨️ 彩蛋底座停留 1.8s 有惊喜</span>
          </footer>
        </div>`;

      shell.insertBefore(styleEl, shell.firstChild);
      containerEl.appendChild(shell);

      view.stage = shell.querySelector("[data-jump-stage]");
      view.canvas = shell.querySelector("[data-jump-canvas]");
      els.score = shell.querySelector("[data-jump-score]");
      els.best = shell.querySelector("[data-jump-best]");
      els.combo = shell.querySelector("[data-jump-combo]");
      els.sound = shell.querySelector("[data-jump-sound]");
      els.restart = shell.querySelector("[data-jump-restart]");
      els.stage = view.stage;
      els.startTip = shell.querySelector("[data-jump-start-tip]");
      els.bonusCallout = shell.querySelector("[data-jump-bonus-callout]");
      els.gameover = shell.querySelector("[data-jump-gameover]");
      els.resultIcon = shell.querySelector("[data-jump-result-icon]");
      els.resultTitle = shell.querySelector("[data-jump-result-title]");
      els.resultReason = shell.querySelector("[data-jump-result-reason]");
      els.finalScore = shell.querySelector("[data-jump-final-score]");
      els.finalBest = shell.querySelector("[data-jump-final-best]");
      els.finalCombo = shell.querySelector("[data-jump-final-combo]");
      els.finalBonus = shell.querySelector("[data-jump-final-bonus]");
      els.newRecord = shell.querySelector("[data-jump-new-record]");
      els.replay = shell.querySelector("[data-jump-replay]");
      els.live = shell.querySelector("[data-jump-live]");
      els.fallback = shell.querySelector("[data-jump-fallback]");

      try {
        view.ctx = view.canvas ? view.canvas.getContext("2d", { alpha: true }) : null;
      } catch {
        view.ctx = null;
      }
      if (view.canvas) view.canvas.style.display = view.ctx ? "block" : "none";
      if (els.fallback) els.fallback.hidden = Boolean(view.ctx);
      applyPaletteVars();
      syncSoundButton();
    }

    function preloadLulu() {
      if (typeof global.Image !== "function") return;
      const image = new global.Image();
      image.decoding = "async";
      image.onload = () => {
        if (state.destroyed) return;
        view.luluImage = image;
        view.luluReady = true;
        drawScene();
      };
      image.onerror = () => {
        if (state.destroyed) return;
        view.luluImage = null;
        view.luluReady = false;
        drawScene();
      };
      view.luluImage = image;
      image.src = LULU_IMAGE_SRC;
    }

    function syncSoundButton() {
      if (!els.sound) return;
      els.sound.textContent = state.muted ? "🔇" : "🔊";
      els.sound.setAttribute("aria-pressed", state.muted ? "false" : "true");
      els.sound.setAttribute("aria-label", state.muted ? "开启音效" : "关闭音效");
      els.sound.title = state.muted ? "开启音效" : "关闭音效";
    }

    function syncHud() {
      if (els.score) els.score.textContent = String(state.score);
      if (els.best) {
        const bestValue = Math.max(state.best, state.score);
        els.best.textContent = String(bestValue);
        els.best.style.color = state.score > state.best && state.score > 0 ? palette.accentDeep : "";
      }
      if (els.combo) {
        if (state.combo > 0) {
          els.combo.hidden = false;
          els.combo.textContent = `🔥 连击 x${state.combo}`;
          els.combo.classList.remove("is-pulse");
          void els.combo.offsetWidth;
          els.combo.classList.add("is-pulse");
        } else {
          els.combo.hidden = true;
          els.combo.classList.remove("is-pulse");
        }
      }
      syncSoundButton();
    }

    function applyBestFromHost(value) {
      let candidate = value;
      if (candidate && typeof candidate === "object") {
        candidate = candidate.best_score ?? candidate.best ?? candidate.score;
      }
      const n = Number(candidate);
      if (Number.isFinite(n) && n >= 0) {
        state.best = Math.max(state.best, Math.floor(n));
        safeStorageSet(LOCAL_BEST_KEY, state.best);
        syncHud();
      }
    }

    function loadHostBest() {
      try {
        const value = host && typeof host.getBestScore === "function" ? host.getBestScore(GAME_ID) : undefined;
        if (value && typeof value.then === "function") {
          value.then(applyBestFromHost).catch(() => {});
        } else {
          applyBestFromHost(value);
        }
      } catch {
        // hostApi 失败时静默降级到本地最高分。
      }
    }

    function reportScore() {
      if (state.reported) return;
      state.reported = true;
      try {
        if (host && typeof host.reportScore === "function") {
          const result = host.reportScore(GAME_ID, state.score, {
            max_combo: state.maxCombo,
            bonus_hits: state.bonusHits,
          });
          if (result && typeof result.catch === "function") result.catch(() => {});
        }
      } catch {
        // 上报失败不打断结算。
      }
    }

    function platformScreen(platform) {
      const z = view.zoom;
      return {
        x: view.width * 0.5 + (platform.px - state.camera.x) * z,
        y: view.height * 0.635 + (platform.py - state.camera.y) * z + (platform.sink || 0) * z,
      };
    }

    function worldToScreen(wx, wy) {
      return {
        x: view.width * 0.5 + (wx - state.camera.x) * view.zoom,
        y: view.height * 0.635 + (wy - state.camera.y) * view.zoom,
      };
    }

    function createAmbient() {
      state.ambient = [];
      for (let i = 0; i < 13; i += 1) {
        state.ambient.push({
          x: Math.random(),
          y: Math.random(),
          speed: randomBetween(0.005, 0.016),
          drift: randomBetween(-0.008, 0.008),
          size: randomBetween(0.8, 2.2),
          phase: Math.random() * TAU,
          alpha: randomBetween(0.08, 0.22),
        });
      }
    }

    function choosePlatformSpec(scoreValue) {
      const difficulty = clamp(scoreValue / 55, 0, 1);
      const isBonus = Math.random() < 0.18;
      let type = isBonus
        ? BONUS_KINDS[Math.floor(Math.random() * BONUS_KINDS.length)]
        : pickWeighted(NORMAL_WEIGHTS);
      const meta = PLATFORM_META[type];
      const compactChance = 0.09 + difficulty * 0.19;
      const compact = Math.random() < compactChance;
      let radius = meta.radius * (1 - difficulty * 0.12) * randomBetween(0.9, 1.08);
      if (compact) radius *= randomBetween(0.62, 0.76);
      radius = clamp(radius, compact ? 31 : 43, 89);
      const height = meta.height * randomBetween(0.9, 1.18);
      return {
        type,
        meta,
        radius,
        height,
        bonus: Boolean(meta.bonus),
        bonusValue: Math.random() < 0.55 ? 15 : 25,
        compact,
      };
    }

    function generateNextPlatform(from, scoreValue) {
      const spec = choosePlatformSpec(scoreValue);
      const difficulty = clamp(scoreValue / 45, 0, 1);
      let gap = 188 + Math.random() * 48 + difficulty * 12;
      if (Math.random() < 0.22 + difficulty * 0.12) gap = 148 + Math.random() * 34;
      gap = clamp(gap, 146, 278);
      const gridGap = gap / COMPACT_DISTANCE;
      const direction = Math.random() < 0.5 ? "left" : "right";
      const gx = direction === "left" ? from.gx - gridGap : from.gx;
      const gy = direction === "right" ? from.gy - gridGap : from.gy;
      const platform = {
        id: ++state.platformSerial,
        type: spec.type,
        label: spec.meta.label,
        bonus: spec.bonus,
        bonusValue: spec.bonusValue,
        compact: spec.compact,
        gx,
        gy,
        px: (gx - gy) * ISO_X,
        py: (gx + gy) * ISO_Y,
        radius: spec.radius,
        height: spec.height,
        direction,
        sink: 0,
        press: 0,
        bonusStart: null,
        bonusProgress: 0,
        bonusTriggered: false,
        bonusFlash: -10,
        seed: Math.random() * 1000,
        bornAt: state.time,
      };
      return platform;
    }

    function createStartingPlatform() {
      const meta = PLATFORM_META.tub;
      return {
        id: ++state.platformSerial,
        type: "tub",
        label: meta.label,
        bonus: false,
        bonusValue: 0,
        compact: false,
        gx: 0,
        gy: 0,
        px: 0,
        py: 0,
        radius: 72,
        height: meta.height,
        direction: "left",
        sink: 0,
        press: 0,
        bonusStart: null,
        bonusProgress: 0,
        bonusTriggered: false,
        bonusFlash: -10,
        seed: Math.random() * 1000,
        bornAt: 0,
      };
    }

    function computeCameraFocus() {
      if (!state.current) return { x: 0, y: 0 };
      if (!state.next) return { x: state.current.px, y: state.current.py };
      const jumping = state.phase === "jumping" ? 0.56 : 0.5;
      return {
        x: lerp(state.current.px, state.next.px, jumping),
        y: lerp(state.current.py, state.next.py, jumping) - 10,
      };
    }

    function snapCamera() {
      const focus = computeCameraFocus();
      state.camera.x = focus.x;
      state.camera.y = focus.y;
    }

    function updateCamera(dt) {
      const focus = computeCameraFocus();
      const k = 1 - Math.exp(-5.1 * Math.max(0, dt));
      state.camera.x += (focus.x - state.camera.x) * k;
      state.camera.y += (focus.y - state.camera.y) * k;
    }

    function clearEffects() {
      state.particles.length = 0;
      state.ripples.length = 0;
      state.floats.length = 0;
    }

    function trimParticles() {
      if (state.particles.length > 280) state.particles.splice(0, state.particles.length - 280);
    }

    function addParticle(particle) {
      state.particles.push({
        life: 0.7,
        maxLife: 0.7,
        vx: 0,
        vy: 0,
        gravity: 0,
        size: 3,
        color: palette.gold,
        shape: "dot",
        rot: 0,
        vr: 0,
        ...particle,
      });
      trimParticles();
    }

    function addRipple(ripple) {
      state.ripples.push({
        x: 0,
        y: 0,
        radius: 8,
        grow: 90,
        life: 0.55,
        maxLife: 0.55,
        color: palette.gold,
        lineWidth: 2,
        squash: 0.42,
        ...ripple,
      });
    }

    function addFloat(text, worldX, worldY, color, size) {
      state.floats.push({
        text,
        x: worldX,
        y: worldY,
        vy: -30,
        life: 1.2,
        maxLife: 1.2,
        color: color || palette.gold,
        size: size || 17,
      });
    }

    function spawnChargeParticle(sourceX, sourceY) {
      const angle = Math.random() * TAU;
      const distance = randomBetween(52, 112);
      const x = sourceX + Math.cos(angle) * distance;
      const y = sourceY - 26 + Math.sin(angle) * distance * 0.72;
      const speed = randomBetween(130, 220);
      addParticle({
        x,
        y,
        vx: ((sourceX - x) / distance) * speed,
        vy: ((sourceY - 27 - y) / distance) * speed,
        gravity: 0,
        life: randomBetween(0.42, 0.7),
        maxLife: 0.7,
        size: randomBetween(1.4, 3.6),
        color: Math.random() < 0.34 ? "#FFF9E7" : palette.gold,
        shape: "glow",
      });
    }

    function spawnJumpBurst(x, y, power) {
      for (let i = 0; i < 12; i += 1) {
        const angle = randomBetween(Math.PI * 0.9, Math.PI * 2.1);
        const speed = randomBetween(45, 130) * (0.7 + power * 0.5);
        addParticle({
          x,
          y: y - 5,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 35,
          gravity: 180,
          life: randomBetween(0.3, 0.62),
          maxLife: 0.62,
          size: randomBetween(1.2, 2.8),
          color: Math.random() < 0.5 ? palette.foam : palette.gold,
          shape: "dot",
        });
      }
      addRipple({
        x,
        y: y + 4,
        radius: 7,
        grow: 95,
        life: 0.44,
        maxLife: 0.44,
        color: palette.gold,
        lineWidth: 1.6,
      });
    }

    function spawnLandingBurst(x, y, perfect) {
      const count = perfect ? 18 : 10;
      for (let i = 0; i < count; i += 1) {
        const angle = randomBetween(Math.PI, TAU);
        const speed = randomBetween(40, perfect ? 155 : 98);
        addParticle({
          x,
          y: y - 2,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 25,
          gravity: 250,
          life: randomBetween(0.35, 0.75),
          maxLife: 0.75,
          size: randomBetween(1.3, perfect ? 3.8 : 2.8),
          color:
            Math.random() < 0.35
              ? palette.foam
              : perfect
              ? Math.random() < 0.5
                ? palette.gold
                : palette.accent
              : palette.waterEdge,
          shape: Math.random() < 0.35 ? "star" : "dot",
        });
      }
      addRipple({
        x,
        y: y + 5,
        radius: 9,
        grow: perfect ? 105 : 72,
        life: 0.58,
        maxLife: 0.58,
        color: perfect ? palette.gold : palette.foam,
        lineWidth: perfect ? 2.4 : 1.4,
      });
    }

    function spawnSplash(x, y) {
      for (let i = 0; i < 26; i += 1) {
        const angle = randomBetween(Math.PI * 1.04, Math.PI * 1.96);
        const speed = randomBetween(50, 190);
        addParticle({
          x: x + randomBetween(-10, 10),
          y: y + randomBetween(-4, 4),
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 55,
          gravity: 330,
          life: randomBetween(0.4, 0.95),
          maxLife: 0.95,
          size: randomBetween(1.5, 4.8),
          color: Math.random() < 0.58 ? palette.foam : withAlpha(palette.waterTop, 0.85),
          shape: Math.random() < 0.28 ? "star" : "dot",
        });
      }
      addRipple({
        x,
        y,
        radius: 10,
        grow: 155,
        life: 0.8,
        maxLife: 0.8,
        color: palette.foam,
        lineWidth: 2.5,
      });
      addRipple({
        x,
        y,
        radius: 4,
        grow: 95,
        life: 0.62,
        maxLife: 0.62,
        color: palette.gold,
        lineWidth: 1.4,
      });
    }

    function spawnBonusConfetti(x, y) {
      for (let i = 0; i < 34; i += 1) {
        const angle = randomBetween(-Math.PI * 0.9, -Math.PI * 0.1);
        const speed = randomBetween(80, 245);
        addParticle({
          x: x + randomBetween(-15, 15),
          y: y - randomBetween(4, 26),
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 60,
          gravity: 360,
          life: randomBetween(0.65, 1.35),
          maxLife: 1.35,
          size: randomBetween(3, 7),
          color: [palette.gold, palette.accent, "#FFF3C0", "#FFD976"][i % 4],
          shape: "confetti",
          rot: Math.random() * TAU,
          vr: randomBetween(-10, 10),
        });
      }
      for (let i = 0; i < 8; i += 1) {
        addParticle({
          x: x + randomBetween(-22, 22),
          y: y - randomBetween(8, 36),
          vx: randomBetween(-18, 18),
          vy: randomBetween(-100, -45),
          gravity: 20,
          life: randomBetween(0.55, 1),
          maxLife: 1,
          size: randomBetween(5, 9),
          color: palette.gold,
          shape: "star",
          vr: randomBetween(-3, 3),
        });
      }
    }

    function spawnWaterRipple(x, y) {
      addRipple({
        x,
        y,
        radius: 12,
        grow: 56,
        life: 0.9,
        maxLife: 0.9,
        color: palette.foam,
        lineWidth: 1.1,
      });
    }

    function updateEffects(dt) {
      for (let i = state.particles.length - 1; i >= 0; i -= 1) {
        const p = state.particles[i];
        p.life -= dt;
        if (p.life <= 0) {
          state.particles.splice(i, 1);
          continue;
        }
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += p.gravity * dt;
        p.rot += p.vr * dt;
      }
      for (let i = state.ripples.length - 1; i >= 0; i -= 1) {
        const r = state.ripples[i];
        r.life -= dt;
        r.radius += r.grow * dt;
        if (r.life <= 0) state.ripples.splice(i, 1);
      }
      for (let i = state.floats.length - 1; i >= 0; i -= 1) {
        const f = state.floats[i];
        f.life -= dt;
        f.y += f.vy * dt;
        f.vy *= 0.985;
        if (f.life <= 0) state.floats.splice(i, 1);
      }
      if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 4.5);
    }

    function showStartTip() {
      if (!els.startTip) return;
      if (startTipTimer != null) {
        global.clearTimeout(startTipTimer);
        startTipTimer = null;
      }
      els.startTip.hidden = false;
      els.startTip.classList.remove("is-hidden");
    }

    function hideStartTip() {
      if (!els.startTip) return;
      if (startTipTimer != null) {
        global.clearTimeout(startTipTimer);
        startTipTimer = null;
      }
      els.startTip.classList.add("is-hidden");
      startTipTimer = global.setTimeout(() => {
        startTipTimer = null;
        if (!state.destroyed && els.startTip) els.startTip.hidden = true;
      }, 360);
    }

    function hideBonusCallout() {
      if (!els.bonusCallout) return;
      els.bonusCallout.hidden = true;
      state.bonusCalloutVisible = false;
    }

    function showBonusCalloutFor(platform) {
      if (!els.bonusCallout || !platform || !platform.bonus || platform.bonusTriggered) return;
      els.bonusCallout.hidden = false;
      els.bonusCallout.innerHTML = `<span aria-hidden="true">🎁</span>停在彩蛋底座上 <b>1.8s</b> · 加成 +${platform.bonusValue}`;
      state.bonusCalloutVisible = true;
    }

    function hideGameOver() {
      if (els.gameover) els.gameover.hidden = true;
    }

    function restartGame(options) {
      if (state.destroyed) return;
      const silent = options && options.silent;
      cancelCharge(true);
      audio.setMuted(state.muted);
      clearEffects();
      hideGameOver();
      hideBonusCallout();
      state.phase = "ready";
      state.score = 0;
      state.combo = 0;
      state.maxCombo = 0;
      state.bonusHits = 0;
      state.reported = false;
      state.hasStarted = false;
      state.time = 0;
      state.charge = null;
      state.jump = null;
      state.fall = null;
      state.landBounce = null;
      state.shake = 0;
      state.activePointerId = null;
      state.current = createStartingPlatform();
      state.next = generateNextPlatform(state.current, 0);
      state.previous = null;
      snapCamera();
      state.current.sink = 0;
      showStartTip();
      syncHud();
      if (!silent) announce("新的一局开始，按住蓄力，松手跳跃。");
      if (!state.paused) startLoop();
      drawScene();
    }

    function startCharge(source, pointerId) {
      if (state.destroyed || state.paused || state.phase !== "ready" || !state.current || !state.next) return false;
      if (state.charge) return false;
      state.phase = "charging";
      state.charge = {
        source,
        pointerId: pointerId ?? null,
        startedAt: state.time,
        power: 0,
        lastParticleAt: 0,
        lastRingAt: 0,
      };
      state.hasStarted = true;
      hideStartTip();
      hideBonusCallout();
      state.activePointerId = source === "pointer" ? pointerId : null;
      audio.startCharge();
      const capyScreen = capyRestingScreen();
      addRipple({
        x: capyScreen.x,
        y: capyScreen.y + 4,
        radius: 8,
        grow: 72,
        life: 0.48,
        maxLife: 0.48,
        color: palette.gold,
        lineWidth: 1.6,
      });
      return true;
    }

    function releaseCharge(source, pointerId) {
      if (state.phase !== "charging" || !state.charge) return false;
      if (source && state.charge.source !== source) return false;
      if (source === "pointer" && pointerId != null && state.charge.pointerId !== pointerId) return false;
      const charge = state.charge;
      const power = clamp(
        Math.max(0.012, state.time - charge.startedAt) / CHARGE_FULL_SEC,
        0.012,
        1
      );
      state.charge = null;
      state.activePointerId = null;
      audio.stopCharge();
      audio.jump(power);

      const current = state.current;
      const next = state.next;
      const dirX = next.px - current.px;
      const dirY = next.py - current.py;
      const distance = Math.hypot(dirX, dirY) || 1;
      const ndx = dirX / distance;
      const ndy = dirY / distance;
      const travel = MIN_TRAVEL + (MAX_TRAVEL - MIN_TRAVEL) * power;
      const duration = 0.5 + travel / 980 + power * 0.04;
      const arc = 108 + travel * 0.19;
      state.jump = {
        power,
        distance,
        travel,
        duration,
        arc,
        dirX: ndx,
        dirY: ndy,
        startedAt: state.time,
        t: 0,
        trailAt: 0,
        startPx: current.px,
        startPy: current.py,
        rollDirection: ndx >= 0 ? 1 : -1,
      };
      state.phase = "jumping";
      current.sink = 0;
      state.landBounce = null;
      hideBonusCallout();
      const startScreen = platformScreen(current);
      spawnJumpBurst(startScreen.x, startScreen.y, power);
      announce("起跳。");
      return true;
    }

    function cancelCharge(forceReady) {
      if (state.phase !== "charging" || !state.charge) {
        if (forceReady && state.phase === "charging") state.phase = "ready";
        return;
      }
      state.charge = null;
      state.activePointerId = null;
      audio.stopCharge();
      state.phase = "ready";
      if (state.current) state.current.sink = 0;
      hideBonusCallout();
      if (!state.destroyed && state.current && state.current.bonus && !state.current.bonusTriggered) {
        showBonusCalloutFor(state.current);
      }
    }

    function addScore(points) {
      state.score += points;
      syncHud();
    }

    function triggerBonus(platform) {
      if (!platform || platform.bonusTriggered) return;
      platform.bonusTriggered = true;
      platform.bonusFlash = state.time;
      platform.bonusProgress = 1;
      state.bonusHits += 1;
      addScore(platform.bonusValue);
      const screen = platformScreen(platform);
      spawnBonusConfetti(screen.x, screen.y - 12);
      addFloat(`+${platform.bonusValue} 彩蛋!`, platform.px, platform.py - 30, palette.gold, 20);
      addRipple({
        x: screen.x,
        y: screen.y + 10,
        radius: 20,
        grow: 105,
        life: 0.7,
        maxLife: 0.7,
        color: palette.gold,
        lineWidth: 3,
      });
      audio.bonus();
      hideBonusCallout();
      announce(`彩蛋命中，加 ${platform.bonusValue} 分。`);
    }

    function updateBonus(/* dt */) {
      const platform = state.current;
      if (!platform || !platform.bonus) {
        if (state.bonusCalloutVisible) hideBonusCallout();
        return;
      }
      if (platform.bonusTriggered) return;
      if (state.phase !== "ready" && state.phase !== "charging") return;
      if (platform.bonusStart == null) platform.bonusStart = state.time;
      platform.bonusProgress = clamp((state.time - platform.bonusStart) / BONUS_HOLD_SEC, 0, 1);
      if (platform.bonusProgress >= 1) triggerBonus(platform);
    }

    function landingSupportRadius(platform, dirX, dirY) {
      let rx = platform.radius;
      let ry = platform.radius * 0.5;
      if (platform.type === "crate" || platform.type === "orangeCrate" || platform.type === "signCrate") {
        rx = platform.radius * 0.92;
        ry = platform.radius * 0.56;
      } else if (platform.type === "stone") {
        rx = platform.radius * 0.98;
        ry = platform.radius * 0.53;
      } else if (platform.type === "lotus") {
        rx = platform.radius;
        ry = platform.radius * 0.54;
      } else if (platform.type === "orangeBarrel" || platform.type === "duckTub") {
        rx = platform.radius;
        ry = platform.radius * 0.5;
      }
      const denominator = Math.sqrt(
        (dirX * dirX) / (rx * rx) + (dirY * dirY) / (ry * ry)
      );
      return denominator > 0.0001 ? 1 / denominator : platform.radius * 0.66;
    }

    function resolveLanding(jump) {
      if (!jump || state.phase !== "jumping") return;
      state.jump = null;
      const current = state.current;
      const target = state.next;
      if (!current || !target) return;
      const error = Math.abs(jump.travel - jump.distance);
      const support = landingSupportRadius(target, jump.dirX, jump.dirY);
      const perfectTolerance = clamp(support * 0.16, 4.8, 10.5);
      const stableTolerance = support * 0.82;
      const edgeTolerance = support * 1.025;
      const targetScreen = platformScreen(target);

      if (error <= stableTolerance) {
        const perfect = error <= perfectTolerance;
        let points = 0;
        if (perfect) {
          state.combo += 1;
          state.maxCombo = Math.max(state.maxCombo, state.combo);
          points = state.combo * 2;
          addScore(points);
          spawnLandingBurst(targetScreen.x, targetScreen.y, true);
          addFloat(
            state.combo > 1 ? `+${points} 连击 x${state.combo}` : `+${points} 正中靶心`,
            target.px,
            target.py - target.radius * 0.16,
            palette.gold,
            state.combo > 1 ? 20 : 18
          );
          audio.combo(state.combo);
          audio.land();
          state.shake = 0.22;
          announce(`正中靶心，连击 ${state.combo}，加 ${points} 分。`);
        } else {
          state.combo = 0;
          points = 1;
          addScore(points);
          spawnLandingBurst(targetScreen.x, targetScreen.y, false);
          addFloat("+1 稳稳落盆", target.px, target.py - target.radius * 0.16, palette.foam, 16);
          audio.land();
          announce("稳稳落在底座上，加 1 分。");
        }

        state.previous = current;
        state.current = target;
        target.press = 1;
        target.sink = 0;
        target.bonusStart = null;
        target.bonusProgress = 0;
        target.bonusTriggered = false;
        state.next = generateNextPlatform(target, state.score);
        state.phase = "ready";
        state.landBounce = { startAt: state.time, perfect };
        state.charge = null;
        state.activePointerId = null;
        syncHud();
        if (target.bonus) {
          showBonusCalloutFor(target);
          announce(`落在彩蛋底座上，停留 ${BONUS_HOLD_SEC} 秒可加分。`);
        }
        hideStartTip();
        return;
      }

      // 失败：边缘打滑、跳近或跳远，都扑通一声落水。
      state.combo = 0;
      syncHud();
      let kind = "short";
      let reason = "还差一点点，扑通一声滑进温泉里啦～";
      if (error <= edgeTolerance) {
        kind = "edge";
        reason = "踩到了底座边缘，脚底一滑歪倒进温泉啦～";
      } else if (jump.travel > jump.distance) {
        kind = "long";
        reason = "冲得太远，水豚直接飞过了木盆，咕嘟咕嘟～";
      }
      state.phase = "falling";
      const baseX = jump.startPx + jump.dirX * jump.travel;
      const baseY = jump.startPy + jump.dirY * jump.travel;
      const edgeOffset = kind === "edge" ? support * 0.96 : 0;
      state.fall = {
        kind,
        reason,
        startPx: kind === "edge" ? target.px + jump.dirX * edgeOffset : baseX,
        startPy: kind === "edge" ? target.py + jump.dirY * edgeOffset : baseY,
        dirX: jump.dirX,
        dirY: jump.dirY,
        elapsed: 0,
        splashAt: kind === "edge" ? 0.29 : 0.38,
        splashDone: false,
        finishAt: 1.08,
        rotation: 0,
        alpha: 1,
      };
      target.press = 0.8;
      target.bonusStart = null;
      state.charge = null;
      state.activePointerId = null;
      hideBonusCallout();
      hideStartTip();
      audio.stopCharge();
      announce(reason);
    }

    function finishGame() {
      if (state.phase === "gameover" || state.destroyed) return;
      state.phase = "gameover";
      state.jump = null;
      state.fall = null;
      cancelCharge(true);
      hideBonusCallout();
      const previousBest = state.best;
      const isNewBest = state.score > previousBest;
      state.best = Math.max(state.best, state.score);
      safeStorageSet(LOCAL_BEST_KEY, state.best);
      syncHud();
      if (els.gameover) els.gameover.hidden = false;
      if (els.finalScore) els.finalScore.textContent = String(state.score);
      if (els.finalBest) els.finalBest.textContent = String(state.best);
      if (els.finalCombo) els.finalCombo.textContent = `x${state.maxCombo}`;
      if (els.finalBonus) els.finalBonus.textContent = String(state.bonusHits);
      if (els.newRecord) els.newRecord.hidden = !isNewBest;
      if (els.resultIcon) els.resultIcon.textContent = isNewBest ? "🏆" : "♨️";
      if (els.resultTitle) els.resultTitle.textContent = isNewBest ? "新纪录！温泉王诞生" : "扑通～泡温泉啦";
      if (els.resultReason) {
        els.resultReason.textContent =
          state.score > 0
            ? "这一池温泉记住你啦，调整蓄力节奏，下一局再向更深处出发。"
            : "刚开始总会有点手生，先轻轻点一下试试最短的跳跃距离吧。";
      }
      reportScore();
      if (isNewBest && state.score > 0) notify(`♨️ 水豚跳一跳新纪录：${state.score} 分！`);
      announce(`本局结束，得分 ${state.score}，最大连击 ${state.maxCombo}，彩蛋 ${state.bonusHits} 次。`);
      if (els.replay) {
        try {
          els.replay.focus({ preventScroll: true });
        } catch {
          // 忽略焦点异常。
        }
      }
    }

    function capyRestingScreen() {
      if (!state.current) return { x: view.width / 2, y: view.height * 0.7 };
      return platformScreen(state.current);
    }

    function update(dt) {
      if (!state.current) return;
      updateCamera(dt);

      for (const platform of [state.current, state.next, state.previous]) {
        if (!platform) continue;
        platform.press = Math.max(0, (platform.press || 0) - dt * 4.4);
        let sinkTarget = platform.press * 8;
        if (platform === state.current && state.phase === "charging" && state.charge) {
          sinkTarget += 4 + state.charge.power * 5.5;
        }
        platform.sink += (sinkTarget - platform.sink) * (1 - Math.exp(-13 * dt));
      }

      if (state.phase === "charging" && state.charge) {
        const power = clamp((state.time - state.charge.startedAt) / CHARGE_FULL_SEC, 0, 1);
        state.charge.power = power;
        audio.updateCharge(power);
        if (state.time - state.charge.lastParticleAt > 0.045) {
          state.charge.lastParticleAt = state.time;
          const p = capyRestingScreen();
          spawnChargeParticle(p.x, p.y);
          if (Math.random() < 0.55) spawnChargeParticle(p.x, p.y);
        }
        if (state.time - state.charge.lastRingAt > 0.31) {
          state.charge.lastRingAt = state.time;
          const p = capyRestingScreen();
          addRipple({
            x: p.x,
            y: p.y + 4,
            radius: 12,
            grow: 90,
            life: 0.62,
            maxLife: 0.62,
            color: power > 0.72 ? palette.gold : palette.foam,
            lineWidth: 1.4,
          });
        }
      }

      if (state.phase === "jumping" && state.jump) {
        const jump = state.jump;
        jump.t = clamp((state.time - jump.startedAt) / jump.duration, 0, 1);
        if (jump.t > 0.06 && state.time - jump.trailAt > 0.055) {
          jump.trailAt = state.time;
          const t = jump.t;
          const ground = worldToScreen(
            jump.startPx + jump.dirX * jump.travel * t,
            jump.startPy + jump.dirY * jump.travel * t
          );
          const y = ground.y - jump.arc * Math.sin(Math.PI * t) * view.zoom;
          addParticle({
            x: ground.x + randomBetween(-4, 4),
            y,
            vx: randomBetween(-10, 10),
            vy: randomBetween(4, 16),
            gravity: -3,
            life: randomBetween(0.22, 0.42),
            maxLife: 0.42,
            size: randomBetween(1, 2.3),
            color: Math.random() < 0.4 ? "#FFF8E9" : palette.gold,
            shape: "glow",
          });
        }
        if (jump.t >= 1) resolveLanding(jump);
      }

      if (state.phase === "falling" && state.fall) {
        const fall = state.fall;
        fall.elapsed += dt;
        fall.rotation += dt * (fall.kind === "edge" ? 7.8 : 5.2);
        if (!fall.splashDone && fall.elapsed >= fall.splashAt) {
          fall.splashDone = true;
          const screen = worldToScreen(
            fall.startPx + fall.dirX * (fall.kind === "edge" ? 25 : 0),
            fall.startPy + (fall.kind === "edge" ? 38 : 45)
          );
          spawnSplash(screen.x, screen.y);
          audio.splash();
          state.shake = 0.3;
        }
        fall.alpha = fall.elapsed > fall.splashAt ? clamp(1 - (fall.elapsed - fall.splashAt) / 0.65, 0, 1) : 1;
        if (fall.elapsed >= fall.finishAt) finishGame();
      }

      if (state.phase === "ready" || state.phase === "charging") updateBonus(dt);

      updateEffects(dt);
    }

    // ==================== 渲染 ====================

    function resizeCanvas() {
      if (!view.stage || !view.canvas || state.destroyed) return;
      const rect = view.stage.getBoundingClientRect();
      const cssWidth = Math.max(1, Math.round(rect.width));
      const cssHeight = Math.max(1, Math.round(rect.height));
      const dpr = clamp(global.devicePixelRatio || 1, 1, 2.5);
      if (
        view.width === cssWidth &&
        view.height === cssHeight &&
        view.dpr === dpr &&
        view.canvas.width > 0
      ) {
        return;
      }
      view.width = cssWidth;
      view.height = cssHeight;
      view.dpr = dpr;
      view.canvas.width = Math.max(1, Math.round(cssWidth * dpr));
      view.canvas.height = Math.max(1, Math.round(cssHeight * dpr));
      view.zoom = clamp(Math.min(cssWidth / 700, cssHeight / 520), 0.7, 1.08);
      if (view.ctx) {
        view.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        view.ctx.imageSmoothingEnabled = true;
      }
      if (!state.current) snapCamera();
      drawScene();
    }

    function drawScene() {
      if (!view.ctx || !state.current || view.width <= 0 || view.height <= 0) return;
      const ctx = view.ctx;
      ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
      ctx.clearRect(0, 0, view.width, view.height);
      drawBackdrop(ctx);
      drawAmbient(ctx);
      drawRipples(ctx, true);

      const platforms = [state.previous, state.current, state.next]
        .filter(Boolean)
        .slice()
        .sort((a, b) => a.py - b.py);
      for (const platform of platforms) drawPlatform(ctx, platform);

      drawChargeAura(ctx);
      drawPlayer(ctx);
      drawRipples(ctx, false);
      drawParticles(ctx);
      drawFloats(ctx);
      drawPowerMeter(ctx);
      drawVignette(ctx);
    }

    function drawBackdrop(ctx) {
      const w = view.width;
      const h = view.height;
      const night = palette.isNight;
      const bottom = palette.skyBottom || mixColor(palette.waterTop, palette.waterDeep, night ? 0.72 : 0.4);

      const sky = ctx.createLinearGradient(0, 0, 0, h);
      sky.addColorStop(0, palette.skyTop);
      sky.addColorStop(0.42, palette.skyMid);
      sky.addColorStop(0.72, mixColor(palette.skyMid, bottom, night ? 0.55 : 0.38));
      sky.addColorStop(1, bottom);
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, w, h);

      // 右上柔和光晕：干净通透的空气感
      const halo = ctx.createRadialGradient(w * 0.74, h * 0.16, 2, w * 0.74, h * 0.16, Math.max(w, h) * 0.62);
      halo.addColorStop(0, withAlpha(palette.glow, night ? 0.22 : 0.4));
      halo.addColorStop(0.36, withAlpha(palette.glow, night ? 0.07 : 0.12));
      halo.addColorStop(1, withAlpha(palette.glow, 0));
      ctx.fillStyle = halo;
      ctx.fillRect(0, 0, w, h);

      // 一条极淡的横向光带，替代杂乱波纹
      const air = ctx.createLinearGradient(0, h * 0.5, 0, h * 0.74);
      air.addColorStop(0, withAlpha(palette.mist, 0));
      air.addColorStop(0.5, withAlpha(palette.mist, night ? 0.04 : 0.1));
      air.addColorStop(1, withAlpha(palette.mist, 0));
      ctx.fillStyle = air;
      ctx.fillRect(0, h * 0.5, w, h * 0.24);

      // 极简地平线
      ctx.save();
      ctx.strokeStyle = withAlpha(palette.mist, night ? 0.16 : 0.34);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, h * 0.645);
      ctx.lineTo(w, h * 0.645);
      ctx.stroke();
      ctx.restore();

      if (night) {
        const moonX = w * 0.76;
        const moonY = h * 0.17;
        const moonR = Math.min(w, h) * 0.036;
        ctx.save();
        const moonGlow = ctx.createRadialGradient(moonX, moonY, moonR * 0.6, moonX, moonY, moonR * 5.2);
        moonGlow.addColorStop(0, "rgba(255, 236, 198, .24)");
        moonGlow.addColorStop(0.45, "rgba(255, 214, 150, .08)");
        moonGlow.addColorStop(1, "rgba(255, 214, 150, 0)");
        ctx.fillStyle = moonGlow;
        ctx.beginPath();
        ctx.arc(moonX, moonY, moonR * 5.2, 0, TAU);
        ctx.fill();
        ctx.fillStyle = "rgba(255, 244, 218, .88)";
        ctx.beginPath();
        ctx.arc(moonX, moonY, moonR, 0, TAU);
        ctx.fill();
        for (let i = 0; i < 13; i += 1) {
          const sx = hash01(i * 5.3 + 1.7) * w;
          const sy = hash01(i * 2.9 + 4.1) * h * 0.52;
          const twinkle = 0.55 + 0.45 * Math.sin(state.time * 1.2 + i * 1.8);
          ctx.globalAlpha = 0.12 + twinkle * 0.26;
          ctx.fillStyle = i % 4 === 0 ? "#FFE2A8" : "#D8E4FF";
          ctx.beginPath();
          ctx.arc(sx, sy, 0.7 + hash01(i + 9) * 1.3, 0, TAU);
          ctx.fill();
        }
        ctx.restore();
      } else {
        const sunX = w * 0.76;
        const sunY = h * 0.17;
        const sunR = Math.min(w, h) * 0.13;
        const sun = ctx.createRadialGradient(sunX, sunY, 2, sunX, sunY, sunR);
        sun.addColorStop(0, "rgba(255, 249, 228, .58)");
        sun.addColorStop(0.42, "rgba(255, 244, 208, .16)");
        sun.addColorStop(1, "rgba(255, 244, 208, 0)");
        ctx.fillStyle = sun;
        ctx.beginPath();
        ctx.arc(sunX, sunY, sunR, 0, TAU);
        ctx.fill();
      }

      // 底部干净柔光
      const floor = ctx.createLinearGradient(0, h * 0.68, 0, h);
      floor.addColorStop(0, withAlpha(night ? "#0A1120" : palette.foam, 0));
      floor.addColorStop(1, withAlpha(night ? "#070C18" : palette.skyMid, night ? 0.4 : 0.2));
      ctx.fillStyle = floor;
      ctx.fillRect(0, h * 0.68, w, h * 0.32);
    }

    function drawAmbient(ctx) {
      const w = view.width;
      const h = view.height;
      ctx.save();
      for (const mote of state.ambient) {
        const travel = (mote.x + state.time * mote.speed) % 1;
        const x = travel * w + Math.sin(state.time * 0.45 + mote.phase) * w * 0.012;
        const y = (mote.y + Math.sin(state.time * 0.26 + mote.phase) * 0.014) * h;
        const twinkle = 0.5 + 0.5 * Math.sin(state.time * 1.1 + mote.phase);
        ctx.globalAlpha = mote.alpha * (0.6 + twinkle * 0.4);
        ctx.fillStyle = palette.isNight ? "#FFD88D" : palette.foam;
        ctx.beginPath();
        ctx.arc(x, y, mote.size * 0.72, 0, TAU);
        ctx.fill();
        if (palette.isNight) {
          ctx.globalAlpha = mote.alpha * twinkle * 0.16;
          ctx.beginPath();
          ctx.arc(x, y, mote.size * 3.2, 0, TAU);
          ctx.fill();
        }
      }
      ctx.restore();
    }

    function drawPlatform(ctx, platform) {
      if (!platform) return;
      const screen = platformScreen(platform);
      const r = platform.radius * view.zoom;
      const hgt = platform.height * view.zoom;
      if (screen.x < -r * 2.4 || screen.x > view.width + r * 2.4 || screen.y < -r * 3.4 || screen.y > view.height + r * 4) {
        return;
      }
      const alpha = platform === state.previous ? 0.82 : 1;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(screen.x, screen.y);
      const pressScale = 1 - clamp(platform.press || 0, 0, 1) * 0.035;
      ctx.scale(1, pressScale);

      if (platform.bonus) drawPlatformGlow(ctx, platform, r, hgt);
      drawPlatformShadow(ctx, platform, r, hgt);

      if (platform.type === "tub") drawTub(ctx, platform, r, hgt, {});
      else if (platform.type === "crate") drawBoxPlatform(ctx, platform, r, hgt, "crate");
      else if (platform.type === "stone") drawStonePlatform(ctx, platform, r, hgt);
      else if (platform.type === "lotus") drawLotusPlatform(ctx, platform, r, hgt);
      else if (platform.type === "orangeCrate") drawBoxPlatform(ctx, platform, r, hgt, "orange");
      else if (platform.type === "signCrate") drawSignCrate(ctx, platform, r, hgt);
      else if (platform.type === "orangeBarrel") drawOrangeBarrel(ctx, platform, r, hgt);
      else if (platform.type === "duckTub") drawDuckTub(ctx, platform, r, hgt);
      else drawTub(ctx, platform, r, hgt, {});

      if (platform === state.next && (state.phase === "ready" || state.phase === "charging")) {
        drawCenterTarget(ctx, platform, r);
      }
      if (platform.bonus) drawBonusTag(ctx, platform, r);
      if (platform === state.current && platform.bonus && !platform.bonusTriggered && platform.bonusStart != null) {
        drawBonusProgress(ctx, platform, r, hgt);
      }
      ctx.restore();
    }

    function drawPlatformGlow(ctx, platform, r, hgt) {
      const pulse = 0.6 + 0.4 * Math.sin(state.time * 2.5 + platform.seed);
      const glow = ctx.createRadialGradient(0, 0, r * 0.2, 0, 0, r * 2.2);
      glow.addColorStop(0, withAlpha(palette.gold, 0.13 + pulse * 0.1));
      glow.addColorStop(0.5, withAlpha(palette.gold, 0.07));
      glow.addColorStop(1, withAlpha(palette.gold, 0));
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.ellipse(0, -r * 0.08, r * 2.1, (r + hgt) * 1.08, 0, 0, TAU);
      ctx.fill();
      const orbit = state.time * 0.7 + platform.seed;
      for (let i = 0; i < 3; i += 1) {
        const angle = orbit + i * (TAU / 3);
        const px = Math.cos(angle) * (r * (1.08 + 0.08 * Math.sin(state.time + i)));
        const py = -hgt * 0.3 + Math.sin(angle) * r * 0.56;
        drawStar(ctx, px, py, 2.2 + pulse * 1.6, withAlpha("#FFF2B5", 0.34 + pulse * 0.28));
      }
      ctx.restore();
    }

    function drawPlatformShadow(ctx, platform, r, hgt) {
      const cy = hgt + r * 0.16;
      ctx.save();
      ctx.translate(0, cy);
      ctx.scale(1, 0.34);
      const glow = ctx.createRadialGradient(0, 0, r * 0.16, 0, 0, r * 1.26);
      glow.addColorStop(0, withAlpha(palette.shadow, 0.32));
      glow.addColorStop(0.52, withAlpha(palette.shadow, 0.14));
      glow.addColorStop(1, withAlpha(palette.shadow, 0));
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, 0, r * 1.26, 0, TAU);
      ctx.fill();
      ctx.restore();

      ctx.save();
      ctx.fillStyle = withAlpha(palette.shadow, 0.14);
      ctx.beginPath();
      ctx.ellipse(0, cy - r * 0.06, r * 0.62, r * 0.15, 0, 0, TAU);
      ctx.fill();
      ctx.restore();
    }

    function drawCenterTarget(ctx, platform, r) {
      const pulse = 0.5 + 0.5 * Math.sin(state.time * 2.6 + platform.seed);
      const rr = r * (0.2 + pulse * 0.018);
      ctx.save();
      ctx.strokeStyle = withAlpha("#FFF6D8", 0.34 + pulse * 0.2);
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.ellipse(0, 0, rr, rr * 0.52, 0, 0, TAU);
      ctx.stroke();
      const dot = ctx.createRadialGradient(0, 0, 0.2, 0, 0, rr * 1.4);
      dot.addColorStop(0, withAlpha("#FFFDF2", 0.9));
      dot.addColorStop(0.4, withAlpha(palette.gold, 0.32));
      dot.addColorStop(1, withAlpha(palette.gold, 0));
      ctx.fillStyle = dot;
      ctx.beginPath();
      ctx.arc(0, 0, rr * 1.35, 0, TAU);
      ctx.fill();
      ctx.restore();
    }

    function drawBonusTag(ctx, platform, r) {
      if (platform.bonusTriggered) return;
      const text = `✦ 彩蛋 +${platform.bonusValue}`;
      ctx.save();
      ctx.font = '700 9px "PingFang SC", "Microsoft YaHei", sans-serif';
      const width = ctx.measureText(text).width + 15;
      const x = -width / 2;
      const y = -r * 0.76 - 24;
      ctx.shadowColor = "rgba(52, 32, 16, .18)";
      ctx.shadowBlur = 8;
      roundedRectPath(ctx, x, y, width, 18, 9);
      ctx.fillStyle = withAlpha(palette.isNight ? "#11182E" : "#FFFDF8", 0.78);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = withAlpha(palette.gold, 0.75);
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = palette.isNight ? "#FFE2A0" : "#94601F";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(text, 0, y + 9.4);
      ctx.restore();
    }

    function drawBonusProgress(ctx, platform, r, hgt) {
      const progress = clamp(platform.bonusProgress || 0, 0, 1);
      const pulse = 0.7 + 0.3 * Math.sin(state.time * 4);
      ctx.save();
      ctx.translate(0, hgt + r * 0.31);
      ctx.rotate(-0.04);
      ctx.strokeStyle = withAlpha("#2A1A0D", 0.42);
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 1.04, r * 0.37, 0, 0, TAU);
      ctx.stroke();
      ctx.strokeStyle = withAlpha(palette.gold, 0.35 + pulse * 0.25);
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 1.04, r * 0.37, 0, 0, TAU);
      ctx.stroke();
      ctx.strokeStyle = palette.gold;
      ctx.lineWidth = 4;
      ctx.lineCap = "round";
      ctx.shadowColor = palette.gold;
      ctx.shadowBlur = 9;
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 1.04, r * 0.37, 0, -Math.PI / 2, -Math.PI / 2 + TAU * progress);
      ctx.stroke();
      ctx.shadowBlur = 0;
      const remaining = Math.max(0, BONUS_HOLD_SEC * (1 - progress)).toFixed(1);
      ctx.font = '800 10px "PingFang SC", "Microsoft YaHei", sans-serif';
      ctx.fillStyle = "#FFF3C5";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(progress >= 1 ? "彩蛋达成!" : `停留 ${remaining}s`, 0, 1);
      ctx.restore();
    }

    function drawTub(ctx, platform, r, hgt, options) {
      const opts = options || {};
      const orange = Boolean(opts.orange);
      const radius = Math.max(14, r);
      const depth = Math.max(10, hgt);
      const bodyLight = orange ? "#FFD095" : shadeColor(palette.woodLight, 0.16);
      const bodyMid = orange ? "#F2A253" : palette.wood;
      const bodyDark = orange ? "#BE6723" : palette.woodDark;

      // 干净的圆柱侧壁
      const wall = ctx.createLinearGradient(-radius, 0, radius, 0);
      wall.addColorStop(0, shadeColor(bodyDark, -0.08));
      wall.addColorStop(0.24, bodyMid);
      wall.addColorStop(0.52, bodyLight);
      wall.addColorStop(0.8, bodyMid);
      wall.addColorStop(1, bodyDark);
      ctx.fillStyle = wall;
      ctx.beginPath();
      ctx.moveTo(-radius, 0);
      ctx.lineTo(-radius, depth);
      ctx.ellipse(0, depth, radius, radius * 0.42, 0, Math.PI, 0, true);
      ctx.lineTo(radius, 0);
      ctx.closePath();
      ctx.fill();

      // 侧壁柔光与接触暗部
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(-radius, 0);
      ctx.lineTo(-radius, depth);
      ctx.ellipse(0, depth, radius, radius * 0.42, 0, Math.PI, 0, true);
      ctx.lineTo(radius, 0);
      ctx.closePath();
      ctx.clip();
      const sheen = ctx.createLinearGradient(-radius, 0, radius, depth);
      sheen.addColorStop(0, "rgba(255,255,255,.22)");
      sheen.addColorStop(0.35, "rgba(255,255,255,.04)");
      sheen.addColorStop(0.7, "rgba(0,0,0,0)");
      sheen.addColorStop(1, "rgba(0,0,0,.14)");
      ctx.fillStyle = sheen;
      ctx.fillRect(-radius, 0, radius * 2, depth + radius * 0.5);
      ctx.restore();

      // 圆润顶沿
      const rim = ctx.createLinearGradient(-radius, -radius * 0.4, radius, radius * 0.4);
      rim.addColorStop(0, orange ? "#FFE3B2" : shadeColor(palette.woodLight, 0.28));
      rim.addColorStop(0.5, bodyMid);
      rim.addColorStop(1, bodyDark);
      ctx.fillStyle = rim;
      ctx.beginPath();
      ctx.ellipse(0, 0, radius, radius * 0.48, 0, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = withAlpha(orange ? "#8E4B1B" : palette.woodDark, 0.55);
      ctx.lineWidth = 1;
      ctx.stroke();

      // 内槽水面
      const water = ctx.createRadialGradient(-radius * 0.25, -radius * 0.12, 1, 0, 0, radius * 0.9);
      water.addColorStop(0, orange ? "#FFE9AF" : mixColor(palette.foam, palette.waterTop, 0.28));
      water.addColorStop(0.45, orange ? "#F7BE63" : palette.waterTop);
      water.addColorStop(1, orange ? "#D77B21" : palette.waterDeep);
      ctx.fillStyle = water;
      ctx.beginPath();
      ctx.ellipse(0, 0, radius * 0.8, radius * 0.375, 0, 0, TAU);
      ctx.fill();

      ctx.save();
      ctx.beginPath();
      ctx.ellipse(0, 0, radius * 0.8, radius * 0.375, 0, 0, TAU);
      ctx.clip();
      ctx.fillStyle = "rgba(255,255,255,.3)";
      ctx.beginPath();
      ctx.ellipse(-radius * 0.28, -radius * 0.12, radius * 0.22, radius * 0.055, -0.12, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = "rgba(255,255,255,.16)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.ellipse(radius * 0.1, radius * 0.06, radius * 0.42, radius * 0.11, 0, 0, TAU);
      ctx.stroke();
      ctx.restore();

      // 上沿细高光
      ctx.strokeStyle = withAlpha("#FFF9EB", 0.5);
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.ellipse(0, 0, radius * 0.94, radius * 0.44, 0, Math.PI * 1.02, Math.PI * 1.72);
      ctx.stroke();

      if (opts.orangeLeaf) drawOrangeSideLeaf(ctx, radius, depth);
      drawSteam(ctx, 0, -radius * 0.08, Math.min(radius * 0.56, 32), platform.seed);
    }

    function drawBoxPlatform(ctx, platform, r, hgt, variant) {
      const orange = variant === "orange";
      const rx = r * 0.88;
      const ry = r * 0.52;
      const points = [
        { x: 0, y: -ry },
        { x: rx, y: 0 },
        { x: 0, y: ry },
        { x: -rx, y: 0 },
      ];
      const topLight = orange ? "#FFD79C" : shadeColor(palette.woodLight, 0.3);
      const topMid = orange ? "#F1A453" : palette.woodLight;
      const sideLeft = orange ? "#D57E2D" : palette.woodDark;
      const sideRight = orange ? "#EE9B49" : shadeColor(palette.wood, 0.1);
      const edgeInk = orange ? "#8E4B1B" : palette.woodDark;

      // 左右侧面：干净利落的等距几何
      const leftFace = [
        { x: -rx, y: 0 },
        { x: 0, y: ry },
        { x: 0, y: ry + hgt },
        { x: -rx, y: hgt },
      ];
      const rightFace = [
        { x: 0, y: ry },
        { x: rx, y: 0 },
        { x: rx, y: hgt },
        { x: 0, y: ry + hgt },
      ];
      const leftGrad = ctx.createLinearGradient(-rx, 0, 0, hgt);
      leftGrad.addColorStop(0, shadeColor(sideLeft, 0.12));
      leftGrad.addColorStop(1, shadeColor(sideLeft, -0.16));
      ctx.fillStyle = leftGrad;
      polygonPath(ctx, leftFace);
      ctx.fill();
      const rightGrad = ctx.createLinearGradient(0, 0, rx, hgt);
      rightGrad.addColorStop(0, shadeColor(sideRight, 0.16));
      rightGrad.addColorStop(1, shadeColor(sideRight, -0.14));
      ctx.fillStyle = rightGrad;
      polygonPath(ctx, rightFace);
      ctx.fill();

      // 侧面棱线
      ctx.strokeStyle = withAlpha(edgeInk, 0.34);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(-rx, 0);
      ctx.lineTo(0, ry);
      ctx.lineTo(rx, 0);
      ctx.moveTo(0, ry);
      ctx.lineTo(0, ry + hgt);
      ctx.stroke();
      ctx.strokeStyle = withAlpha("#FFF6E2", 0.22);
      ctx.beginPath();
      ctx.moveTo(-rx, hgt);
      ctx.lineTo(0, ry + hgt);
      ctx.lineTo(rx, hgt);
      ctx.stroke();

      // 顶面
      const topGrad = ctx.createLinearGradient(-rx, -ry, rx, ry);
      topGrad.addColorStop(0, topLight);
      topGrad.addColorStop(0.58, topMid);
      topGrad.addColorStop(1, orange ? "#DD8838" : palette.wood);
      ctx.fillStyle = topGrad;
      polygonPath(ctx, points);
      ctx.fill();
      ctx.strokeStyle = withAlpha("#FFF9EC", 0.5);
      ctx.lineWidth = 1.2;
      ctx.stroke();

      // 内嵌细线，增加精致层次
      const inner = points.map((p) => ({ x: p.x * 0.76, y: p.y * 0.76 }));
      ctx.fillStyle = withAlpha("#FFF8E8", 0.05);
      polygonPath(ctx, inner);
      ctx.fill();
      ctx.strokeStyle = withAlpha("#FFF8E8", 0.2);
      ctx.lineWidth = 0.9;
      ctx.stroke();

      // 左上棱边高光
      ctx.strokeStyle = withAlpha("#FFFFFF", 0.5);
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-rx + 1, 0);
      ctx.lineTo(0, -ry + 1);
      ctx.stroke();

      if (orange) {
        ctx.save();
        clipPolygon(ctx, rightFace);
        const cx = rx * 0.48;
        const cy = ry * 0.52 + hgt * 0.5;
        ctx.globalAlpha = 0.9;
        drawOrangeStamp(ctx, cx, cy, r * 0.15, platform.seed);
        ctx.globalAlpha = 0.55;
        drawOrangeStamp(ctx, cx - r * 0.3, cy + r * 0.1, r * 0.09, platform.seed + 2);
        ctx.restore();
      } else if (variant === "crate") {
        ctx.save();
        ctx.globalAlpha = 0.18;
        ctx.strokeStyle = "#FFF9EA";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(-rx * 0.52, hgt * 0.32);
        ctx.lineTo(-rx * 0.52, hgt * 0.72);
        ctx.moveTo(rx * 0.52, hgt * 0.32);
        ctx.lineTo(rx * 0.52, hgt * 0.72);
        ctx.stroke();
        ctx.restore();
        drawSteam(ctx, r * 0.15, -r * 0.08, r * 0.42, platform.seed + 1);
      }
    }

    function drawStonePlatform(ctx, platform, r, hgt) {
      const baseR = r * 1.06;
      const baseH = hgt * 0.46;
      const lower = octagonPoints(baseR, baseR * 0.52, Math.PI / 8);

      drawExtrudedPolygon(ctx, lower, baseH, palette.stone, palette.stoneDark, 0.72);
      const lowerTop = ctx.createLinearGradient(-baseR, -baseR * 0.52, baseR, baseR * 0.52);
      lowerTop.addColorStop(0, shadeColor(palette.stoneLight, 0.14));
      lowerTop.addColorStop(0.62, palette.stone);
      lowerTop.addColorStop(1, palette.stoneDark);
      ctx.fillStyle = lowerTop;
      polygonPath(ctx, lower);
      ctx.fill();
      ctx.strokeStyle = withAlpha(palette.stoneDark, 0.44);
      ctx.lineWidth = 1;
      ctx.stroke();

      const upperLift = Math.max(hgt * 0.58, r * 0.44);
      const upper = octagonPoints(r * 0.94, r * 0.47, Math.PI / 8);
      ctx.save();
      ctx.translate(0, -upperLift);
      drawExtrudedPolygon(ctx, upper, upperLift, palette.stoneLight, palette.stoneDark, 0.88);

      const topGrad = ctx.createRadialGradient(-r * 0.22, -r * 0.14, r * 0.04, 0, 0, r * 1.02);
      topGrad.addColorStop(0, shadeColor(palette.stoneLight, 0.3));
      topGrad.addColorStop(0.58, palette.stoneLight);
      topGrad.addColorStop(1, palette.stone);
      ctx.fillStyle = topGrad;
      polygonPath(ctx, upper);
      ctx.fill();
      ctx.strokeStyle = withAlpha("#F2FAF4", 0.42);
      ctx.lineWidth = 1.2;
      ctx.stroke();

      // 中心一汪浅温泉
      const pool = octagonPoints(r * 0.58, r * 0.29, Math.PI / 8);
      const poolGrad = ctx.createRadialGradient(-r * 0.16, -r * 0.1, 1, 0, 0, r * 0.62);
      poolGrad.addColorStop(0, withAlpha(palette.foam, 0.78));
      poolGrad.addColorStop(0.5, withAlpha(palette.waterTop, 0.5));
      poolGrad.addColorStop(1, withAlpha(palette.waterDeep, 0.24));
      ctx.fillStyle = poolGrad;
      polygonPath(ctx, pool);
      ctx.fill();
      ctx.strokeStyle = withAlpha("#FFFFFF", 0.28);
      ctx.lineWidth = 0.9;
      ctx.stroke();

      // 边缘两点苔藓，保留一点自然气息
      ctx.save();
      ctx.fillStyle = withAlpha(palette.moss, 0.42);
      ctx.beginPath();
      ctx.ellipse(-r * 0.58, r * 0.18, r * 0.12, r * 0.05, -0.12, 0, TAU);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(r * 0.62, r * 0.2, r * 0.075, r * 0.032, 0.1, 0, TAU);
      ctx.fill();
      ctx.restore();

      // 前缘高光
      ctx.strokeStyle = withAlpha("#EDF7F0", 0.4);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(upper[0].x, upper[0].y);
      ctx.lineTo(upper[1].x, upper[1].y);
      ctx.lineTo(upper[2].x, upper[2].y);
      ctx.stroke();

      drawSteam(ctx, 0, -r * 0.04, r * 0.34, platform.seed + 3);
      ctx.restore();
    }

    function drawLotusPlatform(ctx, platform, r, hgt) {
      const points = [];
      const count = 30;
      for (let i = 0; i < count; i += 1) {
        const angle = (i / count) * TAU;
        const wave = 1 + Math.sin(angle * 6 + platform.seed) * 0.03 + Math.sin(angle * 3 + 1.2) * 0.018;
        points.push({
          x: Math.cos(angle) * r * wave,
          y: Math.sin(angle) * r * wave * 0.54,
        });
      }

      ctx.save();
      ctx.translate(0, hgt * 0.42);
      ctx.fillStyle = withAlpha(palette.leafDark, 0.72);
      polygonPath(ctx, points);
      ctx.fill();
      ctx.restore();

      ctx.save();
      ctx.translate(0, -hgt * 0.04);
      const pad = ctx.createRadialGradient(-r * 0.3, -r * 0.18, 2, 0, 0, r * 1.04);
      pad.addColorStop(0, palette.leafLight);
      pad.addColorStop(0.5, palette.leaf);
      pad.addColorStop(1, palette.leafDark);
      ctx.fillStyle = pad;
      polygonPath(ctx, points);
      ctx.fill();
      ctx.strokeStyle = withAlpha("#E8F8CE", 0.5);
      ctx.lineWidth = 1.2;
      ctx.stroke();

      // 干净的叶脉
      ctx.strokeStyle = withAlpha("#DDF4B8", 0.24);
      ctx.lineWidth = 0.9;
      for (let i = 0; i < 10; i += 1) {
        const angle = (i / 10) * TAU + 0.12;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(
          Math.cos(angle + 0.06) * r * 0.42,
          Math.sin(angle + 0.06) * r * 0.22,
          Math.cos(angle) * r * 0.84,
          Math.sin(angle) * r * 0.45
        );
        ctx.stroke();
      }
      ctx.fillStyle = withAlpha("#F4FFD9", 0.4);
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 0.16, r * 0.085, 0, 0, TAU);
      ctx.fill();

      // 两颗露珠
      for (let i = 0; i < 2; i += 1) {
        const angle = hash01(platform.seed + i * 2.3) * TAU;
        const radius = r * (0.34 + hash01(platform.seed + i + 4) * 0.34);
        const x = Math.cos(angle) * radius;
        const y = Math.sin(angle) * radius * 0.52;
        ctx.fillStyle = "rgba(255,255,255,0.24)";
        ctx.beginPath();
        ctx.ellipse(x + 1, y + 1, 3, 1.4, 0, 0, TAU);
        ctx.fill();
        ctx.fillStyle = "rgba(255,255,255,0.78)";
        ctx.beginPath();
        ctx.arc(x, y, 1.1, 0, TAU);
        ctx.fill();
      }
      ctx.restore();

      // 小巧的粉色荷花点缀
      ctx.save();
      ctx.translate(r * 0.56, -r * 0.24);
      for (let i = 0; i < 5; i += 1) {
        ctx.save();
        ctx.rotate((i / 5) * TAU);
        ctx.fillStyle = withAlpha(i % 2 ? "#FFC6D8" : "#FFE4EC", 0.9);
        ctx.beginPath();
        ctx.ellipse(0, -r * 0.075, r * 0.038, r * 0.082, 0, 0, TAU);
        ctx.fill();
        ctx.restore();
      }
      ctx.fillStyle = "#FFD65C";
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.036, 0, TAU);
      ctx.fill();
      ctx.restore();
    }

    function drawSignCrate(ctx, platform, r, hgt) {
      drawBoxPlatform(ctx, platform, r, hgt, "crate");
      const signW = Math.max(16, r * 0.28);
      const signH = Math.max(28, r * 0.52);
      const sx = r * 0.16;
      const sy = -r * 0.79;
      ctx.save();
      ctx.strokeStyle = palette.woodDark;
      ctx.lineWidth = Math.max(2, r * 0.055);
      ctx.beginPath();
      ctx.moveTo(sx - signW * 0.36, sy + signH * 0.84);
      ctx.lineTo(sx - signW * 0.36, 0);
      ctx.moveTo(sx + signW * 0.36, sy + signH * 0.84);
      ctx.lineTo(sx + signW * 0.36, 0);
      ctx.stroke();
      const board = ctx.createLinearGradient(0, sy, 0, sy + signH);
      board.addColorStop(0, "#F1CB8D");
      board.addColorStop(1, "#C88A4E");
      roundedRectPath(ctx, sx - signW / 2, sy, signW, signH, 3);
      ctx.fillStyle = board;
      ctx.fill();
      ctx.strokeStyle = withAlpha("#6A3C1E", 0.82);
      ctx.lineWidth = 1.1;
      ctx.stroke();
      ctx.strokeStyle = withAlpha("#FFF2D5", 0.5);
      ctx.beginPath();
      ctx.moveTo(sx - signW * 0.34, sy + 3);
      ctx.lineTo(sx + signW * 0.34, sy + 3);
      ctx.stroke();
      ctx.fillStyle = "#7B3F1D";
      ctx.font = `800 ${Math.max(10, signW * 0.62)}px "PingFang SC", "Microsoft YaHei", serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("汤", sx, sy + signH * 0.58);
      ctx.restore();
      drawSteam(ctx, -r * 0.2, -r * 0.22, r * 0.4, platform.seed + 4);
    }

    function drawOrangeBarrel(ctx, platform, r, hgt) {
      drawTub(ctx, platform, r, hgt, { orange: true, orangeLeaf: true });
      ctx.save();
      ctx.translate(-r * 0.46, -r * 0.02);
      ctx.rotate(-0.25);
      ctx.fillStyle = withAlpha("#5E9F43", 0.95);
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 0.15, r * 0.065, 0, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = withAlpha("#3A762F", 0.8);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(-r * 0.02, -r * 0.05);
      ctx.stroke();
      ctx.restore();
    }

    function drawDuckTub(ctx, platform, r, hgt) {
      drawTub(ctx, platform, r, hgt, {});
      const dx = r * 0.37;
      const dy = -r * 0.08;
      ctx.save();
      ctx.translate(dx, dy);
      ctx.fillStyle = "rgba(255,255,255,0.15)";
      ctx.beginPath();
      ctx.ellipse(0, 5, r * 0.2, r * 0.07, 0, 0, TAU);
      ctx.fill();
      ctx.fillStyle = "#FFD84A";
      ctx.strokeStyle = "#C88A1F";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 0.12, r * 0.065, -0.05, 0, TAU);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(r * 0.035, -r * 0.085, r * 0.06, 0, TAU);
      ctx.fillStyle = "#FFE15E";
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#34302B";
      ctx.beginPath();
      ctx.arc(r * 0.058, -r * 0.092, Math.max(0.8, r * 0.012), 0, TAU);
      ctx.fill();
      ctx.fillStyle = "#F09A26";
      ctx.beginPath();
      ctx.moveTo(r * 0.09, -r * 0.078);
      ctx.lineTo(r * 0.145, -r * 0.068);
      ctx.lineTo(r * 0.09, -r * 0.052);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      drawSteam(ctx, -r * 0.22, -r * 0.1, r * 0.32, platform.seed + 6);
    }

    function drawSteam(ctx, x, y, size, seed) {
      ctx.save();
      ctx.strokeStyle = withAlpha("#FFF9EC", palette.isNight ? 0.07 : 0.14);
      ctx.lineWidth = 1.1;
      ctx.lineCap = "round";
      for (let i = 0; i < 2; i += 1) {
        const phase = state.time * 0.5 + seed * 0.7 + i * 1.9;
        const offset = (i - 0.5) * size * 0.28;
        ctx.beginPath();
        ctx.moveTo(x + offset, y);
        ctx.bezierCurveTo(
          x + offset - size * 0.18,
          y - size * 0.2,
          x + offset + size * 0.18,
          y - size * 0.4 + Math.sin(phase) * 2,
          x + offset + Math.sin(phase + 0.8) * size * 0.08,
          y - size * 0.62
        );
        ctx.stroke();
      }
      ctx.restore();
    }

    function drawOrangeSideLeaf(ctx, r, hgt) {
      ctx.save();
      ctx.translate(r * 0.08, hgt * 0.7);
      ctx.rotate(-0.25);
      ctx.fillStyle = "rgba(70, 145, 61, 0.85)";
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 0.18, r * 0.075, 0, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = "rgba(44, 102, 39, 0.8)";
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.moveTo(-r * 0.13, 0);
      ctx.lineTo(r * 0.13, 0);
      ctx.stroke();
      ctx.restore();
    }

    function drawOrangeStamp(ctx, x, y, size, seed) {
      ctx.save();
      ctx.translate(x, y);
      const grad = ctx.createRadialGradient(-size * 0.3, -size * 0.3, 1, 0, 0, size);
      grad.addColorStop(0, "#FFE38A");
      grad.addColorStop(0.6, "#F7A92C");
      grad.addColorStop(1, "#CD6716");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, size, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = withAlpha("#8A430D", 0.6);
      ctx.lineWidth = 0.8;
      ctx.stroke();
      ctx.strokeStyle = "rgba(255,245,192,0.28)";
      ctx.beginPath();
      ctx.arc(0, 0, size * 0.64, 0, TAU);
      ctx.stroke();
      ctx.fillStyle = "rgba(91, 143, 54, 0.9)";
      ctx.beginPath();
      ctx.ellipse(size * 0.32, -size * 0.89, size * 0.26, size * 0.13, -0.5, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = "rgba(100, 58, 27, 0.65)";
      ctx.beginPath();
      ctx.moveTo(0, -size * 0.92);
      ctx.lineTo(0, -size * 1.08);
      ctx.stroke();
      ctx.restore();
    }

    function drawExtrudedPolygon(ctx, points, depth, sideColor, darkColor, strength) {
      const visible = [];
      for (let i = 0; i < points.length; i += 1) {
        const a = points[i];
        const b = points[(i + 1) % points.length];
        const midY = (a.y + b.y) / 2;
        if (midY >= -0.01) {
          const light = clamp(0.5 + a.x / (Math.max(1, Math.abs(a.x) + Math.abs(b.x)) * 2), 0, 1);
          visible.push({
            a,
            b,
            color: mixColor(sideColor, darkColor, 0.28 + (1 - light) * 0.38),
          });
        }
      }
      visible.sort((a, b) => (a.a.y + a.b.y) / 2 - (b.a.y + b.b.y) / 2);
      for (const face of visible) {
        ctx.beginPath();
        ctx.moveTo(face.a.x, face.a.y);
        ctx.lineTo(face.b.x, face.b.y);
        ctx.lineTo(face.b.x, face.b.y + depth);
        ctx.lineTo(face.a.x, face.a.y + depth);
        ctx.closePath();
        ctx.fillStyle = face.color;
        ctx.fill();
        ctx.strokeStyle = withAlpha("#2A170D", 0.18 * strength);
        ctx.lineWidth = 0.8;
        ctx.stroke();
      }
    }

    function clipPolygon(ctx, points) {
      ctx.beginPath();
      ctx.moveTo(points[0].x, points[0].y);
      for (let i = 1; i < points.length; i += 1) ctx.lineTo(points[i].x, points[i].y);
      ctx.closePath();
      ctx.clip();
    }

    function polygonPath(ctx, points) {
      ctx.beginPath();
      ctx.moveTo(points[0].x, points[0].y);
      for (let i = 1; i < points.length; i += 1) ctx.lineTo(points[i].x, points[i].y);
      ctx.closePath();
    }

    function drawSlatFace(ctx, face, color, alpha, leftSide) {
      ctx.save();
      clipPolygon(ctx, face);
      const a = face[0];
      const b = face[1];
      const depth = face[2].y - face[1].y;
      for (let i = 1; i < 4; i += 1) {
        const t = i / 4;
        const x = lerp(a.x, b.x, t) + (leftSide ? -0.6 : 0.6);
        const y = lerp(a.y, b.y, t);
        ctx.strokeStyle = withAlpha(color, alpha + 0.08);
        ctx.lineWidth = Math.max(0.7, Math.abs(b.x - a.x) * 0.016);
        ctx.beginPath();
        ctx.moveTo(x, y + 1);
        ctx.lineTo(x, y + depth);
        ctx.stroke();
      }
      ctx.strokeStyle = withAlpha("#FFE8C6", alpha * 0.32);
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(a.x + 2, a.y + depth * 0.16);
      ctx.lineTo(b.x - 2, b.y + depth * 0.16);
      ctx.stroke();
      ctx.restore();
    }

    function octagonPoints(rx, ry, rotation) {
      const points = [];
      for (let i = 0; i < 8; i += 1) {
        const angle = rotation + (i / 8) * TAU;
        points.push({ x: Math.cos(angle) * rx, y: Math.sin(angle) * ry });
      }
      return points;
    }

    function drawChargeAura(ctx) {
      if (state.phase !== "charging" || !state.charge) return;
      const power = state.charge.power || 0;
      const p = capyRestingScreen();
      const badgeY = p.y - 55 * view.zoom;
      const radius = (58 + power * 46) * view.zoom;
      const glow = ctx.createRadialGradient(p.x, badgeY, 2, p.x, badgeY, radius);
      glow.addColorStop(0, withAlpha("#FFF9E3", 0.28 + power * 0.22));
      glow.addColorStop(0.46, withAlpha(palette.gold, 0.12 + power * 0.12));
      glow.addColorStop(1, withAlpha(palette.gold, 0));
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.ellipse(p.x, badgeY, radius, radius * 0.92, 0, 0, TAU);
      ctx.fill();
      ctx.restore();

      // 金色光环向中心聚拢
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      for (let i = 0; i < 3; i += 1) {
        const cycle = (state.time * 0.85 + i / 3) % 1;
        const ringRadius = (96 - cycle * 56) * view.zoom;
        const alpha = Math.sin(cycle * Math.PI) * (0.14 + power * 0.42);
        if (alpha <= 0.01) continue;
        ctx.strokeStyle = withAlpha(i === 2 ? "#FFF3C2" : palette.gold, alpha);
        ctx.lineWidth = i === 0 ? 2.1 : 1.2;
        ctx.beginPath();
        ctx.ellipse(p.x, badgeY, ringRadius, ringRadius * 0.9, 0, 0, TAU);
        ctx.stroke();
      }
      ctx.restore();
    }

    function drawPlayer(ctx) {
      if (!state.current || state.phase === "gameover") return;
      let x = 0;
      let y = 0;
      let rotation = 0;
      let squashX = 1;
      let squashY = 1;
      let charge = 0;
      let expression = "idle";
      let groundScreen = null;

      if (state.phase === "jumping" && state.jump) {
        const jump = state.jump;
        const t = clamp(jump.t || 0, 0, 1);
        const ground = worldToScreen(
          jump.startPx + jump.dirX * jump.travel * t,
          jump.startPy + jump.dirY * jump.travel * t
        );
        groundScreen = ground;
        x = ground.x;
        y = ground.y - jump.arc * Math.sin(Math.PI * t) * view.zoom;
        rotation = Math.sin(Math.PI * t) * 0.19 * jump.rollDirection;
        squashX = 1 + Math.sin(Math.PI * t) * 0.06;
        squashY = 1 - Math.sin(Math.PI * t) * 0.08;
        expression = "jump";
        drawCapyShadow(
          ctx,
          ground.x,
          ground.y + 2,
          view.zoom * (0.9 - Math.sin(Math.PI * t) * 0.24),
          0.18 - Math.sin(Math.PI * t) * 0.1
        );
      } else if (state.phase === "falling" && state.fall) {
        const fall = state.fall;
        const t = fall.elapsed;
        const ground = worldToScreen(fall.startPx, fall.startPy);
        const fallDistance = 0.5 * 540 * t * t + t * 32;
        const slide = fall.kind === "edge" ? Math.sin(Math.min(1, t * 1.5)) * 25 : 0;
        x = ground.x + fall.dirX * slide * view.zoom;
        y = ground.y + fallDistance * view.zoom;
        rotation = fall.rotation;
        expression = "fall";
        if (fall.alpha > 0.02) {
          drawCapyShadow(ctx, x, y + 12, view.zoom * 0.9, 0.06 * fall.alpha);
        }
        ctx.save();
        ctx.globalAlpha = fall.alpha;
        drawCapybaraAt(ctx, x, y, {
          rotation,
          squashX: 1,
          squashY: 1,
          charge: 0,
          expression,
        });
        ctx.restore();
        return;
      } else {
        const platform = state.current;
        const ground = platformScreen(platform);
        groundScreen = ground;
        const idleBob = Math.sin(state.time * 2.4 + (platform.seed || 0)) * 1.05 * view.zoom;
        x = ground.x;
        y = ground.y + idleBob;
        if (state.phase === "charging" && state.charge) {
          charge = clamp(state.charge.power || 0, 0, 1);
          squashX = 1 + charge * 0.19;
          squashY = 1 - charge * 0.27;
          expression = "charge";
          x += Math.sin(state.time * 34) * charge * 0.35;
        } else {
          squashX = 1.012 + Math.sin(state.time * 2.1 + 1.2) * 0.012;
          squashY = 0.993 + Math.sin(state.time * 2.1) * 0.012;
          expression = state.phase === "ready" && state.landBounce && state.time - state.landBounce.startAt < 0.38 ? "happy" : "idle";
        }
        if (state.landBounce) {
          const age = state.time - state.landBounce.startAt;
          if (age >= 0 && age < 0.34) {
            const k = Math.sin((age / 0.34) * Math.PI);
            squashY *= 1 - k * 0.16;
            squashX *= 1 + k * 0.11;
          }
        }
        drawCapyShadow(ctx, ground.x, ground.y + 3, view.zoom * 1.02, 0.17);
      }

      drawCapybaraAt(ctx, x, y, {
        rotation,
        squashX,
        squashY,
        charge,
        expression,
      });
    }

    function drawCapyShadow(ctx, x, y, scale, alpha) {
      const a = clamp(alpha, 0, 1);
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(1, 0.32);
      const shadow = ctx.createRadialGradient(0, 0, 2, 0, 0, 36 * scale);
      shadow.addColorStop(0, withAlpha(palette.shadow, Math.min(0.5, a * 2.8)));
      shadow.addColorStop(0.55, withAlpha(palette.shadow, Math.min(0.26, a * 1.45)));
      shadow.addColorStop(1, withAlpha(palette.shadow, 0));
      ctx.fillStyle = shadow;
      ctx.beginPath();
      ctx.arc(0, 0, 36 * scale, 0, TAU);
      ctx.fill();
      ctx.restore();
    }

    function drawLuluPhoto(ctx, radius) {
      const image = view.luluImage;
      if (!view.luluReady || !image || !image.complete || !image.naturalWidth) return false;
      const iw = image.naturalWidth;
      const ih = image.naturalHeight;
      const size = radius * 2;
      const cover = Math.max(size / iw, size / ih);
      const sw = Math.min(iw, size / cover);
      const sh = Math.min(ih, size / cover);
      const sx = clamp((iw - sw) * 0.5, 0, iw - sw);
      const sy = clamp((ih - sh) * 0.36, 0, ih - sh);
      ctx.save();
      ctx.beginPath();
      ctx.arc(0, 0, radius, 0, TAU);
      ctx.clip();
      ctx.fillStyle = "#F7C873";
      ctx.fillRect(-radius, -radius, size, size);
      ctx.drawImage(image, sx, sy, sw, sh, -radius, -radius, size, size);
      const warm = ctx.createLinearGradient(0, -radius, 0, radius);
      warm.addColorStop(0, "rgba(255, 246, 218, .16)");
      warm.addColorStop(0.6, "rgba(255, 226, 168, 0)");
      warm.addColorStop(1, "rgba(122, 68, 28, .12)");
      ctx.fillStyle = warm;
      ctx.fillRect(-radius, -radius, size, size);
      const edge = ctx.createRadialGradient(-radius * 0.22, -radius * 0.3, radius * 0.3, 0, 0, radius * 1.02);
      edge.addColorStop(0, "rgba(255,255,255,0)");
      edge.addColorStop(0.72, "rgba(255,244,220,0)");
      edge.addColorStop(1, "rgba(94, 48, 18, .24)");
      ctx.fillStyle = edge;
      ctx.beginPath();
      ctx.arc(0, 0, radius, 0, TAU);
      ctx.fill();
      ctx.restore();
      return true;
    }

    function drawLuluFallbackPortrait(ctx, radius, expression, charge) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(0, 0, radius, 0, TAU);
      ctx.clip();
      const bg = ctx.createLinearGradient(0, -radius, 0, radius);
      bg.addColorStop(0, "#FFEFC9");
      bg.addColorStop(0.55, "#FFD99B");
      bg.addColorStop(1, "#F3B45F");
      ctx.fillStyle = bg;
      ctx.fillRect(-radius, -radius, radius * 2, radius * 2);

      for (const side of [-1, 1]) {
        ctx.save();
        ctx.translate(side * radius * 0.62, -radius * 0.58);
        ctx.rotate(side * 0.38);
        const ear = ctx.createLinearGradient(0, -radius * 0.22, 0, radius * 0.18);
        ear.addColorStop(0, "#FFD876");
        ear.addColorStop(1, "#EFA52E");
        ctx.fillStyle = ear;
        ctx.beginPath();
        ctx.ellipse(0, 0, radius * 0.23, radius * 0.17, 0, 0, TAU);
        ctx.fill();
        ctx.fillStyle = "rgba(255, 196, 142, .7)";
        ctx.beginPath();
        ctx.ellipse(0, radius * 0.02, radius * 0.11, radius * 0.075, 0, 0, TAU);
        ctx.fill();
        ctx.restore();
      }

      const head = ctx.createRadialGradient(
        -radius * 0.32,
        -radius * 0.36,
        radius * 0.08,
        0,
        radius * 0.06,
        radius * 1.08
      );
      head.addColorStop(0, "#FFE9A8");
      head.addColorStop(0.42, "#FFD060");
      head.addColorStop(0.8, "#F4AE33");
      head.addColorStop(1, "#DF8F1E");
      ctx.fillStyle = head;
      ctx.beginPath();
      ctx.ellipse(0, radius * 0.06, radius * 0.88, radius * 0.82, 0, 0, TAU);
      ctx.fill();

      const muzzle = ctx.createRadialGradient(0, radius * 0.38, 1, 0, radius * 0.38, radius * 0.6);
      muzzle.addColorStop(0, "#FFF2C9");
      muzzle.addColorStop(0.7, "#FFDE9C");
      muzzle.addColorStop(1, "rgba(255, 214, 138, 0)");
      ctx.fillStyle = muzzle;
      ctx.beginPath();
      ctx.ellipse(0, radius * 0.38, radius * 0.64, radius * 0.43, 0, 0, TAU);
      ctx.fill();

      const eyeY = -radius * 0.03;
      const eyeX = radius * 0.36;
      ctx.strokeStyle = "#4A2A12";
      ctx.fillStyle = "#4A2A12";
      ctx.lineCap = "round";
      if (expression === "charge") {
        ctx.lineWidth = Math.max(1.3, radius * 0.075);
        for (const side of [-1, 1]) {
          ctx.beginPath();
          ctx.arc(side * eyeX, eyeY, radius * 0.13, Math.PI * 1.12, Math.PI * 1.88);
          ctx.stroke();
        }
      } else if (expression === "happy") {
        ctx.lineWidth = Math.max(1.4, radius * 0.08);
        for (const side of [-1, 1]) {
          ctx.beginPath();
          ctx.arc(side * eyeX, eyeY + radius * 0.03, radius * 0.14, Math.PI * 1.1, Math.PI * 1.9);
          ctx.stroke();
        }
      } else {
        for (const side of [-1, 1]) {
          ctx.beginPath();
          ctx.ellipse(side * eyeX, eyeY, radius * 0.082, radius * 0.105, 0, 0, TAU);
          ctx.fill();
        }
        ctx.fillStyle = "rgba(255,255,255,.9)";
        for (const side of [-1, 1]) {
          ctx.beginPath();
          ctx.arc(side * eyeX - radius * 0.026, eyeY - radius * 0.032, radius * 0.027, 0, TAU);
          ctx.fill();
        }
      }

      ctx.fillStyle = "#6B3C1C";
      ctx.beginPath();
      ctx.ellipse(0, radius * 0.25, radius * 0.1, radius * 0.07, 0, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = "rgba(90, 48, 20, .82)";
      ctx.lineWidth = Math.max(0.9, radius * 0.04);
      ctx.beginPath();
      ctx.moveTo(0, radius * 0.31);
      ctx.quadraticCurveTo(radius * 0.02, radius * 0.43, -radius * 0.12, radius * 0.45);
      ctx.moveTo(0, radius * 0.31);
      ctx.quadraticCurveTo(-radius * 0.02, radius * 0.43, radius * 0.12, radius * 0.45);
      ctx.stroke();

      ctx.fillStyle = "rgba(255, 126, 96, .22)";
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.ellipse(side * radius * 0.6, radius * 0.24, radius * 0.13, radius * 0.075, 0, 0, TAU);
        ctx.fill();
      }

      const gloss = ctx.createRadialGradient(
        -radius * 0.3,
        -radius * 0.55,
        1,
        -radius * 0.3,
        -radius * 0.55,
        radius * 0.8
      );
      gloss.addColorStop(0, "rgba(255,255,255,.42)");
      gloss.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = gloss;
      ctx.beginPath();
      ctx.ellipse(-radius * 0.18, -radius * 0.42, radius * 0.56, radius * 0.34, -0.3, 0, TAU);
      ctx.fill();
      ctx.restore();
    }

    function drawLuluBadge(ctx, charge, expression) {
      const radius = 31;
      const photoRadius = 27.4;
      const glow = ctx.createRadialGradient(0, 0, radius * 0.5, 0, 0, radius * 2.3);
      glow.addColorStop(0, withAlpha(palette.gold, 0.13 + charge * 0.22));
      glow.addColorStop(0.55, withAlpha(palette.gold, 0.05 + charge * 0.08));
      glow.addColorStop(1, withAlpha(palette.gold, 0));
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, 0, radius * 2.3, 0, TAU);
      ctx.fill();

      // 暖白立体描边外圈
      const ring = ctx.createLinearGradient(-radius, -radius, radius, radius);
      ring.addColorStop(0, "#FFFDF7");
      ring.addColorStop(0.32, "#FFF4DE");
      ring.addColorStop(0.68, "#E8C08A");
      ring.addColorStop(1, "#B9804F");
      ctx.fillStyle = ring;
      ctx.beginPath();
      ctx.arc(0, 0, radius, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = "rgba(120, 76, 40, .5)";
      ctx.lineWidth = 0.9;
      ctx.stroke();

      ctx.fillStyle = "#704323";
      ctx.beginPath();
      ctx.arc(0, 0, photoRadius + 2.4, 0, TAU);
      ctx.fill();

      if (!drawLuluPhoto(ctx, photoRadius)) {
        drawLuluFallbackPortrait(ctx, photoRadius, expression, charge);
      }

      // 玻璃高光
      ctx.save();
      ctx.strokeStyle = "rgba(255, 255, 255, .78)";
      ctx.lineWidth = 2.6;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.arc(0, 0, radius - 2.4, Math.PI * 1.06, Math.PI * 1.56);
      ctx.stroke();
      ctx.strokeStyle = "rgba(255, 245, 220, .3)";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(0, 0, radius - 1.2, Math.PI * 1.66, Math.PI * 1.96);
      ctx.stroke();
      ctx.fillStyle = "rgba(255,255,255,.65)";
      ctx.beginPath();
      ctx.ellipse(-radius * 0.55, -radius * 0.58, radius * 0.11, radius * 0.055, -0.7, 0, TAU);
      ctx.fill();
      ctx.restore();
    }

    function drawLuluPiece(ctx, charge, expression) {
      const baseR = 31;
      const baseH = 11.5;
      const badgeY = -55;
      const badgeR = 31;

      // 底座接触暗面
      ctx.fillStyle = "rgba(74, 42, 20, .26)";
      ctx.beginPath();
      ctx.ellipse(0, -0.5, baseR * 1.02, baseR * 0.34, 0, 0, TAU);
      ctx.fill();

      // 暖木 / 陶瓷小底座侧壁
      const wall = ctx.createLinearGradient(-baseR, 0, baseR, 0);
      wall.addColorStop(0, "#8A5E3B");
      wall.addColorStop(0.22, "#C89A67");
      wall.addColorStop(0.5, "#EBC79A");
      wall.addColorStop(0.78, "#C09363");
      wall.addColorStop(1, "#8A5E3B");
      ctx.fillStyle = wall;
      ctx.beginPath();
      ctx.moveTo(-baseR, -baseH);
      ctx.lineTo(-baseR, 0);
      ctx.ellipse(0, 0, baseR, baseR * 0.34, 0, Math.PI, 0, true);
      ctx.lineTo(baseR, -baseH);
      ctx.closePath();
      ctx.fill();

      // 底座顶面
      const top = ctx.createRadialGradient(-baseR * 0.32, -baseH - baseR * 0.14, 2, 0, -baseH, baseR);
      top.addColorStop(0, "#FFF8E9");
      top.addColorStop(0.52, "#F1D5AE");
      top.addColorStop(1, "#C99A68");
      ctx.fillStyle = top;
      ctx.beginPath();
      ctx.ellipse(0, -baseH, baseR, baseR * 0.34, 0, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = "rgba(126, 80, 45, .35)";
      ctx.lineWidth = 1;
      ctx.stroke();

      // 内凹与金环
      ctx.fillStyle = "rgba(148, 94, 52, .22)";
      ctx.beginPath();
      ctx.ellipse(0, -baseH, baseR * 0.66, baseR * 0.22, 0, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = "rgba(255, 250, 235, .55)";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.ellipse(0, -baseH, baseR * 0.78, baseR * 0.26, 0, Math.PI * 1.04, Math.PI * 1.66);
      ctx.stroke();
      ctx.strokeStyle = "rgba(244, 190, 85, .45)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.ellipse(0, -baseH * 0.48, baseR * 0.99, baseR * 0.33, 0, Math.PI * 1.02, Math.PI * 1.98);
      ctx.stroke();

      // 连接颈
      const stem = ctx.createLinearGradient(-7, -28, 7, -12);
      stem.addColorStop(0, "#FFF4DA");
      stem.addColorStop(0.55, "#E2BC8A");
      stem.addColorStop(1, "#A97748");
      ctx.fillStyle = stem;
      roundedRectPath(ctx, -6.6, -28, 13.2, 16, 5.5);
      ctx.fill();
      ctx.strokeStyle = "rgba(122, 78, 42, .28)";
      ctx.lineWidth = 0.8;
      ctx.stroke();

      // 徽章柔和投影
      ctx.fillStyle = "rgba(86, 48, 22, .14)";
      ctx.beginPath();
      ctx.ellipse(0, badgeY + badgeR + 1, badgeR * 0.74, 4.6, 0, 0, TAU);
      ctx.fill();

      ctx.save();
      ctx.translate(0, badgeY - charge * 1.2);
      drawLuluBadge(ctx, charge, expression);
      ctx.restore();

      // 顶部高光小橘子
      const orangeSink = charge * 2.6;
      ctx.save();
      ctx.translate(16.5, badgeY - badgeR + 3.5 + orangeSink);
      ctx.rotate(-0.12);
      ctx.fillStyle = "rgba(88, 48, 12, .18)";
      ctx.beginPath();
      ctx.ellipse(1.5, 6.2, 7.4, 2.4, 0, 0, TAU);
      ctx.fill();
      ctx.fillStyle = "#7A4A22";
      ctx.fillRect(-0.8, -8.2, 1.6, 4.2);
      ctx.fillStyle = "#5E9F43";
      ctx.beginPath();
      ctx.ellipse(4.3, -7.7, 4.4, 2, -0.6, 0, TAU);
      ctx.fill();
      const orange = ctx.createRadialGradient(-2.6, -2.8, 0.6, 0, 0, 7.6);
      orange.addColorStop(0, "#FFE9A0");
      orange.addColorStop(0.45, "#FFB23F");
      orange.addColorStop(1, "#DA6714");
      ctx.fillStyle = orange;
      ctx.beginPath();
      ctx.arc(0, 0, 7.1, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = "rgba(150, 64, 10, .5)";
      ctx.lineWidth = 0.8;
      ctx.stroke();
      ctx.fillStyle = "rgba(255, 251, 220, .78)";
      ctx.beginPath();
      ctx.ellipse(-2.3, -2.5, 2.3, 1.15, -0.6, 0, TAU);
      ctx.fill();
      ctx.fillStyle = "rgba(255,255,255,.45)";
      ctx.beginPath();
      ctx.arc(2.6, 2.3, 1.1, 0, TAU);
      ctx.fill();
      ctx.restore();

      // 情绪小装饰
      if (expression === "charge" && charge > 0.3) {
        ctx.save();
        ctx.globalAlpha = (charge - 0.3) * 0.9;
        ctx.fillStyle = "#FFF6D8";
        ctx.beginPath();
        ctx.ellipse(-badgeR - 4, badgeY - 4, 1.4, 2.6, -0.3, 0, TAU);
        ctx.fill();
        ctx.beginPath();
        ctx.ellipse(-badgeR - 1, badgeY + 3, 1.1, 2, -0.2, 0, TAU);
        ctx.fill();
        ctx.restore();
      } else if (expression === "happy") {
        ctx.save();
        ctx.globalAlpha = 0.8;
        drawStar(ctx, badgeR + 5, badgeY - badgeR + 10, 3.2, "#FFF2B5");
        drawStar(ctx, badgeR + 12, badgeY - badgeR + 18, 1.8, "#FFFFFF");
        ctx.restore();
      } else if (expression === "jump") {
        ctx.save();
        ctx.globalAlpha = 0.55;
        ctx.strokeStyle = "rgba(255, 249, 226, .8)";
        ctx.lineWidth = 1.4;
        ctx.lineCap = "round";
        for (let i = 0; i < 3; i += 1) {
          const y = -18 + i * 8;
          ctx.beginPath();
          ctx.moveTo(-baseR - 6 - i * 2, y);
          ctx.lineTo(-baseR - 15 - i * 3, y - 2);
          ctx.stroke();
        }
        ctx.restore();
      }
    }

    function drawCapybaraAt(ctx, x, y, options) {
      const scale = view.zoom;
      const squashX = options.squashX || 1;
      const squashY = options.squashY || 1;
      const charge = clamp(options.charge || 0, 0, 1);
      const expression = options.expression || "idle";
      const rotation = options.rotation || 0;

      ctx.save();
      ctx.translate(x, y);
      ctx.scale(scale * squashX, scale * squashY);
      if (rotation) {
        ctx.translate(0, -6);
        ctx.rotate(rotation);
        ctx.translate(0, 6);
      }
      drawLuluPiece(ctx, charge, expression);
      ctx.restore();
    }

    function drawRipples(ctx, behind) {
      ctx.save();
      for (const ripple of state.ripples) {
        const progress = 1 - ripple.life / ripple.maxLife;
        const alpha = (1 - progress) * 0.75;
        if ((behind && progress > 0.55) || (!behind && progress <= 0.55)) continue;
        ctx.globalAlpha = alpha;
        ctx.strokeStyle = ripple.color;
        ctx.lineWidth = ripple.lineWidth;
        ctx.beginPath();
        ctx.ellipse(ripple.x, ripple.y, ripple.radius, ripple.radius * ripple.squash, 0, 0, TAU);
        ctx.stroke();
      }
      ctx.restore();
    }

    function drawParticles(ctx) {
      ctx.save();
      for (const p of state.particles) {
        const alpha = clamp(p.life / p.maxLife, 0, 1);
        if (p.shape === "confetti") {
          ctx.save();
          ctx.globalAlpha = alpha;
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rot);
          ctx.fillStyle = p.color;
          ctx.fillRect(-p.size * 0.5, -p.size * 0.28, p.size, p.size * 0.56);
          ctx.restore();
        } else if (p.shape === "star") {
          ctx.globalAlpha = alpha;
          drawStar(ctx, p.x, p.y, p.size, p.color);
        } else if (p.shape === "glow") {
          ctx.globalAlpha = alpha * 0.7;
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size * 2.1, 0, TAU);
          ctx.fill();
          ctx.globalAlpha = alpha;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size * 0.7, 0, TAU);
          ctx.fill();
        } else {
          ctx.globalAlpha = alpha;
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size, 0, TAU);
          ctx.fill();
        }
      }
      ctx.restore();
    }

    function drawFloats(ctx) {
      ctx.save();
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      for (const float of state.floats) {
        const screen = worldToScreen(float.x, float.y);
        const alpha = clamp(float.life / float.maxLife, 0, 1);
        const rise = 1 - alpha;
        ctx.globalAlpha = alpha;
        ctx.font = `800 ${Math.round(float.size * clamp(view.zoom, 0.78, 1.05))}px "PingFang SC", "Microsoft YaHei", sans-serif`;
        ctx.lineWidth = 3.3;
        ctx.strokeStyle = withAlpha(palette.isNight ? "#2A2035" : "#FFF9EC", 0.9);
        ctx.strokeText(float.text, screen.x, screen.y - rise * 20);
        ctx.fillStyle = float.color;
        ctx.fillText(float.text, screen.x, screen.y - rise * 20);
      }
      ctx.restore();
    }

    function drawPowerMeter(ctx) {
      if (state.phase !== "charging" || !state.charge) return;
      const power = clamp(state.charge.power || 0, 0, 1);
      const width = Math.min(260, Math.max(160, view.width * 0.38));
      const height = 9;
      const x = (view.width - width) / 2;
      const y = view.height - 28;
      ctx.save();
      ctx.shadowColor = "rgba(30, 20, 12, .18)";
      ctx.shadowBlur = 10;
      roundedRectPath(ctx, x, y, width, height, height / 2);
      ctx.fillStyle = "rgba(24, 18, 14, .34)";
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = "rgba(255, 255, 255, .2)";
      ctx.lineWidth = 1;
      ctx.stroke();

      const gradient = ctx.createLinearGradient(x, y, x + width, y);
      gradient.addColorStop(0, palette.accent);
      gradient.addColorStop(0.62, palette.gold);
      gradient.addColorStop(1, "#FFF6CE");
      ctx.save();
      roundedRectPath(ctx, x, y, width, height, height / 2);
      ctx.clip();
      ctx.fillStyle = gradient;
      ctx.fillRect(x, y, Math.max(height, width * power), height);
      ctx.fillStyle = "rgba(255,255,255,.34)";
      ctx.fillRect(x + 3, y + 1.6, Math.max(0, width * power - 6), 1.5);
      ctx.restore();

      // 进度端点小光点
      const knobX = clamp(x + width * power, x + height / 2, x + width - height / 2);
      ctx.fillStyle = "rgba(255, 252, 235, .9)";
      ctx.beginPath();
      ctx.arc(knobX, y + height / 2, 2.4, 0, TAU);
      ctx.fill();

      ctx.font = '700 9.5px "PingFang SC", "Microsoft YaHei", sans-serif';
      ctx.fillStyle = palette.isNight ? "rgba(255, 252, 240, .92)" : "rgba(74, 46, 26, .9)";
      ctx.textAlign = "center";
      ctx.textBaseline = "bottom";
      ctx.shadowColor = palette.isNight ? "rgba(0,0,0,.36)" : "rgba(255,255,255,.6)";
      ctx.shadowBlur = 4;
      ctx.fillText(`蓄力 ${Math.round(power * 100)}%`, view.width / 2, y - 5);
      ctx.restore();
    }

    function drawVignette(ctx) {
      const w = view.width;
      const h = view.height;
      const radius = Math.max(w, h) * 0.72;
      const vignette = ctx.createRadialGradient(w * 0.5, h * 0.48, radius * 0.34, w * 0.5, h * 0.5, radius);
      vignette.addColorStop(0, "rgba(0,0,0,0)");
      vignette.addColorStop(0.74, "rgba(0,0,0,0.02)");
      vignette.addColorStop(1, palette.isNight ? "rgba(0,0,0,0.34)" : "rgba(48,25,13,0.16)");
      ctx.fillStyle = vignette;
      ctx.fillRect(0, 0, w, h);
    }

    function drawStar(ctx, x, y, size, color) {
      ctx.save();
      ctx.translate(x, y);
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(0, -size);
      ctx.quadraticCurveTo(size * 0.18, -size * 0.18, size, 0);
      ctx.quadraticCurveTo(size * 0.18, size * 0.18, 0, size);
      ctx.quadraticCurveTo(-size * 0.18, size * 0.18, -size, 0);
      ctx.quadraticCurveTo(-size * 0.18, -size * 0.18, 0, -size);
      ctx.fill();
      ctx.restore();
    }

    // ==================== 主循环 / 事件 / 生命周期 ====================

    function frame(timestamp) {
      view.rafId = null;
      if (state.destroyed || state.paused) return;
      if (!view.lastTs) view.lastTs = timestamp;
      let dt = (timestamp - view.lastTs) / 1000;
      view.lastTs = timestamp;
      if (!Number.isFinite(dt) || dt < 0) dt = 0;
      dt = clamp(dt, 0, 0.05);
      state.time += dt;
      update(dt);
      drawScene();
      if (!state.destroyed && !state.paused) view.rafId = global.requestAnimationFrame(frame);
    }

    function startLoop() {
      if (state.destroyed || state.paused) return;
      if (view.rafId != null) return;
      view.lastTs = 0;
      view.rafId = global.requestAnimationFrame(frame);
    }

    function stopLoop() {
      if (view.rafId != null) {
        try {
          global.cancelAnimationFrame(view.rafId);
        } catch {
          // 忽略。
        }
        view.rafId = null;
      }
      view.lastTs = 0;
    }

    function setPaused(value) {
      if (state.destroyed) return;
      if (value) {
        cancelCharge(true);
        state.paused = true;
        stopLoop();
      } else {
        if (state.paused) {
          state.paused = false;
          startLoop();
        }
      }
    }

    function pauseGame() {
      state.manualPaused = true;
      setPaused(true);
    }

    function resumeGame() {
      state.manualPaused = false;
      if (doc && doc.hidden) return;
      setPaused(false);
    }

    function isStageVisible() {
      if (state.destroyed || !shell || !shell.isConnected || !view.stage) return false;
      try {
        return view.stage.getClientRects().length > 0;
      } catch {
        return false;
      }
    }

    function isTypingTarget(target) {
      if (!target) return false;
      const tag = String(target.tagName || "").toLowerCase();
      if (tag === "input" || tag === "textarea" || tag === "select" || tag === "button" || tag === "a") return true;
      if (target.isContentEditable) return true;
      const role = typeof target.getAttribute === "function" ? target.getAttribute("role") : "";
      if (role === "button") return true;
      if (typeof target.closest === "function" && target.closest("button, a, input, textarea, select, [role='button'], [contenteditable='true']")) {
        return true;
      }
      return false;
    }

    function isSpaceEvent(event) {
      return event.code === "Space" || event.key === " " || event.key === "Spacebar";
    }

    function onKeyDown(event) {
      if (!isStageVisible() || state.paused) return;
      if (isTypingTarget(event.target)) return;
      if (!event.repeat && (isSpaceEvent(event) || event.key === "Enter")) audio.unlockFromGesture();
      if (state.phase === "gameover") {
        if (event.key === "Enter" || isSpaceEvent(event)) {
          event.preventDefault();
          restartGame();
          if (view.canvas) {
            try {
              view.canvas.focus({ preventScroll: true });
            } catch {
              // 忽略。
            }
          }
        }
        return;
      }
      if (!isSpaceEvent(event)) return;
      event.preventDefault();
      if (event.repeat) return;
      if (state.charge && state.charge.source === "keyboard") return;
      startCharge("keyboard", null);
    }

    function onKeyUp(event) {
      if (!isSpaceEvent(event)) return;
      if (!state.charge || state.charge.source !== "keyboard") return;
      event.preventDefault();
      releaseCharge("keyboard", null);
    }

    function onPointerDown(event) {
      if (state.destroyed || state.paused) return;
      if (event.pointerType === "mouse" && event.button !== 0) return;
      if (!view.ctx) return;
      if (state.phase === "gameover") return;
      if (state.charge) return;
      if (event.cancelable) event.preventDefault();
      if (view.canvas && typeof view.canvas.focus === "function") {
        try {
          view.canvas.focus({ preventScroll: true });
        } catch {
          // 忽略。
        }
      }
      const started = startCharge("pointer", event.pointerId);
      if (!started) return;
      try {
        if (view.canvas && typeof view.canvas.setPointerCapture === "function") {
          view.canvas.setPointerCapture(event.pointerId);
        }
      } catch {
        // 部分浏览器不支持 pointer capture。
      }
    }

    function onPointerUp(event) {
      if (!state.charge || state.charge.source !== "pointer") return;
      if (state.activePointerId != null && event.pointerId !== state.activePointerId) return;
      const pointerId = state.charge.pointerId;
      releaseCharge("pointer", pointerId);
      try {
        if (view.canvas && typeof view.canvas.releasePointerCapture === "function" && event.pointerId != null) {
          view.canvas.releasePointerCapture(event.pointerId);
        }
      } catch {
        // 忽略。
      }
    }

    function onPointerCancel(event) {
      if (!state.charge || state.charge.source !== "pointer") return;
      if (state.activePointerId != null && event.pointerId !== state.activePointerId) return;
      cancelCharge(true);
    }

    function onLostPointerCapture(event) {
      if (!state.charge || state.charge.source !== "pointer") return;
      if (event.pointerId !== state.charge.pointerId) return;
      cancelCharge(true);
    }

    function onContextMenu(event) {
      event.preventDefault();
    }

    function onWindowBlur() {
      if (state.charge) cancelCharge(true);
      state.activePointerId = null;
      if (view.rafId != null) stopLoop();
    }

    function onWindowFocus() {
      if (!state.paused && !doc.hidden) startLoop();
    }

    function onVisibilityChange() {
      if (doc.hidden) {
        if (!state.paused) {
          state.hiddenPaused = true;
          setPaused(true);
        }
      } else if (state.hiddenPaused && !state.manualPaused) {
        state.hiddenPaused = false;
        setPaused(false);
      }
    }

    function toggleMute() {
      state.muted = !state.muted;
      safeStorageSet(LOCAL_MUTE_KEY, state.muted ? "1" : "0");
      audio.setMuted(state.muted);
      syncSoundButton();
      announce(state.muted ? "音效已关闭。" : "音效已开启。");
    }

    function onSoundClick(event) {
      if (event && event.currentTarget && typeof event.currentTarget.blur === "function") {
        event.currentTarget.blur();
      }
      toggleMute();
    }

    function onRestartClick(event) {
      if (event && event.currentTarget && typeof event.currentTarget.blur === "function") {
        event.currentTarget.blur();
      }
      restartGame();
      if (view.canvas) {
        try {
          view.canvas.focus({ preventScroll: true });
        } catch {
          // 忽略。
        }
      }
    }

    function refreshTheme() {
      if (state.destroyed) return;
      palette = readThemePalette();
      applyPaletteVars();
      syncHud();
      drawScene();
    }

    function destroy() {
      if (state.destroyed) return;
      state.destroyed = true;
      stopLoop();
      cancelCharge(false);
      if (startTipTimer != null) {
        global.clearTimeout(startTipTimer);
        startTipTimer = null;
      }
      if (announceTimer != null) {
        global.clearTimeout(announceTimer);
        announceTimer = null;
      }
      if (view.resizeObserver) {
        try {
          view.resizeObserver.disconnect();
        } catch {
          // 忽略。
        }
        view.resizeObserver = null;
      }
      if (view.themeObserver) {
        try {
          view.themeObserver.disconnect();
        } catch {
          // 忽略。
        }
        view.themeObserver = null;
      }
      for (const cleanup of cleanups.splice(0)) cleanup();
      if (audio) {
        try {
          audio.destroy();
        } catch {
          // 忽略。
        }
        audio = null;
      }
      state.particles.length = 0;
      state.ripples.length = 0;
      state.floats.length = 0;
      state.ambient.length = 0;
      state.charge = null;
      state.jump = null;
      state.fall = null;
      state.current = null;
      state.next = null;
      state.previous = null;
      for (const key of Object.keys(els)) delete els[key];
      if (shell && shell.parentNode) {
        try {
          shell.parentNode.removeChild(shell);
        } catch {
          // 忽略。
        }
      }
      if (styleEl && styleEl.parentNode) {
        try {
          styleEl.parentNode.removeChild(styleEl);
        } catch {
          // 忽略。
        }
      }
      shell = null;
      styleEl = null;
      view.canvas = null;
      view.ctx = null;
      view.stage = null;
      view.luluImage = null;
      view.luluReady = false;
    }

    // ==================== 初始化 ====================

    audio = createJumpAudio(state.muted);
    audio.setMuted(state.muted);
    buildDom();
    preloadLulu();
    createAmbient();
    loadHostBest();
    syncHud();
    resizeCanvas();
    restartGame({ silent: true });

    for (const type of ["pointerdown", "pointerup", "click", "contextmenu"]) {
      listen(shell, type, audio.unlockFromGesture, true);
    }
    listen(view.canvas, "pointerdown", onPointerDown, { passive: false });
    listen(view.canvas, "contextmenu", onContextMenu, { passive: false });
    listen(global, "pointerup", onPointerUp, { passive: true });
    listen(global, "pointercancel", onPointerCancel, { passive: true });
    listen(view.canvas, "lostpointercapture", onLostPointerCapture, { passive: true });
    listen(global, "keydown", onKeyDown, { passive: false });
    listen(global, "keyup", onKeyUp, { passive: false });
    listen(global, "blur", onWindowBlur, { passive: true });
    listen(global, "focus", onWindowFocus, { passive: true });
    listen(global, "resize", resizeCanvas, { passive: true });
    listen(doc, "visibilitychange", onVisibilityChange, { passive: true });
    listen(els.sound, "click", onSoundClick);
    listen(els.restart, "click", onRestartClick);
    listen(els.replay, "click", onRestartClick);

    if (typeof global.ResizeObserver === "function" && view.stage) {
      view.resizeObserver = new global.ResizeObserver(() => {
        if (!state.destroyed) resizeCanvas();
      });
      try {
        view.resizeObserver.observe(view.stage);
      } catch {
        view.resizeObserver = null;
      }
    }

    if (typeof global.MutationObserver === "function") {
      view.themeObserver = new global.MutationObserver(() => refreshTheme());
      try {
        view.themeObserver.observe(doc.documentElement, {
          attributes: true,
          attributeFilter: ["data-theme", "style"],
        });
        if (doc.body) {
          view.themeObserver.observe(doc.body, {
            attributes: true,
            attributeFilter: ["data-theme", "style"],
          });
        }
      } catch {
        try {
          view.themeObserver.disconnect();
        } catch {
          // 忽略。
        }
        view.themeObserver = null;
      }
    }

    if (doc.hidden) {
      state.hiddenPaused = true;
      state.paused = true;
      stopLoop();
    } else {
      startLoop();
    }

    return {
      destroy,
      pause: pauseGame,
      resume: resumeGame,
      onThemeChange: refreshTheme,
    };
  }

  // ==================== 插件注册契约 ====================

  window.CapybaraGames = window.CapybaraGames || {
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

  window.CapybaraGames.register({
    id: "jump",
    name: "水豚跳一跳",
    subtitle: "无尽温泉版",
    icon: "♨️",
    tagline: "按住蓄力跳木盆，多形状底座 + 彩蛋加分 + 中心连击",
    controlsHint: "按住鼠标 / 空格 / 触屏蓄力，松手跳跃",
    mount(containerEl, hostApi) {
      return mountJumpGame(containerEl, hostApi);
    },
  });
})(typeof window !== "undefined" ? window : globalThis);
