/* ============================================================================
 * 🏯 水豚叠木楼 · 温泉客栈盖楼
 * 纯 HTML5 Canvas 叠楼小游戏，玩法致敬 iamkun/tower_game，日系温泉客栈 + 3D 噜噜陪伴。
 * 零外部依赖 / HiDPI / 60fps / Web Audio 合成音效 / 四套主题自适应。
 * 本文件只负责注册 window.CapybaraGames 插件，mount 后完全自包含并可销毁。
 * ========================================================================== */
"use strict";

(function initTowerGameScope(global) {
  const GAME_ID = "tower";
  const MUTE_KEY = "capybara_tower_muted";
  const BEST_KEY = "capybara_tower_best";

  const TAU = Math.PI * 2;
  const DESIGN_W = 480;
  const DESIGN_H = 690;
  const FLOOR_H = 64;
  const FLOOR_W = 210;
  const INITIAL_FLOOR_W = 224;
  const BASE_H = 80;
  const PERFECT_PX = 13;
  const MAX_HEARTS = 3;
  const GRAVITY = 1850;
  const CAMERA_ALTITUDE_SPAN = 1900;

  const FLOOR_VARIANTS = ["bath", "orange", "lulu", "wind", "bath", "lulu"];

  // 3D 可爱风噜噜：预加载两张官方立绘，圆章与楼层橱窗统一复用，避免运行中闪烁。
  const LULU_IMAGES = {
    balloon: "/static/img/lulu/lulu3d_07_balloon.jpg",
    laugh: "/static/img/lulu/lulu3d_03_laugh.jpg",
  };

  const luluAssets = {};
  (function preloadLuluAssets() {
    if (typeof global.Image !== "function") return;
    Object.keys(LULU_IMAGES).forEach((key) => {
      try {
        const image = new global.Image();
        image.decoding = "async";
        image.src = LULU_IMAGES[key];
        luluAssets[key] = image;
      } catch {
        luluAssets[key] = null;
      }
    });
  })();

  function isImageReady(image) {
    return Boolean(image && image.complete && image.naturalWidth > 0);
  }

  function drawCroppedImage(targetCtx, image, dx, dy, size, bias) {
    if (!targetCtx || !isImageReady(image)) return false;
    const iw = image.naturalWidth;
    const ih = image.naturalHeight;
    const side = Math.min(iw, ih);
    const offsetX = (iw - side) / 2;
    const offsetY = clamp((ih - side) * (bias == null ? 0.36 : bias), 0, Math.max(0, ih - side));
    targetCtx.drawImage(image, offsetX, offsetY, side, side, dx, dy, size, size);
    return true;
  }

  /* --------------------------------------------------------------------------
   * 工具函数
   * ------------------------------------------------------------------------ */
  function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function smoothstep(edge0, edge1, value) {
    const t = clamp((value - edge0) / Math.max(0.00001, edge1 - edge0), 0, 1);
    return t * t * (3 - 2 * t);
  }

  function easeOutCubic(t) {
    const p = clamp(t, 0, 1);
    return 1 - Math.pow(1 - p, 3);
  }

  function formatNumber(value) {
    const num = Math.max(0, Math.round(Number(value) || 0));
    try {
      return num.toLocaleString("zh-CN");
    } catch {
      return String(num);
    }
  }

  function parseColor(color) {
    const text = String(color || "").trim();
    if (!text) return [232, 122, 53];
    if (text.charAt(0) === "#") {
      let hex = text.slice(1);
      if (hex.length === 3) {
        hex = hex
          .split("")
          .map((ch) => ch + ch)
          .join("");
      }
      if (hex.length >= 6) {
        const r = parseInt(hex.slice(0, 2), 16);
        const g = parseInt(hex.slice(2, 4), 16);
        const b = parseInt(hex.slice(4, 6), 16);
        if ([r, g, b].every((n) => Number.isFinite(n))) return [r, g, b];
      }
      return [232, 122, 53];
    }
    const match = text.match(/rgba?\(\s*([\d.]+)\s*[, ]\s*([\d.]+)\s*[, ]\s*([\d.]+)/i);
    if (match) {
      return [Number(match[1]), Number(match[2]), Number(match[3])];
    }
    return [232, 122, 53];
  }

  function colorWithAlpha(color, alpha) {
    const rgb = parseColor(color);
    return `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${clamp(alpha, 0, 1)})`;
  }

  function mixColor(from, to, amount) {
    const a = parseColor(from);
    const b = parseColor(to);
    const t = clamp(amount, 0, 1);
    return `rgb(${Math.round(lerp(a[0], b[0], t))}, ${Math.round(lerp(a[1], b[1], t))}, ${Math.round(
      lerp(a[2], b[2], t)
    )})`;
  }

  function makeRng(seed) {
    let state = seed >>> 0;
    return function nextRandom() {
      state = (state * 1664525 + 1013904223) >>> 0;
      return state / 4294967296;
    };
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

  function drawSparklePath(ctx, x, y, size, rotation) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rotation || 0);
    ctx.beginPath();
    ctx.moveTo(0, -size);
    ctx.quadraticCurveTo(size * 0.18, -size * 0.18, size, 0);
    ctx.quadraticCurveTo(size * 0.18, size * 0.18, 0, size);
    ctx.quadraticCurveTo(-size * 0.18, size * 0.18, -size, 0);
    ctx.quadraticCurveTo(-size * 0.18, -size * 0.18, 0, -size);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawFivePetalFlower(ctx, x, y, size, petalColor, centerColor, alpha) {
    ctx.save();
    ctx.translate(x, y);
    ctx.globalAlpha = alpha;
    for (let i = 0; i < 5; i += 1) {
      ctx.save();
      ctx.rotate((TAU / 5) * i);
      ctx.beginPath();
      ctx.ellipse(0, -size * 0.62, size * 0.42, size * 0.66, 0, 0, TAU);
      ctx.fillStyle = petalColor;
      ctx.fill();
      ctx.restore();
    }
    ctx.beginPath();
    ctx.arc(0, 0, size * 0.3, 0, TAU);
    ctx.fillStyle = centerColor;
    ctx.fill();
    ctx.restore();
  }

  /* --------------------------------------------------------------------------
   * 四套主题对应的 Canvas 画材
   * ------------------------------------------------------------------------ */
  const ART = {
    onsen: {
      // 清爽晴空暖蓝 → 蜜桃橘晚霞 → 梦幻暮紫星夜
      sky: [
        { top: "#A9DBF4", mid: "#D9EFF8", low: "#FBE5C9" },
        { top: "#FFE6C8", mid: "#FFC5A4", low: "#F19A8B" },
        { top: "#B9A0D6", mid: "#E4A9C0", low: "#FFC49C" },
        { top: "#0B1430", mid: "#1E2A52", low: "#4A3A6B" },
      ],
      woodDark: "#6B4728",
      wood: "#B27A46",
      woodLight: "#EBC08D",
      woodEdge: "#4A2E19",
      paper: "#FFF6E0",
      paperShade: "#EFD4A8",
      panel: "#FFE9BE",
      windowGlow: "#FFD88E",
      roof: "#5A3A22",
      roofLight: "#93633A",
      roofEdge: "#382112",
      ink: "#4B2D18",
      muted: "#7F5C3D",
      stone: "#BFA98F",
      stoneDark: "#8A7460",
      stoneLight: "#E3D0B6",
      water: "#82D6CA",
      waterDeep: "#4AA4A1",
      waterLight: "#DDFBF1",
      leaf: "#6BA268",
      orange: "#F59A3D",
      lantern: "#F07C46",
      glow: "#FFCE7E",
      gold: "#FFD782",
      lulu: "#B98252",
      luluLight: "#E0B181",
      blush: "#E98F7C",
      towel: "#FFFBF0",
      shadow: "rgba(56,32,15,0.20)",
    },
    milk: {
      sky: [
        { top: "#CDE7F7", mid: "#EEF4ED", low: "#FCE6CB" },
        { top: "#FFF0D1", mid: "#FFD5B3", low: "#F1AC91" },
        { top: "#CDB1D8", mid: "#EFB9C5", low: "#FFD0A7" },
        { top: "#131A33", mid: "#293151", low: "#59486D" },
      ],
      woodDark: "#745136",
      wood: "#BC8655",
      woodLight: "#EFC796",
      woodEdge: "#52361F",
      paper: "#FFFAEA",
      paperShade: "#F6E3C2",
      panel: "#FFF1D3",
      windowGlow: "#FFE1A6",
      roof: "#65472D",
      roofLight: "#9E7449",
      roofEdge: "#422B18",
      ink: "#543620",
      muted: "#8A6748",
      stone: "#C8B296",
      stoneDark: "#988068",
      stoneLight: "#EBD9C0",
      water: "#99DCCE",
      waterDeep: "#5FB3AA",
      waterLight: "#EDFDF7",
      leaf: "#74A56C",
      orange: "#F6A345",
      lantern: "#F28B50",
      glow: "#FFDCA0",
      gold: "#FFE3A4",
      lulu: "#C28C5A",
      luluLight: "#E7BA87",
      blush: "#ED9E85",
      towel: "#FFFDF4",
      shadow: "rgba(70,44,23,0.18)",
    },
    sakura: {
      sky: [
        { top: "#BFE1F5", mid: "#F8E6EC", low: "#FCDDC6" },
        { top: "#FFE9EE", mid: "#FFC4D1", low: "#F3A7A5" },
        { top: "#C9AAD9", mid: "#EBAFC3", low: "#FFC8AA" },
        { top: "#12142E", mid: "#292148", low: "#594370" },
      ],
      woodDark: "#6B4448",
      wood: "#AE7770",
      woodLight: "#E4B097",
      woodEdge: "#4A2C32",
      paper: "#FFF4F0",
      paperShade: "#F3D7D2",
      panel: "#FFE6E4",
      windowGlow: "#FFD7AE",
      roof: "#5D3D47",
      roofLight: "#966472",
      roofEdge: "#3A242C",
      ink: "#54303A",
      muted: "#8B646C",
      stone: "#C0A5A5",
      stoneDark: "#90767C",
      stoneLight: "#E6D1D0",
      water: "#96D9D0",
      waterDeep: "#60B4B2",
      waterLight: "#EBFCF7",
      leaf: "#74A06F",
      orange: "#F49A48",
      lantern: "#EC7888",
      glow: "#FFD3B2",
      gold: "#FFE0A1",
      lulu: "#B98267",
      luluLight: "#E0B08D",
      blush: "#EB8F9D",
      towel: "#FFFAF5",
      shadow: "rgba(72,37,44,0.19)",
    },
    night: {
      sky: [
        { top: "#0A1228", mid: "#1C2750", low: "#4A3868" },
        { top: "#1B1738", mid: "#3D2A55", low: "#7A4757" },
        { top: "#2A1F46", mid: "#573458", low: "#8C4F5C" },
        { top: "#050817", mid: "#0E1730", low: "#2B2750" },
      ],
      woodDark: "#33243A",
      wood: "#63424B",
      woodLight: "#A0736C",
      woodEdge: "#231628",
      paper: "#C0955C",
      paperShade: "#805C3F",
      panel: "#D9A963",
      windowGlow: "#FFD184",
      roof: "#241A2B",
      roofLight: "#523A52",
      roofEdge: "#120D18",
      ink: "#261721",
      muted: "#BC977F",
      stone: "#6B5A6D",
      stoneDark: "#483B4D",
      stoneLight: "#917E8C",
      water: "#6BBCB9",
      waterDeep: "#37828B",
      waterLight: "#BDF4EA",
      leaf: "#6E9A7C",
      orange: "#EE984C",
      lantern: "#F37E4B",
      glow: "#FFCB74",
      gold: "#FFE1A0",
      lulu: "#8F644E",
      luluLight: "#BC8C68",
      blush: "#C97C72",
      towel: "#F5EADB",
      shadow: "rgba(0,0,0,0.34)",
    },
  };

  /* --------------------------------------------------------------------------
   * 模块自带样式（前缀隔离，仅 mount 期间插入，destroy 时整体移除）
   * ------------------------------------------------------------------------ */
  const STYLE_TEXT = `
  .capy-tower-game {
    --ctg-accent: var(--accent, #E87A35);
    --ctg-accent-deep: var(--accent-deep, #C95B1C);
    --ctg-border: var(--border, #E7C9A5);
    --ctg-border-strong: var(--border-strong, #D3A574);
    --ctg-text: var(--text, #462A19);
    --ctg-muted: var(--text-muted, #866045);
    --ctg-surface: var(--surface-strong, rgba(255, 252, 247, 0.96));
    --ctg-surface-soft: var(--surface-soft, rgba(255, 244, 226, 0.78));
    --ctg-soft: var(--accent-soft, #FFE6C8);
    position: relative;
    width: 100%;
    color: var(--ctg-text);
    font-family: inherit;
    -webkit-tap-highlight-color: transparent;
    -webkit-user-select: none;
    user-select: none;
  }
  .capy-tower-game *, .capy-tower-game *::before, .capy-tower-game *::after {
    box-sizing: border-box;
  }
  .capy-tower-game button { font: inherit; }
  .capy-tower-game .ctg-shell {
    position: relative;
    width: 100%;
    padding: 12px;
    border-radius: 26px;
    border: 1px solid var(--ctg-border);
    background-color: var(--ctg-surface);
    background-image:
      radial-gradient(120% 90% at 8% -12%, rgba(255, 184, 118, 0.18), transparent 56%),
      radial-gradient(90% 70% at 102% 4%, rgba(255, 215, 154, 0.14), transparent 58%),
      linear-gradient(180deg, rgba(255, 255, 255, 0.26), transparent 30%);
    box-shadow:
      0 20px 48px rgba(105, 62, 30, 0.14),
      inset 0 1px 0 rgba(255, 255, 255, 0.6);
    overflow: hidden;
  }
  .capy-tower-game.ctg-theme-night .ctg-shell {
    box-shadow: 0 22px 54px rgba(0, 0, 0, 0.44), inset 0 1px 0 rgba(255, 255, 255, 0.07);
    background-image:
      radial-gradient(120% 90% at 8% -12%, rgba(255, 156, 84, 0.11), transparent 56%),
      radial-gradient(90% 70% at 102% 4%, rgba(133, 96, 165, 0.16), transparent 58%),
      linear-gradient(180deg, rgba(255, 255, 255, 0.04), transparent 32%);
  }
  .capy-tower-game .ctg-hud {
    position: relative;
    display: flex;
    align-items: center;
    gap: 8px;
    flex-wrap: nowrap;
    margin: 1px 1px 10px;
    padding: 6px 8px 6px 9px;
    border-radius: 999px;
    border: 1px solid rgba(255, 255, 255, 0.62);
    background:
      linear-gradient(135deg, rgba(255, 255, 255, 0.62), rgba(255, 247, 234, 0.32) 58%, rgba(255, 255, 255, 0.44));
    box-shadow:
      0 10px 26px rgba(110, 70, 36, 0.13),
      inset 0 1px 0 rgba(255, 255, 255, 0.86),
      inset 0 -1px 0 rgba(121, 79, 44, 0.08);
    -webkit-backdrop-filter: blur(18px) saturate(1.35);
    backdrop-filter: blur(18px) saturate(1.35);
  }
  .capy-tower-game.ctg-theme-night .ctg-hud {
    border-color: rgba(255, 235, 214, 0.16);
    background: linear-gradient(135deg, rgba(63, 54, 84, 0.64), rgba(29, 25, 46, 0.42) 60%, rgba(50, 40, 68, 0.58));
    box-shadow:
      0 10px 28px rgba(0, 0, 0, 0.34),
      inset 0 1px 0 rgba(255, 255, 255, 0.12),
      inset 0 -1px 0 rgba(0, 0, 0, 0.24);
  }
  .capy-tower-game.ctg-theme-sakura .ctg-hud {
    border-color: rgba(255, 255, 255, 0.7);
    background: linear-gradient(135deg, rgba(255, 250, 251, 0.66), rgba(255, 226, 233, 0.4) 58%, rgba(255, 252, 247, 0.5));
  }
  .capy-tower-game.ctg-theme-milk .ctg-hud {
    border-color: rgba(255, 255, 255, 0.72);
    background: linear-gradient(135deg, rgba(255, 253, 246, 0.7), rgba(255, 239, 214, 0.46) 58%, rgba(255, 255, 255, 0.54));
  }
  .capy-tower-game .ctg-brand {
    display: flex;
    align-items: center;
    gap: 8px;
    min-width: 0;
    flex: 0 1 auto;
  }
  .capy-tower-game .ctg-brand-icon {
    display: grid;
    place-items: center;
    width: 36px;
    height: 36px;
    padding: 2px;
    border-radius: 50%;
    overflow: hidden;
    background: linear-gradient(160deg, #FFFDF7, #FFE9CF);
    border: 1px solid rgba(255, 255, 255, 0.88);
    box-shadow:
      0 4px 10px rgba(118, 73, 38, 0.18),
      inset 0 1px 0 rgba(255, 255, 255, 0.9);
    flex: 0 0 auto;
  }
  .capy-tower-game .ctg-brand-icon img {
    display: block;
    width: 100%;
    height: 100%;
    border-radius: 50%;
    object-fit: cover;
  }
  .capy-tower-game.ctg-theme-night .ctg-brand-icon {
    background: linear-gradient(160deg, rgba(255, 236, 214, 0.24), rgba(111, 81, 134, 0.32));
    border-color: rgba(255, 236, 214, 0.36);
    box-shadow: 0 4px 12px rgba(0, 0, 0, 0.3), inset 0 1px 0 rgba(255, 255, 255, 0.14);
  }
  .capy-tower-game .ctg-brand-text {
    display: flex;
    flex-direction: column;
    min-width: 0;
    line-height: 1.15;
  }
  .capy-tower-game .ctg-brand-text strong {
    font-size: 14.5px;
    font-weight: 800;
    letter-spacing: 0.02em;
    white-space: nowrap;
  }
  .capy-tower-game .ctg-brand-text small {
    margin-top: 2px;
    font-size: 9.5px;
    color: var(--ctg-muted);
    white-space: nowrap;
    opacity: 0.9;
  }
  .capy-tower-game .ctg-stats {
    display: flex;
    align-items: center;
    justify-content: flex-end;
    gap: 1px;
    flex: 1 1 auto;
    min-width: 0;
    flex-wrap: nowrap;
  }
  .capy-tower-game .ctg-chip {
    display: inline-flex;
    align-items: baseline;
    gap: 4px;
    min-height: 28px;
    padding: 4px 7px;
    border: 0;
    border-radius: 999px;
    background: transparent;
    color: var(--ctg-text);
    white-space: nowrap;
  }
  .capy-tower-game .ctg-chip-label {
    font-size: 9.5px;
    font-weight: 700;
    color: var(--ctg-muted);
    letter-spacing: 0.08em;
    opacity: 0.82;
  }
  .capy-tower-game .ctg-chip b {
    font-size: 13.5px;
    line-height: 1;
    font-weight: 800;
    font-variant-numeric: tabular-nums;
    letter-spacing: -0.01em;
  }
  .capy-tower-game .ctg-score-chip {
    background: rgba(255, 255, 255, 0.36);
    box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.6);
  }
  .capy-tower-game.ctg-theme-night .ctg-score-chip {
    background: rgba(255, 255, 255, 0.07);
    box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.1);
  }
  .capy-tower-game .ctg-score-chip b {
    color: var(--ctg-accent-deep);
    font-size: 17.5px;
    font-weight: 900;
  }
  .capy-tower-game.ctg-theme-night .ctg-score-chip b { color: var(--ctg-accent); }
  .capy-tower-game .ctg-hearts {
    display: inline-flex;
    align-items: center;
    gap: 1px;
    font-size: 12.5px;
    line-height: 1;
    letter-spacing: 0;
  }
  .capy-tower-game .ctg-heart {
    display: inline-block;
    transition: opacity 0.22s ease, filter 0.22s ease, transform 0.22s ease;
  }
  .capy-tower-game .ctg-heart.is-lost {
    opacity: 0.24;
    filter: grayscale(1);
    transform: scale(0.78);
  }
  .capy-tower-game .ctg-combo {
    padding: 5px 10px;
    border: 1px solid rgba(255, 255, 255, 0.34);
    background: linear-gradient(135deg, var(--ctg-accent), var(--ctg-accent-deep));
    color: #FFF8EC;
    box-shadow:
      0 4px 14px rgba(203, 106, 44, 0.26),
      inset 0 1px 0 rgba(255, 255, 255, 0.28);
  }
  .capy-tower-game .ctg-combo .ctg-chip-label { color: rgba(255, 248, 236, 0.82); opacity: 1; }
  .capy-tower-game .ctg-combo b { color: #FFF8EC; }
  .capy-tower-game .ctg-combo.is-pop { animation: ctgComboPop 0.34s cubic-bezier(0.2, 0.9, 0.3, 1.18); }
  .capy-tower-game .ctg-combo[hidden] { display: none !important; }
  .capy-tower-game .ctg-actions {
    display: inline-flex;
    align-items: center;
    gap: 2px;
    padding-left: 2px;
    flex: 0 0 auto;
  }
  .capy-tower-game .ctg-icon-btn {
    display: grid;
    place-items: center;
    width: 30px;
    height: 30px;
    padding: 0;
    border-radius: 50%;
    border: 1px solid transparent;
    background: rgba(255, 255, 255, 0.36);
    color: var(--ctg-text);
    font-size: 14px;
    line-height: 1;
    cursor: pointer;
    box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.66);
    transition: transform 0.16s ease, border-color 0.16s ease, background 0.16s ease;
  }
  .capy-tower-game.ctg-theme-night .ctg-icon-btn {
    background: rgba(255, 255, 255, 0.08);
    box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.1);
  }
  .capy-tower-game .ctg-icon-btn:hover {
    transform: translateY(-1px);
    border-color: rgba(255, 255, 255, 0.9);
    background: rgba(255, 255, 255, 0.72);
  }
  .capy-tower-game.ctg-theme-night .ctg-icon-btn:hover {
    border-color: rgba(255, 235, 214, 0.34);
    background: rgba(255, 255, 255, 0.16);
  }
  .capy-tower-game .ctg-icon-btn:active { transform: translateY(0) scale(0.94); }
  .capy-tower-game .ctg-icon-btn:focus-visible,
  .capy-tower-game .ctg-again:focus-visible,
  .capy-tower-game .ctg-canvas:focus-visible {
    outline: 2px solid var(--ctg-accent);
    outline-offset: 2px;
  }
  .capy-tower-game .ctg-stage {
    position: relative;
    width: 100%;
    height: clamp(440px, 66vh, 760px);
    min-height: 380px;
    border-radius: 18px;
    overflow: hidden;
    background: linear-gradient(180deg, #BEE3F5 0%, #E4F1F6 52%, #FBE4C8 100%);
    box-shadow: inset 0 0 0 1px rgba(74, 42, 23, 0.1), inset 0 18px 40px rgba(77, 42, 19, 0.08);
    isolation: isolate;
  }
  .capy-tower-game .ctg-canvas {
    display: block;
    width: 100%;
    height: 100%;
    cursor: pointer;
    touch-action: none;
    outline: none;
  }
  .capy-tower-game .ctg-stage::after {
    content: "";
    position: absolute;
    inset: 0;
    z-index: 2;
    pointer-events: none;
    background:
      linear-gradient(90deg, rgba(44, 24, 13, 0.10), transparent 7%, transparent 93%, rgba(44, 24, 13, 0.10)),
      linear-gradient(180deg, rgba(44, 24, 13, 0.08), transparent 18%, transparent 82%, rgba(44, 24, 13, 0.12));
    border-radius: inherit;
  }
  .capy-tower-game .ctg-lulu {
    position: absolute;
    left: clamp(10px, 3.4%, 20px);
    bottom: clamp(32px, 6%, 54px);
    z-index: 3;
    width: clamp(60px, 16vw, 84px);
    height: clamp(60px, 16vw, 84px);
    pointer-events: none;
  }
  .capy-tower-game .ctg-lulu-float {
    position: absolute;
    inset: 0;
    animation: ctgLuluFloat 5.8s ease-in-out infinite;
    will-change: transform;
  }
  .capy-tower-game .ctg-lulu-aura {
    position: absolute;
    inset: -24%;
    border-radius: 50%;
    background: radial-gradient(circle at 50% 52%, rgba(255, 216, 146, 0.36), rgba(255, 188, 120, 0.12) 46%, transparent 70%);
    animation: ctgLuluAura 4.6s ease-in-out infinite;
    pointer-events: none;
  }
  .capy-tower-game .ctg-lulu-frame {
    position: absolute;
    inset: 0;
    padding: 3px;
    border-radius: 50%;
    background: linear-gradient(150deg, #FFFDF8 0%, #FFF3E0 42%, #F3D5AE 100%);
    box-shadow:
      0 2px 3px rgba(84, 48, 22, 0.24),
      0 10px 20px rgba(69, 39, 19, 0.24),
      0 0 0 1px rgba(255, 255, 255, 0.78),
      inset 0 1px 1px rgba(255, 255, 255, 0.95),
      0 0 24px rgba(255, 205, 128, 0.34);
  }
  .capy-tower-game .ctg-lulu-frame::after {
    content: "";
    position: absolute;
    inset: 2px;
    border-radius: 50%;
    border: 1px solid rgba(255, 255, 255, 0.72);
    box-shadow: inset 0 0 8px rgba(255, 255, 255, 0.26);
    pointer-events: none;
  }
  .capy-tower-game .ctg-lulu-img {
    position: absolute;
    inset: 4px;
    width: calc(100% - 8px);
    height: calc(100% - 8px);
    border-radius: 50%;
    object-fit: cover;
    object-position: 50% 36%;
    display: block;
    background: #F7E4C8;
    transition: opacity 0.42s ease, transform 0.55s cubic-bezier(0.22, 0.9, 0.3, 1.2);
  }
  .capy-tower-game .ctg-lulu-alt {
    opacity: 0;
    transform: scale(1.08) rotate(-2deg);
  }
  .capy-tower-game .ctg-lulu.is-cheer .ctg-lulu-main {
    opacity: 0.1;
    transform: scale(0.96);
  }
  .capy-tower-game .ctg-lulu.is-cheer .ctg-lulu-alt {
    opacity: 1;
    transform: scale(1) rotate(0deg);
  }
  .capy-tower-game .ctg-lulu.is-cheer .ctg-lulu-float {
    animation: ctgLuluCheer 0.62s cubic-bezier(0.2, 0.9, 0.3, 1.25) 2;
  }
  .capy-tower-game .ctg-lulu-tag {
    position: absolute;
    left: 50%;
    bottom: -7px;
    transform: translateX(-50%);
    padding: 2px 7px;
    border-radius: 999px;
    background: linear-gradient(180deg, #FFFDF7, #FFEACF);
    border: 1px solid rgba(255, 255, 255, 0.92);
    color: #8A5A32;
    font-size: 9px;
    font-weight: 800;
    line-height: 1.3;
    letter-spacing: 0.08em;
    white-space: nowrap;
    box-shadow: 0 3px 8px rgba(94, 55, 25, 0.18);
  }
  .capy-tower-game .ctg-lulu-bubble {
    position: absolute;
    left: -2%;
    bottom: calc(100% + 11px);
    width: max-content;
    max-width: 168px;
    padding: 6px 10px;
    border-radius: 12px 14px 14px 5px;
    border: 1px solid rgba(255, 255, 255, 0.95);
    background: rgba(255, 252, 245, 0.96);
    color: #7A4A28;
    font-size: 10.5px;
    font-weight: 800;
    line-height: 1.35;
    white-space: nowrap;
    box-shadow: 0 8px 18px rgba(80, 46, 22, 0.18);
    opacity: 0;
    transform: translateY(6px) scale(0.86);
    transform-origin: left bottom;
    transition: opacity 0.26s ease, transform 0.34s cubic-bezier(0.2, 0.9, 0.3, 1.25);
  }
  .capy-tower-game .ctg-lulu.is-cheer .ctg-lulu-bubble {
    opacity: 1;
    transform: translateY(0) scale(1);
  }
  .capy-tower-game .ctg-lulu-star {
    position: absolute;
    color: #FFD86E;
    font-size: 13px;
    line-height: 1;
    opacity: 0;
    text-shadow: 0 0 9px rgba(255, 214, 110, 0.9);
  }
  .capy-tower-game .ctg-lulu-star.s1 { left: -12%; top: 10%; }
  .capy-tower-game .ctg-lulu-star.s2 { right: -12%; top: 24%; font-size: 10px; }
  .capy-tower-game .ctg-lulu-star.s3 { right: 2%; bottom: 16%; font-size: 11px; }
  .capy-tower-game .ctg-lulu.is-cheer .ctg-lulu-star {
    animation: ctgLuluStar 0.95s ease-out both;
  }
  .capy-tower-game .ctg-lulu.is-cheer .ctg-lulu-star.s2 { animation-delay: 0.08s; }
  .capy-tower-game .ctg-lulu.is-cheer .ctg-lulu-star.s3 { animation-delay: 0.16s; }
  .capy-tower-game.ctg-theme-night .ctg-lulu-tag {
    background: linear-gradient(180deg, #554868, #3A304B);
    border-color: rgba(255, 235, 214, 0.28);
    color: #FFD9A1;
    box-shadow: 0 3px 10px rgba(0, 0, 0, 0.34);
  }
  .capy-tower-game.ctg-theme-night .ctg-lulu-bubble {
    background: rgba(52, 44, 66, 0.96);
    border-color: rgba(255, 235, 214, 0.28);
    color: #FFE4BC;
    box-shadow: 0 8px 20px rgba(0, 0, 0, 0.36);
  }
  .capy-tower-game .ctg-toast {
    position: absolute;
    left: 50%;
    bottom: 16px;
    z-index: 4;
    max-width: min(88%, 430px);
    padding: 8px 14px;
    border-radius: 999px;
    border: 1px solid rgba(255, 255, 255, 0.82);
    background: rgba(255, 251, 242, 0.9);
    color: #5A3A22;
    font-size: 12px;
    font-weight: 800;
    line-height: 1.3;
    text-align: center;
    box-shadow: 0 10px 24px rgba(80, 46, 22, 0.18), inset 0 1px 0 rgba(255, 255, 255, 0.8);
    -webkit-backdrop-filter: blur(10px) saturate(1.2);
    backdrop-filter: blur(10px) saturate(1.2);
    opacity: 0;
    transform: translate(-50%, 8px);
    transition: opacity 0.2s ease, transform 0.2s ease;
    pointer-events: none;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .capy-tower-game.ctg-theme-night .ctg-toast {
    border-color: rgba(255, 235, 214, 0.22);
    background: rgba(45, 37, 60, 0.9);
    color: #FFE7C6;
    box-shadow: 0 10px 26px rgba(0, 0, 0, 0.36), inset 0 1px 0 rgba(255, 255, 255, 0.1);
  }
  .capy-tower-game .ctg-toast.is-show {
    opacity: 1;
    transform: translate(-50%, 0);
  }
  .capy-tower-game .ctg-settle {
    position: absolute;
    inset: 0;
    z-index: 8;
    display: grid;
    place-items: center;
    padding: 18px;
    background: rgba(35, 20, 12, 0.48);
    -webkit-backdrop-filter: blur(6px) saturate(0.92);
    backdrop-filter: blur(6px) saturate(0.92);
  }
  .capy-tower-game .ctg-settle[hidden] { display: none !important; }
  .capy-tower-game .ctg-panel {
    width: min(370px, 100%);
    max-height: 100%;
    overflow-y: auto;
    padding: 24px 22px 20px;
    border-radius: 22px;
    border: 1px solid var(--ctg-border);
    background: var(--ctg-surface);
    color: var(--ctg-text);
    box-shadow: 0 24px 60px rgba(29, 15, 8, 0.3), inset 0 1px 0 rgba(255, 255, 255, 0.5);
    text-align: center;
    animation: ctgPanelIn 0.34s cubic-bezier(0.2, 0.9, 0.3, 1.08) both;
  }
  .capy-tower-game.ctg-theme-night .ctg-panel {
    box-shadow: 0 24px 64px rgba(0, 0, 0, 0.55), inset 0 1px 0 rgba(255, 255, 255, 0.08);
  }
  .capy-tower-game .ctg-panel-eyebrow {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 5px;
    padding: 5px 11px;
    border-radius: 999px;
    background: var(--ctg-soft);
    color: var(--ctg-accent-deep);
    font-size: 11px;
    font-weight: 800;
    letter-spacing: 0.06em;
  }
  .capy-tower-game.ctg-theme-night .ctg-panel-eyebrow { color: var(--ctg-accent); }
  .capy-tower-game .ctg-panel-title {
    margin: 12px 0 0;
    font-size: 19px;
    font-weight: 900;
    letter-spacing: 0.02em;
  }
  .capy-tower-game .ctg-record {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    margin-top: 9px;
    padding: 4px 10px;
    border-radius: 999px;
    border: 1px solid rgba(230, 158, 44, 0.45);
    background: rgba(255, 214, 122, 0.24);
    color: #A96608;
    font-size: 11px;
    font-weight: 800;
    animation: ctgRecordGlow 1.7s ease-in-out infinite;
  }
  .capy-tower-game .ctg-record[hidden] { display: none !important; }
  .capy-tower-game.ctg-theme-night .ctg-record { color: #FFD184; }
  .capy-tower-game .ctg-result-score {
    display: flex;
    align-items: baseline;
    justify-content: center;
    gap: 5px;
    margin: 12px 0 14px;
    color: var(--ctg-accent-deep);
  }
  .capy-tower-game.ctg-theme-night .ctg-result-score { color: var(--ctg-accent); }
  .capy-tower-game .ctg-result-score b {
    font-size: clamp(40px, 8vw, 54px);
    line-height: 1;
    font-weight: 900;
    letter-spacing: -0.04em;
    font-variant-numeric: tabular-nums;
    text-shadow: 0 2px 0 rgba(255, 255, 255, 0.24);
  }
  .capy-tower-game .ctg-result-score span {
    font-size: 13px;
    font-weight: 800;
    color: var(--ctg-muted);
  }
  .capy-tower-game .ctg-result-grid {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 8px;
    margin: 0 0 16px;
  }
  .capy-tower-game .ctg-result-grid > div {
    min-width: 0;
    padding: 10px 6px;
    border-radius: 13px;
    border: 1px solid var(--ctg-border);
    background: var(--ctg-surface-soft);
  }
  .capy-tower-game .ctg-result-grid span {
    display: block;
    font-size: 10px;
    color: var(--ctg-muted);
    font-weight: 700;
    margin-bottom: 4px;
  }
  .capy-tower-game .ctg-result-grid b {
    display: block;
    font-size: 16px;
    font-weight: 900;
    font-variant-numeric: tabular-nums;
    color: var(--ctg-text);
  }
  .capy-tower-game .ctg-again {
    width: 100%;
    min-height: 44px;
    padding: 11px 18px;
    border: none;
    border-radius: 14px;
    background: linear-gradient(135deg, var(--ctg-accent), var(--ctg-accent-deep));
    color: #FFF9EF;
    font-size: 14px;
    font-weight: 900;
    letter-spacing: 0.03em;
    cursor: pointer;
    box-shadow: 0 10px 22px rgba(198, 97, 38, 0.28), inset 0 1px 0 rgba(255, 255, 255, 0.28);
    transition: transform 0.16s ease, box-shadow 0.16s ease;
  }
  .capy-tower-game .ctg-again:hover {
    transform: translateY(-1px);
    box-shadow: 0 13px 26px rgba(198, 97, 38, 0.34), inset 0 1px 0 rgba(255, 255, 255, 0.3);
  }
  .capy-tower-game .ctg-again:active { transform: translateY(0) scale(0.985); }
  .capy-tower-game .ctg-panel-tip {
    margin: 11px 0 0;
    font-size: 10.5px;
    line-height: 1.5;
    color: var(--ctg-muted);
  }
  .capy-tower-game .ctg-hint {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    flex-wrap: wrap;
    padding: 9px 4px 1px;
    color: var(--ctg-muted);
    font-size: 11.5px;
    line-height: 1.4;
    text-align: center;
  }
  .capy-tower-game .ctg-hint kbd {
    display: inline-block;
    min-width: 41px;
    padding: 2px 6px;
    border-radius: 6px;
    border: 1px solid var(--ctg-border-strong);
    background: var(--ctg-surface-soft);
    color: var(--ctg-text);
    font-family: inherit;
    font-size: 10px;
    font-weight: 800;
    box-shadow: 0 1px 0 var(--ctg-border);
  }
  .capy-tower-game .ctg-hint em {
    font-style: normal;
    color: var(--ctg-accent-deep);
    font-weight: 800;
  }
  .capy-tower-game.ctg-theme-night .ctg-hint em { color: var(--ctg-accent); }
  @keyframes ctgPanelIn {
    from { opacity: 0; transform: translateY(14px) scale(0.965); }
    to { opacity: 1; transform: translateY(0) scale(1); }
  }
  @keyframes ctgRecordGlow {
    0%, 100% { box-shadow: 0 0 0 rgba(255, 202, 96, 0); }
    50% { box-shadow: 0 0 16px rgba(255, 202, 96, 0.38); }
  }
  @keyframes ctgComboPop {
    0% { transform: scale(0.86); }
    62% { transform: scale(1.07); }
    100% { transform: scale(1); }
  }
  @keyframes ctgLuluFloat {
    0%, 100% { transform: translateY(0) rotate(-1deg); }
    50% { transform: translateY(-5px) rotate(1.2deg); }
  }
  @keyframes ctgLuluAura {
    0%, 100% { opacity: 0.62; transform: scale(0.96); }
    50% { opacity: 1; transform: scale(1.04); }
  }
  @keyframes ctgLuluCheer {
    0% { transform: translateY(0) scale(1); }
    40% { transform: translateY(-6px) scale(1.08); }
    72% { transform: translateY(1px) scale(0.98); }
    100% { transform: translateY(0) scale(1); }
  }
  @keyframes ctgLuluStar {
    0% { opacity: 0; transform: translateY(6px) scale(0.4) rotate(0deg); }
    30% { opacity: 1; }
    100% { opacity: 0; transform: translateY(-20px) scale(1.15) rotate(40deg); }
  }
  @media (max-width: 680px) {
    .capy-tower-game .ctg-shell { padding: 9px; border-radius: 20px; }
    .capy-tower-game .ctg-hud {
      flex-wrap: wrap;
      gap: 6px;
      padding: 7px 9px;
      border-radius: 19px;
    }
    .capy-tower-game .ctg-brand { min-width: 0; flex: 1 1 auto; }
    .capy-tower-game .ctg-brand-icon { width: 32px; height: 32px; }
    .capy-tower-game .ctg-brand-text strong { font-size: 13.5px; }
    .capy-tower-game .ctg-brand-text small { font-size: 9px; }
    .capy-tower-game .ctg-stats {
      order: 3;
      flex: 1 1 100%;
      justify-content: space-between;
      gap: 2px;
    }
    .capy-tower-game .ctg-chip { min-height: 26px; padding: 3px 7px; gap: 3px; }
    .capy-tower-game .ctg-chip-label { font-size: 9px; }
    .capy-tower-game .ctg-chip b { font-size: 12.5px; }
    .capy-tower-game .ctg-score-chip b { font-size: 15.5px; }
    .capy-tower-game .ctg-actions { margin-left: auto; }
    .capy-tower-game .ctg-icon-btn { width: 29px; height: 29px; font-size: 13px; }
    .capy-tower-game .ctg-stage { height: clamp(400px, 68vh, 680px); border-radius: 15px; }
    .capy-tower-game .ctg-lulu { width: 58px; height: 58px; left: 10px; bottom: 42px; }
    .capy-tower-game .ctg-lulu-tag { font-size: 8px; padding: 1px 6px; }
    .capy-tower-game .ctg-lulu-bubble { font-size: 10px; padding: 5px 8px; max-width: 160px; }
    .capy-tower-game .ctg-hint { font-size: 10.5px; padding-top: 7px; }
    .capy-tower-game .ctg-panel { padding: 20px 16px 17px; border-radius: 18px; }
    .capy-tower-game .ctg-panel-title { font-size: 17px; }
    .capy-tower-game .ctg-result-grid { gap: 6px; }
    .capy-tower-game .ctg-toast { font-size: 11px; bottom: 12px; }
  }
  @media (max-width: 380px) {
    .capy-tower-game .ctg-chip-label { display: none; }
    .capy-tower-game .ctg-chip { padding: 4px 7px; }
    .capy-tower-game .ctg-hearts { font-size: 12px; }
    .capy-tower-game .ctg-brand-text small { display: none; }
    .capy-tower-game .ctg-lulu { width: 52px; height: 52px; }
  }
  @media (prefers-reduced-motion: reduce) {
    .capy-tower-game .ctg-panel,
    .capy-tower-game .ctg-record,
    .capy-tower-game .ctg-lulu-float,
    .capy-tower-game .ctg-lulu-aura,
    .capy-tower-game .ctg-lulu.is-cheer .ctg-lulu-float,
    .capy-tower-game .ctg-lulu.is-cheer .ctg-lulu-star { animation: none; }
    .capy-tower-game .ctg-toast,
    .capy-tower-game .ctg-icon-btn,
    .capy-tower-game .ctg-again,
    .capy-tower-game .ctg-heart,
    .capy-tower-game .ctg-lulu-img,
    .capy-tower-game .ctg-lulu-bubble { transition-duration: 0.01ms; }
  }
  `;

  const SHELL_HTML = `
  <div class="ctg-shell">
    <div class="ctg-hud">
      <div class="ctg-brand">
        <span class="ctg-brand-icon" aria-hidden="true">
          <img src="${LULU_IMAGES.balloon}" alt="" draggable="false" decoding="async">
        </span>
        <span class="ctg-brand-text">
          <strong>水豚叠木楼</strong>
          <small>温泉客栈 · 噜噜陪你盖楼</small>
        </span>
      </div>
      <div class="ctg-stats">
        <div class="ctg-chip ctg-score-chip" title="本局得分">
          <span class="ctg-chip-label">分</span><b class="ctg-score">0</b>
        </div>
        <div class="ctg-chip" title="当前楼层">
          <span class="ctg-chip-label">层</span><b class="ctg-floors">1F</b>
        </div>
        <div class="ctg-chip" title="剩余爱心">
          <span class="ctg-hearts" aria-label="剩余 3 颗爱心">
            <span class="ctg-heart">❤️</span><span class="ctg-heart">❤️</span><span class="ctg-heart">❤️</span>
          </span>
        </div>
        <div class="ctg-chip ctg-combo" title="连续完美对齐" hidden>
          <span class="ctg-chip-label">完美</span><b class="ctg-combo-value">×2</b>
        </div>
      </div>
      <div class="ctg-actions">
        <button class="ctg-icon-btn ctg-mute" type="button" aria-label="关闭音效" aria-pressed="false" title="关闭音效">🔊</button>
        <button class="ctg-icon-btn ctg-restart" type="button" aria-label="重新开始" title="重新开始">↻</button>
      </div>
    </div>
    <div class="ctg-stage">
      <canvas class="ctg-canvas" tabindex="0" role="img"
        aria-label="水豚叠木楼游戏画布。点击画布或按空格键松钩，把温泉客栈楼层叠到塔顶。"></canvas>
      <div class="ctg-lulu" aria-hidden="true">
        <div class="ctg-lulu-aura"></div>
        <div class="ctg-lulu-float">
          <div class="ctg-lulu-frame">
            <img class="ctg-lulu-img ctg-lulu-main" src="${LULU_IMAGES.balloon}" alt="" draggable="false" decoding="async">
            <img class="ctg-lulu-img ctg-lulu-alt" src="${LULU_IMAGES.laugh}" alt="" draggable="false" decoding="async">
          </div>
          <b class="ctg-lulu-tag">噜噜加油</b>
          <span class="ctg-lulu-star s1">✦</span>
          <span class="ctg-lulu-star s2">✦</span>
          <span class="ctg-lulu-star s3">✦</span>
          <span class="ctg-lulu-bubble">完美对齐！噜噜为你欢呼～</span>
        </div>
      </div>
      <div class="ctg-toast" role="status" aria-live="polite"></div>
      <div class="ctg-settle" role="dialog" aria-modal="true" aria-label="本局结算" hidden>
        <div class="ctg-panel">
          <div class="ctg-panel-eyebrow">♨️ 本局客栈封顶</div>
          <h2 class="ctg-panel-title">水豚温泉客栈 · 结算</h2>
          <div class="ctg-record" hidden>🏅 新的最高分！</div>
          <div class="ctg-result-score"><b class="ctg-final-score">0</b><span>分</span></div>
          <div class="ctg-result-grid">
            <div><span>最高楼层</span><b class="ctg-final-floors">1F</b></div>
            <div><span>完美连击</span><b class="ctg-final-perfect">0</b></div>
            <div><span>历史最高</span><b class="ctg-final-best">0</b></div>
          </div>
          <button class="ctg-again" type="button">再来一局 · 盖得更高</button>
          <p class="ctg-panel-tip">轻点画布 / 空格松钩，完美对齐会触发金光连击、清脆音阶与噜噜欢呼</p>
        </div>
      </div>
    </div>
    <div class="ctg-hint">
      <span>点击画布</span><span>或</span><kbd>空格</kbd><span>松钩落楼</span>
      <span>·</span><em>完美对齐 · 金光连击 + 噜噜欢呼</em>
    </div>
    <style>${STYLE_TEXT}</style>
  </div>
  `;

  /* --------------------------------------------------------------------------
   * 单实例游戏工厂：所有状态、Canvas、监听器与音频均封装在闭包中
   * ------------------------------------------------------------------------ */
  function createTowerGame(containerEl, hostApi) {
    const noopApi = {
      destroy() {},
      pause() {},
      resume() {},
      onThemeChange() {
        return null;
      },
    };
    if (
      !containerEl ||
      typeof containerEl.appendChild !== "function" ||
      typeof document === "undefined" ||
      !document.createElement
    ) {
      return noopApi;
    }

    const host = hostApi && typeof hostApi === "object" ? hostApi : {};
    const root = document.createElement("div");
    root.className = "capy-tower-game";
    root.setAttribute("data-ctg-theme", "onsen");
    root.innerHTML = SHELL_HTML;

    const stage = root.querySelector(".ctg-stage");
    const canvas = root.querySelector(".ctg-canvas");
    const ctx = canvas && typeof canvas.getContext === "function" ? canvas.getContext("2d") : null;
    if (!stage || !canvas || !ctx) return noopApi;

    const ui = {
      stage,
      canvas,
      ctx,
      score: root.querySelector(".ctg-score"),
      floors: root.querySelector(".ctg-floors"),
      hearts: root.querySelector(".ctg-hearts"),
      heartIcons: Array.from(root.querySelectorAll(".ctg-heart")),
      combo: root.querySelector(".ctg-combo"),
      comboValue: root.querySelector(".ctg-combo-value"),
      best: root.querySelector(".ctg-best"),
      lulu: root.querySelector(".ctg-lulu"),
      luluBubble: root.querySelector(".ctg-lulu-bubble"),
      mute: root.querySelector(".ctg-mute"),
      restart: root.querySelector(".ctg-restart"),
      toast: root.querySelector(".ctg-toast"),
      settle: root.querySelector(".ctg-settle"),
      finalScore: root.querySelector(".ctg-final-score"),
      finalFloors: root.querySelector(".ctg-final-floors"),
      finalPerfect: root.querySelector(".ctg-final-perfect"),
      finalBest: root.querySelector(".ctg-final-best"),
      record: root.querySelector(".ctg-record"),
      again: root.querySelector(".ctg-again"),
    };

    const state = {
      phase: "ready",
      paused: false,
      destroyed: false,
      score: 0,
      hearts: MAX_HEARTS,
      best: 0,
      startingBest: 0,
      perfectStreak: 0,
      maxPerfect: 0,
      widthBonus: 0,
      maxFloor: 1,
      swingPhase: 0.72,
      phaseTimer: 0,
      gameOverPending: false,
      reported: false,
      overlayOpen: false,
      time: 0,
      lastFrame: 0,
      rafId: 0,
      reducedMotion: false,
      muted: false,
      toastTimer: 0,
      reportedAt: 0,
    };

    const view = {
      w: DESIGN_W,
      h: DESIGN_H,
      dpr: 1,
      scale: 1,
      groundY: DESIGN_H - 48,
    };

    const camera = {
      x: DESIGN_W / 2,
      y: 0,
      shake: 0,
    };

    const sway = {
      angle: 0,
      velocity: 0,
    };

    let floors = [];
    let held = null;
    let missFloor = null;
    let effects = [];
    let theme = {
      name: "onsen",
      accent: "#E87A35",
      accentDeep: "#C95B1C",
      text: "#462A19",
      surface: "rgba(255,252,247,0.96)",
    };
    let art = ART.onsen;
    let audio = null;
    let resizeObserver = null;
    let themeObserver = null;
    let motionQuery = null;
    let motionHandler = null;
    let luluCheerTimer = 0;
    const listeners = [];
    const timeouts = new Set();
    const ambient = createAmbient();

    /* ------------------------------------------------------------------------
     * 存储 / Host API 安全适配
     * ---------------------------------------------------------------------- */
    function readStorage(key, fallback) {
      try {
        const value = global.localStorage.getItem(key);
        return value == null ? fallback : value;
      } catch {
        return fallback;
      }
    }

    function writeStorage(key, value) {
      try {
        global.localStorage.setItem(key, String(value));
      } catch {
        // 隐私模式 / 离线环境静默降级
      }
    }

    state.muted = readStorage(MUTE_KEY, "0") === "1";
    state.best = Math.max(0, Math.floor(Number(readStorage(BEST_KEY, "0")) || 0));

    function absorbBestScore(value) {
      if (state.destroyed) return;
      const score = Math.floor(Number(value));
      if (!Number.isFinite(score) || score <= state.best) return;
      state.best = Math.max(0, score);
      writeStorage(BEST_KEY, state.best);
      if (state.phase !== "gameover") state.startingBest = Math.max(state.startingBest, state.best);
      syncHud();
    }

    function refreshBestFromHost() {
      if (!host || typeof host.getBestScore !== "function") return;
      try {
        const result = host.getBestScore(GAME_ID);
        if (result && typeof result.then === "function") {
          result.then(absorbBestScore).catch(() => {});
        } else {
          absorbBestScore(result);
        }
      } catch {
        // 历史分读取失败不影响游戏
      }
    }

    function notifyHost(message) {
      if (!host || typeof host.showToast !== "function") return;
      try {
        const result = host.showToast(message);
        if (result && typeof result.catch === "function") result.catch(() => {});
      } catch {
        // 宿主提示失败静默降级
      }
    }

    function reportFinalScore() {
      if (state.reported) return;
      state.reported = true;
      state.reportedAt = Date.now();
      if (!host || typeof host.reportScore !== "function") return;
      try {
        const result = host.reportScore(GAME_ID, state.score, {
          floors: state.maxFloor,
          max_perfect: state.maxPerfect,
        });
        if (result && typeof result.then === "function") {
          result.then(() => refreshBestFromHost()).catch(() => {});
        }
      } catch {
        // 上报失败静默降级，不打断结算
      }
    }

    /* ------------------------------------------------------------------------
     * 主题读取：兼容 html / body 上的 data-theme 与 CSS 变量
     * ---------------------------------------------------------------------- */
    function normalizeThemeName(rawName) {
      const value = String(rawName || "").toLowerCase();
      if (value.indexOf("night") >= 0 || value.indexOf("dark") >= 0) return "night";
      if (value.indexOf("sakura") >= 0 || value.indexOf("pink") >= 0 || value.indexOf("rose") >= 0) return "sakura";
      if (value.indexOf("milk") >= 0 || value.indexOf("coffee") >= 0 || value.indexOf("cream") >= 0) return "milk";
      return "onsen";
    }

    function readThemeTokens() {
      const html = document.documentElement;
      const body = document.body;
      const htmlTheme = html && html.dataset ? html.dataset.theme : "";
      const bodyTheme = body && body.dataset ? body.dataset.theme : "";
      const rawName = bodyTheme || htmlTheme || "onsen";
      // 同时读取 html 与 body 的 computed style：兼容把主题挂在 documentElement
      // 或 body（本项目当前做法）的两种宿主实现，并优先采用实际挂主题的元素。
      const computedStyles = [];
      try {
        if (html) computedStyles.push(global.getComputedStyle(html));
      } catch {
        // 忽略
      }
      try {
        if (body) computedStyles.push(global.getComputedStyle(body));
      } catch {
        // 忽略
      }
      if (bodyTheme) computedStyles.reverse();
      const pick = (name, fallback) => {
        for (let i = 0; i < computedStyles.length; i += 1) {
          const value = computedStyles[i].getPropertyValue(name);
          if (value && value.trim()) return value.trim();
        }
        return fallback;
      };
      return {
        name: normalizeThemeName(rawName),
        accent: pick("--accent", "#E87A35"),
        accentDeep: pick("--accent-deep", "#C95B1C"),
        text: pick("--text", "#462A19"),
        surface: pick("--surface-strong", "rgba(255,252,247,0.96)"),
      };
    }

    function applyThemeAndRedraw() {
      if (state.destroyed) return;
      theme = readThemeTokens();
      art = ART[theme.name] || ART.onsen;
      root.setAttribute("data-ctg-theme", theme.name);
      root.classList.remove("ctg-theme-onsen", "ctg-theme-milk", "ctg-theme-sakura", "ctg-theme-night");
      root.classList.add(`ctg-theme-${theme.name}`);
      if (!state.rafId) {
        try {
          draw(global.performance && global.performance.now ? global.performance.now() / 1000 : 0);
        } catch {
          // 主题切换时的绘制失败不阻塞宿主
        }
      }
    }

    /* ------------------------------------------------------------------------
     * Web Audio 合成音效
     * ---------------------------------------------------------------------- */
    function createAudioKit(initiallyMuted) {
      let audioCtx = null;
      let masterGain = null;
      let noiseBuffer = null;
      let muted = Boolean(initiallyMuted);
      let destroyed = false;
      const activeSources = new Set();

      function isSfxEnabled() {
        return !muted && global.CapybaraArcadeAudio?.isSfxEnabled?.() !== false;
      }

      function syncGain() {
        if (masterGain) masterGain.gain.value = isSfxEnabled() ? 0.88 : 0;
        if (!isSfxEnabled()) stopAll();
      }

      const unsubscribeSfx = global.CapybaraArcadeAudio?.subscribe?.(syncGain);

      function ensureContext() {
        if (destroyed) return null;
        const AudioCtor = global.AudioContext || global.webkitAudioContext;
        if (!AudioCtor) return null;
        try {
          if (!audioCtx || audioCtx.state === "closed") {
            audioCtx = new AudioCtor();
            masterGain = audioCtx.createGain();
            syncGain();
            const compressor = audioCtx.createDynamicsCompressor();
            compressor.threshold.value = -10;
            compressor.knee.value = 12;
            compressor.ratio.value = 12;
            compressor.attack.value = 0.003;
            compressor.release.value = 0.09;
            masterGain.connect(compressor);
            const peakGuard = audioCtx.createWaveShaper();
            peakGuard.curve = Float32Array.from({ length: 257 }, (_, i) =>
              0.72 * Math.tanh((i / 128 - 1) / 0.72)
            );
            compressor.connect(peakGuard);
            peakGuard.connect(audioCtx.destination);
          }
          if (audioCtx.state === "suspended" || audioCtx.state === "interrupted") {
            const resumeResult = audioCtx.resume();
            if (resumeResult && typeof resumeResult.catch === "function") resumeResult.catch(() => {});
          }
          return audioCtx;
        } catch {
          return null;
        }
      }

      function trackSource(source) {
        activeSources.add(source);
        source.onended = () => {
          activeSources.delete(source);
          try {
            source.disconnect();
          } catch {
            // 已断开
          }
        };
      }

      function tone(options) {
        if (!isSfxEnabled()) return;
        const ac = ensureContext();
        if (!ac || !masterGain) return;
        try {
          const now = ac.currentTime + (options.delay || 0);
          const duration = Math.max(0.03, options.duration || 0.12);
          const osc = ac.createOscillator();
          const gain = ac.createGain();
          osc.type = options.type || "sine";
          osc.frequency.setValueAtTime(Math.max(20, options.frequency || 440), now);
          if (options.slideTo) {
            osc.frequency.exponentialRampToValueAtTime(Math.max(20, options.slideTo), now + duration);
          }
          const peak = options.gain == null ? 0.28 : Math.min(0.42, options.gain * 2.5);
          const attack = Math.max(0.004, options.attack || 0.012);
          gain.gain.setValueAtTime(0.0001, now);
          gain.gain.exponentialRampToValueAtTime(peak, now + Math.min(attack, duration * 0.45));
          gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
          osc.connect(gain);
          gain.connect(masterGain);
          trackSource(osc);
          osc.start(now);
          osc.stop(now + duration + 0.04);
          osc.addEventListener(
            "ended",
            () => {
              try {
                gain.disconnect();
              } catch {
                // 已断开
              }
            },
            { once: true }
          );
        } catch {
          // 单个音符失败不扩散
        }
      }

      function getNoiseBuffer(ac) {
        if (noiseBuffer) return noiseBuffer;
        try {
          const frames = Math.floor(ac.sampleRate * 0.6);
          noiseBuffer = ac.createBuffer(1, frames, ac.sampleRate);
          const data = noiseBuffer.getChannelData(0);
          for (let i = 0; i < frames; i += 1) {
            data[i] = (Math.random() * 2 - 1) * (1 - i / frames);
          }
        } catch {
          noiseBuffer = null;
        }
        return noiseBuffer;
      }

      function noise(options) {
        if (!isSfxEnabled()) return;
        const ac = ensureContext();
        if (!ac || !masterGain) return;
        try {
          const buffer = getNoiseBuffer(ac);
          if (!buffer) return;
          const now = ac.currentTime + (options.delay || 0);
          const duration = Math.max(0.03, options.duration || 0.1);
          const source = ac.createBufferSource();
          const filter = ac.createBiquadFilter();
          const gain = ac.createGain();
          source.buffer = buffer;
          filter.type = options.filterType || "lowpass";
          filter.frequency.setValueAtTime(Math.max(60, options.frequency || 700), now);
          filter.frequency.exponentialRampToValueAtTime(Math.max(60, options.endFrequency || 260), now + duration);
          gain.gain.setValueAtTime(0.0001, now);
          const peak = options.gain == null ? 0.28 : Math.min(0.38, options.gain * 2.5);
          gain.gain.exponentialRampToValueAtTime(peak, now + 0.012);
          gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
          source.connect(filter);
          filter.connect(gain);
          gain.connect(masterGain);
          trackSource(source);
          source.start(now);
          source.stop(now + duration + 0.02);
          source.addEventListener(
            "ended",
            () => {
              try {
                filter.disconnect();
                gain.disconnect();
              } catch {
                // 已断开
              }
            },
            { once: true }
          );
        } catch {
          // 噪声失败静默
        }
      }

      function stopAll() {
        activeSources.forEach((source) => {
          try {
            source.stop();
          } catch {
            // 可能已停止
          }
          try {
            source.disconnect();
          } catch {
            // 已断开
          }
        });
        activeSources.clear();
      }

      const perfectScale = [523.25, 659.25, 783.99, 1046.5, 1318.51, 1567.98];

      return {
        unlockFromGesture() {
          global.CapybaraArcadeAudio?.unlock?.();
          ensureContext();
        },
        setMuted(value) {
          muted = Boolean(value);
          syncGain();
        },
        isMuted() {
          return muted;
        },
        click() {
          tone({ frequency: 760, slideTo: 920, duration: 0.055, type: "triangle", gain: 0.025 });
        },
        release() {
          if (!ensureContext()) return;
          tone({ frequency: 460, slideTo: 280, duration: 0.085, type: "triangle", gain: 0.045 });
          noise({ duration: 0.045, gain: 0.012, frequency: 1400, endFrequency: 700, filterType: "highpass" });
        },
        land() {
          if (!ensureContext()) return;
          tone({ frequency: 150, slideTo: 78, duration: 0.16, type: "sine", gain: 0.12 });
          tone({ frequency: 228, slideTo: 178, duration: 0.075, type: "triangle", gain: 0.035, delay: 0.004 });
          noise({ duration: 0.09, gain: 0.055, frequency: 540, endFrequency: 180 });
        },
        perfect(streak) {
          if (!ensureContext()) return;
          const count = Math.min(6, 3 + Math.min(3, Math.max(0, streak - 1)));
          for (let i = 0; i < count; i += 1) {
            tone({
              frequency: perfectScale[i],
              duration: 0.17,
              type: "triangle",
              gain: 0.062,
              delay: i * 0.056,
            });
            tone({
              frequency: perfectScale[i] * 1.5,
              duration: 0.1,
              type: "sine",
              gain: 0.026,
              delay: i * 0.056,
            });
            tone({
              frequency: perfectScale[i] * 2,
              duration: 0.085,
              type: "sine",
              gain: 0.014,
              delay: i * 0.056 + 0.008,
            });
          }
          tone({
            frequency: 2093,
            duration: 0.34,
            type: "sine",
            gain: 0.022,
            delay: 0.17,
            slideTo: 3135.96,
          });
        },
        reinforce() {
          if (!ensureContext()) return;
          [392, 523.25, 659.25, 783.99].forEach((frequency, index) => {
            tone({
              frequency,
              duration: 0.3,
              type: "triangle",
              gain: 0.045,
              delay: 0.08 + index * 0.065,
            });
          });
        },
        miss() {
          if (!ensureContext()) return;
          tone({ frequency: 260, slideTo: 48, duration: 0.62, type: "sawtooth", gain: 0.07 });
          tone({ frequency: 390, slideTo: 120, duration: 0.34, type: "triangle", gain: 0.032, delay: 0.03 });
          noise({ duration: 0.24, gain: 0.045, frequency: 900, endFrequency: 120 });
        },
        cheer() {
          if (!ensureContext()) return;
          const notes = [523.25, 659.25, 783.99, 1046.5, 1318.51];
          notes.forEach((frequency, index) => {
            tone({
              frequency,
              duration: index === notes.length - 1 ? 0.55 : 0.26,
              type: "triangle",
              gain: 0.065,
              delay: index * 0.11,
            });
          });
          tone({ frequency: 1046.5, duration: 0.7, type: "sine", gain: 0.03, delay: 0.56 });
        },
        destroy() {
          if (destroyed) return;
          destroyed = true;
          unsubscribeSfx?.();
          stopAll();
          if (audioCtx) {
            try {
              const closeResult = audioCtx.close();
              if (closeResult && typeof closeResult.catch === "function") closeResult.catch(() => {});
            } catch {
              // 已关闭
            }
          }
          try {
            if (masterGain) masterGain.disconnect();
          } catch {
            // 已断开
          }
          audioCtx = null;
          masterGain = null;
          noiseBuffer = null;
        },
      };
    }

    /* ------------------------------------------------------------------------
     * 小工具 / DOM 生命周期辅助
     * ---------------------------------------------------------------------- */
    function listen(target, type, handler, options) {
      if (!target || typeof target.addEventListener !== "function") return;
      target.addEventListener(type, handler, options);
      listeners.push({ target, type, handler, options });
    }

    function later(callback, delay) {
      const id = global.setTimeout(() => {
        timeouts.delete(id);
        if (!state.destroyed) callback();
      }, delay);
      timeouts.add(id);
      return id;
    }

    function clearLater() {
      timeouts.forEach((id) => global.clearTimeout(id));
      timeouts.clear();
    }

    function showToastMessage(message, duration) {
      if (!ui.toast) return;
      if (state.toastTimer) {
        global.clearTimeout(state.toastTimer);
        state.toastTimer = 0;
      }
      ui.toast.textContent = message;
      ui.toast.classList.add("is-show");
      state.toastTimer = global.setTimeout(() => {
        state.toastTimer = 0;
        if (ui.toast) ui.toast.classList.remove("is-show");
      }, duration || 1750);
    }

    function topFloor() {
      return floors.length ? floors[floors.length - 1] : null;
    }

    function builtFloorCount() {
      return Math.max(0, floors.length - 1);
    }

    function currentSwingSpeed() {
      const count = builtFloorCount();
      return 1.23 + Math.min(1.13, count * 0.048);
    }

    function currentSwingAmplitude() {
      const count = builtFloorCount();
      return 170 - Math.min(43, count * 1.45);
    }

    function heldTargetScreenY() {
      return clamp(view.h * 0.3, 122, 260);
    }

    /* ------------------------------------------------------------------------
     * HUD 与可访问性
     * ---------------------------------------------------------------------- */
    function syncHud(animateCombo) {
      if (!ui.score) return;
      ui.score.textContent = formatNumber(state.score);
      ui.floors.textContent = `${Math.max(1, builtFloorCount())}F`;
      if (ui.best) ui.best.textContent = formatNumber(state.best);
      ui.heartIcons.forEach((icon, index) => {
        icon.classList.toggle("is-lost", index >= state.hearts);
      });
      if (ui.hearts) {
        ui.hearts.setAttribute("aria-label", `剩余 ${Math.max(0, state.hearts)} 颗爱心`);
      }
      const comboVisible = state.perfectStreak >= 2;
      ui.combo.hidden = !comboVisible;
      ui.comboValue.textContent = `×${state.perfectStreak}`;
      if (animateCombo && comboVisible) {
        ui.combo.classList.remove("is-pop");
        void ui.combo.offsetWidth;
        ui.combo.classList.add("is-pop");
      }
      if (ui.mute) {
        ui.mute.textContent = state.muted ? "🔇" : "🔊";
        ui.mute.setAttribute("aria-pressed", state.muted ? "true" : "false");
        ui.mute.setAttribute("aria-label", state.muted ? "开启音效" : "关闭音效");
        ui.mute.title = state.muted ? "开启音效" : "关闭音效";
      }
    }

    function cheerLulu(milestone) {
      if (!ui.lulu) return;
      if (ui.luluBubble) {
        if (milestone) {
          ui.luluBubble.textContent = "汤池加固！噜噜开心到转圈～";
        } else if (state.perfectStreak >= 5) {
          ui.luluBubble.textContent = `完美 ×${state.perfectStreak}！噜噜为你摇旗～`;
        } else {
          ui.luluBubble.textContent = "完美对齐！噜噜为你欢呼～";
        }
      }
      ui.lulu.classList.remove("is-cheer");
      void ui.lulu.offsetWidth;
      ui.lulu.classList.add("is-cheer");
      if (luluCheerTimer) global.clearTimeout(luluCheerTimer);
      luluCheerTimer = global.setTimeout(() => {
        luluCheerTimer = 0;
        if (!state.destroyed && ui.lulu) ui.lulu.classList.remove("is-cheer");
      }, 1750);
    }

    function isGameVisible() {
      if (state.destroyed || !root.isConnected) return false;
      const rect = root.getBoundingClientRect();
      return rect.width > 2 && rect.height > 2;
    }

    function isTypingTarget(target) {
      if (!target) return false;
      const tag = target.tagName ? target.tagName.toLowerCase() : "";
      if (tag === "input" || tag === "textarea" || tag === "select") return true;
      if (target.isContentEditable) return true;
      if (typeof target.closest === "function") {
        return Boolean(target.closest("input, textarea, select, button, a, [contenteditable='true'], [role='button']"));
      }
      return false;
    }

    /* ------------------------------------------------------------------------
     * 游戏状态
     * ---------------------------------------------------------------------- */
    function makeBaseFloor() {
      return {
        kind: "base",
        level: 0,
        x: DESIGN_W / 2,
        width: 282,
        height: BASE_H,
        bottomY: 0,
        variant: "base",
        reinforced: false,
        landT: 1,
      };
    }

    function makeInitialFloor() {
      return {
        kind: "floor",
        level: 1,
        x: DESIGN_W / 2,
        width: INITIAL_FLOOR_W,
        height: FLOOR_H,
        bottomY: BASE_H,
        variant: "bath",
        reinforced: false,
        landT: 1,
      };
    }

    function variantForLevel(level) {
      return FLOOR_VARIANTS[(Math.max(1, level) - 1) % FLOOR_VARIANTS.length];
    }

    function spawnHeldFloor() {
      const level = floors.length;
      const width = clamp(FLOOR_W + state.widthBonus, FLOOR_W, 254);
      const top = topFloor();
      held = {
        kind: "floor",
        level,
        x: top ? top.x : DESIGN_W / 2,
        width,
        height: FLOOR_H,
        bottomY: 0,
        variant: variantForLevel(level),
        reinforced: false,
        angle: 0,
        vy: 0,
        landT: 0,
      };
      state.phase = "ready";
      state.phaseTimer = 0;
      updateHeldReadyPose();
    }

    function updateSwing(dt) {
      const beforeX = held ? held.x : 0;
      state.swingPhase += dt * currentSwingSpeed();
      if (state.swingPhase > TAU * 1000) state.swingPhase %= TAU;
      if (state.phase === "ready" && held) {
        updateHeldReadyPose();
        // 吊绳轻微滞后，让木楼像被真实吊钩牵引
        const delta = held.x - beforeX;
        held.angle = clamp(held.angle - delta * 0.012, -0.12, 0.12);
      }
    }

    function updateHeldReadyPose() {
      if (!held) return;
      const top = topFloor();
      if (!top) return;
      const wobble = 1 + Math.sin(state.swingPhase * 0.37) * 0.025;
      held.x = top.x + Math.sin(state.swingPhase) * currentSwingAmplitude() * wobble;
      held.bottomY = camera.y + (view.groundY - heldTargetScreenY()) / Math.max(0.2, view.scale);
      if (state.phase === "ready") {
        held.angle = clamp(-Math.sin(state.swingPhase) * 0.075, -0.12, 0.12);
      }
    }

    function resetGame(options) {
      if (state.destroyed) return;
      const opts = options || {};
      clearTimeout(state.toastTimer);
      state.toastTimer = 0;
      if (ui.toast) ui.toast.classList.remove("is-show");
      closeSettlePanel();
      floors = [makeBaseFloor(), makeInitialFloor()];
      held = null;
      missFloor = null;
      effects = [];
      if (luluCheerTimer) {
        global.clearTimeout(luluCheerTimer);
        luluCheerTimer = 0;
      }
      if (ui.lulu) ui.lulu.classList.remove("is-cheer");
      state.phase = "ready";
      state.score = 0;
      state.hearts = MAX_HEARTS;
      state.perfectStreak = 0;
      state.maxPerfect = 0;
      state.widthBonus = 0;
      state.maxFloor = 1;
      state.phaseTimer = 0;
      state.gameOverPending = false;
      state.reported = false;
      state.reportedAt = 0;
      state.overlayOpen = false;
      state.startingBest = state.best;
      state.swingPhase = 0.35;
      state.time = 0;
      camera.x = DESIGN_W / 2;
      camera.y = 0;
      camera.shake = 0;
      sway.angle = 0;
      sway.velocity = 0;
      if (ui.settle) ui.settle.hidden = true;
      spawnHeldFloor();
      syncHud();
      if (!opts.silent && !state.paused) {
        showToastMessage("点击画布 / 空格松钩，让第一层稳稳落在客栈顶上", 2400);
      }
      if (!state.paused) startLoop();
    }

    function dropHeld() {
      if (state.destroyed || state.paused || state.overlayOpen) return;
      if (state.phase !== "ready" || !held) return;
      audio.release();
      state.phase = "falling";
      held.vy = 38;
      state.phaseTimer = 0;
      camera.shake = Math.max(camera.shake, 0.8);
    }

    function updateFalling(dt) {
      if (!held) return;
      const top = topFloor();
      if (!top) return;
      held.bottomY -= held.vy * dt;
      held.vy += GRAVITY * dt;
      held.angle += (0 - held.angle) * Math.min(1, dt * 4.2);
      const landingY = top.bottomY + top.height;
      if (held.bottomY <= landingY + 0.5) {
        held.bottomY = landingY;
        resolveLanding(top);
      }
    }

    function resolveLanding(top) {
      if (!held) return;
      const offset = held.x - top.x;
      const absOffset = Math.abs(offset);
      const supportLimit = top.width / 2 - 3;
      if (absOffset > supportLimit) {
        triggerMiss(offset);
        return;
      }

      const perfect = absOffset <= PERFECT_PX;
      const landingY = top.bottomY + top.height;
      const nextStreak = perfect ? state.perfectStreak + 1 : 0;
      const milestone = perfect && nextStreak % 3 === 0;
      const placed = {
        kind: "floor",
        level: held.level,
        x: perfect ? top.x : held.x,
        width: held.width,
        height: held.height,
        bottomY: landingY,
        variant: held.variant,
        reinforced: milestone,
        angle: 0,
        landT: 0,
        offset,
      };

      if (milestone) {
        placed.width = Math.min(262, placed.width + 6);
        state.widthBonus = Math.min(38, state.widthBonus + 5);
      }

      floors.push(placed);
      const levelBase = 100 + placed.level * 12;
      let gained = perfect ? levelBase * 2 : levelBase;
      if (milestone) gained += 160;
      state.perfectStreak = nextStreak;
      state.maxPerfect = Math.max(state.maxPerfect, nextStreak);
      state.score += gained;
      state.maxFloor = Math.max(state.maxFloor, builtFloorCount());
      if (state.score > state.best) {
        state.best = state.score;
        writeStorage(BEST_KEY, state.best);
      }

      const seamY = landingY;
      addLandingEffects(placed, perfect, milestone, gained);
      if (perfect) {
        audio.perfect(nextStreak);
        cheerLulu(milestone);
        if (milestone) {
          audio.reinforce();
          showToastMessage(`完美 ×${nextStreak} · 汤池加固成功，下一层更宽 +160 分`, 2200);
        }
      } else {
        audio.land();
      }

      const risky = !perfect && absOffset > top.width * 0.36;
      sway.velocity += clamp(offset / FLOOR_W, -1, 1) * (perfect ? 0.004 : risky ? 0.018 : 0.01);
      camera.shake = Math.max(camera.shake, perfect ? 1.2 : risky ? 3.8 : 2.2);

      state.held = null;
      held = null;
      state.phase = "settling";
      state.phaseTimer = milestone ? 0.48 : 0.32;
      syncHud(perfect);
    }

    function triggerMiss(offset) {
      if (!held) return;
      state.hearts = Math.max(0, state.hearts - 1);
      state.perfectStreak = 0;
      state.phase = "miss";
      state.phaseTimer = state.reducedMotion ? 0.72 : 1.05;
      state.gameOverPending = state.hearts <= 0;
      missFloor = {
        x: held.x,
        width: held.width,
        height: held.height,
        bottomY: held.bottomY,
        variant: held.variant,
        level: held.level,
        angle: held.angle,
        vy: Math.max(100, held.vy * 0.65),
        vx: offset >= 0 ? 80 : -80,
        spin: offset >= 0 ? 2.6 : -2.6,
        alpha: 1,
      };
      held = null;
      sway.velocity += (offset >= 0 ? 1 : -1) * 0.035;
      camera.shake = Math.max(camera.shake, 8);
      audio.miss();
      syncHud();
      if (state.gameOverPending) {
        showToastMessage("最后一颗心也用完了…先看看这一局盖到多高吧", 1500);
      } else {
        showToastMessage(`哎呀，重心偏出支撑面！还剩 ${state.hearts} 颗心`, 1700);
      }
    }

    function finishMissSequence() {
      missFloor = null;
      if (state.gameOverPending) {
        showSettlePanel();
        return;
      }
      state.gameOverPending = false;
      state.phase = "ready";
      spawnHeldFloor();
    }

    function updateMissFloor(dt) {
      if (!missFloor) return;
      missFloor.bottomY -= missFloor.vy * dt;
      missFloor.vy += GRAVITY * dt;
      missFloor.x += missFloor.vx * dt;
      missFloor.vx *= Math.exp(-1.5 * dt);
      missFloor.angle += missFloor.spin * dt;
      missFloor.alpha = clamp(state.phaseTimer / 0.55, 0, 1);
    }

    function closeSettlePanel() {
      if (!ui.settle) return;
      state.overlayOpen = false;
      ui.settle.hidden = true;
    }

    function showSettlePanel() {
      if (state.destroyed) return;
      state.phase = "gameover";
      state.overlayOpen = true;
      state.gameOverPending = false;
      state.held = null;
      held = null;
      state.maxFloor = Math.max(state.maxFloor, builtFloorCount());
      const newRecord = state.score > state.startingBest && state.score > 0;
      if (state.score > state.best) {
        state.best = state.score;
        writeStorage(BEST_KEY, state.best);
      }
      ui.finalScore.textContent = formatNumber(state.score);
      ui.finalFloors.textContent = `${Math.max(1, state.maxFloor)}F`;
      ui.finalPerfect.textContent = `×${state.maxPerfect}`;
      ui.finalBest.textContent = formatNumber(state.best);
      ui.record.hidden = !newRecord;
      ui.settle.hidden = false;
      ui.again.focus({ preventScroll: true });
      syncHud();
      reportFinalScore();
      if (newRecord) {
        audio.cheer();
        notifyHost(`新纪录！水豚温泉客栈盖到 ${state.maxFloor}F，得分 ${formatNumber(state.score)} 分 🎉`);
        later(() => {
          if (!state.destroyed && state.overlayOpen) {
            showToastMessage("汤池热腾腾，这一局已经写进客栈小史册啦", 2200);
          }
        }, 500);
      }
    }

    function restartGame(options) {
      if (state.destroyed) return;
      const opts = options || {};
      audio.click();
      resetGame({ silent: Boolean(opts.silent) });
      if (!state.paused) {
        state.lastFrame = 0;
        if (ui.canvas) {
          try {
            ui.canvas.focus({ preventScroll: true });
          } catch {
            // 忽略聚焦失败
          }
        }
        if (!state.rafId) startLoop();
      }
    }

    function toggleMute() {
      state.muted = !state.muted;
      writeStorage(MUTE_KEY, state.muted ? "1" : "0");
      audio.setMuted(state.muted);
      if (!state.muted) {
        audio.click();
      }
      syncHud();
    }

    /* ------------------------------------------------------------------------
     * 相机、摇摆与特效更新
     * ---------------------------------------------------------------------- */
    function computeCameraTarget() {
      const top = topFloor();
      if (!top) return { x: DESIGN_W / 2, y: 0 };
      const recent = floors.filter((floor) => floor.kind !== "base").slice(-5);
      let sum = 0;
      let weightSum = 0;
      recent.forEach((floor, index) => {
        const weight = 1 + index * 0.9;
        sum += floor.x * weight;
        weightSum += weight;
      });
      const recentAverage = weightSum > 0 ? sum / weightSum : top.x;
      const targetX = top.x * 0.72 + recentAverage * 0.28;
      const desiredScreen = view.h * 0.56;
      const usableScale = Math.max(0.2, view.scale);
      const targetY = Math.max(0, top.bottomY + top.height - (view.groundY - desiredScreen) / usableScale);
      return { x: targetX, y: targetY };
    }

    function updateCamera(dt) {
      const target = computeCameraTarget();
      const xFactor = 1 - Math.exp(-3.6 * dt);
      const yFactor = 1 - Math.exp(-5.2 * dt);
      camera.x += (target.x - camera.x) * xFactor;
      camera.y += (target.y - camera.y) * yFactor;
      if (Math.abs(target.x - camera.x) < 0.02) camera.x = target.x;
      if (Math.abs(target.y - camera.y) < 0.02) camera.y = target.y;
      camera.shake *= Math.exp(-6.6 * dt);
      if (camera.shake < 0.02) camera.shake = 0;
    }

    function updateSway(dt) {
      const built = builtFloorCount();
      let weightedOffset = 0;
      let weightSum = 0;
      for (let i = 1; i < floors.length; i += 1) {
        const weight = 0.7 + i * 0.24;
        weightedOffset += (floors[i].x - DESIGN_W / 2) * weight;
        weightSum += weight;
      }
      const lean = weightSum > 0 ? weightedOffset / weightSum / (FLOOR_W * 1.35) : 0;
      const naturalAmp = built > 5 ? Math.min(0.011, 0.003 + (built - 5) * 0.00068) : 0;
      const heightFactor = smoothstep(4, 6.5, built);
      const target =
        (clamp(lean, -1, 1) * 0.0085 + Math.sin(state.time * 1.13) * naturalAmp) * heightFactor;
      sway.velocity += (target - sway.angle) * 9.5 * dt;
      sway.velocity *= Math.exp(-3.1 * dt);
      sway.angle += sway.velocity * dt;
      sway.angle = clamp(sway.angle, -0.017, 0.017);
    }

    function updateEffects(dt) {
      for (let i = effects.length - 1; i >= 0; i -= 1) {
        const effect = effects[i];
        effect.age += dt;
        if (effect.type === "star") {
          effect.x += effect.vx * dt;
          effect.y += effect.vy * dt;
          effect.vy -= 145 * dt;
          effect.vx *= Math.exp(-0.8 * dt);
          effect.rotation += effect.spin * dt;
        } else if (effect.type === "text") {
          effect.y += 32 * dt;
        } else if (effect.type === "ring" || effect.type === "halo") {
          // 圆环 / 光晕仅依赖 age 绘制
        }
        if (effect.age >= effect.life) effects.splice(i, 1);
      }
      if (effects.length > 160) effects = effects.slice(effects.length - 160);
    }

    function addLandingEffects(floor, perfect, milestone, gained) {
      const seamY = floor.bottomY;
      const topY = floor.bottomY + floor.height;
      const accent = theme.accent;
      const gold = art.gold;
      if (perfect) {
        effects.push({
          type: "halo",
          x: floor.x,
          y: seamY,
          age: 0,
          life: milestone ? 1.2 : 0.96,
          radius: milestone ? 158 : 126,
          color: gold,
        });
      }
      effects.push({
        type: "ring",
        x: floor.x,
        y: seamY,
        age: 0,
        life: perfect ? 0.96 : 0.45,
        r0: perfect ? 22 : 20,
        r1: perfect ? 132 : 70,
        color: perfect ? gold : accent,
        width: perfect ? 2.8 : 1.6,
        glow: perfect,
        delay: 0,
      });
      if (perfect) {
        effects.push({
          type: "ring",
          x: floor.x,
          y: seamY,
          age: -0.1,
          life: 0.98,
          r0: 18,
          r1: 104,
          color: accent,
          width: 1.6,
          delay: 0,
        });
        effects.push({
          type: "ring",
          x: floor.x,
          y: seamY,
          age: -0.2,
          life: 1.02,
          r0: 14,
          r1: 152,
          color: colorWithAlpha(gold, 0.7),
          width: 1.3,
          delay: 0,
        });
        const count = state.reducedMotion ? 6 : 18 + Math.min(14, state.perfectStreak * 2);
        for (let i = 0; i < count; i += 1) {
          const angle = -Math.PI * (0.12 + Math.random() * 0.76);
          const speed = 55 + Math.random() * 125;
          effects.push({
            type: "star",
            x: floor.x + (Math.random() - 0.5) * 46,
            y: seamY + 6,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed * 0.95 + 30,
            age: 0,
            life: 0.55 + Math.random() * 0.55,
            size: 2.5 + Math.random() * 4.2,
            color: Math.random() > 0.36 ? gold : accent,
            rotation: Math.random() * TAU,
            spin: (Math.random() - 0.5) * 6,
          });
        }
        effects.push({
          type: "text",
          x: floor.x,
          y: topY + 14,
          age: 0,
          life: milestone ? 1.55 : 1.18,
          text: milestone ? `汤池加固 +${gained} · 完美 ×${state.perfectStreak}` : `PERFECT ×2 +${gained}`,
          color: gold,
          size: milestone ? 16 : 15,
          pill: true,
        });
        if (!milestone && state.perfectStreak >= 2) {
          effects.push({
            type: "text",
            x: floor.x,
            y: topY + 40,
            age: -0.06,
            life: 1.05,
            text: `完美连击 ×${state.perfectStreak}`,
            color: accent,
            size: 12,
          });
        }
        if (milestone) {
          effects.push({
            type: "ring",
            x: floor.x,
            y: topY,
            age: -0.08,
            life: 1.12,
            r0: 42,
            r1: 165,
            color: gold,
            width: 3.6,
            glow: true,
            delay: 0,
          });
        }
      } else {
        effects.push({
          type: "text",
          x: floor.x,
          y: topY + 12,
          age: 0,
          life: 0.86,
          text: `+${gained}`,
          color: colorWithAlpha(theme.text, 0.92),
          size: 13,
        });
      }
    }

    /* ------------------------------------------------------------------------
     * 主循环
     * ---------------------------------------------------------------------- */
    function update(dt) {
      state.time += dt;
      updateCamera(dt);
      updateSwing(dt);
      updateSway(dt);
      updateEffects(dt);
      updateMissFloor(dt);

      for (let i = 0; i < floors.length; i += 1) {
        const floor = floors[i];
        if (floor.landT < 1) floor.landT = Math.min(1, floor.landT + dt * 4.2);
      }
      if (state.phase === "falling") {
        updateFalling(dt);
      } else if (state.phase === "settling") {
        state.phaseTimer -= dt;
        if (state.phaseTimer <= 0) {
          spawnHeldFloor();
        }
      } else if (state.phase === "miss") {
        state.phaseTimer -= dt;
        if (state.phaseTimer <= 0) {
          finishMissSequence();
        }
      }
    }

    function frame(timestamp) {
      if (state.destroyed || state.paused) {
        state.rafId = 0;
        return;
      }
      state.rafId = 0;
      if (document.hidden) return;
      if (!state.lastFrame) state.lastFrame = timestamp;
      let dt = (timestamp - state.lastFrame) / 1000;
      state.lastFrame = timestamp;
      if (!Number.isFinite(dt) || dt < 0) dt = 0;
      dt = Math.min(dt, 0.034);
      update(dt);
      draw(timestamp / 1000);
      if (!state.destroyed && !state.paused) {
        state.rafId = global.requestAnimationFrame(frame);
      }
    }

    function startLoop() {
      if (state.destroyed || state.paused || state.rafId) return;
      if (document.hidden) return;
      state.lastFrame = 0;
      state.rafId = global.requestAnimationFrame(frame);
    }

    function stopLoop() {
      if (state.rafId) {
        global.cancelAnimationFrame(state.rafId);
        state.rafId = 0;
      }
      state.lastFrame = 0;
    }

    /* ------------------------------------------------------------------------
     * 场景资源 / 坐标 / 尺寸
     * ---------------------------------------------------------------------- */
    function createAmbient() {
      const rng = makeRng(0x5eedc0de);
      const stars = [];
      for (let i = 0; i < 68; i += 1) {
        stars.push({
          x: rng(),
          y: rng() * 0.8,
          radius: 0.5 + rng() * 1.4,
          phase: rng() * TAU,
          twinkle: 0.6 + rng() * 1.8,
          bright: rng() > 0.8,
        });
      }
      const clouds = [];
      for (let i = 0; i < 9; i += 1) {
        clouds.push({
          x: rng(),
          y: 0.1 + rng() * 0.48,
          scale: 0.68 + rng() * 0.92,
          speed: 0.0022 + rng() * 0.0044,
          alpha: 0.24 + rng() * 0.22,
          phase: rng() * TAU,
        });
      }
      const petals = [];
      for (let i = 0; i < 18; i += 1) {
        petals.push({
          x: rng(),
          y: rng(),
          fall: 0.018 + rng() * 0.032,
          drift: 0.012 + rng() * 0.022,
          size: 2.2 + rng() * 3.2,
          spin: (rng() - 0.5) * 3.4,
          phase: rng() * TAU,
          alpha: 0.42 + rng() * 0.4,
        });
      }
      const blossoms = [];
      for (let i = 0; i < 20; i += 1) {
        blossoms.push({
          x: rng(),
          y: rng(),
          size: 3.5 + rng() * 4.6,
          alpha: 0.55 + rng() * 0.4,
          phase: rng() * TAU,
        });
      }
      const houses = [];
      for (let i = 0; i < 7; i += 1) {
        houses.push({
          x: 0.04 + rng() * 0.92,
          width: 0.045 + rng() * 0.04,
          height: 0.035 + rng() * 0.05,
          lit: rng() > 0.35,
        });
      }
      const fireflies = [];
      for (let i = 0; i < 16; i += 1) {
        fireflies.push({
          x: rng(),
          y: 0.55 + rng() * 0.35,
          size: 0.8 + rng() * 1.5,
          phase: rng() * TAU,
          speed: 0.35 + rng() * 0.55,
        });
      }
      return { stars, clouds, petals, blossoms, houses, fireflies };
    }

    function sx(worldX) {
      return view.w / 2 + (worldX - camera.x) * view.scale;
    }

    function sy(worldY) {
      return view.groundY - (worldY - camera.y) * view.scale;
    }

    function resizeCanvas() {
      if (state.destroyed) return;
      const rect = stage.getBoundingClientRect();
      const width = Math.max(1, Math.round(rect.width));
      const height = Math.max(1, Math.round(rect.height));
      const dpr = Math.min(2.5, Math.max(1, Number(global.devicePixelRatio) || 1));
      view.w = width;
      view.h = height;
      view.dpr = dpr;
      view.scale = clamp(Math.min(width / DESIGN_W, height / DESIGN_H), 0.56, 1.42);
      view.groundY = height - Math.max(34, 54 * view.scale);
      const pixelWidth = Math.max(1, Math.round(width * dpr));
      const pixelHeight = Math.max(1, Math.round(height * dpr));
      if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
        canvas.width = pixelWidth;
        canvas.height = pixelHeight;
      }
      canvas.style.width = "100%";
      canvas.style.height = "100%";
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.imageSmoothingEnabled = true;
      if (state.phase === "ready" && held) updateHeldReadyPose();
      if (!state.rafId) {
        draw(global.performance && global.performance.now ? global.performance.now() / 1000 : 0);
      }
    }

    /* ------------------------------------------------------------------------
     * 天空与远景
     * ---------------------------------------------------------------------- */
    function getAltitude() {
      return clamp((camera.y - 70) / CAMERA_ALTITUDE_SPAN, 0, 1);
    }

    function getSkyPalette(altitude) {
      const stages = art.sky;
      const position = clamp(altitude, 0, 1) * (stages.length - 1);
      const index = Math.min(stages.length - 2, Math.floor(position));
      const t = smoothstep(0, 1, position - index);
      return {
        top: mixColor(stages[index].top, stages[index + 1].top, t),
        mid: mixColor(stages[index].mid, stages[index + 1].mid, t),
        low: mixColor(stages[index].low, stages[index + 1].low, t),
      };
    }

    function drawBackground(now) {
      const w = view.w;
      const h = view.h;
      const altitude = getAltitude();
      const palette = getSkyPalette(altitude);
      const nightMode = theme.name === "night";
      const starAlpha = nightMode ? smoothstep(0.08, 0.52, altitude) * 0.9 : smoothstep(0.61, 0.9, altitude);
      const sunsetAlpha = smoothstep(0.35, 0.57, altitude) * (1 - smoothstep(0.8, 0.97, altitude));
      const daySunAlpha = (1 - smoothstep(0.1, 0.36, altitude)) * (nightMode ? 0.26 : 1);
      const lowAlpha = 1 - smoothstep(0.17, 0.43, altitude);
      const sakuraAlpha = smoothstep(0.1, 0.31, altitude) * (1 - smoothstep(0.54, 0.77, altitude));

      const skyGradient = ctx.createLinearGradient(0, 0, 0, h);
      skyGradient.addColorStop(0, palette.top);
      skyGradient.addColorStop(0.46, palette.mid);
      skyGradient.addColorStop(0.8, mixColor(palette.mid, palette.low, 0.56));
      skyGradient.addColorStop(1, palette.low);
      ctx.fillStyle = skyGradient;
      ctx.fillRect(0, 0, w, h);

      const horizon = ctx.createRadialGradient(w * 0.54, h * 0.7, 0, w * 0.54, h * 0.7, Math.max(w, h) * 0.7);
      horizon.addColorStop(0, colorWithAlpha(art.glow, nightMode ? 0.1 : 0.22));
      horizon.addColorStop(0.46, colorWithAlpha(art.glow, nightMode ? 0.04 : 0.08));
      horizon.addColorStop(1, colorWithAlpha(art.glow, 0));
      ctx.fillStyle = horizon;
      ctx.fillRect(0, 0, w, h);

      if (daySunAlpha > 0.01) drawDaySun(now, daySunAlpha);
      if (sunsetAlpha > 0.01) drawSunsetSun(now, sunsetAlpha * (nightMode ? 0.72 : 1));
      if (starAlpha > 0.01) drawGalaxy(starAlpha);
      if (starAlpha > 0.01) drawSkyStars(now, starAlpha);
      if (starAlpha > 0.01) drawMoon(now, starAlpha, nightMode);
      drawDistantMountains(now, altitude, palette);
      drawCloudLayer(now, altitude, palette, starAlpha);
      if (lowAlpha > 0.01) drawCourtyardBackdrop(lowAlpha, palette);
      if (sakuraAlpha > 0.01) drawSakuraBackdrop(now, sakuraAlpha);
      if (starAlpha > 0.01) drawFireflies(now, starAlpha * 0.8);

      const centerGlow = ctx.createRadialGradient(
        w * 0.5,
        h * 0.66,
        0,
        w * 0.5,
        h * 0.66,
        Math.max(w, h) * 0.42
      );
      centerGlow.addColorStop(0, colorWithAlpha(theme.accent, nightMode ? 0.082 : 0.055));
      centerGlow.addColorStop(0.6, colorWithAlpha(theme.accent, 0.016));
      centerGlow.addColorStop(1, colorWithAlpha(theme.accent, 0));
      ctx.fillStyle = centerGlow;
      ctx.fillRect(0, 0, w, h);

      const topHaze = ctx.createLinearGradient(0, 0, 0, h * 0.22);
      topHaze.addColorStop(0, nightMode ? "rgba(6, 10, 24, 0.2)" : "rgba(255, 255, 255, 0.14)");
      topHaze.addColorStop(1, "rgba(255, 255, 255, 0)");
      ctx.fillStyle = topHaze;
      ctx.fillRect(0, 0, w, h * 0.22);
    }

    function drawDaySun(now, alpha) {
      const w = view.w;
      const h = view.h;
      const x = w * 0.82;
      const y = h * 0.14 + Math.sin(now * 0.1) * 1.5;
      const radius = Math.max(14, w * 0.028);
      const halo = ctx.createRadialGradient(x, y, radius * 0.4, x, y, radius * 7);
      halo.addColorStop(0, colorWithAlpha("#FFF8D8", 0.34 * alpha));
      halo.addColorStop(0.3, colorWithAlpha("#FFF0C4", 0.14 * alpha));
      halo.addColorStop(1, colorWithAlpha("#FFE9B8", 0));
      ctx.fillStyle = halo;
      ctx.fillRect(x - radius * 7, y - radius * 7, radius * 14, radius * 14);
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, TAU);
      ctx.fillStyle = colorWithAlpha("#FFF9DF", 0.72 * alpha);
      ctx.fill();
    }

    function drawSunsetSun(now, alpha) {
      const w = view.w;
      const h = view.h;
      const x = w * 0.71;
      const y = h * 0.53 + Math.sin(now * 0.12) * 2;
      const radius = Math.max(17, w * 0.043);
      const glow = ctx.createRadialGradient(x, y, 0, x, y, radius * 6.4);
      glow.addColorStop(0, colorWithAlpha("#FFE6A8", 0.62 * alpha));
      glow.addColorStop(0.23, colorWithAlpha("#FFB868", 0.32 * alpha));
      glow.addColorStop(0.6, colorWithAlpha("#F27F62", 0.12 * alpha));
      glow.addColorStop(1, colorWithAlpha("#F27F62", 0));
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = glow;
      ctx.fillRect(x - radius * 6.4, y - radius * 6.4, radius * 12.8, radius * 12.8);
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, TAU);
      ctx.fillStyle = mixColor("#FFF0BE", art.glow, 0.48);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(x, y, radius * 0.72, 0, TAU);
      ctx.fillStyle = "rgba(255, 247, 202, 0.58)";
      ctx.fill();
      ctx.restore();
    }

    function drawGalaxy(alpha) {
      const w = view.w;
      const h = view.h;
      ctx.save();
      ctx.globalAlpha = alpha * 0.72;
      ctx.globalCompositeOperation = "screen";
      ctx.translate(w * 0.5, h * 0.31);
      ctx.rotate(-0.36);
      const band = ctx.createLinearGradient(0, -h * 0.18, 0, h * 0.18);
      band.addColorStop(0, "rgba(120, 146, 224, 0)");
      band.addColorStop(0.32, "rgba(150, 171, 255, 0.09)");
      band.addColorStop(0.5, "rgba(222, 210, 255, 0.2)");
      band.addColorStop(0.63, "rgba(255, 214, 189, 0.1)");
      band.addColorStop(1, "rgba(111, 124, 210, 0)");
      ctx.fillStyle = band;
      ctx.fillRect(-w * 0.72, -h * 0.18, w * 1.44, h * 0.36);
      ctx.globalAlpha = alpha * 0.28;
      ctx.fillStyle = "rgba(255, 242, 214, 0.55)";
      for (let i = 0; i < 24; i += 1) {
        const x = (i / 24 - 0.5) * w * 1.15;
        const y = Math.sin(i * 2.17) * h * 0.055;
        ctx.beginPath();
        ctx.arc(x, y, 0.8 + (i % 3) * 0.7, 0, TAU);
        ctx.fill();
      }
      ctx.restore();
    }

    function drawSkyStars(now, alpha) {
      const w = view.w;
      const h = view.h;
      const drift = (camera.y * 0.032 * view.scale) % Math.max(40, h * 0.4);
      ctx.save();
      ctx.globalCompositeOperation = "screen";
      ambient.stars.forEach((star) => {
        const x = star.x * w;
        let y = star.y * h * 0.94 - drift;
        y = ((y % (h * 0.94)) + h * 0.94) % (h * 0.94);
        const twinkle = 0.46 + 0.54 * (0.5 + 0.5 * Math.sin(now * star.twinkle + star.phase));
        const a = alpha * twinkle * (star.bright ? 0.95 : 0.68);
        ctx.globalAlpha = a;
        if (star.bright) {
          ctx.fillStyle = "rgba(255, 244, 205, 0.96)";
          drawSparklePath(ctx, x, y, star.radius * 2.9, star.phase + now * 0.12);
          ctx.globalAlpha = alpha * 0.24 * twinkle;
          ctx.beginPath();
          ctx.arc(x, y, star.radius * 5.2, 0, TAU);
          ctx.fillStyle = "rgba(255, 235, 193, 0.7)";
          ctx.fill();
        } else {
          ctx.beginPath();
          ctx.arc(x, y, star.radius, 0, TAU);
          ctx.fillStyle = "rgba(255, 248, 226, 0.92)";
          ctx.fill();
        }
      });
      ctx.restore();
    }

    function drawMoon(now, alpha, nightMode) {
      const w = view.w;
      const h = view.h;
      const x = w * 0.79;
      const y = h * 0.15 + Math.sin(now * 0.16) * 1.5;
      const radius = Math.max(13, w * 0.032);
      const moonAlpha = alpha * smoothstep(0.69, 0.94, getAltitude());
      if (moonAlpha <= 0.01) return;
      ctx.save();
      ctx.globalAlpha = moonAlpha;
      const halo = ctx.createRadialGradient(x, y, radius * 0.3, x, y, radius * 5.2);
      halo.addColorStop(0, "rgba(255, 245, 208, 0.34)");
      halo.addColorStop(0.35, nightMode ? "rgba(255, 219, 168, 0.1)" : "rgba(255, 238, 196, 0.12)");
      halo.addColorStop(1, "rgba(255, 238, 196, 0)");
      ctx.fillStyle = halo;
      ctx.fillRect(x - radius * 5.2, y - radius * 5.2, radius * 10.4, radius * 10.4);
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, TAU);
      ctx.fillStyle = "#FFF4D3";
      ctx.fill();
      ctx.globalAlpha = moonAlpha * 0.17;
      ctx.fillStyle = "#C9A87C";
      ctx.beginPath();
      ctx.arc(x - radius * 0.25, y - radius * 0.16, radius * 0.22, 0, TAU);
      ctx.arc(x + radius * 0.25, y + radius * 0.2, radius * 0.15, 0, TAU);
      ctx.arc(x + radius * 0.05, y - radius * 0.38, radius * 0.11, 0, TAU);
      ctx.fill();
      ctx.restore();
    }

    function drawDistantMountains(now, altitude, palette) {
      const w = view.w;
      const h = view.h;
      const nightMode = theme.name === "night";
      const drift = camera.y * view.scale * 0.045;
      const baseY = clamp(view.groundY + drift - h * 0.02, h * 0.62, h * 1.28);
      const fade = 1 - smoothstep(0.56, 0.98, altitude) * 0.42;
      const farColor = mixColor(palette.mid, nightMode ? "#4A3E63" : "#9CBDBD", 0.42);
      const midColor = mixColor(palette.low, nightMode ? "#392F4D" : "#7FA79F", 0.36);
      const nearColor = mixColor(palette.low, nightMode ? "#2B2340" : art.woodDark, nightMode ? 0.5 : 0.3);
      const layers = [
        { color: farColor, alpha: 0.17, peak: 0.15, base: 0.36, phase: 0.4 },
        { color: midColor, alpha: 0.21, peak: 0.115, base: 0.26, phase: 1.7 },
        { color: nearColor, alpha: 0.26, peak: 0.08, base: 0.14, phase: 3.1 },
      ];

      ctx.save();
      layers.forEach((layer) => {
        const points = [];
        for (let i = 0; i <= 6; i += 1) {
          const x = -w * 0.08 + (i / 6) * w * 1.16;
          const waveA = Math.sin(i * 1.17 + layer.phase + now * 0.015) * 0.5 + 0.5;
          const waveB = Math.sin(i * 2.31 + layer.phase * 1.7) * 0.5 + 0.5;
          const elevation = layer.base + (waveA * 0.66 + waveB * 0.34) * layer.peak;
          points.push({ x, y: baseY - h * elevation });
        }
        const ridgeTop = baseY - h * (layer.base + layer.peak);
        const grad = ctx.createLinearGradient(0, ridgeTop, 0, baseY + h * 0.08);
        grad.addColorStop(0, colorWithAlpha(layer.color, layer.alpha * fade));
        grad.addColorStop(0.7, colorWithAlpha(layer.color, layer.alpha * 0.62 * fade));
        grad.addColorStop(1, colorWithAlpha(layer.color, 0));
        ctx.beginPath();
        ctx.moveTo(points[0].x, h + 20);
        ctx.lineTo(points[0].x, points[0].y);
        for (let i = 1; i < points.length - 1; i += 1) {
          const nx = (points[i].x + points[i + 1].x) / 2;
          const ny = (points[i].y + points[i + 1].y) / 2;
          ctx.quadraticCurveTo(points[i].x, points[i].y, nx, ny);
        }
        const last = points[points.length - 1];
        ctx.lineTo(last.x, last.y);
        ctx.lineTo(last.x, h + 20);
        ctx.closePath();
        ctx.fillStyle = grad;
        ctx.fill();
      });

      // 山脚温润薄雾，让远景和天空自然衔接
      const mist = ctx.createLinearGradient(0, baseY - h * 0.13, 0, baseY + h * 0.05);
      mist.addColorStop(0, colorWithAlpha(palette.low, 0));
      mist.addColorStop(0.52, colorWithAlpha(nightMode ? "#8A7AA0" : "#FFF6E8", nightMode ? 0.09 : 0.2));
      mist.addColorStop(1, colorWithAlpha(palette.low, 0));
      ctx.fillStyle = mist;
      ctx.fillRect(0, baseY - h * 0.13, w, h * 0.2);
      ctx.restore();
    }

    function drawCloudPuff(x, y, size, color, alpha) {
      if (size <= 0 || alpha <= 0.004) return;
      const puffs = [
        [-0.72, 0.06, 0.36, 0.22],
        [-0.28, -0.12, 0.46, 0.34],
        [0.18, -0.17, 0.5, 0.38],
        [0.62, 0, 0.36, 0.24],
        [-0.02, 0.09, 0.85, 0.23],
        [0.34, 0.1, 0.5, 0.18],
      ];
      const topColor = mixColor(color, "#FFFFFF", 0.55);
      const bottomColor = mixColor(color, art.muted, 0.2);
      ctx.save();
      ctx.beginPath();
      puffs.forEach((puff) => {
        ctx.moveTo(x + puff[0] * size + puff[2] * size, y + puff[1] * size);
        ctx.ellipse(x + puff[0] * size, y + puff[1] * size, puff[2] * size, puff[3] * size, 0, 0, TAU);
      });
      const bodyGradient = ctx.createLinearGradient(0, y - size * 0.52, 0, y + size * 0.34);
      bodyGradient.addColorStop(0, colorWithAlpha(topColor, alpha));
      bodyGradient.addColorStop(0.58, colorWithAlpha(color, alpha * 0.86));
      bodyGradient.addColorStop(1, colorWithAlpha(bottomColor, alpha * 0.42));
      ctx.fillStyle = bodyGradient;
      ctx.fill();

      // 云腹柔和阴影，增加蓬松体积
      ctx.globalAlpha = alpha * 0.22;
      ctx.fillStyle = colorWithAlpha(bottomColor, 1);
      ctx.beginPath();
      ctx.ellipse(x + size * 0.04, y + size * 0.17, size * 0.72, size * 0.15, 0, 0, TAU);
      ctx.fill();

      // 左上暖白高光
      ctx.globalAlpha = alpha * 0.4;
      ctx.fillStyle = colorWithAlpha("#FFFFFF", 0.9);
      ctx.beginPath();
      ctx.ellipse(x - size * 0.12, y - size * 0.25, size * 0.48, size * 0.11, -0.1, 0, TAU);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(x + size * 0.28, y - size * 0.21, size * 0.26, size * 0.08, 0.06, 0, TAU);
      ctx.fill();
      ctx.restore();
    }

    function drawCloudLayer(now, altitude, palette, starAlpha) {
      const w = view.w;
      const h = view.h;
      const nightMode = theme.name === "night";
      const motionScale = state.reducedMotion ? 0 : 1;
      const baseColor = mixColor(palette.mid, nightMode ? "#9C7E9A" : "#FFF9ED", nightMode ? 0.34 : 0.62);
      const alphaScale = (1 - starAlpha * 0.42) * (1 - smoothstep(0.84, 1, altitude) * 0.5);
      ambient.clouds.forEach((cloud) => {
        let x = (cloud.x + now * cloud.speed * 0.028 * motionScale) % 1.25;
        if (x < 0) x += 1.25;
        const screenX = (x - 0.12) * w;
        const screenY =
          cloud.y * h +
          Math.sin(now * 0.11 + cloud.phase) * (state.reducedMotion ? 0 : 3) +
          (altitude - 0.45) * h * 0.12;
        const size = cloud.scale * clamp(w * 0.115, 58, 128);
        const alpha = cloud.alpha * alphaScale * (nightMode ? 0.72 : 1);
        drawCloudPuff(screenX, screenY, size, baseColor, alpha);
      });
    }

    function drawCourtyardBackdrop(alpha, palette) {
      const w = view.w;
      const h = view.h;
      const ground = sy(0);
      if (ground < -80) return;
      ctx.save();
      ctx.globalAlpha = alpha;
      const mountainBack = mixColor(palette.low, art.woodDark, 0.38);
      ctx.fillStyle = colorWithAlpha(mountainBack, 0.24);
      ctx.beginPath();
      ctx.moveTo(-20, h + 20);
      ctx.lineTo(-20, ground - h * 0.08);
      ctx.quadraticCurveTo(w * 0.12, ground - h * 0.16, w * 0.28, ground - h * 0.07);
      ctx.quadraticCurveTo(w * 0.43, ground - h * 0.2, w * 0.58, ground - h * 0.08);
      ctx.quadraticCurveTo(w * 0.75, ground - h * 0.17, w + 20, ground - h * 0.06);
      ctx.lineTo(w + 20, h + 20);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = colorWithAlpha(mixColor(palette.low, art.woodDark, 0.6), 0.2);
      ctx.beginPath();
      ctx.moveTo(-20, h + 20);
      ctx.lineTo(-20, ground - h * 0.02);
      ctx.quadraticCurveTo(w * 0.18, ground - h * 0.08, w * 0.36, ground - h * 0.02);
      ctx.quadraticCurveTo(w * 0.6, ground - h * 0.09, w * 0.78, ground - h * 0.02);
      ctx.quadraticCurveTo(w * 0.91, ground - h * 0.05, w + 20, ground - h * 0.01);
      ctx.lineTo(w + 20, h + 20);
      ctx.closePath();
      ctx.fill();

      ambient.houses.forEach((house) => {
        const houseW = Math.max(16, house.width * w);
        const houseH = Math.max(12, house.height * h);
        const hx = house.x * w;
        const hy = ground - houseH - h * 0.018;
        ctx.fillStyle = colorWithAlpha(art.woodDark, 0.42);
        ctx.fillRect(hx - houseW / 2, hy, houseW, houseH);
        ctx.beginPath();
        ctx.moveTo(hx - houseW * 0.68, hy + 1);
        ctx.lineTo(hx, hy - houseH * 0.42);
        ctx.lineTo(hx + houseW * 0.68, hy + 1);
        ctx.closePath();
        ctx.fillStyle = colorWithAlpha(art.roofEdge, 0.45);
        ctx.fill();
        if (house.lit) {
          ctx.fillStyle = colorWithAlpha(art.windowGlow, 0.55);
          ctx.fillRect(hx - houseW * 0.12, hy + houseH * 0.36, houseW * 0.24, houseH * 0.26);
        }
      });

      ctx.globalAlpha = alpha * 0.5;
      ctx.strokeStyle = colorWithAlpha(art.glow, 0.55);
      ctx.lineWidth = 1;
      for (let i = 0; i < 5; i += 1) {
        const steamX = w * (0.16 + i * 0.17) + Math.sin(state.time * 0.45 + i) * 8;
        const steamY = ground - h * 0.02;
        ctx.beginPath();
        ctx.moveTo(steamX, steamY);
        ctx.bezierCurveTo(
          steamX - 9,
          steamY - h * 0.04,
          steamX + 11,
          steamY - h * 0.08,
          steamX + 2,
          steamY - h * 0.13
        );
        ctx.stroke();
      }
      ctx.restore();
    }

    function drawSakuraBackdrop(now, alpha) {
      const w = view.w;
      const h = view.h;
      const branchColor = colorWithAlpha(art.woodDark, 0.48);
      const blossomPink = theme.name === "night" ? "#C9869A" : theme.name === "sakura" ? "#FFC1D2" : "#FFD0DA";
      const centerColor = theme.name === "night" ? "#E8B06E" : "#F0B15F";
      ctx.save();
      ctx.globalAlpha = alpha * 0.78;
      ctx.strokeStyle = branchColor;
      ctx.lineCap = "round";
      ctx.lineWidth = Math.max(3, w * 0.009);
      ctx.beginPath();
      ctx.moveTo(-w * 0.04, h * 0.18);
      ctx.bezierCurveTo(w * 0.12, h * 0.2, w * 0.2, h * 0.28, w * 0.34, h * 0.27);
      ctx.stroke();
      ctx.lineWidth = Math.max(1.5, w * 0.004);
      ctx.beginPath();
      ctx.moveTo(w * 0.18, h * 0.245);
      ctx.quadraticCurveTo(w * 0.22, h * 0.18, w * 0.27, h * 0.14);
      ctx.moveTo(w * 0.27, h * 0.27);
      ctx.quadraticCurveTo(w * 0.31, h * 0.33, w * 0.37, h * 0.35);
      ctx.stroke();

      ctx.lineWidth = Math.max(2.4, w * 0.007);
      ctx.beginPath();
      ctx.moveTo(w * 1.04, h * 0.42);
      ctx.bezierCurveTo(w * 0.88, h * 0.46, w * 0.82, h * 0.55, w * 0.67, h * 0.57);
      ctx.stroke();
      ctx.lineWidth = Math.max(1.3, w * 0.0035);
      ctx.beginPath();
      ctx.moveTo(w * 0.83, h * 0.5);
      ctx.quadraticCurveTo(w * 0.78, h * 0.43, w * 0.71, h * 0.4);
      ctx.moveTo(w * 0.74, h * 0.57);
      ctx.quadraticCurveTo(w * 0.7, h * 0.63, w * 0.64, h * 0.66);
      ctx.stroke();

      const blossomSpots = [
        [0.1, 0.17, 1.1],
        [0.14, 0.21, 0.9],
        [0.18, 0.18, 0.8],
        [0.23, 0.14, 0.9],
        [0.28, 0.18, 0.75],
        [0.33, 0.26, 1.05],
        [0.37, 0.34, 0.7],
        [0.2, 0.24, 0.76],
        [0.71, 0.41, 0.85],
        [0.77, 0.5, 0.95],
        [0.84, 0.49, 0.76],
        [0.66, 0.58, 0.82],
        [0.9, 0.43, 0.7],
        [0.62, 0.65, 0.66],
      ];
      blossomSpots.forEach((spot, index) => {
        const bob = state.reducedMotion ? 0 : Math.sin(now * 0.55 + index * 1.4) * 1.2;
        drawFivePetalFlower(
          ctx,
          spot[0] * w,
          spot[1] * h + bob,
          4.2 + spot[2] * 3.1,
          blossomPink,
          centerColor,
          alpha * (0.56 + (index % 3) * 0.12)
        );
      });

      const petalTime = state.reducedMotion ? 0 : now;
      ambient.petals.forEach((petal) => {
        let px = (petal.x + petalTime * petal.drift) % 1.15;
        let py = (petal.y + petalTime * petal.fall) % 1.12;
        if (px < 0) px += 1.15;
        if (py < 0) py += 1.12;
        const x = px * w;
        const y = py * h;
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(petal.phase + petalTime * petal.spin);
        ctx.globalAlpha = alpha * petal.alpha * 0.72;
        ctx.fillStyle = blossomPink;
        ctx.beginPath();
        ctx.ellipse(0, 0, petal.size, petal.size * 0.46, 0, 0, TAU);
        ctx.fill();
        ctx.restore();
      });
      ctx.restore();
    }

    function drawFireflies(now, alpha) {
      const w = view.w;
      const h = view.h;
      ctx.save();
      ctx.globalCompositeOperation = "screen";
      ambient.fireflies.forEach((firefly, index) => {
        const x = firefly.x * w + Math.sin(now * firefly.speed + firefly.phase) * w * 0.03;
        const y = firefly.y * h + Math.cos(now * firefly.speed * 0.8 + firefly.phase) * h * 0.02;
        const twinkle = 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(now * 1.7 + index));
        ctx.globalAlpha = alpha * twinkle * 0.72;
        ctx.fillStyle = theme.name === "night" ? "rgba(255, 206, 118, 0.86)" : "rgba(255, 235, 172, 0.9)";
        ctx.beginPath();
        ctx.arc(x, y, firefly.size, 0, TAU);
        ctx.fill();
        ctx.globalAlpha = alpha * twinkle * 0.12;
        ctx.beginPath();
        ctx.arc(x, y, firefly.size * 6, 0, TAU);
        ctx.fill();
      });
      ctx.restore();
    }

    function drawTower() {
      if (!floors.length) return;
      const base = floors[0];
      const baseScreenX = sx(base.x);
      const baseScreenY = sy(0);
      ctx.save();
      ctx.translate(baseScreenX, baseScreenY);
      ctx.rotate(sway.angle);
      ctx.translate(-baseScreenX, -baseScreenY);
      drawBaseArt(base);
      for (let i = 1; i < floors.length; i += 1) {
        const floor = floors[i];
        const topScreen = sy(floor.bottomY + floor.height);
        const bottomScreen = sy(floor.bottomY);
        if (bottomScreen < -80 || topScreen > view.h + 90) continue;
        const bounce =
          floor.landT < 1 && !state.reducedMotion
            ? Math.sin(floor.landT * Math.PI * 3) * (1 - floor.landT) * 1.4
            : 0;
        drawFloorArt(floor, {
          x: sx(floor.x),
          topY: topScreen + bounce,
          angle: 0,
          alpha: 1,
          held: false,
        });
      }
      const top = topFloor();
      if (top && top.kind !== "base") {
        drawSummitSparkle(top, state.time);
      }
      ctx.restore();
    }

    function draw(now) {
      if (state.destroyed || !ctx) return;
      const dpr = view.dpr || 1;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, view.w, view.h);
      drawBackground(now);

      let shakeX = 0;
      let shakeY = 0;
      if (!state.reducedMotion && camera.shake > 0.04) {
        shakeX = Math.sin(now * 93.1) * camera.shake;
        shakeY = Math.cos(now * 71.7) * camera.shake * 0.55;
      }
      ctx.save();
      ctx.translate(shakeX, shakeY);
      drawCrane(now);
      drawTower();
      if (state.phase === "ready" && held) drawAimGuide();
      if (held && (state.phase === "ready" || state.phase === "falling")) drawHeldFloor();
      if (missFloor) drawMissFloor();
      drawEffects();
      ctx.restore();
    }

    /* ------------------------------------------------------------------------
     * 吊钩与落点辅助线
     * ---------------------------------------------------------------------- */
    function drawRope(fromX, fromY, toX, toY, width, alpha) {
      const distance = Math.max(1, toY - fromY);
      const bow = (toX - fromX) * 0.08 + Math.sin(state.time * 2.4) * Math.min(2.2, distance * 0.012);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = "rgba(77, 55, 39, 0.86)";
      ctx.lineWidth = width;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(fromX, fromY);
      ctx.quadraticCurveTo((fromX + toX) / 2 + bow, fromY + distance * 0.5, toX, toY);
      ctx.stroke();
      ctx.globalAlpha = alpha * 0.45;
      ctx.strokeStyle = "rgba(255, 238, 201, 0.75)";
      ctx.lineWidth = Math.max(0.7, width * 0.32);
      ctx.beginPath();
      ctx.moveTo(fromX + 1, fromY);
      ctx.quadraticCurveTo((fromX + toX) / 2 + bow + 1, fromY + distance * 0.5, toX + 1, toY);
      ctx.stroke();
      ctx.restore();
    }

    function drawHook(x, y, scale, alpha) {
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = "#72513A";
      ctx.lineWidth = Math.max(1.2, 2.2 * scale);
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.arc(x, y - 3.5 * scale, 3.6 * scale, Math.PI * 0.8, Math.PI * 1.9);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(x + 1.5 * scale, y - 1.2 * scale);
      ctx.quadraticCurveTo(x + 6.2 * scale, y + 5.8 * scale, x, y + 7.6 * scale);
      ctx.quadraticCurveTo(x - 4.8 * scale, y + 5.2 * scale, x - 2.4 * scale, y + 2.5 * scale);
      ctx.strokeStyle = "#8B684C";
      ctx.lineWidth = Math.max(1, 1.8 * scale);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(x, y + 8.2 * scale, 1.7 * scale, 0, TAU);
      ctx.fillStyle = "#C9A15E";
      ctx.fill();
      ctx.restore();
    }

    function drawCrane(now) {
      const w = view.w;
      const top = topFloor();
      if (!top) return;
      const beamY = Math.max(17, 25 * view.scale);
      const beamThickness = Math.max(9, 12 * view.scale);
      const pivotScreenX = sx(top.x);
      const pivotScreenY = beamY + beamThickness + 6 * view.scale;
      const scale = view.scale;
      const nightMode = theme.name === "night";

      const beamGradient = ctx.createLinearGradient(0, beamY, 0, beamY + beamThickness);
      beamGradient.addColorStop(0, nightMode ? "#7B554A" : "#B57B4D");
      beamGradient.addColorStop(0.5, art.wood);
      beamGradient.addColorStop(1, art.woodEdge);
      ctx.fillStyle = beamGradient;
      roundRectPath(ctx, -18, beamY, w + 36, beamThickness, beamThickness / 2);
      ctx.fill();
      ctx.strokeStyle = colorWithAlpha(art.woodEdge, 0.58);
      ctx.lineWidth = 1;
      ctx.stroke();

      ctx.save();
      ctx.globalAlpha = 0.35;
      ctx.strokeStyle = art.woodLight;
      ctx.lineWidth = 1;
      for (let x = 10; x < w; x += Math.max(44, w * 0.075)) {
        ctx.beginPath();
        ctx.moveTo(x, beamY + 2.5);
        ctx.quadraticCurveTo(x + 13, beamY + beamThickness * 0.45, x + 28, beamY + 2.8);
        ctx.stroke();
      }
      ctx.restore();

      // 小旗装饰：暖色布条让吊梁更像温泉客栈的屋檐
      ctx.save();
      for (let i = 0; i < 6; i += 1) {
        const flagX = (w * (i + 0.55)) / 6;
        const flagY = beamY + beamThickness - 1;
        ctx.beginPath();
        ctx.moveTo(flagX - 5 * scale, flagY);
        ctx.lineTo(flagX + 5 * scale, flagY);
        ctx.lineTo(flagX, flagY + 8 * scale);
        ctx.closePath();
        ctx.fillStyle = i % 2 === 0 ? colorWithAlpha(theme.accent, 0.62) : colorWithAlpha(art.gold, 0.54);
        ctx.fill();
      }
      ctx.restore();

      // 吊梁两端的木结和灯笼
      [-1, 1].forEach((direction) => {
        const anchorX = direction < 0 ? 12 : w - 12;
        ctx.save();
        ctx.strokeStyle = "rgba(71, 46, 28, 0.7)";
        ctx.lineWidth = Math.max(1, 1.2 * scale);
        ctx.beginPath();
        ctx.moveTo(anchorX, beamY + beamThickness);
        ctx.quadraticCurveTo(anchorX + direction * 4 * scale, beamY + 18 * scale, anchorX, beamY + 26 * scale);
        ctx.stroke();
        const lanternY = beamY + 32 * scale;
        const glow = ctx.createRadialGradient(anchorX, lanternY, 0, anchorX, lanternY, 20 * scale);
        glow.addColorStop(0, colorWithAlpha(art.glow, nightMode ? 0.35 : 0.24));
        glow.addColorStop(1, colorWithAlpha(art.glow, 0));
        ctx.fillStyle = glow;
        ctx.fillRect(anchorX - 20 * scale, lanternY - 20 * scale, 40 * scale, 40 * scale);
        ctx.fillStyle = nightMode ? "#C85E42" : art.lantern;
        ctx.beginPath();
        ctx.ellipse(anchorX, lanternY, 6 * scale, 8 * scale, 0, 0, TAU);
        ctx.fill();
        ctx.strokeStyle = colorWithAlpha(art.gold, 0.45);
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.moveTo(anchorX - 4 * scale, lanternY - 2 * scale);
        ctx.quadraticCurveTo(anchorX, lanternY, anchorX + 4 * scale, lanternY - 2 * scale);
        ctx.stroke();
        ctx.restore();
      });

      // 滑轮
      ctx.save();
      const wheelR = Math.max(4.5, 6.4 * scale);
      ctx.beginPath();
      ctx.arc(pivotScreenX, pivotScreenY, wheelR, 0, TAU);
      ctx.fillStyle = art.woodDark;
      ctx.fill();
      ctx.strokeStyle = art.woodLight;
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(pivotScreenX, pivotScreenY, wheelR * 0.38, 0, TAU);
      ctx.fillStyle = colorWithAlpha(art.gold, 0.8);
      ctx.fill();
      ctx.restore();

      const attached = state.phase === "ready" && held;
      if (attached) {
        const floorTop = sy(held.bottomY + held.height);
        const hookX = sx(held.x);
        const hookY = floorTop - 10 * scale;
        drawRope(pivotScreenX, pivotScreenY, hookX, hookY, Math.max(1.2, 1.55 * scale), 0.9);
        drawHook(hookX, hookY, scale, 0.95);
        ctx.save();
        ctx.strokeStyle = colorWithAlpha(art.woodEdge, 0.55);
        ctx.lineWidth = Math.max(0.8, 1.1 * scale);
        ctx.beginPath();
        ctx.moveTo(hookX, hookY + 6 * scale);
        ctx.lineTo(hookX - held.width * 0.28 * scale, floorTop + 2 * scale);
        ctx.moveTo(hookX, hookY + 6 * scale);
        ctx.lineTo(hookX + held.width * 0.28 * scale, floorTop + 2 * scale);
        ctx.stroke();
        ctx.restore();
      } else {
        const idleSwing = Math.sin(now * 1.9) * 5 * scale;
        const hookX = pivotScreenX + idleSwing;
        const hookY = pivotScreenY + 34 * scale;
        drawRope(pivotScreenX, pivotScreenY, hookX, hookY, Math.max(1, 1.3 * scale), 0.8);
        drawHook(hookX, hookY, scale * 0.86, 0.78);
      }
    }

    function drawAimGuide() {
      if (!held) return;
      const top = topFloor();
      if (!top) return;
      const x = sx(held.x);
      const fromY = sy(held.bottomY);
      const toY = sy(top.bottomY + top.height);
      if (!Number.isFinite(fromY) || !Number.isFinite(toY) || fromY >= toY - 8) return;
      const guideColor = colorWithAlpha(theme.accent, 0.42);
      ctx.save();
      ctx.setLineDash([4, 7]);
      ctx.lineDashOffset = -state.time * 18;
      ctx.strokeStyle = guideColor;
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.moveTo(x, fromY + 2);
      ctx.lineTo(x, toY - 3);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.globalAlpha = 0.5;
      ctx.strokeStyle = colorWithAlpha(art.gold, 0.8);
      ctx.lineWidth = 1.1;
      const targetX = sx(top.x);
      ctx.beginPath();
      ctx.moveTo(targetX - 7, toY + 1);
      ctx.lineTo(targetX, toY + 5);
      ctx.lineTo(targetX + 7, toY + 1);
      ctx.stroke();
      ctx.restore();
    }

    function drawHeldFloor() {
      if (!held) return;
      drawFloorArt(held, {
        x: sx(held.x),
        topY: sy(held.bottomY + held.height),
        angle: held.angle,
        alpha: 1,
        held: true,
      });
    }

    function drawMissFloor() {
      if (!missFloor) return;
      drawFloorArt(missFloor, {
        x: sx(missFloor.x),
        topY: sy(missFloor.bottomY + missFloor.height),
        angle: missFloor.angle,
        alpha: missFloor.alpha,
        held: false,
        miss: true,
      });
    }

    /* ------------------------------------------------------------------------
     * 落楼特效
     * ---------------------------------------------------------------------- */
    function drawEffects() {
      if (!effects.length) return;
      const scale = view.scale;
      const nightMode = theme.name === "night";
      effects.forEach((effect) => {
        if (effect.age < 0) return;
        const progress = clamp(effect.age / effect.life, 0, 1);
        if (effect.type === "halo") {
          const cx = sx(effect.x);
          const cy = sy(effect.y);
          const radius = Math.max(24, effect.radius * scale * (0.58 + 0.62 * easeOutCubic(progress)));
          const strength = Math.pow(1 - progress, 1.35);
          ctx.save();
          const glow = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius);
          glow.addColorStop(0, colorWithAlpha(effect.color, 0.34 * strength));
          glow.addColorStop(0.32, colorWithAlpha(effect.color, 0.2 * strength));
          glow.addColorStop(0.7, colorWithAlpha(effect.color, 0.07 * strength));
          glow.addColorStop(1, colorWithAlpha(effect.color, 0));
          ctx.fillStyle = glow;
          ctx.fillRect(cx - radius, cy - radius, radius * 2, radius * 2);
          ctx.globalAlpha = strength * 0.8;
          ctx.strokeStyle = colorWithAlpha("#FFF7D8", 0.9);
          ctx.lineWidth = Math.max(0.8, 1.5 * scale * (1 - progress));
          ctx.beginPath();
          ctx.ellipse(cx, cy, radius * 0.6, radius * 0.6 * 0.32, 0, 0, TAU);
          ctx.stroke();
          ctx.restore();
        } else if (effect.type === "ring") {
          const radius = lerp(effect.r0, effect.r1, easeOutCubic(progress));
          const alpha = (1 - progress) * 0.9;
          const cx = sx(effect.x);
          const cy = sy(effect.y);
          ctx.save();
          if (effect.glow) {
            const glow = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius * scale * 1.1);
            glow.addColorStop(0, colorWithAlpha(effect.color, 0.16 * (1 - progress)));
            glow.addColorStop(0.6, colorWithAlpha(effect.color, 0.07 * (1 - progress)));
            glow.addColorStop(1, colorWithAlpha(effect.color, 0));
            ctx.fillStyle = glow;
            ctx.fillRect(cx - radius * scale * 1.1, cy - radius * scale * 1.1, radius * scale * 2.2, radius * scale * 2.2);
          }
          ctx.globalAlpha = alpha;
          ctx.strokeStyle = effect.color;
          ctx.shadowColor = effect.glow ? colorWithAlpha(effect.color, 0.55) : "transparent";
          ctx.shadowBlur = effect.glow ? 10 * scale : 0;
          ctx.lineWidth = Math.max(1, effect.width * scale);
          ctx.beginPath();
          ctx.ellipse(cx, cy, radius * scale, radius * scale * 0.33, 0, 0, TAU);
          ctx.stroke();
          ctx.shadowBlur = 0;
          ctx.globalAlpha = alpha * 0.38;
          ctx.lineWidth = Math.max(0.7, effect.width * 0.45 * scale);
          ctx.beginPath();
          ctx.ellipse(cx, cy, radius * 0.72 * scale, radius * 0.72 * scale * 0.33, 0, 0, TAU);
          ctx.stroke();
          ctx.restore();
        } else if (effect.type === "star") {
          const alpha = 1 - progress;
          ctx.save();
          ctx.globalAlpha = Math.max(0, alpha);
          ctx.fillStyle = effect.color;
          ctx.shadowColor = colorWithAlpha(effect.color, 0.75);
          ctx.shadowBlur = 7 * scale;
          const size = effect.size * scale * (1 - progress * 0.35);
          drawSparklePath(ctx, sx(effect.x), sy(effect.y), Math.max(0.5, size), effect.rotation);
          ctx.restore();
        } else if (effect.type === "text") {
          const alpha = Math.min(1, (1 - progress) * 2.35);
          const rise = easeOutCubic(progress) * 22 * scale;
          ctx.save();
          ctx.globalAlpha = Math.max(0, alpha);
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          const fontSize = Math.max(11, effect.size * scale);
          ctx.font = `800 ${fontSize}px "PingFang SC", "Microsoft YaHei UI", "Segoe UI", sans-serif`;
          const x = sx(effect.x);
          const y = sy(effect.y) - rise;
          if (effect.pill) {
            const metrics = ctx.measureText(effect.text);
            const boxW = metrics.width + fontSize * 1.1;
            const boxH = fontSize * 1.72;
            const boxX = x - boxW / 2;
            const boxY = y - boxH / 2;
            ctx.shadowColor = colorWithAlpha(effect.color, nightMode ? 0.32 : 0.24);
            ctx.shadowBlur = 12 * scale;
            roundRectPath(ctx, boxX, boxY, boxW, boxH, boxH / 2);
            ctx.fillStyle = nightMode ? "rgba(45, 36, 62, 0.9)" : "rgba(255, 250, 238, 0.93)";
            ctx.fill();
            ctx.shadowBlur = 0;
            ctx.strokeStyle = colorWithAlpha(effect.color, 0.7);
            ctx.lineWidth = Math.max(1, 1.1 * scale);
            ctx.stroke();
            const textGradient = ctx.createLinearGradient(0, y - fontSize * 0.6, 0, y + fontSize * 0.6);
            textGradient.addColorStop(0, mixColor(effect.color, "#FFF7D6", 0.62));
            textGradient.addColorStop(1, effect.color);
            ctx.fillStyle = textGradient;
            ctx.fillText(effect.text, x, y + 0.5);
          } else {
            ctx.lineWidth = Math.max(2, 3.2 * scale);
            ctx.strokeStyle = colorWithAlpha(nightMode ? "#1A1324" : art.ink, 0.42);
            ctx.strokeText(effect.text, x, y);
            ctx.shadowColor = colorWithAlpha(effect.color, 0.4);
            ctx.shadowBlur = 6 * scale;
            ctx.fillStyle = effect.color;
            ctx.fillText(effect.text, x, y);
          }
          ctx.restore();
        }
      });
    }

    /* ------------------------------------------------------------------------
     * 建筑绘制：地基 / 楼层 / 封顶星光
     * ---------------------------------------------------------------------- */
    function drawBaseArt(base) {
      const w = base.width;
      const h = base.height;
      const x = sx(base.x);
      const y = sy(0);
      if (y < -h - 60 || y > view.h + 180) return;
      const nightMode = theme.name === "night";
      const scale = view.scale;
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(scale, scale);
      const stoneGradient = ctx.createLinearGradient(0, -h, 0, 0);
      stoneGradient.addColorStop(0, art.stoneLight);
      stoneGradient.addColorStop(0.54, art.stone);
      stoneGradient.addColorStop(1, art.stoneDark);
      ctx.fillStyle = "rgba(25, 16, 10, 0.18)";
      ctx.beginPath();
      ctx.ellipse(0, 5, w * 0.52, 9, 0, 0, TAU);
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(-w / 2 + 5, -h + 11);
      ctx.quadraticCurveTo(-w / 2, -h + 6, -w / 2 + 12, -h + 4);
      ctx.lineTo(w / 2 - 12, -h + 4);
      ctx.quadraticCurveTo(w / 2, -h + 6, w / 2 - 5, -h + 11);
      ctx.lineTo(w / 2 - 15, -7);
      ctx.quadraticCurveTo(w / 2 - 17, 0, w / 2 - 28, 0);
      ctx.lineTo(-w / 2 + 28, 0);
      ctx.quadraticCurveTo(-w / 2 + 16, 0, -w / 2 + 15, -7);
      ctx.closePath();
      ctx.fillStyle = stoneGradient;
      ctx.fill();
      ctx.strokeStyle = colorWithAlpha(art.stoneDark, 0.8);
      ctx.lineWidth = 1.2;
      ctx.stroke();

      // 石缝与青苔
      ctx.strokeStyle = colorWithAlpha(art.stoneDark, 0.42);
      ctx.lineWidth = 0.9;
      for (let i = 0; i < 3; i += 1) {
        const lineY = -h + 22 + i * 17;
        ctx.beginPath();
        ctx.moveTo(-w / 2 + 18, lineY);
        ctx.quadraticCurveTo(-w * 0.1, lineY + 2.5, w * 0.06, lineY);
        ctx.moveTo(w * 0.18, lineY);
        ctx.quadraticCurveTo(w * 0.28, lineY - 1.5, w / 2 - 20, lineY + 0.5);
        ctx.stroke();
      }
      ctx.fillStyle = colorWithAlpha(art.leaf, 0.26);
      ctx.beginPath();
      ctx.ellipse(-w / 2 + 26, -17, 14, 5, -0.3, 0, TAU);
      ctx.ellipse(w / 2 - 31, -40, 10, 3.5, 0.15, 0, TAU);
      ctx.fill();

      // 顶部木栈道
      const deckGradient = ctx.createLinearGradient(0, -h, 0, -h + 15);
      deckGradient.addColorStop(0, art.woodLight);
      deckGradient.addColorStop(0.48, art.wood);
      deckGradient.addColorStop(1, art.woodEdge);
      ctx.fillStyle = deckGradient;
      roundRectPath(ctx, -w / 2 - 9, -h - 3, w + 18, 14, 5);
      ctx.fill();
      ctx.strokeStyle = colorWithAlpha(art.woodEdge, 0.6);
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = colorWithAlpha(art.woodEdge, 0.28);
      for (let i = 0; i < 9; i += 1) {
        ctx.fillRect(-w / 2 + 12 + i * ((w - 24) / 9), -h + 1, 1, 8);
      }

      // 前台汤池
      const poolGradient = ctx.createLinearGradient(0, -51, 0, -20);
      poolGradient.addColorStop(0, art.waterLight);
      poolGradient.addColorStop(0.35, art.water);
      poolGradient.addColorStop(1, art.waterDeep);
      ctx.fillStyle = "rgba(48, 29, 16, 0.22)";
      ctx.beginPath();
      ctx.ellipse(0, -26, 69, 17, 0, 0, TAU);
      ctx.fill();
      ctx.fillStyle = colorWithAlpha(art.woodEdge, 0.72);
      roundRectPath(ctx, -72, -42, 144, 28, 13);
      ctx.fill();
      ctx.fillStyle = poolGradient;
      ctx.beginPath();
      ctx.ellipse(0, -29, 62, 12.5, 0, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = colorWithAlpha(art.waterLight, 0.58);
      ctx.lineWidth = 1;
      for (let i = 0; i < 3; i += 1) {
        ctx.beginPath();
        ctx.ellipse(
          -24 + i * 24,
          -30 + Math.sin(state.time * 1.1 + i) * 1.2,
          15 - i * 2,
          2.5,
          0,
          0,
          TAU
        );
        ctx.stroke();
      }
      // 漂浮小橘子
      ctx.beginPath();
      ctx.arc(26, -31, 4.8, 0, TAU);
      ctx.fillStyle = art.orange;
      ctx.fill();
      ctx.strokeStyle = colorWithAlpha(art.woodEdge, 0.56);
      ctx.lineWidth = 0.8;
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(26, -36);
      ctx.quadraticCurveTo(28, -40, 31, -39);
      ctx.strokeStyle = art.leaf;
      ctx.lineWidth = 1.2;
      ctx.stroke();

      // 温泉招牌
      ctx.fillStyle = colorWithAlpha(art.woodEdge, 0.88);
      roundRectPath(ctx, -57, -69, 114, 19, 5);
      ctx.fill();
      ctx.strokeStyle = colorWithAlpha(art.gold, 0.55);
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = nightMode ? "#FFE1A0" : "#FFF2D4";
      ctx.font = '700 10.5px "PingFang SC", "Microsoft YaHei UI", sans-serif';
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("♨ 水豚温泉客栈", 0, -59.2);

      // 侧边灯笼柱
      [-1, 1].forEach((side) => {
        const postX = side * (w / 2 - 9);
        ctx.strokeStyle = colorWithAlpha(art.woodEdge, 0.8);
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(postX, -h + 6);
        ctx.lineTo(postX, -13);
        ctx.stroke();
        const lampY = -h + 35;
        const glow = ctx.createRadialGradient(postX, lampY, 0, postX, lampY, 24);
        glow.addColorStop(0, colorWithAlpha(art.glow, nightMode ? 0.52 : 0.3));
        glow.addColorStop(1, colorWithAlpha(art.glow, 0));
        ctx.fillStyle = glow;
        ctx.fillRect(postX - 24, lampY - 24, 48, 48);
        ctx.fillStyle = nightMode ? "#DF7B47" : art.lantern;
        ctx.beginPath();
        ctx.ellipse(postX, lampY, 7, 9, 0, 0, TAU);
        ctx.fill();
        ctx.fillStyle = colorWithAlpha(art.gold, 0.6);
        ctx.fillRect(postX - 5, lampY - 8.5, 10, 2);
        ctx.fillRect(postX - 5, lampY + 6.5, 10, 2);
      });

      // 热气
      ctx.globalAlpha = nightMode ? 0.35 : 0.46;
      ctx.strokeStyle = colorWithAlpha(art.towel, 0.9);
      ctx.lineWidth = 1.6;
      for (let i = 0; i < 4; i += 1) {
        const steamX = -36 + i * 24 + Math.sin(state.time * 0.8 + i) * 4;
        const steamY = -38 + Math.sin(state.time * 0.7 + i * 2) * 2;
        ctx.beginPath();
        ctx.moveTo(steamX, steamY);
        ctx.bezierCurveTo(steamX - 8, steamY - 10, steamX + 8, steamY - 17, steamX + 1, steamY - 25);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;

      // 底部石阶
      ctx.fillStyle = colorWithAlpha(art.stoneDark, 0.9);
      roundRectPath(ctx, -w * 0.32, -2, w * 0.64, 7, 3);
      ctx.fill();
      ctx.fillStyle = colorWithAlpha(art.stoneLight, 0.65);
      roundRectPath(ctx, -w * 0.25, 3, w * 0.5, 5, 2.5);
      ctx.fill();
      ctx.restore();
    }

    function floorHash(level, salt) {
      const value = Math.sin((Math.max(0, level) + 1) * 127.1 + (salt == null ? 0 : salt) * 311.7) * 43758.5453;
      return value - Math.floor(value);
    }

    function drawFloorArt(floor, options) {
      if (!floor) return;
      const opts = options || {};
      const w = floor.width;
      const h = floor.height;
      if (!Number.isFinite(w) || !Number.isFinite(h) || w <= 0 || h <= 0) return;
      const alpha = opts.alpha == null ? 1 : opts.alpha;
      if (alpha <= 0) return;
      const nightMode = theme.name === "night";
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(opts.x, opts.topY);
      if (opts.angle) ctx.rotate(opts.angle);
      ctx.scale(view.scale, view.scale);

      const bodyY = 8;
      const bodyH = h - 10;
      const bodyBottom = bodyY + bodyH;
      const panelX = -w / 2 + 15;
      const panelY = 20;
      const panelW = w - 30;
      const panelH = h - 30;
      const radius = 8;

      // 楼层底部柔和投影
      const shadowGradient = ctx.createRadialGradient(0, h + 3, 0, 0, h + 3, w * 0.48);
      shadowGradient.addColorStop(0, colorWithAlpha(art.shadow, 0.62));
      shadowGradient.addColorStop(0.62, colorWithAlpha(art.shadow, 0.26));
      shadowGradient.addColorStop(1, colorWithAlpha(art.shadow, 0));
      ctx.fillStyle = shadowGradient;
      ctx.beginPath();
      ctx.ellipse(0, h + 3, w * 0.46, 4.2, 0, 0, TAU);
      ctx.fill();

      // 主体暖木梁
      const bodyGradient = ctx.createLinearGradient(0, bodyY, 0, bodyBottom);
      bodyGradient.addColorStop(0, mixColor(art.woodLight, "#FFFFFF", nightMode ? 0.05 : 0.16));
      bodyGradient.addColorStop(0.22, art.woodLight);
      bodyGradient.addColorStop(0.62, art.wood);
      bodyGradient.addColorStop(1, art.woodDark);
      ctx.fillStyle = bodyGradient;
      roundRectPath(ctx, -w / 2, bodyY, w, bodyH, radius);
      ctx.fill();
      ctx.strokeStyle = colorWithAlpha(art.woodEdge, 0.82);
      ctx.lineWidth = 1.25;
      ctx.stroke();

      // 顶部受光与细腻木纹
      ctx.save();
      roundRectPath(ctx, -w / 2, bodyY, w, bodyH, radius);
      ctx.clip();
      const topSheen = ctx.createLinearGradient(0, bodyY, 0, bodyY + bodyH * 0.42);
      topSheen.addColorStop(0, colorWithAlpha("#FFFFFF", nightMode ? 0.08 : 0.2));
      topSheen.addColorStop(1, colorWithAlpha("#FFFFFF", 0));
      ctx.fillStyle = topSheen;
      ctx.fillRect(-w / 2, bodyY, w, bodyH * 0.45);
      ctx.strokeStyle = colorWithAlpha(art.woodLight, 0.22);
      ctx.lineWidth = 0.8;
      for (let i = 0; i < 3; i += 1) {
        const grainY = bodyY + 12 + i * (bodyH / 4.4);
        ctx.beginPath();
        ctx.moveTo(-w / 2 + 10, grainY);
        ctx.bezierCurveTo(-w * 0.2, grainY + 1.8, w * 0.16, grainY - 1.4, w / 2 - 10, grainY + 0.6);
        ctx.stroke();
      }
      ctx.restore();

      // 左右圆角立柱与铜箍
      [-1, 1].forEach((side) => {
        const postX = side < 0 ? -w / 2 + 2 : w / 2 - 11;
        const postGradient = ctx.createLinearGradient(postX, 0, postX + 9, 0);
        postGradient.addColorStop(0, art.woodDark);
        postGradient.addColorStop(0.5, mixColor(art.wood, art.woodLight, 0.32));
        postGradient.addColorStop(1, art.woodDark);
        ctx.fillStyle = postGradient;
        roundRectPath(ctx, postX, bodyY + 5, 9, bodyH - 13, 4.5);
        ctx.fill();
        ctx.strokeStyle = colorWithAlpha(art.woodEdge, 0.6);
        ctx.lineWidth = 0.7;
        ctx.stroke();
        ctx.fillStyle = colorWithAlpha(art.gold, 0.34);
        roundRectPath(ctx, postX - 0.5, bodyY + 7.5, 10, 2.2, 1.1);
        ctx.fill();
        roundRectPath(ctx, postX - 0.5, bodyBottom - 10, 10, 2.2, 1.1);
        ctx.fill();
      });

      // 柔和透光格子窗底
      const panelGradient = ctx.createLinearGradient(0, panelY, 0, panelY + panelH);
      panelGradient.addColorStop(0, nightMode ? art.paper : mixColor(art.paper, "#FFFFFF", 0.3));
      panelGradient.addColorStop(0.5, art.panel);
      panelGradient.addColorStop(1, art.paperShade);
      ctx.fillStyle = panelGradient;
      roundRectPath(ctx, panelX, panelY, panelW, panelH, 5);
      ctx.fill();

      // 窗内暖黄透光
      ctx.save();
      roundRectPath(ctx, panelX, panelY, panelW, panelH, 5);
      ctx.clip();
      const lampGlow = ctx.createRadialGradient(
        0,
        panelY + panelH * 0.56,
        2,
        0,
        panelY + panelH * 0.56,
        panelW * 0.82
      );
      lampGlow.addColorStop(0, colorWithAlpha(art.windowGlow, nightMode ? 0.64 : 0.32));
      lampGlow.addColorStop(0.5, colorWithAlpha(art.windowGlow, nightMode ? 0.24 : 0.11));
      lampGlow.addColorStop(1, colorWithAlpha(art.windowGlow, 0));
      ctx.fillStyle = lampGlow;
      ctx.fillRect(panelX, panelY, panelW, panelH);
      ctx.fillStyle = colorWithAlpha("#FFFDF4", nightMode ? 0.17 : 0.12);
      ctx.fillRect(panelX + 3, panelY + panelH * 0.27, panelW - 6, 1);
      ctx.fillRect(panelX + 3, panelY + panelH * 0.63, panelW - 6, 1);

      // 窗内主题小景 + 细腻格栅
      drawFloorVariant(floor, panelX, panelY, panelW, panelH);
      drawLattice(panelX, panelY, panelW, panelH);
      ctx.restore();

      // 双层窗框
      ctx.strokeStyle = colorWithAlpha(art.woodEdge, 0.84);
      ctx.lineWidth = 2.2;
      roundRectPath(ctx, panelX, panelY, panelW, panelH, 5);
      ctx.stroke();
      ctx.strokeStyle = colorWithAlpha(art.woodLight, 0.58);
      ctx.lineWidth = 0.85;
      roundRectPath(ctx, panelX + 2.4, panelY + 2.4, panelW - 4.8, panelH - 4.8, 3.5);
      ctx.stroke();

      // 底部横梁
      const beamGradient = ctx.createLinearGradient(0, h - 12, 0, h - 2);
      beamGradient.addColorStop(0, art.woodLight);
      beamGradient.addColorStop(0.45, art.wood);
      beamGradient.addColorStop(1, art.woodDark);
      ctx.fillStyle = beamGradient;
      roundRectPath(ctx, -w / 2 + 4, h - 11.5, w - 8, 8, 3.6);
      ctx.fill();
      ctx.strokeStyle = colorWithAlpha(art.woodEdge, 0.66);
      ctx.lineWidth = 0.8;
      ctx.stroke();
      ctx.fillStyle = colorWithAlpha("#FFF4D9", nightMode ? 0.1 : 0.2);
      ctx.fillRect(-w / 2 + 9, h - 10.4, w - 18, 1);
      ctx.fillStyle = colorWithAlpha(art.gold, 0.36);
      for (let i = -2; i <= 2; i += 1) {
        ctx.beginPath();
        ctx.arc(i * (w / 6), h - 7.4, 0.85, 0, TAU);
        ctx.fill();
      }

      // 微翘屋檐与檐下阴影
      const roofGradient = ctx.createLinearGradient(0, 0, 0, 17);
      roofGradient.addColorStop(0, mixColor(art.roofLight, "#FFFFFF", nightMode ? 0.05 : 0.14));
      roofGradient.addColorStop(0.46, art.roofLight);
      roofGradient.addColorStop(1, art.roof);
      ctx.fillStyle = roofGradient;
      ctx.beginPath();
      ctx.moveTo(-w / 2 - 15, 6.6);
      ctx.quadraticCurveTo(-w / 2 - 8, 3.2, -w / 2 + 7, 5.2);
      ctx.quadraticCurveTo(0, 2.4, w / 2 - 7, 5.2);
      ctx.quadraticCurveTo(w / 2 + 8, 3.2, w / 2 + 15, 6.6);
      ctx.quadraticCurveTo(w / 2 + 10, 12.5, w / 2 + 5, 15);
      ctx.quadraticCurveTo(0, 18.2, -w / 2 - 5, 15);
      ctx.quadraticCurveTo(-w / 2 - 10, 12.5, -w / 2 - 15, 6.6);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = colorWithAlpha(art.roofEdge, 0.72);
      ctx.lineWidth = 0.95;
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(-w / 2 + 2, 14.6);
      ctx.quadraticCurveTo(0, 17.8, w / 2 - 2, 14.6);
      ctx.lineTo(w / 2 - 2, 16.6);
      ctx.quadraticCurveTo(0, 19.6, -w / 2 + 2, 16.6);
      ctx.closePath();
      ctx.fillStyle = colorWithAlpha(art.roofEdge, 0.24);
      ctx.fill();

      ctx.strokeStyle = colorWithAlpha("#FFF1CE", nightMode ? 0.16 : 0.3);
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.moveTo(-w / 2 - 12, 7.4);
      ctx.quadraticCurveTo(-w / 2, 4.4, -w / 2 + 13, 6.4);
      ctx.quadraticCurveTo(0, 4.1, w / 2 - 13, 6.4);
      ctx.quadraticCurveTo(w / 2, 4.4, w / 2 + 12, 7.4);
      ctx.stroke();

      ctx.strokeStyle = colorWithAlpha(art.woodLight, 0.22);
      ctx.lineWidth = 0.8;
      for (let i = -3; i <= 3; i += 1) {
        const tileX = i * (w / 7.4);
        ctx.beginPath();
        ctx.moveTo(tileX, 6.6);
        ctx.quadraticCurveTo(tileX + 0.8, 10.4, tileX + 0.5, 14.8);
        ctx.stroke();
      }
      ctx.fillStyle = colorWithAlpha(art.gold, 0.7);
      [-1, 1].forEach((side) => {
        ctx.beginPath();
        ctx.arc(side * (w / 2 + 13.5), 7.2, 1.7, 0, TAU);
        ctx.fill();
      });

      // 随机点缀的小灯笼 / 小橘子招牌
      drawFloorCharm(floor, w, h, nightMode);

      // 楼层号木牌
      ctx.fillStyle = colorWithAlpha(art.woodEdge, 0.78);
      roundRectPath(ctx, w / 2 - 36, h - 21.5, 24, 11, 3.5);
      ctx.fill();
      ctx.strokeStyle = colorWithAlpha(art.gold, 0.34);
      ctx.lineWidth = 0.7;
      ctx.stroke();
      ctx.fillStyle = colorWithAlpha(art.gold, 0.84);
      ctx.font = '700 6.8px "PingFang SC", "Microsoft YaHei UI", sans-serif';
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(`${floor.level}F`, w / 2 - 24, h - 15.8);

      // 完美加固金色包角与封印
      if (floor.reinforced) {
        ctx.save();
        ctx.strokeStyle = colorWithAlpha(art.gold, 0.92);
        ctx.lineWidth = 1.9;
        ctx.shadowColor = colorWithAlpha(art.gold, 0.5);
        ctx.shadowBlur = 6;
        [-1, 1].forEach((side) => {
          ctx.beginPath();
          ctx.moveTo(side * (w / 2 - 1), bodyY + 9);
          ctx.lineTo(side * (w / 2 - 1), bodyY + 2.5);
          ctx.lineTo(side * (w / 2 - 7.5), bodyY + 2.5);
          ctx.moveTo(side * (w / 2 - 1), h - 15);
          ctx.lineTo(side * (w / 2 - 1), h - 8.5);
          ctx.lineTo(side * (w / 2 - 7.5), h - 8.5);
          ctx.stroke();
        });
        ctx.beginPath();
        ctx.arc(0, 17.2, 2.5, 0, TAU);
        ctx.fillStyle = colorWithAlpha(art.gold, 0.9);
        ctx.fill();
        ctx.strokeStyle = colorWithAlpha(art.woodEdge, 0.5);
        ctx.lineWidth = 0.7;
        ctx.stroke();
        ctx.restore();
      }

      // 吊装用的小铜环
      if (opts.held) {
        ctx.strokeStyle = colorWithAlpha(art.gold, 0.85);
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(0, 3.2, 3.2, 0, TAU);
        ctx.stroke();
        ctx.fillStyle = colorWithAlpha(art.gold, 0.58);
        ctx.beginPath();
        ctx.arc(0, 3.2, 1.1, 0, TAU);
        ctx.fill();
      }
      ctx.restore();
    }

    function drawLattice(panelX, panelY, panelW, panelH) {
      ctx.save();
      ctx.lineCap = "round";
      ctx.strokeStyle = colorWithAlpha(art.woodEdge, 0.42);
      ctx.lineWidth = 1.35;
      for (let i = 1; i <= 4; i += 1) {
        const x = panelX + (panelW / 5) * i;
        ctx.beginPath();
        ctx.moveTo(x, panelY + 2.5);
        ctx.lineTo(x, panelY + panelH - 2.5);
        ctx.stroke();
      }
      for (let i = 1; i <= 2; i += 1) {
        const y = panelY + (panelH / 3) * i;
        ctx.beginPath();
        ctx.moveTo(panelX + 2.5, y);
        ctx.lineTo(panelX + panelW - 2.5, y);
        ctx.stroke();
      }
      ctx.strokeStyle = colorWithAlpha(art.woodLight, 0.3);
      ctx.lineWidth = 0.65;
      for (let i = 1; i <= 4; i += 1) {
        const x = panelX + (panelW / 5) * i - 0.8;
        ctx.beginPath();
        ctx.moveTo(x, panelY + 3.5);
        ctx.lineTo(x, panelY + panelH - 3.5);
        ctx.stroke();
      }
      ctx.strokeStyle = colorWithAlpha(art.woodEdge, 0.2);
      ctx.lineWidth = 0.8;
      roundRectPath(ctx, panelX + 1.4, panelY + 1.4, panelW - 2.8, panelH - 2.8, 4);
      ctx.stroke();
      ctx.restore();
    }

    function drawFloorCharm(floor, w, h, nightMode) {
      const roll = floorHash(floor.level, 3.1);
      if (roll < 0.46) {
        drawFloorLantern(floor, w, h, nightMode);
      } else if (roll < 0.74) {
        drawFloorOrangeSign(floor, w, h, nightMode);
      }
    }

    function drawFloorLantern(floor, w, h, nightMode) {
      const side = floorHash(floor.level, 7.3) > 0.5 ? 1 : -1;
      const lanternX = side * (w / 2 - 8);
      const cordTop = 14;
      const lanternY = 30.5;
      const sway = state.reducedMotion ? 0 : Math.sin(state.time * 1.15 + floor.level) * 0.35;
      ctx.save();
      ctx.strokeStyle = colorWithAlpha(art.woodEdge, 0.72);
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.moveTo(lanternX, cordTop);
      ctx.quadraticCurveTo(lanternX + sway, cordTop + 8, lanternX + sway, lanternY - 9);
      ctx.stroke();

      const glow = ctx.createRadialGradient(lanternX, lanternY, 0, lanternX, lanternY, 22);
      glow.addColorStop(0, colorWithAlpha(art.glow, nightMode ? 0.46 : 0.26));
      glow.addColorStop(0.5, colorWithAlpha(art.glow, nightMode ? 0.16 : 0.08));
      glow.addColorStop(1, colorWithAlpha(art.glow, 0));
      ctx.fillStyle = glow;
      ctx.fillRect(lanternX - 22, lanternY - 22, 44, 44);

      ctx.save();
      ctx.translate(lanternX + sway, lanternY);
      const bodyGlow = ctx.createRadialGradient(-1.8, -2.5, 0.5, 0, 0, 9);
      bodyGlow.addColorStop(0, nightMode ? "#FFC07C" : "#FFB079");
      bodyGlow.addColorStop(0.58, nightMode ? "#E8784C" : art.lantern);
      bodyGlow.addColorStop(1, nightMode ? "#A84A3A" : "#C45A32");
      ctx.fillStyle = bodyGlow;
      ctx.beginPath();
      ctx.ellipse(0, 0, 6.2, 8.4, 0, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = colorWithAlpha(art.gold, 0.58);
      ctx.lineWidth = 0.65;
      for (let i = -1; i <= 1; i += 1) {
        ctx.beginPath();
        ctx.ellipse(0, 0, 6.2 - Math.abs(i) * 1.55, 8.4, 0, Math.PI * 0.12, Math.PI * 0.88);
        ctx.stroke();
      }
      ctx.fillStyle = art.woodEdge;
      roundRectPath(ctx, -5.1, -9.8, 10.2, 2.5, 1.2);
      ctx.fill();
      roundRectPath(ctx, -4.2, 7.2, 8.4, 2.2, 1.1);
      ctx.fill();
      ctx.strokeStyle = colorWithAlpha(art.gold, 0.76);
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(0, 9.4);
      ctx.quadraticCurveTo(0.8, 12, 0, 14.5);
      ctx.stroke();
      ctx.restore();
      ctx.restore();
    }

    function drawFloorOrangeSign(floor, w, h, nightMode) {
      const side = floorHash(floor.level, 5.7) > 0.5 ? 1 : -1;
      const signX = side * (w / 2 - 27);
      const boardY = 23;
      ctx.save();
      ctx.strokeStyle = colorWithAlpha(art.woodEdge, 0.6);
      ctx.lineWidth = 0.85;
      ctx.beginPath();
      ctx.moveTo(signX - 7, 14);
      ctx.lineTo(signX - 7, boardY - 4);
      ctx.moveTo(signX + 7, 14);
      ctx.lineTo(signX + 7, boardY - 4);
      ctx.stroke();

      ctx.fillStyle = colorWithAlpha(art.shadow, 0.5);
      roundRectPath(ctx, signX - 12.5, boardY - 3, 25, 19, 4);
      ctx.fill();
      const boardGradient = ctx.createLinearGradient(0, boardY - 4, 0, boardY + 14);
      boardGradient.addColorStop(0, art.woodLight);
      boardGradient.addColorStop(0.55, art.wood);
      boardGradient.addColorStop(1, art.woodDark);
      ctx.fillStyle = boardGradient;
      roundRectPath(ctx, signX - 12, boardY - 4, 24, 18, 4);
      ctx.fill();
      ctx.strokeStyle = colorWithAlpha(art.woodEdge, 0.82);
      ctx.lineWidth = 0.9;
      ctx.stroke();
      ctx.strokeStyle = colorWithAlpha(art.gold, 0.42);
      ctx.lineWidth = 0.6;
      roundRectPath(ctx, signX - 10, boardY - 2, 20, 14, 2.6);
      ctx.stroke();

      const fruitX = signX;
      const fruitY = boardY + 2.5;
      const fruitGlow = ctx.createRadialGradient(fruitX - 1.2, fruitY - 1.6, 0.5, fruitX, fruitY, 6);
      fruitGlow.addColorStop(0, "#FFE6A4");
      fruitGlow.addColorStop(0.55, art.orange);
      fruitGlow.addColorStop(1, "#D06A1C");
      ctx.fillStyle = fruitGlow;
      ctx.beginPath();
      ctx.arc(fruitX, fruitY, 4.2, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = colorWithAlpha(art.woodEdge, 0.4);
      ctx.lineWidth = 0.55;
      ctx.stroke();
      ctx.strokeStyle = art.leaf;
      ctx.lineWidth = 1.05;
      ctx.beginPath();
      ctx.moveTo(fruitX, fruitY - 4);
      ctx.quadraticCurveTo(fruitX + 3.6, fruitY - 7.2, fruitX + 6.4, fruitY - 5.6);
      ctx.stroke();
      ctx.fillStyle = colorWithAlpha(art.paper, nightMode ? 0.94 : 0.98);
      ctx.font = '800 5.2px "PingFang SC", "Microsoft YaHei UI", sans-serif';
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("蜜橘", signX, boardY + 10.6);
      ctx.restore();
    }

    function drawFloorVariant(floor, panelX, panelY, panelW, panelH) {
      const centerX = panelX + panelW / 2;
      const variant = floor.variant;
      const time = state.time;
      const nightMode = theme.name === "night";
      if (variant === "bath") {
        const waterTop = panelY + panelH * 0.43;
        const waterGrad = ctx.createLinearGradient(0, waterTop, 0, panelY + panelH);
        waterGrad.addColorStop(0, colorWithAlpha(art.waterLight, 0.94));
        waterGrad.addColorStop(0.45, art.water);
        waterGrad.addColorStop(1, art.waterDeep);
        ctx.fillStyle = waterGrad;
        ctx.fillRect(panelX, waterTop, panelW, panelY + panelH - waterTop);
        ctx.strokeStyle = colorWithAlpha(art.waterLight, 0.58);
        ctx.lineWidth = 0.8;
        for (let i = 0; i < 3; i += 1) {
          const rippleY = waterTop + 6 + i * 5;
          ctx.beginPath();
          ctx.ellipse(
            centerX - 16 + i * 14 + Math.sin(time * 1.1 + i) * 4,
            rippleY,
            15 - i * 2.5,
            1.6,
            0,
            0,
            TAU
          );
          ctx.stroke();
        }
        ctx.fillStyle = colorWithAlpha(art.woodEdge, 0.7);
        roundRectPath(ctx, panelX - 1, waterTop - 2, panelW + 2, 3.6, 2);
        ctx.fill();
        ctx.fillStyle = art.orange;
        ctx.beginPath();
        ctx.arc(centerX + 23, waterTop + 8, 3.7, 0, TAU);
        ctx.fill();
        ctx.fillStyle = colorWithAlpha(art.gold, 0.72);
        ctx.beginPath();
        ctx.arc(centerX + 21.8, waterTop + 6.6, 1.1, 0, TAU);
        ctx.fill();
        ctx.strokeStyle = colorWithAlpha(art.paper, 0.66);
        ctx.lineWidth = 1.1;
        for (let i = 0; i < 3; i += 1) {
          const steamX = centerX - 26 + i * 25 + Math.sin(time * 0.85 + i) * 3;
          ctx.beginPath();
          ctx.moveTo(steamX, waterTop - 2);
          ctx.bezierCurveTo(steamX - 4, panelY + 9, steamX + 5, panelY + 6, steamX + 1, panelY + 2);
          ctx.stroke();
        }
        ctx.fillStyle = colorWithAlpha(art.woodEdge, 0.76);
        roundRectPath(ctx, panelX + 5, panelY + 4, 27, 11, 3);
        ctx.fill();
        ctx.fillStyle = colorWithAlpha(art.paper, 0.92);
        ctx.font = '700 6.5px "PingFang SC", "Microsoft YaHei UI", sans-serif';
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("汤池", panelX + 18.5, panelY + 9.7);
      } else if (variant === "orange") {
        ctx.strokeStyle = colorWithAlpha(art.woodDark, 0.72);
        ctx.lineWidth = 0.9;
        ctx.beginPath();
        ctx.moveTo(centerX - 24, panelY + 2);
        ctx.lineTo(centerX - 24, panelY + 8);
        ctx.moveTo(centerX + 24, panelY + 2);
        ctx.lineTo(centerX + 24, panelY + 8);
        ctx.stroke();
        ctx.fillStyle = colorWithAlpha(art.wood, 0.95);
        roundRectPath(ctx, centerX - 31, panelY + 7, 62, 23, 4);
        ctx.fill();
        ctx.strokeStyle = colorWithAlpha(art.woodEdge, 0.82);
        ctx.lineWidth = 1.1;
        ctx.stroke();
        ctx.strokeStyle = colorWithAlpha(art.woodLight, 0.5);
        ctx.lineWidth = 0.7;
        ctx.strokeRect(centerX - 28, panelY + 9.5, 56, 18);
        const orangeGradient = ctx.createRadialGradient(
          centerX - 13,
          panelY + 14,
          1,
          centerX - 14,
          panelY + 18,
          9
        );
        orangeGradient.addColorStop(0, "#FFE09C");
        orangeGradient.addColorStop(0.52, art.orange);
        orangeGradient.addColorStop(1, "#C65A12");
        ctx.fillStyle = orangeGradient;
        ctx.beginPath();
        ctx.arc(centerX - 15, panelY + 18.5, 7.5, 0, TAU);
        ctx.fill();
        ctx.strokeStyle = "#9B4410";
        ctx.lineWidth = 0.75;
        ctx.stroke();
        ctx.strokeStyle = art.leaf;
        ctx.lineWidth = 1.35;
        ctx.beginPath();
        ctx.moveTo(centerX - 15, panelY + 11);
        ctx.quadraticCurveTo(centerX - 10, panelY + 7, centerX - 5, panelY + 9);
        ctx.stroke();
        ctx.fillStyle = nightMode ? "#FFE6AD" : art.ink;
        ctx.font = '800 7.5px "PingFang SC", "Microsoft YaHei UI", sans-serif';
        ctx.textAlign = "left";
        ctx.textBaseline = "middle";
        ctx.fillText("蜜橘", centerX + 1, panelY + 18);
        ctx.font = '700 5px "PingFang SC", "Microsoft YaHei UI", sans-serif';
        ctx.fillStyle = colorWithAlpha(nightMode ? art.paper : art.ink, 0.72);
        ctx.fillText("噜噜最爱", centerX + 1, panelY + 24);
      } else if (variant === "lulu") {
        // 3D 可爱风噜噜纪念圆章：直接使用预加载立绘，不再手绘 2D 椭圆水豚
        const faceX = centerX;
        const faceY = panelY + panelH * 0.5;
        const faceRadius = Math.min(14, panelH * 0.41);
        const bob = state.reducedMotion ? 0 : Math.sin(time * 1.35) * 0.6;
        ctx.save();
        ctx.translate(faceX, faceY + bob);

        const portraitGlow = ctx.createRadialGradient(0, 0, faceRadius * 0.5, 0, 0, faceRadius * 2.2);
        portraitGlow.addColorStop(0, colorWithAlpha(art.glow, nightMode ? 0.24 : 0.18));
        portraitGlow.addColorStop(1, colorWithAlpha(art.glow, 0));
        ctx.fillStyle = portraitGlow;
        ctx.fillRect(-faceRadius * 2.2, -faceRadius * 2.2, faceRadius * 4.4, faceRadius * 4.4);

        ctx.beginPath();
        ctx.arc(0, 0, faceRadius + 2.3, 0, TAU);
        ctx.fillStyle = nightMode ? "#F4E8D6" : "#FFFCF2";
        ctx.fill();
        ctx.strokeStyle = colorWithAlpha(art.gold, 0.72);
        ctx.lineWidth = 0.85;
        ctx.stroke();

        ctx.save();
        ctx.beginPath();
        ctx.arc(0, 0, faceRadius, 0, TAU);
        ctx.clip();
        const portraitReady = drawCroppedImage(ctx, luluAssets.balloon, -faceRadius, -faceRadius, faceRadius * 2, 0.38);
        if (!portraitReady) {
          const fallbackGradient = ctx.createLinearGradient(0, -faceRadius, 0, faceRadius);
          fallbackGradient.addColorStop(0, art.luluLight);
          fallbackGradient.addColorStop(1, art.lulu);
          ctx.fillStyle = fallbackGradient;
          ctx.fillRect(-faceRadius, -faceRadius, faceRadius * 2, faceRadius * 2);
          ctx.fillStyle = colorWithAlpha(art.towel, 0.94);
          ctx.font = '800 12px "PingFang SC", "Microsoft YaHei UI", sans-serif';
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText("噜", 0, 0.5);
        }
        ctx.restore();

        ctx.beginPath();
        ctx.arc(0, 0, faceRadius + 1.2, Math.PI * 1.06, Math.PI * 1.58);
        ctx.strokeStyle = colorWithAlpha("#FFFFFF", 0.52);
        ctx.lineWidth = 1;
        ctx.stroke();

        ctx.fillStyle = colorWithAlpha(art.gold, 0.86);
        drawSparklePath(ctx, -faceRadius - 4.5, -faceRadius + 2, 1.5, time * 0.8);
        drawSparklePath(ctx, faceRadius + 4.2, faceRadius - 4, 1.1, -time * 0.6);
        ctx.restore();
      } else {
        // 风铃 / 茶香窗
        ctx.strokeStyle = colorWithAlpha(art.woodDark, 0.72);
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.moveTo(centerX - 8, panelY + 3);
        ctx.lineTo(centerX - 8, panelY + 10);
        ctx.moveTo(centerX + 8, panelY + 3);
        ctx.lineTo(centerX + 8, panelY + 10);
        ctx.stroke();
        ctx.fillStyle = colorWithAlpha(art.wood, 0.88);
        roundRectPath(ctx, centerX - 12, panelY + 9, 24, 3.5, 2);
        ctx.fill();
        ctx.strokeStyle = colorWithAlpha(art.woodEdge, 0.8);
        ctx.lineWidth = 0.7;
        ctx.beginPath();
        ctx.moveTo(centerX, panelY + 12.5);
        ctx.lineTo(centerX, panelY + 18);
        ctx.stroke();
        const glassCenterY = panelY + 23;
        const glassGrad = ctx.createLinearGradient(centerX, glassCenterY - 6, centerX, glassCenterY + 6);
        glassGrad.addColorStop(0, "rgba(255, 248, 214, 0.78)");
        glassGrad.addColorStop(1, "rgba(124, 198, 193, 0.48)");
        ctx.fillStyle = glassGrad;
        ctx.beginPath();
        ctx.arc(centerX, glassCenterY, 5.8, 0, TAU);
        ctx.fill();
        ctx.strokeStyle = colorWithAlpha(art.gold, 0.76);
        ctx.lineWidth = 0.85;
        ctx.beginPath();
        ctx.arc(centerX, glassCenterY, 5.8, 0, TAU);
        ctx.stroke();
        const swayOffset = state.reducedMotion ? 0 : Math.sin(time * 1.3) * 1.5;
        ctx.strokeStyle = colorWithAlpha(art.paper, 0.78);
        ctx.beginPath();
        ctx.moveTo(centerX + swayOffset * 0.4, glassCenterY + 5.5);
        ctx.lineTo(centerX + swayOffset, panelY + 31);
        ctx.stroke();
        ctx.fillStyle = colorWithAlpha(art.paper, 0.84);
        roundRectPath(ctx, centerX - 4.5 + swayOffset, panelY + 30, 9, 3.5, 1);
        ctx.fill();
        ctx.fillStyle = colorWithAlpha(art.gold, 0.72);
        ctx.beginPath();
        ctx.arc(centerX, panelY + 13.5, 1.3, 0, TAU);
        ctx.fill();
      }
    }

    function drawSummitSparkle(topFloorObj, now) {
      if (!topFloorObj || state.perfectStreak < 2) return;
      const topScreen = sy(topFloorObj.bottomY + topFloorObj.height);
      if (topScreen < -40 || topScreen > view.h + 60) return;
      const x = sx(topFloorObj.x);
      const scale = view.scale;
      const bob = state.reducedMotion ? 0 : Math.sin(now * 2) * 2;
      const pulse = 0.62 + 0.38 * (0.5 + 0.5 * Math.sin(now * 2.6));
      ctx.save();
      ctx.translate(x, topScreen - 9 * scale + bob);
      const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, 20 * scale);
      glow.addColorStop(0, colorWithAlpha(art.gold, 0.32 * pulse));
      glow.addColorStop(0.5, colorWithAlpha(art.gold, 0.12 * pulse));
      glow.addColorStop(1, colorWithAlpha(art.gold, 0));
      ctx.fillStyle = glow;
      ctx.fillRect(-20 * scale, -20 * scale, 40 * scale, 40 * scale);
      ctx.fillStyle = colorWithAlpha(art.gold, 0.9 * pulse);
      drawSparklePath(ctx, 0, 0, 4.6 * scale, now * 0.4);
      ctx.restore();
    }

    /* ------------------------------------------------------------------------
     * 对外生命周期
     * ---------------------------------------------------------------------- */
    function destroy() {
      if (state.destroyed) return;
      state.destroyed = true;
      state.paused = true;
      stopLoop();
      clearLater();
      if (luluCheerTimer) {
        global.clearTimeout(luluCheerTimer);
        luluCheerTimer = 0;
      }
      if (state.toastTimer) {
        global.clearTimeout(state.toastTimer);
        state.toastTimer = 0;
      }
      if (resizeObserver && typeof resizeObserver.disconnect === "function") resizeObserver.disconnect();
      if (themeObserver && typeof themeObserver.disconnect === "function") themeObserver.disconnect();
      if (motionQuery && motionHandler && typeof motionQuery.removeEventListener === "function") {
        motionQuery.removeEventListener("change", motionHandler);
      }
      listeners.forEach((entry) => {
        try {
          entry.target.removeEventListener(entry.type, entry.handler, entry.options);
        } catch {
          // 目标已移除
        }
      });
      listeners.length = 0;
      if (audio) audio.destroy();
      floors = [];
      held = null;
      missFloor = null;
      effects = [];
      if (root.parentNode) root.parentNode.removeChild(root);
    }

    function pause() {
      if (state.destroyed) return;
      state.paused = true;
      stopLoop();
    }

    function resume() {
      if (state.destroyed) return;
      state.paused = false;
      state.lastFrame = 0;
      startLoop();
    }

    function onThemeChange() {
      applyThemeAndRedraw();
      return { name: theme.name, accent: theme.accent };
    }

    /* ------------------------------------------------------------------------
     * 初始化
     * ---------------------------------------------------------------------- */
    try {
      containerEl.appendChild(root);
    } catch {
      return noopApi;
    }

    try {
      motionQuery = global.matchMedia ? global.matchMedia("(prefers-reduced-motion: reduce)") : null;
      state.reducedMotion = Boolean(motionQuery && motionQuery.matches);
      if (motionQuery && typeof motionQuery.addEventListener === "function") {
        motionHandler = (event) => {
          state.reducedMotion = Boolean(event.matches);
        };
        motionQuery.addEventListener("change", motionHandler);
      }
    } catch {
      state.reducedMotion = false;
    }

    audio = createAudioKit(state.muted);
    applyThemeAndRedraw();
    resizeCanvas();
    refreshBestFromHost();

    for (const type of ["pointerdown", "pointerup", "click", "contextmenu"]) {
      listen(root, type, audio.unlockFromGesture, true);
    }

    /* Canvas pointer / 触屏操作 */
    listen(canvas, "pointerdown", (event) => {
      if (event.pointerType === "mouse" && event.button !== 0) return;
      if (event.cancelable) event.preventDefault();
      try {
        canvas.focus({ preventScroll: true });
      } catch {
        // 忽略聚焦失败
      }
      if (state.paused || state.overlayOpen) return;
      dropHeld();
    });

    /* 键盘：空格松钩，Enter / 空格可重开结算局 */
    listen(document, "keydown", (event) => {
      if (state.destroyed || state.paused || !isGameVisible()) return;
      if (isTypingTarget(event.target)) return;
      const isSpace = event.code === "Space" || event.key === " " || event.key === "Spacebar";
      if (!event.repeat && (isSpace || ["Enter", "m", "M"].includes(event.key))) {
        audio.unlockFromGesture();
      }
      if (isSpace) {
        if (state.overlayOpen) {
          event.preventDefault();
          restartGame();
          return;
        }
        event.preventDefault();
        dropHeld();
      } else if (event.key === "Enter" && state.overlayOpen) {
        event.preventDefault();
        restartGame();
      } else if ((event.key === "m" || event.key === "M") && !event.ctrlKey && !event.metaKey && !event.altKey) {
        event.preventDefault();
        toggleMute();
      }
    });

    listen(ui.mute, "click", toggleMute);
    listen(ui.restart, "click", () => restartGame());
    listen(ui.again, "click", () => restartGame());

    listen(document, "visibilitychange", () => {
      if (state.destroyed) return;
      if (document.hidden) {
        stopLoop();
      } else if (!state.paused) {
        state.lastFrame = 0;
        startLoop();
      }
    });

    listen(global, "resize", resizeCanvas, { passive: true });

    if (typeof global.ResizeObserver === "function") {
      resizeObserver = new ResizeObserver(() => resizeCanvas());
      resizeObserver.observe(stage);
    }

    if (typeof global.MutationObserver === "function") {
      themeObserver = new MutationObserver(() => applyThemeAndRedraw());
      try {
        themeObserver.observe(document.documentElement, {
          attributes: true,
          attributeFilter: ["data-theme"],
        });
        if (document.body) {
          themeObserver.observe(document.body, {
            attributes: true,
            attributeFilter: ["data-theme"],
          });
        }
      } catch {
        // 观察失败时仍支持宿主显式调用 onThemeChange
      }
    }

    resetGame({ silent: false });
    startLoop();

    return {
      destroy,
      pause,
      resume,
      onThemeChange,
    };
  }

  /* --------------------------------------------------------------------------
   * 插件注册（严格按 CapybaraGames 契约）
   * ------------------------------------------------------------------------ */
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
    id: "tower",
    name: "水豚叠木楼",
    subtitle: "温泉客栈盖楼",
    icon: "🏯",
    tagline: "吊钩摇摆精准落楼，完美对齐金光连击，盖出冲云温泉塔",
    controlsHint: "点击画布 / 按空格键松钩落楼",
    mount(containerEl, hostApi) {
      const instance = createTowerGame(containerEl, hostApi);
      return {
        destroy() {
          instance.destroy();
        },
        pause() {
          instance.pause();
        },
        resume() {
          instance.resume();
        },
        onThemeChange() {
          return instance.onThemeChange();
        },
      };
    },
  });
})(typeof window !== "undefined" ? window : globalThis);
