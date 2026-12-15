/*
 * 《大鱼吃小鱼 · 3D 珊瑚海》主角成长饰品渲染模块（fish_cosmetics.js）
 * -------------------------------------------------------------------------
 * 纯美观、零数值影响。所有饰品均绘制在主角局部坐标系中：
 *   +X = 鱼头方向，-X = 鱼尾方向，-Y = 鱼背 / 头顶方向。
 * 调用方已经 translate 到主角中心，并执行 scale(facing * sx, sy)，因此本
 * 模块只负责“锦上添花”，不读取、不修改任何游戏状态。
 *
 * 视觉语言：皮克斯 / 任天堂式柔和球面渐变、半透明丝绸与水晶、细腻高光、
 * 顺滑正弦飘动；不使用粗硬描边，不绘制任何文字。
 * ========================================================================= */
(function initFishCosmetics(root) {
  "use strict";

  if (!root) return;

  const TAU = Math.PI * 2;
  const VERSION = "1.0.0";

  const TIERS = Object.freeze([
    { level: 1, minRadius: 26, name: "珍珠腮饰 · 梦幻粉金小泡饰带" },
    { level: 2, minRadius: 40, name: "发光小海星 · 半透明彩虹丝绸背鳍" },
    { level: 3, minRadius: 58, name: "珍珠金链 · 流光珊瑚飘带" },
    { level: 4, minRadius: 80, name: "星辉水晶羽翼 · 环绕迷你星珠" },
    { level: 5, minRadius: 104, name: "黄金皇冠 · 流金星光光环" }
  ]);

  /* -----------------------------------------------------------------------
   * 四位主角的饰品落点微调。
   * 全部坐标均以主角半径 r 为单位；头饰刻意避开眼睛、氧气瓶与小橘子。
   * --------------------------------------------------------------------- */
  const SKIN_PROFILES = {
    ribbon: {
      cheek: { x: 0.25, y: 0.23, span: 0.48, sag: 0.10 },
      bubble: { x: -0.98, y: 0.16, len: 0.88, rise: 0.15, wave: 0.10 },
      star: { x: 0.05, y: -0.64, size: 0.19, rot: -0.30 },
      dorsal: { x: 0.04, y: -0.61, len: 1.08, rise: -0.44, midRise: 0.00, endRise: -0.16, width: 0.110, wave: 0.16 },
      necklace: { x: 0.18, y: 0.22, span: 0.55, drop: 0.24 },
      coral: { x: -0.80, y: 0.06, len: 1.04 },
      wing: { x: -0.16, y: -0.38 },
      crown: { x: 0.44, y: -0.72, size: 0.80 },
      halo: { x: 0.44, y: -0.73, rx: 0.52, ry: 0.15 }
    },
    clown: {
      cheek: { x: 0.30, y: 0.22, span: 0.46, sag: 0.10 },
      bubble: { x: -1.08, y: 0.20, len: 0.88, rise: 0.16, wave: 0.11 },
      star: { x: 0.08, y: -0.63, size: 0.18, rot: -0.50 },
      dorsal: { x: 0.02, y: -0.55, len: 1.06, rise: -0.42, midRise: 0.04, endRise: -0.12, width: 0.105, wave: 0.15 },
      necklace: { x: 0.20, y: 0.22, span: 0.52, drop: 0.23 },
      coral: { x: -0.78, y: 0.05, len: 1.08 },
      wing: { x: -0.26, y: -0.32 },
      crown: { x: 0.42, y: -0.83, size: 0.78 },
      halo: { x: 0.42, y: -0.85, rx: 0.50, ry: 0.14 }
    },
    betta: {
      cheek: { x: 0.34, y: 0.22, span: 0.45, sag: 0.10 },
      bubble: { x: -0.98, y: 0.22, len: 0.85, rise: 0.12, wave: 0.09 },
      star: { x: 0.12, y: -0.52, size: 0.18, rot: 0.20 },
      dorsal: { x: -0.03, y: -0.46, len: 1.02, rise: -0.35, midRise: 0.06, endRise: -0.10, width: 0.100, wave: 0.14 },
      necklace: { x: 0.22, y: 0.22, span: 0.50, drop: 0.22 },
      coral: { x: -0.70, y: 0.08, len: 1.00 },
      wing: { x: -0.24, y: -0.37 },
      crown: { x: 0.47, y: -0.73, size: 0.76 },
      halo: { x: 0.47, y: -0.75, rx: 0.49, ry: 0.14 }
    },
    capy: {
      cheek: { x: 0.34, y: 0.15, span: 0.40, sag: 0.08 },
      bubble: { x: -0.96, y: 0.14, len: 0.82, rise: 0.12, wave: 0.09 },
      star: { x: -0.02, y: -0.72, size: 0.17, rot: 0.15 },
      dorsal: { x: -0.45, y: -0.48, len: 0.98, rise: -0.26, midRise: 0.08, endRise: -0.02, width: 0.095, wave: 0.13 },
      necklace: { x: 0.18, y: 0.22, span: 0.46, drop: 0.20 },
      coral: { x: -0.62, y: 0.06, len: 0.98 },
      wing: { x: -0.34, y: -0.30 },
      crown: { x: 0.02, y: -1.00, size: 0.68 },
      halo: { x: 0.02, y: -1.01, rx: 0.43, ry: 0.12 }
    },
    dolphin: {
      cheek: { x: 0.30, y: 0.20, span: 0.46, sag: 0.09 },
      bubble: { x: -1.06, y: 0.16, len: 0.92, rise: 0.16, wave: 0.12 },
      star: { x: 0.02, y: -0.60, size: 0.18, rot: -0.24 },
      dorsal: { x: -0.02, y: -0.58, len: 1.12, rise: -0.42, midRise: 0.02, endRise: -0.14, width: 0.105, wave: 0.16 },
      necklace: { x: 0.20, y: 0.22, span: 0.50, drop: 0.22 },
      coral: { x: -0.84, y: 0.06, len: 1.06 },
      wing: { x: -0.18, y: -0.34 },
      crown: { x: 0.40, y: -0.78, size: 0.76 },
      halo: { x: 0.40, y: -0.79, rx: 0.49, ry: 0.14 }
    },
    koi: {
      cheek: { x: 0.28, y: 0.22, span: 0.48, sag: 0.10 },
      bubble: { x: -1.04, y: 0.18, len: 0.96, rise: 0.14, wave: 0.14 },
      star: { x: 0.06, y: -0.56, size: 0.19, rot: -0.35 },
      dorsal: { x: -0.04, y: -0.54, len: 1.16, rise: -0.38, midRise: 0.04, endRise: -0.16, width: 0.115, wave: 0.18 },
      necklace: { x: 0.18, y: 0.24, span: 0.52, drop: 0.24 },
      coral: { x: -0.82, y: 0.04, len: 1.12 },
      wing: { x: -0.22, y: -0.32 },
      crown: { x: 0.36, y: -0.76, size: 0.78 },
      halo: { x: 0.36, y: -0.77, rx: 0.50, ry: 0.14 }
    },
    turtle: {
      cheek: { x: 0.34, y: 0.18, span: 0.42, sag: 0.09 },
      bubble: { x: -0.96, y: 0.16, len: 0.84, rise: 0.12, wave: 0.09 },
      star: { x: -0.06, y: -0.64, size: 0.19, rot: 0.18 },
      dorsal: { x: -0.18, y: -0.56, len: 1.00, rise: -0.32, midRise: 0.06, endRise: -0.08, width: 0.100, wave: 0.14 },
      necklace: { x: 0.22, y: 0.22, span: 0.48, drop: 0.22 },
      coral: { x: -0.74, y: 0.08, len: 0.98 },
      wing: { x: -0.20, y: -0.36 },
      crown: { x: 0.38, y: -0.72, size: 0.74 },
      halo: { x: 0.38, y: -0.73, rx: 0.47, ry: 0.13 }
    }
  };

  /* 每位主角专属的升级外观主题色系（逐阶解锁更贴合自身气质的流光与丝带） */
  const SKIN_THEMES = {
    ribbon: {
      auraInner: "rgba(125,232,255,0.30)",
      auraOuter: "rgba(56,189,248,0)",
      silkPalette: ["#bae6fd", "#a5f3fc", "#e0f2fe", "#93c5fd", "#c4b5fd"],
      wingGlow: "rgba(155,235,255,0.44)",
      gemPalette: ["#ffffff", "#bae6fd", "#38bdf8", "#0369a1"],
      sparkleTint: "rgba(186,230,253,0.96)"
    },
    clown: {
      auraInner: "rgba(255,190,118,0.30)",
      auraOuter: "rgba(251,146,60,0)",
      silkPalette: ["#fed7aa", "#fef08a", "#fecdd3", "#fdba74", "#fde68a"],
      wingGlow: "rgba(255,214,158,0.42)",
      gemPalette: ["#ffffff", "#fed7aa", "#fb923c", "#c2410c"],
      sparkleTint: "rgba(254,215,170,0.96)"
    },
    betta: {
      auraInner: "rgba(216,232,255,0.32)",
      auraOuter: "rgba(165,180,252,0)",
      silkPalette: ["#e0e7ff", "#f1f5f9", "#ddd6fe", "#bae6fd", "#fbcfe8"],
      wingGlow: "rgba(224,231,255,0.46)",
      gemPalette: ["#ffffff", "#e0e7ff", "#a5b4fc", "#4338ca"],
      sparkleTint: "rgba(224,231,255,0.96)"
    },
    capy: {
      auraInner: "rgba(255,212,130,0.32)",
      auraOuter: "rgba(245,158,11,0)",
      silkPalette: ["#fef08a", "#fed7aa", "#fde68a", "#ffedd5", "#fca5a5"],
      wingGlow: "rgba(254,240,138,0.42)",
      gemPalette: ["#ffffff", "#fef08a", "#f59e0b", "#b45309"],
      sparkleTint: "rgba(254,240,138,0.96)"
    },
    dolphin: {
      auraInner: "rgba(103,232,249,0.32)",
      auraOuter: "rgba(14,165,233,0)",
      silkPalette: ["#a5f3fc", "#cffafe", "#bfdbfe", "#99f6e4", "#e0e7ff"],
      wingGlow: "rgba(165,243,252,0.46)",
      gemPalette: ["#ffffff", "#a5f3fc", "#06b6d4", "#0e7490"],
      sparkleTint: "rgba(165,243,252,0.96)"
    },
    koi: {
      auraInner: "rgba(253,186,116,0.34)",
      auraOuter: "rgba(239,68,68,0)",
      silkPalette: ["#fecaca", "#fef08a", "#fdba74", "#fda4af", "#fde047"],
      wingGlow: "rgba(254,215,170,0.46)",
      gemPalette: ["#fffbeb", "#fde047", "#ef4444", "#991b1b"],
      sparkleTint: "rgba(253,224,71,0.96)"
    },
    turtle: {
      auraInner: "rgba(110,231,183,0.30)",
      auraOuter: "rgba(16,185,129,0)",
      silkPalette: ["#a7f3d0", "#fef08a", "#99f6e4", "#bbf7d0", "#bae6fd"],
      wingGlow: "rgba(167,243,208,0.44)",
      gemPalette: ["#ffffff", "#a7f3d0", "#10b981", "#065f46"],
      sparkleTint: "rgba(167,243,208,0.96)"
    }
  };

  /* -----------------------------------------------------------------------
   * 基础小工具
   * --------------------------------------------------------------------- */
  function finite(value, fallback) {
    const n = Number(value);
    return Number.isFinite(n) ? n : fallback;
  }

  function clamp(value, lo, hi) {
    return value < lo ? lo : value > hi ? hi : value;
  }

  function withSave(ctx, paint) {
    ctx.save();
    try {
      paint();
    } catch (_) {
      /* 单个装饰细节失败绝不打断主渲染。 */
    } finally {
      try { ctx.restore(); } catch (_) {}
    }
  }

  function goldGradient(ctx, x0, y0, x1, y1, alpha) {
    const a = clamp(finite(alpha, 1), 0, 1);
    const g = ctx.createLinearGradient(x0, y0, x1, y1);
    g.addColorStop(0, "rgba(255,252,218," + a + ")");
    g.addColorStop(0.26, "rgba(255,229,139," + a + ")");
    g.addColorStop(0.58, "rgba(247,184,63," + a + ")");
    g.addColorStop(0.82, "rgba(219,137,24," + a + ")");
    g.addColorStop(1, "rgba(169,96,12," + a + ")");
    return g;
  }

  function isDrawable(img) {
    return Boolean(img) && ((Number(img.naturalWidth) || 0) > 0 || (Number(img.width) || 0) > 0);
  }

  function getSprite(spriteBank, name) {
    if (!spriteBank) return null;
    try {
      if (typeof spriteBank.get === "function") {
        const entry = spriteBank.get(name);
        if (!entry) return null;
        if (entry.img || entry.image) {
          const img = entry.img || entry.image;
          return isDrawable(img) ? img : null;
        }
        return isDrawable(entry) ? entry : null;
      }
      const direct = spriteBank[name];
      if (!direct) return null;
      const img = direct.img || direct.image || direct;
      return isDrawable(img) ? img : null;
    } catch (_) {
      return null;
    }
  }

  function bezPoint(p0, p1, p2, p3, t) {
    const u = 1 - t;
    const u2 = u * u;
    const u3 = u2 * u;
    const t2 = t * t;
    const t3 = t2 * t;
    return {
      x: u3 * p0.x + 3 * u2 * t * p1.x + 3 * u * t2 * p2.x + t3 * p3.x,
      y: u3 * p0.y + 3 * u2 * t * p1.y + 3 * u * t2 * p2.y + t3 * p3.y
    };
  }

  function bezTangent(p0, p1, p2, p3, t) {
    const u = 1 - t;
    return {
      x: 3 * u * u * (p1.x - p0.x) + 6 * u * t * (p2.x - p1.x) + 3 * t * t * (p3.x - p2.x),
      y: 3 * u * u * (p1.y - p0.y) + 6 * u * t * (p2.y - p1.y) + 3 * t * t * (p3.y - p2.y)
    };
  }

  function traceStarPath(ctx, spikes, outer, inner, rotation) {
    ctx.beginPath();
    for (let i = 0; i < spikes * 2; i++) {
      const radius = i % 2 === 0 ? outer : inner;
      const angle = rotation + (i * Math.PI) / spikes;
      const x = Math.cos(angle) * radius;
      const y = Math.sin(angle) * radius;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
  }

  function drawGem(ctx, x, y, radius, palette) {
    const colors = palette || ["#effcff", "#5fc8ff", "#2d62d8", "#13245f"];
    const g = ctx.createRadialGradient(
      x - radius * 0.35, y - radius * 0.42, radius * 0.05,
      x, y, radius
    );
    g.addColorStop(0, colors[0]);
    g.addColorStop(0.34, colors[1]);
    g.addColorStop(0.76, colors[2]);
    g.addColorStop(1, colors[3]);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, TAU);
    ctx.fill();

    ctx.fillStyle = "rgba(255,255,255,0.82)";
    ctx.beginPath();
    ctx.ellipse(
      x - radius * 0.28, y - radius * 0.34,
      radius * 0.30, radius * 0.18, -0.55, 0, TAU
    );
    ctx.fill();
  }

  function drawPearl(ctx, x, y, radius, warm) {
    if (radius <= 0.2) return;

    const glow = ctx.createRadialGradient(x, y, radius * 0.1, x, y, radius * 2.2);
    glow.addColorStop(0, warm ? "rgba(255,240,190,0.36)" : "rgba(255,232,244,0.32)");
    glow.addColorStop(1, "rgba(255,232,244,0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(x, y, radius * 2.2, 0, TAU);
    ctx.fill();

    const g = ctx.createRadialGradient(
      x - radius * 0.36, y - radius * 0.42, radius * 0.04,
      x, y, radius
    );
    g.addColorStop(0, "#ffffff");
    g.addColorStop(0.34, warm ? "#fff9e4" : "#fff6f7");
    g.addColorStop(0.72, warm ? "#ffe6ad" : "#ffd9e5");
    g.addColorStop(1, warm ? "rgba(218,149,43,0.72)" : "rgba(215,153,186,0.58)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, TAU);
    ctx.fill();

    ctx.fillStyle = "rgba(255,255,255,0.92)";
    ctx.beginPath();
    ctx.ellipse(
      x - radius * 0.30, y - radius * 0.36,
      radius * 0.24, radius * 0.15, -0.55, 0, TAU
    );
    ctx.fill();
  }

  function drawGoldBead(ctx, x, y, radius) {
    if (radius <= 0.2) return;
    const g = ctx.createRadialGradient(
      x - radius * 0.35, y - radius * 0.4, radius * 0.05,
      x, y, radius
    );
    g.addColorStop(0, "#fffbe0");
    g.addColorStop(0.42, "#ffe58c");
    g.addColorStop(0.82, "#e7a52b");
    g.addColorStop(1, "#a8650d");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, TAU);
    ctx.fill();

    ctx.fillStyle = "rgba(255,255,255,0.85)";
    ctx.beginPath();
    ctx.arc(x - radius * 0.3, y - radius * 0.32, radius * 0.24, 0, TAU);
    ctx.fill();
  }

  function drawSparkle(ctx, x, y, size, rotation, alpha, tint) {
    if (size <= 0.15) return;
    withSave(ctx, function () {
      ctx.translate(x, y);
      ctx.rotate(finite(rotation, 0));
      ctx.globalAlpha *= clamp(finite(alpha, 1), 0, 1);

      const halo = ctx.createRadialGradient(0, 0, 0, 0, 0, size * 2.4);
      halo.addColorStop(0, "rgba(255,252,221,0.86)");
      halo.addColorStop(0.34, "rgba(255,230,140,0.28)");
      halo.addColorStop(1, "rgba(255,220,96,0)");
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(0, 0, size * 2.4, 0, TAU);
      ctx.fill();

      const g = ctx.createRadialGradient(0, 0, 0, 0, 0, size);
      g.addColorStop(0, "#ffffff");
      g.addColorStop(0.42, tint || "rgba(255,243,178,0.96)");
      g.addColorStop(1, "rgba(255,221,94,0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(0, -size);
      ctx.quadraticCurveTo(size * 0.15, -size * 0.13, size, 0);
      ctx.quadraticCurveTo(size * 0.15, size * 0.13, 0, size);
      ctx.quadraticCurveTo(-size * 0.15, size * 0.13, -size, 0);
      ctx.quadraticCurveTo(-size * 0.15, -size * 0.13, 0, -size);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = "rgba(255,255,255,0.92)";
      ctx.beginPath();
      ctx.arc(0, 0, Math.max(0.6, size * 0.16), 0, TAU);
      ctx.fill();
    });
  }

  function drawBubble(ctx, x, y, radius, warm, t, phase) {
    if (radius <= 0.2) return;
    const shimmer = 0.72 + Math.sin(t * 4.2 + phase + x * 0.08) * 0.22;

    const glow = ctx.createRadialGradient(x, y, radius * 0.1, x, y, radius * 2.1);
    glow.addColorStop(0, warm ? "rgba(255,235,164,0.34)" : "rgba(255,210,236,0.34)");
    glow.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(x, y, radius * 2.1, 0, TAU);
    ctx.fill();

    const g = ctx.createRadialGradient(
      x - radius * 0.36, y - radius * 0.42, radius * 0.04,
      x, y, radius
    );
    g.addColorStop(0, "rgba(255,255,255,0.98)");
    g.addColorStop(0.34, warm ? "rgba(255,248,209,0.92)" : "rgba(255,235,247,0.92)");
    g.addColorStop(0.72, warm ? "rgba(255,197,91,0.62)" : "rgba(255,153,202,0.54)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, TAU);
    ctx.fill();

    ctx.strokeStyle = "rgba(255,255,255," + (0.46 * shimmer).toFixed(3) + ")";
    ctx.lineWidth = Math.max(0.55, radius * 0.14);
    ctx.beginPath();
    ctx.arc(x, y, radius * 0.82, -2.55, -1.05);
    ctx.stroke();

    ctx.fillStyle = "rgba(255,255,255,0.9)";
    ctx.beginPath();
    ctx.ellipse(
      x - radius * 0.30, y - radius * 0.34,
      radius * 0.18, radius * 0.11, -0.55, 0, TAU
    );
    ctx.fill();
  }

  /* -----------------------------------------------------------------------
   * 流光飘带：由中心贝塞尔曲线 + 动态宽度生成柔滑的半透明绸带。
   * palette 为 5 个渐变节点颜色；cfg 全部使用半径倍率。
   * --------------------------------------------------------------------- */
  function drawFlowRibbon(ctx, r, cfg, t, phase, palette, alpha, highlight) {
    const x0 = cfg.x * r;
    const y0 = cfg.y * r;
    const len = Math.max(r * 0.12, cfg.len * r);
    const width = Math.max(1.2, cfg.width * r);
    const wave = cfg.wave * r;
    const speed = finite(cfg.speed, 2.1);
    const localPhase = t * speed + phase + finite(cfg.phase, 0);

    const p0 = { x: x0, y: y0 };
    const p1 = {
      x: x0 - len * 0.27,
      y: y0 + cfg.rise * r + Math.sin(localPhase) * wave * 0.34
    };
    const p2 = {
      x: x0 - len * 0.68,
      y: y0 + cfg.midRise * r + Math.sin(localPhase + 1.15) * wave * 0.82
    };
    const p3 = {
      x: x0 - len,
      y: y0 + cfg.endRise * r + Math.sin(localPhase + 2.05) * wave
    };

    const samples = 18;
    const top = [];
    const bottom = [];
    const centers = [];

    for (let i = 0; i <= samples; i++) {
      const s = i / samples;
      const point = bezPoint(p0, p1, p2, p3, s);
      const tangent = bezTangent(p0, p1, p2, p3, s);
      const mag = Math.hypot(tangent.x, tangent.y) || 1;
      const nx = -tangent.y / mag;
      const ny = tangent.x / mag;

      const profile = 0.60 + 0.40 * Math.sin(Math.PI * Math.pow(s, 0.82));
      const taper = Math.pow(1 - s, 0.62);
      const half = (width * profile * taper + width * 0.045) * 0.5;

      top.push({ x: point.x + nx * half, y: point.y + ny * half });
      bottom.push({ x: point.x - nx * half, y: point.y - ny * half });
      centers.push({ x: point.x, y: point.y, half: half, nx: nx, ny: ny, s: s });
    }

    withSave(ctx, function () {
      ctx.globalAlpha *= clamp(alpha, 0, 1);

      const fill = ctx.createLinearGradient(x0, y0, p3.x, p3.y);
      for (let i = 0; i < palette.length; i++) {
        fill.addColorStop(i / (palette.length - 1), palette[i]);
      }

      ctx.beginPath();
      ctx.moveTo(top[0].x, top[0].y);
      for (let i = 1; i < top.length; i++) ctx.lineTo(top[i].x, top[i].y);
      for (let i = bottom.length - 1; i >= 0; i--) ctx.lineTo(bottom[i].x, bottom[i].y);
      ctx.closePath();
      ctx.fillStyle = fill;
      ctx.fill();

      // 柔和边缘辉光，避免出现硬邦邦的轮廓。
      ctx.strokeStyle = "rgba(255,255,255,0.16)";
      ctx.lineWidth = Math.max(0.7, r * 0.008);
      ctx.beginPath();
      ctx.moveTo(top[0].x, top[0].y);
      for (let i = 1; i < top.length; i++) ctx.lineTo(top[i].x, top[i].y);
      ctx.stroke();

      if (highlight !== false) {
        // 沿飘带中脊叠一条极淡的珠光，制造丝绸体积感。
        ctx.strokeStyle = "rgba(255,255,255,0.24)";
        ctx.lineWidth = Math.max(0.8, width * 0.16);
        ctx.beginPath();
        for (let i = 1; i < centers.length - 1; i++) {
          const c = centers[i];
          const px = c.x + c.nx * c.half * 0.28;
          const py = c.y + c.ny * c.half * 0.28;
          if (i === 1) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.stroke();
      }

      drawSparkle(
        ctx,
        p3.x + r * 0.015,
        p3.y - r * 0.01,
        r * 0.036,
        t * 0.5 + phase,
        0.54,
        "rgba(255,242,182,0.9)"
      );
      drawSparkle(
        ctx,
        centers[Math.floor(samples * 0.58)].x,
        centers[Math.floor(samples * 0.58)].y,
        r * 0.023,
        -t * 0.35 + phase,
        0.40,
        "rgba(225,255,250,0.95)"
      );
    });
  }

  /* -----------------------------------------------------------------------
   * 一阶：珍珠腮饰 + 尾后粉金小泡饰带
   * --------------------------------------------------------------------- */
  function drawCheekJewels(ctx, r, cfg, t, phase) {
    const p0 = {
      x: (cfg.x + cfg.span * 0.46) * r,
      y: (cfg.y - 0.02) * r
    };
    const p1 = {
      x: (cfg.x - cfg.span * 0.58) * r,
      y: (cfg.y + cfg.sag + 0.07) * r
    };
    const cp = {
      x: (cfg.x - cfg.span * 0.04) * r,
      y: (cfg.y + cfg.sag + 0.17) * r
    };

    withSave(ctx, function () {
      // 腮边柔粉微光
      const glow = ctx.createRadialGradient(
        (cfg.x + 0.02) * r, (cfg.y + 0.08) * r, r * 0.02,
        (cfg.x + 0.02) * r, (cfg.y + 0.08) * r, r * 0.30
      );
      glow.addColorStop(0, "rgba(255,214,231,0.24)");
      glow.addColorStop(1, "rgba(255,214,231,0)");
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc((cfg.x + 0.02) * r, (cfg.y + 0.08) * r, r * 0.30, 0, TAU);
      ctx.fill();

      // 纤细金丝托底
      ctx.strokeStyle = "rgba(255,220,137,0.62)";
      ctx.lineWidth = Math.max(0.75, r * 0.012);
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      ctx.quadraticCurveTo(cp.x, cp.y, p1.x, p1.y);
      ctx.stroke();

      const pearlCount = 5;
      for (let i = 0; i < pearlCount; i++) {
        const s = i / (pearlCount - 1);
        const u = 1 - s;
        const x = u * u * p0.x + 2 * u * s * cp.x + s * s * p1.x;
        const y = u * u * p0.y + 2 * u * s * cp.y + s * s * p1.y;
        const wiggle = Math.sin(t * 2.6 + phase + i * 0.55) * r * 0.005;
        const radius = r * (0.050 + 0.014 * Math.sin(Math.PI * s));

        if (i > 0) {
          drawGoldBead(ctx, x + r * 0.014, y - r * 0.016, r * 0.017);
        }
        drawPearl(ctx, x, y + wiggle, radius, i === 2 || i === 4);
      }

      // 腮后的小金珠流苏
      drawGoldBead(ctx, p1.x + r * 0.03, p1.y + r * 0.055, r * 0.020);
      drawGoldBead(ctx, p1.x + r * 0.055, p1.y + r * 0.090, r * 0.014);
    });
  }

  function drawBubbleSash(ctx, r, cfg, t, phase) {
    const palette = ["#fff9ef", "#ffd9ea", "#ffc47d", "#ff9dca", "#ffe2a2"];
    drawFlowRibbon(
      ctx, r,
      {
        x: cfg.x,
        y: cfg.y,
        len: cfg.len,
        rise: cfg.rise * 0.55,
        midRise: cfg.rise,
        endRise: cfg.rise * 1.2,
        width: 0.082,
        wave: cfg.wave,
        speed: 2.75
      },
      t, phase, palette, 0.30, true
    );

    const startX = cfg.x * r;
    const startY = cfg.y * r;
    const endX = (cfg.x - cfg.len) * r;
    const endY = (cfg.y + cfg.rise) * r;
    const ctrlX = (startX + endX) * 0.5;
    const ctrlY = (startY + endY) * 0.5 + cfg.wave * r * 0.9;

    for (let i = 0; i < 9; i++) {
      const s = i / 8;
      const u = 1 - s;
      const sway = Math.sin(t * 3.25 + phase + i * 0.62) * r * 0.018;
      const x = u * u * startX + 2 * u * s * ctrlX + s * s * endX;
      const y = u * u * startY + 2 * u * s * ctrlY + s * s * endY + sway;
      const bubbleR = r * (0.066 - s * 0.023 + 0.012 * Math.sin(i * 1.7 + phase));
      drawBubble(ctx, x, y, bubbleR, i % 2 === 0, t, phase);
      if (i === 2 || i === 6) {
        drawGoldBead(ctx, x + r * 0.035, y - r * 0.020, r * 0.013);
      }
    }

    drawSparkle(
      ctx,
      endX - r * 0.03,
      endY + Math.sin(t * 2.2 + phase) * r * 0.02,
      r * 0.035,
      t * 0.4 + phase,
      0.60,
      "rgba(255,232,164,0.94)"
    );
  }

  /* -----------------------------------------------------------------------
   * 二阶：立体发光小海星 + 半透明彩虹丝绸背鳍
   * --------------------------------------------------------------------- */
  function drawStarfish(ctx, r, cfg, t, phase) {
    const x = cfg.x * r;
    const y = cfg.y * r;
    const size = cfg.size * r;

    withSave(ctx, function () {
      ctx.translate(x, y);
      ctx.rotate(cfg.rot + Math.sin(t * 1.9 + phase) * 0.07);

      const glow = ctx.createRadialGradient(0, 0, size * 0.12, 0, 0, size * 2.15);
      glow.addColorStop(0, "rgba(255,247,186,0.88)");
      glow.addColorStop(0.42, "rgba(255,212,92,0.30)");
      glow.addColorStop(1, "rgba(255,205,80,0)");
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, 0, size * 2.15, 0, TAU);
      ctx.fill();

      traceStarPath(ctx, 5, size, size * 0.46, -Math.PI / 2);
      const body = ctx.createLinearGradient(0, -size, 0, size * 0.9);
      body.addColorStop(0, "#fffbd3");
      body.addColorStop(0.28, "#ffe58a");
      body.addColorStop(0.62, "#ffb83d");
      body.addColorStop(0.88, "#f68b28");
      body.addColorStop(1, "#c95b12");
      ctx.fillStyle = body;
      ctx.fill();

      // 中心球面高光，让海星像软糖一样立体。
      ctx.save();
      ctx.scale(0.58, 0.58);
      ctx.translate(-size * 0.10, -size * 0.12);
      traceStarPath(ctx, 5, size, size * 0.44, -Math.PI / 2);
      const face = ctx.createRadialGradient(
        -size * 0.12, -size * 0.18, size * 0.02,
        0, 0, size
      );
      face.addColorStop(0, "rgba(255,255,246,0.92)");
      face.addColorStop(0.55, "rgba(255,244,173,0.44)");
      face.addColorStop(1, "rgba(255,187,54,0.04)");
      ctx.fillStyle = face;
      ctx.fill();
      ctx.restore();

      // 五枚圆润珠光小尖与中心暖光，避免硬朗尖角感。
      for (let i = 0; i < 5; i++) {
        const angle = -Math.PI / 2 + (i * TAU) / 5;
        const tx = Math.cos(angle) * size * 0.77;
        const ty = Math.sin(angle) * size * 0.77;
        ctx.fillStyle = "rgba(255,252,224,0.66)";
        ctx.beginPath();
        ctx.arc(tx, ty, size * 0.095, 0, TAU);
        ctx.fill();
      }

      ctx.fillStyle = "rgba(255,255,255,0.72)";
      ctx.beginPath();
      ctx.arc(-size * 0.22, -size * 0.30, size * 0.11, 0, TAU);
      ctx.fill();

      // 发饰金针 + 两枚坠珠
      drawGoldBead(ctx, -size * 0.10, size * 0.88, size * 0.10);
      drawPearl(ctx, size * 0.04, size * 1.02, size * 0.105, false);
      drawPearl(ctx, size * 0.16, size * 1.17, size * 0.078, true);
    });
  }

  function drawDorsalSilk(ctx, r, cfg, t, phase, theme) {
    const palette = (theme && theme.silkPalette) || ["#bdfbff", "#bffff0", "#fff0ae", "#ffc2e1", "#d7b8ff"];
    drawFlowRibbon(
      ctx, r,
      {
        x: cfg.x,
        y: cfg.y,
        len: cfg.len,
        rise: cfg.rise,
        midRise: cfg.midRise,
        endRise: cfg.endRise,
        width: cfg.width,
        wave: cfg.wave,
        speed: 1.85
      },
      t, phase, palette, 0.44, true
    );

    // 第二层更薄、更长的虹彩纱，随相位错开轻摆。
    drawFlowRibbon(
      ctx, r,
      {
        x: cfg.x - 0.025,
        y: cfg.y + 0.035,
        len: cfg.len * 0.90,
        rise: cfg.rise * 0.82,
        midRise: cfg.midRise + 0.10,
        endRise: cfg.endRise + 0.16,
        width: cfg.width * 0.62,
        wave: cfg.wave * 1.22,
        speed: 2.15,
        phase: 0.85
      },
      t, phase, ["#d7fbff", "#d9fff2", "#fff7c7", "#ffd5ea", "#e8d4ff"], 0.25, false
    );

    for (let i = 0; i < 3; i++) {
      const s = 0.30 + i * 0.23;
      drawSparkle(
        ctx,
        (cfg.x - cfg.len * s) * r,
        (cfg.y + cfg.midRise * s - 0.16 + Math.sin(t * 2.1 + phase + i) * 0.06) * r,
        r * (0.022 + i * 0.006),
        t * 0.3 + i,
        0.42,
        "rgba(255,255,235,0.95)"
      );
    }
  }

  /* -----------------------------------------------------------------------
   * 三阶：颈腹珍珠金链 + 两道流光珊瑚飘带
   * --------------------------------------------------------------------- */
  function drawNecklace(ctx, r, cfg, t, phase) {
    const x0 = (cfg.x + cfg.span * 0.52) * r;
    const y0 = cfg.y * r;
    const x1 = (cfg.x - cfg.span * 0.54) * r;
    const y1 = (cfg.y + 0.03) * r;
    const cx = (cfg.x - cfg.span * 0.01) * r;
    const cy = (cfg.y + cfg.drop) * r;

    withSave(ctx, function () {
      const glow = ctx.createRadialGradient(cx, cy, r * 0.02, cx, cy, r * 0.46);
      glow.addColorStop(0, "rgba(255,236,169,0.20)");
      glow.addColorStop(1, "rgba(255,236,169,0)");
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.46, 0, TAU);
      ctx.fill();

      // 链身暗部柔光 + 金色主线
      ctx.strokeStyle = "rgba(111,55,9,0.20)";
      ctx.lineWidth = Math.max(2.2, r * 0.033);
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.quadraticCurveTo(cx, cy, x1, y1);
      ctx.stroke();

      ctx.strokeStyle = goldGradient(ctx, x0, y0, x1, y1, 0.92);
      ctx.lineWidth = Math.max(0.9, r * 0.014);
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.quadraticCurveTo(cx, cy, x1, y1);
      ctx.stroke();

      const beadCount = 9;
      let pendant = null;
      for (let i = 0; i < beadCount; i++) {
        const s = i / (beadCount - 1);
        const u = 1 - s;
        const x = u * u * x0 + 2 * u * s * cx + s * s * x1;
        const y = u * u * y0 + 2 * u * s * cy + s * s * y1;
        const breathe = Math.sin(t * 2.4 + phase + i * 0.5) * r * 0.004;

        if (i % 2 === 0) {
          drawPearl(ctx, x, y + breathe, r * (0.042 + 0.009 * Math.sin(Math.PI * s)), i === 4);
        } else {
          drawGoldBead(ctx, x, y + breathe, r * 0.020);
        }
        if (i === 4) pendant = { x: x, y: y };
      }

      if (pendant) {
        const drop = r * 0.11;
        const px = pendant.x;
        const py = pendant.y + r * 0.020;

        ctx.strokeStyle = "rgba(255,218,121,0.88)";
        ctx.lineWidth = Math.max(0.8, r * 0.012);
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(px, py + drop * 0.55);
        ctx.stroke();

        drawGoldBead(ctx, px, py + drop * 0.16, r * 0.022);
        withSave(ctx, function () {
          ctx.translate(px, py + drop * 0.88);
          const gem = ctx.createLinearGradient(0, -drop * 0.58, 0, drop * 0.58);
          gem.addColorStop(0, "rgba(255,247,235,0.98)");
          gem.addColorStop(0.34, "rgba(255,190,216,0.94)");
          gem.addColorStop(0.76, "rgba(255,105,160,0.84)");
          gem.addColorStop(1, "rgba(180,43,105,0.72)");
          ctx.fillStyle = gem;
          ctx.beginPath();
          ctx.moveTo(0, -drop * 0.62);
          ctx.quadraticCurveTo(drop * 0.44, -drop * 0.16, drop * 0.28, drop * 0.18);
          ctx.quadraticCurveTo(drop * 0.13, drop * 0.52, 0, drop * 0.62);
          ctx.quadraticCurveTo(-drop * 0.13, drop * 0.52, -drop * 0.28, drop * 0.18);
          ctx.quadraticCurveTo(-drop * 0.44, -drop * 0.16, 0, -drop * 0.62);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = "rgba(255,255,255,0.78)";
          ctx.beginPath();
          ctx.ellipse(-drop * 0.09, -drop * 0.18, drop * 0.075, drop * 0.15, 0.5, 0, TAU);
          ctx.fill();
        });
      }
    });
  }

  function drawCoralStreamers(ctx, r, cfg, t, phase) {
    drawFlowRibbon(
      ctx, r,
      {
        x: cfg.x,
        y: cfg.y,
        len: cfg.len,
        rise: -0.10,
        midRise: 0.17,
        endRise: 0.34,
        width: 0.135,
        wave: 0.18,
        speed: 2.0
      },
      t, phase,
      ["#fff2c4", "#ffd08a", "#ff9a82", "#ff6f9e", "#ffb75c"],
      0.56, true
    );

    drawFlowRibbon(
      ctx, r,
      {
        x: cfg.x + 0.035,
        y: cfg.y + 0.055,
        len: cfg.len * 1.12,
        rise: -0.02,
        midRise: 0.27,
        endRise: 0.06,
        width: 0.085,
        wave: 0.22,
        speed: 2.38,
        phase: 1.1
      },
      t, phase,
      ["#ffecc9", "#ffc28d", "#ff8f8f", "#f56ca6", "#ffd17a"],
      0.42, false
    );

    // 飘带边缘的珊瑚流光珠
    for (let i = 0; i < 3; i++) {
      const s = 0.18 + i * 0.27;
      const x = (cfg.x - cfg.len * s) * r;
      const y = (cfg.y + 0.12 + Math.sin(t * 2.3 + phase + i * 1.2) * 0.16) * r;
      drawBubble(ctx, x, y, r * (0.022 + i * 0.004), i % 2 === 1, t, phase);
    }
  }

  /* -----------------------------------------------------------------------
   * 四阶：星辉水晶羽翼鳍 + 环绕迷你星珠
   * --------------------------------------------------------------------- */
  function drawCrystalFeather(ctx, r, bx, by, angle, length, width, alpha, warm, t, phase) {
    const sway = Math.sin(t * 2.0 + phase + angle * 1.9) * 0.034;
    const a = angle + sway;
    const cos = Math.cos(a);
    const sin = Math.sin(a);
    const nx = -sin;
    const ny = cos;
    const tx = bx + cos * length;
    const ty = by + sin * length;

    withSave(ctx, function () {
      ctx.globalAlpha *= clamp(alpha, 0, 1);

      const grad = ctx.createLinearGradient(bx, by, tx, ty);
      if (warm) {
        grad.addColorStop(0, "rgba(255,255,255,0.10)");
        grad.addColorStop(0.34, "rgba(255,242,187,0.30)");
        grad.addColorStop(0.76, "rgba(255,190,119,0.46)");
        grad.addColorStop(1, "rgba(255,247,214,0.72)");
      } else {
        grad.addColorStop(0, "rgba(255,255,255,0.09)");
        grad.addColorStop(0.32, "rgba(192,248,255,0.28)");
        grad.addColorStop(0.68, "rgba(139,200,255,0.40)");
        grad.addColorStop(1, "rgba(213,195,255,0.68)");
      }

      const c1x = bx + cos * length * 0.23 - nx * width;
      const c1y = by + sin * length * 0.23 - ny * width;
      const c2x = bx + cos * length * 0.68 - nx * width * 0.44;
      const c2y = by + sin * length * 0.68 - ny * width * 0.44;
      const c3x = bx + cos * length * 0.68 + nx * width * 0.50;
      const c3y = by + sin * length * 0.68 + ny * width * 0.50;
      const c4x = bx + cos * length * 0.22 + nx * width * 0.62;
      const c4y = by + sin * length * 0.22 + ny * width * 0.62;

      ctx.beginPath();
      ctx.moveTo(bx, by);
      ctx.bezierCurveTo(c1x, c1y, c2x, c2y, tx, ty);
      ctx.bezierCurveTo(c3x, c3y, c4x, c4y, bx, by);
      ctx.closePath();
      ctx.fillStyle = grad;
      ctx.fill();

      // 晶面细高光与尖端星芒，均使用极细柔光。
      ctx.strokeStyle = warm ? "rgba(255,255,232,0.34)" : "rgba(245,255,255,0.32)";
      ctx.lineWidth = Math.max(0.65, r * 0.008);
      ctx.beginPath();
      ctx.moveTo(bx + nx * width * 0.16, by + ny * width * 0.16);
      ctx.quadraticCurveTo(
        bx + cos * length * 0.56 + nx * width * 0.20,
        by + sin * length * 0.56 + ny * width * 0.20,
        tx - cos * length * 0.07,
        ty - sin * length * 0.07
      );
      ctx.stroke();

      drawSparkle(
        ctx,
        tx,
        ty,
        r * (0.019 + length / r * 0.008),
        t * 0.32 + phase + a,
        0.45,
        warm ? "rgba(255,241,180,0.95)" : "rgba(224,247,255,0.96)"
      );
    });
  }

  function drawCrystalWings(ctx, r, cfg, t, phase, theme) {
    const bx = cfg.x * r;
    const by = cfg.y * r;

    withSave(ctx, function () {
      const baseGlow = ctx.createRadialGradient(bx, by, r * 0.02, bx, by, r * 0.72);
      baseGlow.addColorStop(0, (theme && theme.wingGlow) || "rgba(228,253,255,0.42)");
      baseGlow.addColorStop(0.42, "rgba(172,225,255,0.16)");
      baseGlow.addColorStop(1, "rgba(172,225,255,0)");
      ctx.fillStyle = baseGlow;
      ctx.beginPath();
      ctx.arc(bx, by, r * 0.72, 0, TAU);
      ctx.fill();

      // 上翼：五片渐次展开的水晶羽，略微错开长短。
      const upper = [
        { a: -2.58, l: 0.86, w: 0.125, alpha: 0.35, warm: false },
        { a: -2.36, l: 1.05, w: 0.145, alpha: 0.42, warm: false },
        { a: -2.12, l: 1.19, w: 0.155, alpha: 0.48, warm: false },
        { a: -1.89, l: 1.11, w: 0.132, alpha: 0.42, warm: true },
        { a: -1.66, l: 0.95, w: 0.115, alpha: 0.36, warm: true }
      ];
      // 下翼：四片较短的水晶羽，形成对称的一对。
      const lower = [
        { a: 2.48, l: 0.67, w: 0.105, alpha: 0.31, warm: true },
        { a: 2.67, l: 0.79, w: 0.120, alpha: 0.37, warm: false },
        { a: 2.86, l: 0.90, w: 0.115, alpha: 0.41, warm: false },
        { a: 3.05, l: 0.78, w: 0.092, alpha: 0.34, warm: true }
      ];

      for (let i = 0; i < upper.length; i++) {
        const f = upper[i];
        drawCrystalFeather(
          ctx, r,
          bx - r * 0.015 * i,
          by + r * 0.010 * i,
          f.a,
          r * f.l,
          r * f.w,
          f.alpha,
          f.warm,
          t,
          phase + i * 0.18
        );
      }

      for (let i = 0; i < lower.length; i++) {
        const f = lower[i];
        drawCrystalFeather(
          ctx, r,
          bx + r * 0.010 * i,
          by + r * 0.020 * i,
          f.a,
          r * f.l,
          r * f.w,
          f.alpha,
          f.warm,
          t,
          phase + 1.4 + i * 0.22
        );
      }

      // 翼根水晶扣与柔光
      drawGem(ctx, bx, by, r * 0.062, (theme && theme.gemPalette) || ["#ffffff", "#d5fbff", "#8fd9ff", "#7866c9"]);
      drawSparkle(ctx, bx + r * 0.02, by - r * 0.03, r * 0.045, t * 0.4 + phase, 0.66, theme && theme.sparkleTint);
    });
  }

  function drawEvolutionAura(ctx, r, level, theme, t, phase) {
    if (level < 2 || !theme) return;
    withSave(ctx, function () {
      const pulse = 1 + Math.sin(t * 2.1 + phase) * 0.045;
      const auraR = r * (1.16 + level * 0.085) * pulse;
      const grad = ctx.createRadialGradient(0, 0, r * 0.25, 0, 0, auraR);
      grad.addColorStop(0, theme.auraInner);
      grad.addColorStop(1, theme.auraOuter);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, auraR, 0, TAU);
      ctx.fill();

      // 3 阶起增加细密流光粒子，4 阶起增加轻盈星辉脉冲环
      if (level >= 3) {
        const dotCount = level >= 4 ? 6 : 4;
        for (let i = 0; i < dotCount; i++) {
          const ang = t * 0.45 + phase * 0.4 + (i * TAU) / dotCount;
          const dist = r * (0.98 + level * 0.05 + 0.06 * Math.sin(t * 2 + i));
          const sx = Math.cos(ang) * dist;
          const sy = Math.sin(ang) * dist * 0.72;
          drawSparkle(ctx, sx, sy, r * (0.036 + level * 0.006), ang, 0.55 + 0.3 * Math.sin(t * 3 + i), theme.sparkleTint);
        }
      }
      if (level >= 4) {
        ctx.strokeStyle = theme.sparkleTint;
        ctx.globalAlpha = 0.26 + 0.10 * Math.sin(t * 2.4 + phase);
        ctx.lineWidth = Math.max(1.0, r * 0.018);
        ctx.beginPath();
        ctx.ellipse(0, 0, r * 1.24 * pulse, r * 0.92 * pulse, 0, 0, TAU);
        ctx.stroke();
      }
    });
  }

  function drawOrbitStars(ctx, r, t, phase) {
    for (let i = 0; i < 3; i++) {
      const orbit = t * 0.36 + phase * 0.35 + i * (TAU / 3);
      const depth = 0.5 + 0.5 * Math.sin(orbit + 1.35);
      const x = Math.cos(orbit) * r * 1.18;
      const y = Math.sin(orbit) * r * 0.62 - r * 0.04;
      const size = r * (0.038 + depth * 0.026);
      const alpha = 0.44 + depth * 0.50;

      drawSparkle(
        ctx,
        x,
        y,
        size,
        orbit * 0.7,
        alpha,
        i % 2 === 0 ? "rgba(255,235,158,0.97)" : "rgba(219,250,255,0.97)"
      );
    }
  }

  /* -----------------------------------------------------------------------
   * 五阶：3D 黄金皇冠（优先精灵图）+ 流金星光光环
   * --------------------------------------------------------------------- */
  function drawFallbackCrown(ctx, size) {
    const s = size;
    const baseY = s * 0.16;

    withSave(ctx, function () {
      const halo = ctx.createRadialGradient(0, -s * 0.02, s * 0.04, 0, -s * 0.02, s * 0.82);
      halo.addColorStop(0, "rgba(255,240,168,0.44)");
      halo.addColorStop(0.48, "rgba(255,203,74,0.16)");
      halo.addColorStop(1, "rgba(255,190,46,0)");
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(0, -s * 0.02, s * 0.82, 0, TAU);
      ctx.fill();

      const spikes = [
        { x: -0.34, h: 0.37, w: 0.105, lean: -0.055 },
        { x: -0.17, h: 0.47, w: 0.108, lean: -0.020 },
        { x: 0.00, h: 0.59, w: 0.118, lean: 0.000 },
        { x: 0.17, h: 0.46, w: 0.104, lean: 0.018 },
        { x: 0.34, h: 0.36, w: 0.098, lean: 0.050 }
      ];

      for (let i = 0; i < spikes.length; i++) {
        const sp = spikes[i];
        const x = sp.x * s;
        const tipX = (sp.x + sp.lean) * s;
        const tipY = baseY - sp.h * s;
        const bw = sp.w * s;

        const g = goldGradient(
          ctx,
          x - bw, baseY - sp.h * s * 0.2,
          x + bw, baseY,
          0.98
        );
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(x - bw, baseY);
        ctx.bezierCurveTo(
          x - bw * 0.90, tipY + sp.h * s * 0.38,
          tipX - bw * 0.34, tipY + sp.h * s * 0.14,
          tipX, tipY
        );
        ctx.bezierCurveTo(
          tipX + bw * 0.46, tipY + sp.h * s * 0.18,
          x + bw * 0.92, tipY + sp.h * s * 0.48,
          x + bw, baseY
        );
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = "rgba(255,254,228,0.55)";
        ctx.beginPath();
        ctx.ellipse(
          tipX - bw * 0.10,
          tipY + bw * 0.22,
          bw * 0.22,
          bw * 0.14,
          -0.35, 0, TAU
        );
        ctx.fill();
      }

      // 前冠带：微微拱起的立体金带。
      const band = ctx.createLinearGradient(0, baseY - s * 0.12, 0, baseY + s * 0.30);
      band.addColorStop(0, "#fff7c4");
      band.addColorStop(0.24, "#ffe083");
      band.addColorStop(0.56, "#f6b83e");
      band.addColorStop(0.82, "#d58d19");
      band.addColorStop(1, "#a7630c");

      ctx.beginPath();
      ctx.moveTo(-s * 0.41, baseY - s * 0.075);
      ctx.quadraticCurveTo(-s * 0.44, baseY + s * 0.105, -s * 0.33, baseY + s * 0.19);
      ctx.quadraticCurveTo(0, baseY + s * 0.31, s * 0.33, baseY + s * 0.19);
      ctx.quadraticCurveTo(s * 0.44, baseY + s * 0.105, s * 0.41, baseY - s * 0.075);
      ctx.quadraticCurveTo(0, baseY + s * 0.015, -s * 0.41, baseY - s * 0.075);
      ctx.closePath();
      ctx.fillStyle = band;
      ctx.fill();

      ctx.strokeStyle = "rgba(255,250,213,0.58)";
      ctx.lineWidth = Math.max(0.7, s * 0.016);
      ctx.beginPath();
      ctx.moveTo(-s * 0.405, baseY - s * 0.064);
      ctx.quadraticCurveTo(0, baseY + s * 0.026, s * 0.405, baseY - s * 0.064);
      ctx.stroke();

      ctx.strokeStyle = "rgba(132,73,8,0.32)";
      ctx.lineWidth = Math.max(0.7, s * 0.014);
      ctx.beginPath();
      ctx.moveTo(-s * 0.33, baseY + s * 0.186);
      ctx.quadraticCurveTo(0, baseY + s * 0.304, s * 0.33, baseY + s * 0.186);
      ctx.stroke();

      // 中央蓝宝、两侧红宝与金珠，全部球面渐变。
      drawGem(ctx, 0, baseY + s * 0.085, s * 0.083, ["#f4ffff", "#7fe6ff", "#3d7cff", "#172c8f"]);
      drawGem(ctx, -s * 0.205, baseY + s * 0.075, s * 0.045, ["#fff7ff", "#ffb6d6", "#ff3f7e", "#8e1238"]);
      drawGem(ctx, s * 0.205, baseY + s * 0.075, s * 0.045, ["#fff7ff", "#ffb6d6", "#ff3f7e", "#8e1238"]);
      drawGoldBead(ctx, -s * 0.33, baseY + s * 0.070, s * 0.025);
      drawGoldBead(ctx, s * 0.33, baseY + s * 0.070, s * 0.025);

      drawSparkle(ctx, -s * 0.22, baseY - s * 0.36, s * 0.048, 0.2, 0.58);
      drawSparkle(ctx, s * 0.26, baseY - s * 0.31, s * 0.036, -0.4, 0.48);
    });
  }

  function drawCrown(ctx, r, cfg, spriteBank, t, phase) {
    const size = cfg.size * r;
    const bob = Math.sin(t * 2.25 + phase) * r * 0.021;
    const tilt = Math.sin(t * 1.55 + phase) * 0.065 - 0.025;
    const pulse = 1 + Math.sin(t * 2.8 + phase * 0.7) * 0.012;
    const img = getSprite(spriteBank, "fl_crown.webp");

    withSave(ctx, function () {
      ctx.translate(cfg.x * r, cfg.y * r + bob);
      ctx.rotate(tilt);
      ctx.scale(pulse, pulse);

      const glow = ctx.createRadialGradient(0, size * 0.02, size * 0.04, 0, size * 0.02, size * 0.72);
      glow.addColorStop(0, "rgba(255,239,159,0.42)");
      glow.addColorStop(0.52, "rgba(255,198,71,0.16)");
      glow.addColorStop(1, "rgba(255,190,45,0)");
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.ellipse(0, size * 0.08, size * 0.68, size * 0.34, 0, 0, TAU);
      ctx.fill();

      let drawn = false;
      if (img) {
        try {
          const w = size;
          const h = size;
          ctx.shadowColor = "rgba(255,205,70,0.52)";
          ctx.shadowBlur = Math.max(5, r * 0.13);
          ctx.drawImage(img, -w * 0.5, -h * 0.5, w, h);
          ctx.shadowBlur = 0;
          ctx.shadowColor = "rgba(0,0,0,0)";
          drawn = true;
        } catch (_) {
          ctx.shadowBlur = 0;
          ctx.shadowColor = "rgba(0,0,0,0)";
          drawn = false;
        }
      }

      if (!drawn) {
        // 与皇冠精灵图的实际可见内容比例保持一致，避免无图时尺寸突变。
        drawFallbackCrown(ctx, size * 0.82);
      }

      drawSparkle(ctx, -size * 0.42, -size * 0.26, size * 0.070, t * 0.4 + phase, 0.62);
      drawSparkle(ctx, size * 0.38, -size * 0.18, size * 0.045, -t * 0.3 + phase, 0.48);
    });
  }

  function drawSovereignHalo(ctx, r, cfg, t, phase) {
    const cx = cfg.x * r;
    const cy = cfg.y * r;
    const rx = cfg.rx * r;
    const ry = cfg.ry * r;

    withSave(ctx, function () {
      // 柔和流金大光晕
      const glow = ctx.createRadialGradient(cx, cy, r * 0.05, cx, cy, r * 0.86);
      glow.addColorStop(0, "rgba(255,244,181,0.28)");
      glow.addColorStop(0.38, "rgba(255,209,91,0.12)");
      glow.addColorStop(1, "rgba(255,198,56,0)");
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.ellipse(cx, cy, r * 0.88, r * 0.52, -0.06, 0, TAU);
      ctx.fill();

      // 第一道旋转金环
      withSave(ctx, function () {
        ctx.translate(cx, cy);
        ctx.rotate(-0.07 + Math.sin(t * 0.46 + phase) * 0.08);
        ctx.scale(1, 0.30);
        const ring = ctx.createLinearGradient(-rx, 0, rx, 0);
        ring.addColorStop(0, "rgba(255,249,205,0.12)");
        ring.addColorStop(0.24, "rgba(255,232,142,0.72)");
        ring.addColorStop(0.52, "rgba(255,255,229,0.92)");
        ring.addColorStop(0.78, "rgba(255,202,88,0.64)");
        ring.addColorStop(1, "rgba(255,249,205,0.12)");
        ctx.strokeStyle = ring;
        ctx.lineWidth = Math.max(1.1, r * 0.020);
        ctx.shadowColor = "rgba(255,211,79,0.58)";
        ctx.shadowBlur = Math.max(4, r * 0.10);
        ctx.beginPath();
        ctx.arc(0, 0, rx, 0, TAU);
        ctx.stroke();
        ctx.shadowBlur = 0;
        ctx.shadowColor = "rgba(0,0,0,0)";
      });

      // 第二道断点星光细环，缓慢反向旋转
      withSave(ctx, function () {
        ctx.translate(cx, cy + ry * 0.13);
        ctx.rotate(t * 0.22 + Math.sin(t * 0.35 + phase) * 0.12);
        ctx.scale(1, 0.24);
        ctx.strokeStyle = "rgba(255,242,177,0.56)";
        ctx.lineWidth = Math.max(0.8, r * 0.011);
        if (ctx.setLineDash) ctx.setLineDash([r * 0.055, r * 0.10]);
        ctx.beginPath();
        ctx.arc(0, 0, rx * 1.22, 0, TAU);
        ctx.stroke();
        if (ctx.setLineDash) ctx.setLineDash([]);
      });

      // 环上游走的金色星尘
      for (let i = 0; i < 9; i++) {
        const angle = t * 0.58 + phase + i * (TAU / 9);
        const depth = 0.5 + 0.5 * Math.sin(angle * 1.7 + 0.8);
        const px = cx + Math.cos(angle) * rx * (1.05 + depth * 0.24);
        const py = cy + Math.sin(angle) * ry * (1.22 + depth * 0.18);
        const size = r * (0.022 + depth * 0.024);
        drawSparkle(
          ctx,
          px,
          py,
          size,
          angle * 0.5,
          0.44 + depth * 0.46,
          i % 3 === 0 ? "rgba(255,244,183,0.96)" : "rgba(255,221,121,0.94)"
        );
      }
    });
  }

  /* -----------------------------------------------------------------------
   * 对外主入口
   * --------------------------------------------------------------------- */
  function drawGrowthOrnaments(ctx, skinId, radius, phase, time, spriteBank, opt) {
    if (!ctx || typeof ctx.save !== "function" || typeof ctx.restore !== "function") return;

    const r = clamp(finite(radius, 0), 0, 320);
    if (r < 12) return;

    const ph = finite(phase, 0);
    const t = finite(time, 0);
    const options = opt && typeof opt === "object" ? opt : {};
    const skinKey = typeof skinId === "string" && SKIN_PROFILES[skinId] ? skinId : "ribbon";
    const profile = SKIN_PROFILES[skinKey];
    const theme = SKIN_THEMES[skinKey] || SKIN_THEMES.ribbon;

    let level = 0;
    if (r >= 26) level = 1;
    if (r >= 40) level = 2;
    if (r >= 58) level = 3;
    if (r >= 80) level = 4;
    if (r >= 104) level = 5;
    if (options.sovereign) level = 5;
    if (level < 1 && r < 26) return;

    withSave(ctx, function () {
      ctx.lineJoin = "round";
      ctx.lineCap = "round";

      // 先画专属物种光环与身后飘带翼鳍，再叠身前珠宝与头饰，层次更接近真实 3D。
      drawEvolutionAura(ctx, r, level, theme, t, ph);
      if (level >= 3) drawCoralStreamers(ctx, r, profile.coral, t, ph);
      if (level >= 1) drawBubbleSash(ctx, r, profile.bubble, t, ph);
      if (level >= 2) drawDorsalSilk(ctx, r, profile.dorsal, t, ph, theme);
      if (level >= 4) drawCrystalWings(ctx, r, profile.wing, t, ph, theme);
      if (level >= 1) drawCheekJewels(ctx, r, profile.cheek, t, ph);
      if (level >= 3) drawNecklace(ctx, r, profile.necklace, t, ph);
      if (level >= 2) drawStarfish(ctx, r, profile.star, t, ph);
      if (level >= 4) drawOrbitStars(ctx, r, t, ph);
      if (level >= 5) {
        drawSovereignHalo(ctx, r, profile.halo, t, ph);
        drawCrown(ctx, r, profile.crown, spriteBank, t, ph);
      }
    });
  }

  const api = root.CapybaraFishCosmetics || {};
  api.VERSION = VERSION;
  api.TIERS = TIERS;
  api.drawGrowthOrnaments = drawGrowthOrnaments;
  root.CapybaraFishCosmetics = api;
})(typeof window !== "undefined" ? window : null);
