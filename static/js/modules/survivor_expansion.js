"use strict";

/*
 * 噜噜幸存者 · 星夜扩展包
 * 4 把主动武器、4 组专属联动、6 种特色怪兽与手绘 Canvas 怪物渲染。
 * 仅向 window.CapySurvivorExpansion 暴露数据，不依赖其他模块。
 */
(function (global) {
  const TAU = Math.PI * 2;

  const EXTRA_WEAPONS = {
    meteor: {
      name: "☄️ 星陨天降",
      icon: "☄️",
      color: "#ffb45e",
      evolvedName: "🌠 群星灭世陨雨",
      evolvedIcon: "🌠",
      tagline: "天降星陨 · 星光灼烧",
      upgrades: [
        "召唤陨星轰击敌群，落点留下持续灼烧的星光火阵。",
        "陨星伤害与爆炸半径提升，星光灼烧阵持续时间延长。",
        "一次召唤两颗陨星，自动追着最密集的怪潮砸落。",
        "星陨更密集，灼烧频率提升，落点迸发星屑冲击。",
        "Lv.5 三颗巨型星陨轮番坠落，星光火阵铺满战场。",
      ],
      evolvedDesc: "群星化作灭世陨雨倾泻而下，每颗陨星都会留下灼烧星海，并将敌弹一并蒸发。",
    },
    sawblade: {
      name: "⚙️ 锯齿回旋轮",
      icon: "⚙️",
      color: "#8cf7ff",
      evolvedName: "🌀 裂空光子链锯",
      evolvedIcon: "🌀",
      tagline: "高速穿透 · 遇边反弹",
      upgrades: [
        "发射高速穿透锯轮，沿直线绞杀怪潮并切碎敌方弹幕。",
        "锯轮伤害与转速提升，飞行距离更远。",
        "一次发射两枚锯轮，遇战场边缘会反弹回旋。",
        "锯轮体积增大，穿透与高频绞杀范围显著提升。",
        "Lv.5 三枚锯轮交错弹射，锋利齿刃在怪群中来回切割。",
      ],
      evolvedDesc: "裂空光子链锯环绕战场疯狂弹射，高频绞碎怪潮、敌弹与一切胆敢靠近的妖怪。",
    },
    vortex: {
      name: "🕳️ 重力黑洞弹",
      icon: "🕳️",
      color: "#c792ff",
      evolvedName: "🌌 吞星奇点黑洞",
      evolvedIcon: "🌌",
      tagline: "引力聚怪 · 空间坍缩",
      upgrades: [
        "发射引力奇点球，持续将周围妖怪聚拢到中心。",
        "奇点吸力与持续时间提升，坍缩爆炸伤害更高。",
        "黑洞半径扩大，可牵引更多妖怪并撕扯敌弹。",
        "坍缩时引发二次空间震荡，击退并重创怪群。",
        "Lv.5 双重奇点轮番吞噬，聚怪后引爆全屏空间坍缩。",
      ],
      evolvedDesc: "吞星奇点缓缓吞噬整片怪潮，最终引爆空间坍缩，将妖怪与弹幕一同碾成星尘。",
    },
    lotus: {
      name: "🪷 温泉圣莲阵",
      icon: "🪷",
      color: "#ff9ecf",
      evolvedName: "🌺 九瓣仙莲净域",
      evolvedIcon: "🌺",
      tagline: "莲瓣震荡 · 盛开回血",
      upgrades: [
        "在噜噜周身绽放圣莲花瓣波，击退并炸伤周围敌群。",
        "莲瓣波范围与伤害提升，盛开时回复更多生命。",
        "额外绽放两瓣圣莲，击退距离与冲击频率提升。",
        "莲花护体时间延长，回血更加稳定。",
        "Lv.5 九瓣圣莲层层盛开，清场同时为噜噜持续回血。",
      ],
      evolvedDesc: "九瓣仙莲净域盛放，连环花瓣冲击震退怪潮、净化敌弹，并让噜噜在莲香中焕发生机。",
    },
  };

  const EXTRA_COOLDOWNS = {
    meteor: [3.1, 2.85, 2.6, 2.38, 2.18, 1.98, 1.8, 1.62, 1.45, 1.22],
    sawblade: [2.4, 2.22, 2.04, 1.88, 1.72, 1.56, 1.42, 1.28, 1.15, 0.95],
    vortex: [4.2, 3.9, 3.6, 3.35, 3.1, 2.85, 2.6, 2.38, 2.15, 1.82],
    lotus: [3.6, 3.35, 3.1, 2.85, 2.62, 2.4, 2.18, 1.98, 1.78, 1.48],
  };

  const EXTRA_SYNERGIES = [
    {
      id: "meteor_vortex",
      pair: ["meteor", "vortex"],
      cd: 4.5,
      name: "☄️🕳️ 星穹坍缩",
      color: "#c792ff",
      desc: "30% 概率引发奇点星陨坍缩，强力聚怪并轰爆周围敌弹（触发后 CD 4.5 秒）",
    },
    {
      id: "sawblade_sword",
      pair: ["sawblade", "sword"],
      cd: 3.5,
      name: "⚙️⚔️ 万刃绞杀",
      color: "#ffd27d",
      desc: "30% 概率向四周旋射 4 枚高速金刃飞轮，切碎怪群与敌弹（触发后 CD 3.5 秒）",
    },
    {
      id: "lotus_frost",
      pair: ["lotus", "frost"],
      cd: 4.2,
      name: "🪷❄️ 冰莲净土",
      color: "#9cf7ff",
      desc: "30% 概率绽放极寒冰莲，冻结周边怪潮并回复少量生命（触发后 CD 4.2 秒）",
    },
    {
      id: "meteor_fireball",
      pair: ["meteor", "fireball"],
      cd: 4.5,
      name: "☄️🔥 陨炎末日",
      color: "#ff8a4c",
      desc: "30% 概率降下双重烈焰陨石，留下滚烫火海并清弹（触发后 CD 4.5 秒）",
    },
  ];

  const EXTRA_BUILD_REC = {
    meteor: ["power", "haste", "magnet", "watch", "pulse"],
    sawblade: ["haste", "power", "boots", "magnet", "shield"],
    vortex: ["power", "haste", "magnet", "watch", "boots"],
    lotus: ["haste", "power", "shield", "soup", "parry"],
  };

  const EXTRA_ENEMIES = {
    hopper: {
      name: "弹跳温泉蛙",
      tier: "low",
      hp: 26,
      speed: 66,
      radius: 16,
      damage: 9,
      xp: 1,
      score: 16,
      color: "#5eead4",
      dark: "#115e59",
      crystal: "blue",
      trait: "hop",
    },
    spark_bug: {
      name: "萤火电蚊",
      tier: "low",
      hp: 16,
      speed: 94,
      radius: 12,
      damage: 7,
      xp: 1,
      score: 15,
      color: "#fde047",
      dark: "#a16207",
      crystal: "blue",
      trait: "zigzag",
    },
    shield_turtle: {
      name: "玄甲温泉龟",
      tier: "mid",
      hp: 88,
      speed: 44,
      radius: 22,
      damage: 12,
      armor: 0.42,
      xp: 4,
      score: 38,
      color: "#38bdf8",
      dark: "#0c4a6e",
      crystal: "green",
      trait: "shell",
    },
    bomber_puff: {
      name: "自爆河豚怪",
      tier: "mid",
      hp: 58,
      speed: 58,
      radius: 19,
      damage: 15,
      xp: 3,
      score: 34,
      color: "#fb7185",
      dark: "#881337",
      crystal: "green",
      trait: "explode",
    },
    phantom_fox: {
      name: "幻影九尾狐",
      tier: "high",
      hp: 128,
      speed: 72,
      radius: 21,
      damage: 16,
      ranged: true,
      xp: 6,
      score: 64,
      color: "#e879f9",
      dark: "#701a75",
      crystal: "gold",
      trait: "blink",
    },
    warden_golem: {
      name: "熔岩汤泉巨像",
      tier: "high",
      hp: 220,
      speed: 38,
      radius: 29,
      damage: 20,
      armor: 0.28,
      ranged: true,
      xp: 9,
      score: 88,
      color: "#fb923c",
      dark: "#7c2d12",
      crystal: "gold",
      trait: "slam",
    },
  };

  const DRAWABLE_TYPES = {
    hopper: true,
    spark_bug: true,
    shield_turtle: true,
    bomber_puff: true,
    phantom_fox: true,
    warden_golem: true,
  };

  function finite(value, fallback) {
    return typeof value === "number" && Number.isFinite(value) ? value : fallback;
  }

  function fillCircle(ctx, x, y, radius) {
    ctx.beginPath();
    ctx.arc(x, y, Math.max(0.1, radius), 0, TAU);
    ctx.closePath();
    ctx.fill();
  }

  function strokeCircle(ctx, x, y, radius) {
    ctx.beginPath();
    ctx.arc(x, y, Math.max(0.1, radius), 0, TAU);
    ctx.stroke();
  }

  function fillEllipse(ctx, x, y, radiusX, radiusY, rotation) {
    ctx.beginPath();
    ctx.ellipse(
      x,
      y,
      Math.max(0.1, radiusX),
      Math.max(0.1, radiusY),
      rotation || 0,
      0,
      TAU
    );
    ctx.closePath();
    ctx.fill();
  }

  function strokeEllipse(ctx, x, y, radiusX, radiusY, rotation) {
    ctx.beginPath();
    ctx.ellipse(
      x,
      y,
      Math.max(0.1, radiusX),
      Math.max(0.1, radiusY),
      rotation || 0,
      0,
      TAU
    );
    ctx.stroke();
  }

  function fillPolygon(ctx, points) {
    if (!points || !points.length) return;
    ctx.beginPath();
    ctx.moveTo(points[0][0], points[0][1]);
    for (let i = 1; i < points.length; i += 1) {
      ctx.lineTo(points[i][0], points[i][1]);
    }
    ctx.closePath();
    ctx.fill();
  }

  function hexPath(ctx, x, y, radius, rotation) {
    ctx.beginPath();
    for (let i = 0; i < 6; i += 1) {
      const angle = (rotation || 0) + (i / 6) * TAU;
      const px = x + Math.cos(angle) * radius;
      const py = y + Math.sin(angle) * radius;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
  }

  function drawSpark(ctx, x, y, size, color, alpha) {
    const s = Math.max(0.4, size);
    ctx.save();
    ctx.translate(x, y);
    ctx.globalAlpha = alpha === undefined ? 1 : alpha;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, -s);
    ctx.quadraticCurveTo(s * 0.15, -s * 0.15, s, 0);
    ctx.quadraticCurveTo(s * 0.15, s * 0.15, 0, s);
    ctx.quadraticCurveTo(-s * 0.15, s * 0.15, -s, 0);
    ctx.quadraticCurveTo(-s * 0.15, -s * 0.15, 0, -s);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawGlossyEye(ctx, x, y, size, pupilColor, irisColor) {
    ctx.fillStyle = "#fffdf6";
    fillEllipse(ctx, x, y, size, size * 1.08, 0);
    if (irisColor) {
      ctx.fillStyle = irisColor;
      fillCircle(ctx, x, y, size * 0.66);
    }
    ctx.fillStyle = pupilColor;
    fillCircle(ctx, x, y + size * 0.05, size * (irisColor ? 0.38 : 0.55));
    ctx.fillStyle = "rgba(255,255,255,.94)";
    fillCircle(ctx, x - size * 0.2, y - size * 0.24, Math.max(0.8, size * 0.2));
  }

  function drawClosedEye(ctx, x, y, width, color) {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = Math.max(1.2, width * 0.18);
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(x - width * 0.5, y);
    ctx.quadraticCurveTo(x, y + width * 0.38, x + width * 0.5, y);
    ctx.stroke();
    ctx.restore();
  }

  function drawSteam(ctx, time, seed, radius, color) {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = Math.max(1, radius * 0.045);
    ctx.lineCap = "round";
    for (let i = 0; i < 3; i += 1) {
      const phase = (time * 0.55 + seed * 0.19 + i * 0.31) % 1;
      const x = (i - 1) * radius * 0.38 + Math.sin(time * 1.4 + seed + i * 1.9) * radius * 0.08;
      const y = -radius * 0.94 - phase * radius * 0.62;
      ctx.globalAlpha = (1 - phase) * 0.42;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.bezierCurveTo(
        x + radius * 0.08,
        y - radius * 0.1,
        x - radius * 0.08,
        y - radius * 0.18,
        x + radius * 0.03,
        y - radius * 0.28
      );
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawHopper(ctx, enemy, time, radius, flash) {
    const r = radius;
    const seed = finite(enemy.seed, 0);
    const bodyColor = enemy.color || "#5eead4";
    const dark = enemy.dark || "#115e59";
    const hop = Math.max(0, Math.sin(time * 3.35 + seed));
    const squash = 1 + hop * 0.1;
    const stretch = 1 - hop * 0.07;
    const blinkPhase = (time * 0.72 + seed * 0.9) % 4.1;
    const blinking = blinkPhase > 3.94;

    ctx.save();
    ctx.translate(0, -hop * r * 0.17);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    ctx.strokeStyle = flash ? "#fffdf7" : dark;
    ctx.fillStyle = flash ? "#fffdf7" : bodyColor;
    for (let i = 0; i < 2; i += 1) {
      const side = i === 0 ? -1 : 1;
      ctx.lineWidth = Math.max(2.5, r * 0.15);
      ctx.beginPath();
      ctx.moveTo(side * r * 0.46, r * 0.34);
      ctx.quadraticCurveTo(side * r * 0.8, r * 0.47, side * r * 0.92, r * 0.26);
      ctx.stroke();
      ctx.fillStyle = flash ? "#fffdf7" : bodyColor;
      fillEllipse(ctx, side * r * 0.93, r * 0.28, r * 0.24, r * 0.12, side * 0.24);
      ctx.strokeStyle = flash ? "rgba(255,255,255,.9)" : "rgba(17,94,89,.65)";
      ctx.lineWidth = 1;
      for (let toe = -1; toe <= 1; toe += 1) {
        ctx.beginPath();
        ctx.moveTo(side * r * 0.82, r * 0.31);
        ctx.lineTo(side * (r * 1.04 + toe * r * 0.015), r * (0.24 + toe * 0.08));
        ctx.stroke();
      }
    }

    const bodyGradient = ctx.createRadialGradient(-r * 0.3, -r * 0.42, r * 0.06, 0, 0, r * 1.06);
    bodyGradient.addColorStop(0, "#edfffb");
    bodyGradient.addColorStop(0.24, bodyColor);
    bodyGradient.addColorStop(1, dark);
    ctx.fillStyle = flash ? "#fffdf7" : bodyGradient;
    ctx.beginPath();
    ctx.ellipse(0, r * 0.06, r * 0.8 * squash, r * 0.71 * stretch, 0, 0, TAU);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = flash ? "rgba(255,255,255,.95)" : "rgba(236,255,251,.32)";
    ctx.lineWidth = Math.max(1.2, r * 0.055);
    ctx.stroke();

    ctx.fillStyle = flash ? "#ffffff" : "rgba(226,255,247,.56)";
    fillEllipse(ctx, 0, r * 0.27, r * 0.49, r * 0.37, 0);
    ctx.fillStyle = flash ? "#fffdf7" : "rgba(255,255,255,.2)";
    fillEllipse(ctx, -r * 0.27, -r * 0.24, r * 0.23, r * 0.1, -0.5);

    ctx.fillStyle = flash ? "rgba(255,255,255,.7)" : "rgba(17,94,89,.28)";
    fillCircle(ctx, -r * 0.37, r * 0.03, r * 0.07);
    fillCircle(ctx, r * 0.41, r * 0.13, r * 0.09);
    fillCircle(ctx, r * 0.2, r * 0.34, r * 0.055);
    fillCircle(ctx, -r * 0.08, -r * 0.15, r * 0.045);

    ctx.strokeStyle = flash ? "#fffdf7" : bodyColor;
    ctx.lineWidth = Math.max(2, r * 0.1);
    for (let i = 0; i < 2; i += 1) {
      const side = i === 0 ? -1 : 1;
      ctx.beginPath();
      ctx.moveTo(side * r * 0.58, r * 0.12);
      ctx.quadraticCurveTo(side * r * 0.76, r * 0.22, side * r * 0.75, r * 0.34);
      ctx.stroke();
      ctx.fillStyle = flash ? "#fffdf7" : bodyColor;
      fillCircle(ctx, side * r * 0.75, r * 0.34, r * 0.075);
    }

    for (let i = 0; i < 2; i += 1) {
      const side = i === 0 ? -1 : 1;
      const ex = side * r * 0.32;
      const ey = -r * 0.43;
      ctx.fillStyle = flash ? "#fffdf7" : bodyColor;
      fillCircle(ctx, ex, ey, r * 0.27);
      ctx.strokeStyle = flash ? "rgba(255,255,255,.9)" : "rgba(17,94,89,.45)";
      ctx.lineWidth = Math.max(1, r * 0.04);
      strokeCircle(ctx, ex, ey, r * 0.27);
      if (blinking) {
        drawClosedEye(ctx, ex, ey + r * 0.01, r * 0.2, dark);
      } else {
        drawGlossyEye(ctx, ex, ey + r * 0.015, r * 0.145, dark, null);
      }
      ctx.fillStyle = flash ? "#fffdf7" : "rgba(255,240,225,.82)";
      fillCircle(ctx, side * r * 0.52, r * 0.1, r * 0.075);
    }

    ctx.strokeStyle = flash ? "#fffdf7" : dark;
    ctx.lineWidth = Math.max(1.2, r * 0.04);
    ctx.beginPath();
    ctx.moveTo(-r * 0.15, r * 0.14);
    ctx.quadraticCurveTo(0, r * 0.27, r * 0.15, r * 0.14);
    ctx.stroke();
    ctx.fillStyle = flash ? "rgba(255,255,255,.8)" : "rgba(17,94,89,.6)";
    fillCircle(ctx, -r * 0.07, r * 0.06, Math.max(0.8, r * 0.022));
    fillCircle(ctx, r * 0.07, r * 0.06, Math.max(0.8, r * 0.022));

    ctx.strokeStyle = flash ? "rgba(255,255,255,.7)" : "rgba(255,255,255,.45)";
    ctx.lineWidth = Math.max(1, r * 0.035);
    for (let i = 0; i < 2; i += 1) {
      const side = i === 0 ? -1 : 1;
      ctx.beginPath();
      ctx.arc(side * r * 0.31, -r * 0.48, r * 0.18, 1.1, 2.05);
      ctx.stroke();
    }

    drawSteam(ctx, time, seed, r, "rgba(226,255,252,.9)");
    drawSpark(ctx, r * 0.62, -r * 0.62, r * 0.1, "#d9fff9", 0.5 + 0.35 * Math.sin(time * 4 + seed));
    ctx.restore();
  }

  function drawSparkBug(ctx, enemy, time, radius, flash) {
    const r = radius;
    const seed = finite(enemy.seed, 0);
    const bodyColor = enemy.color || "#fde047";
    const dark = enemy.dark || "#a16207";
    const hover = Math.sin(time * 8 + seed) * r * 0.15;
    const flap = 0.55 + Math.sin(time * 34 + seed) * 0.2;

    ctx.save();
    ctx.translate(0, -r * 0.2 + hover);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    const aura = ctx.createRadialGradient(0, r * 0.2, r * 0.04, 0, r * 0.2, r * 1.35);
    aura.addColorStop(0, "rgba(253,224,71,.4)");
    aura.addColorStop(0.5, "rgba(250,204,21,.12)");
    aura.addColorStop(1, "rgba(253,224,71,0)");
    ctx.fillStyle = aura;
    fillCircle(ctx, 0, r * 0.2, r * 1.35);

    ctx.strokeStyle = "rgba(254,240,138,.72)";
    ctx.lineWidth = Math.max(1, r * 0.075);
    for (let i = 0; i < 2; i += 1) {
      const side = i === 0 ? -1 : 1;
      ctx.beginPath();
      ctx.moveTo(side * r * 0.62, -r * 0.58);
      ctx.lineTo(side * r * 0.84, -r * 0.36);
      ctx.lineTo(side * r * 0.64, -r * 0.18);
      ctx.lineTo(side * r * 0.88, r * 0.04);
      ctx.stroke();
    }

    for (let sideIndex = 0; sideIndex < 2; sideIndex += 1) {
      const side = sideIndex === 0 ? -1 : 1;
      ctx.save();
      ctx.translate(side * r * 0.25, -r * 0.3);
      ctx.rotate(side * (0.52 + flap * 0.2));
      ctx.fillStyle = "rgba(225,255,255,.3)";
      ctx.strokeStyle = "rgba(255,255,255,.58)";
      ctx.lineWidth = Math.max(0.8, r * 0.05);
      ctx.beginPath();
      ctx.ellipse(side * r * 0.28, -r * 0.24, r * 0.23, r * 0.56, side * 0.16, 0, TAU);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = "rgba(255,255,255,.35)";
      ctx.beginPath();
      ctx.moveTo(side * r * 0.2, -r * 0.66);
      ctx.lineTo(side * r * 0.32, r * 0.16);
      ctx.stroke();
      ctx.fillStyle = "rgba(225,255,255,.18)";
      ctx.strokeStyle = "rgba(255,255,255,.38)";
      ctx.beginPath();
      ctx.ellipse(side * r * 0.43, r * 0.18, r * 0.16, r * 0.32, side * 0.45, 0, TAU);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    ctx.strokeStyle = flash ? "#fffdf7" : dark;
    ctx.lineWidth = Math.max(1.2, r * 0.08);
    ctx.beginPath();
    ctx.moveTo(0, r * 0.5);
    ctx.lineTo(0, r * 0.94);
    ctx.stroke();
    ctx.fillStyle = flash ? "#fffdf7" : dark;
    fillPolygon(ctx, [
      [-r * 0.11, r * 0.82],
      [0, r * 1.12],
      [r * 0.11, r * 0.82],
    ]);

    const bodyGradient = ctx.createLinearGradient(0, -r * 0.68, 0, r * 0.65);
    bodyGradient.addColorStop(0, "#fff9b0");
    bodyGradient.addColorStop(0.35, bodyColor);
    bodyGradient.addColorStop(1, dark);
    ctx.fillStyle = flash ? "#fffdf7" : bodyGradient;
    ctx.beginPath();
    ctx.ellipse(0, -r * 0.01, r * 0.4, r * 0.68, 0, 0, TAU);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = flash ? "rgba(255,255,255,.95)" : "rgba(255,248,180,.55)";
    ctx.lineWidth = Math.max(1, r * 0.055);
    ctx.stroke();

    ctx.strokeStyle = flash ? "rgba(255,255,255,.75)" : "rgba(161,98,7,.45)";
    ctx.lineWidth = Math.max(1, r * 0.045);
    for (let i = 0; i < 2; i += 1) {
      ctx.beginPath();
      ctx.ellipse(0, -r * 0.18 + i * r * 0.22, r * 0.33, r * 0.075, 0, 0, Math.PI);
      ctx.stroke();
    }

    const abdomen = ctx.createRadialGradient(-r * 0.05, r * 0.35, r * 0.02, 0, r * 0.4, r * 0.27);
    abdomen.addColorStop(0, "#fffef0");
    abdomen.addColorStop(0.45, "#fff08a");
    abdomen.addColorStop(1, "#eab308");
    ctx.fillStyle = flash ? "#fffdf7" : abdomen;
    ctx.shadowColor = "#fde047";
    ctx.shadowBlur = r * 0.65;
    fillCircle(ctx, 0, r * 0.4, r * 0.22);
    ctx.shadowBlur = 0;
    ctx.strokeStyle = flash ? "rgba(255,255,255,.9)" : "rgba(255,255,255,.55)";
    ctx.lineWidth = Math.max(0.8, r * 0.035);
    strokeCircle(ctx, 0, r * 0.4, r * 0.15);

    ctx.fillStyle = flash ? "#fffdf7" : "#fef08a";
    fillEllipse(ctx, 0, -r * 0.44, r * 0.34, r * 0.24, 0);

    for (let i = 0; i < 2; i += 1) {
      const side = i === 0 ? -1 : 1;
      drawGlossyEye(ctx, side * r * 0.15, -r * 0.32, r * 0.105, "#422006", "#fef9c3");
      ctx.strokeStyle = flash ? "rgba(255,255,255,.9)" : dark;
      ctx.lineWidth = Math.max(1, r * 0.045);
      ctx.beginPath();
      ctx.moveTo(side * r * 0.06, -r * 0.49);
      ctx.lineTo(side * r * 0.25, -r * 0.43);
      ctx.stroke();
    }

    ctx.strokeStyle = flash ? "#fffdf7" : dark;
    ctx.lineWidth = Math.max(0.8, r * 0.035);
    ctx.beginPath();
    ctx.moveTo(-r * 0.07, -r * 0.16);
    ctx.quadraticCurveTo(0, -r * 0.1, r * 0.07, -r * 0.16);
    ctx.stroke();

    for (let i = 0; i < 2; i += 1) {
      const side = i === 0 ? -1 : 1;
      ctx.strokeStyle = dark;
      ctx.lineWidth = Math.max(1, r * 0.045);
      ctx.beginPath();
      ctx.moveTo(side * r * 0.12, -r * 0.58);
      ctx.quadraticCurveTo(side * r * 0.31, -r * 0.78, side * r * 0.45, -r * 0.82);
      ctx.stroke();
      ctx.fillStyle = flash ? "#fffdf7" : "#fef08a";
      fillCircle(ctx, side * r * 0.47, -r * 0.83, r * 0.065);
      ctx.strokeStyle = dark;
      ctx.lineWidth = Math.max(1, r * 0.045);
      ctx.beginPath();
      ctx.moveTo(side * r * 0.3, r * 0.32);
      ctx.lineTo(side * r * 0.58, r * 0.48);
      ctx.lineTo(side * r * 0.7, r * 0.38);
      ctx.stroke();
    }

    drawSpark(ctx, -r * 0.72, -r * 0.09, r * 0.12, "#fefce8", 0.5 + 0.3 * Math.sin(time * 5 + seed));
    drawSpark(ctx, r * 0.75, -r * 0.25, r * 0.08, "#fde047", 0.4 + 0.3 * Math.cos(time * 4.3 + seed));
    ctx.restore();
  }

  function drawShieldTurtle(ctx, enemy, time, radius, flash) {
    const r = radius;
    const seed = finite(enemy.seed, 0);
    const bodyColor = enemy.color || "#38bdf8";
    const dark = enemy.dark || "#0c4a6e";
    const breathe = 1 + Math.sin(time * 2.1 + seed) * 0.025;
    const aura = 0.5 + 0.5 * Math.sin(time * 2.7 + seed);
    const headBob = Math.sin(time * 2.5 + seed) * r * 0.035;
    const blinkPhase = (time * 0.68 + seed * 1.7) % 4.6;
    const blinking = blinkPhase > 4.42;

    ctx.save();
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    ctx.save();
    ctx.strokeStyle = "rgba(125,211,252," + (0.14 + aura * 0.14).toFixed(3) + ")";
    ctx.lineWidth = Math.max(1.2, r * 0.055);
    hexPath(ctx, 0, -r * 0.04, r * 1.25, -Math.PI / 2);
    ctx.stroke();
    ctx.strokeStyle = "rgba(186,230,253," + (0.08 + aura * 0.08).toFixed(3) + ")";
    ctx.lineWidth = 1;
    hexPath(ctx, 0, -r * 0.04, r * 1.37, -Math.PI / 6);
    ctx.stroke();
    ctx.restore();

    for (let i = 0; i < 4; i += 1) {
      const side = i % 2 === 0 ? -1 : 1;
      const upper = i < 2;
      const fx = side * r * (upper ? 0.82 : 0.62);
      const fy = upper ? r * 0.2 : r * 0.6;
      const rot = side * (upper ? 0.42 : 0.7);
      ctx.fillStyle = flash ? "#fffdf7" : dark;
      fillEllipse(ctx, fx, fy, r * 0.28, r * 0.16, rot);
      ctx.strokeStyle = flash ? "rgba(255,255,255,.8)" : "rgba(186,230,253,.45)";
      ctx.lineWidth = Math.max(0.8, r * 0.035);
      strokeEllipse(ctx, fx, fy, r * 0.28, r * 0.16, rot);
      ctx.strokeStyle = flash ? "rgba(255,255,255,.8)" : "rgba(12,74,110,.55)";
      ctx.beginPath();
      ctx.moveTo(fx + side * r * 0.12, fy - r * 0.06);
      ctx.lineTo(fx + side * r * 0.2, fy + r * 0.06);
      ctx.stroke();
    }

    ctx.fillStyle = flash ? "#fffdf7" : dark;
    fillPolygon(ctx, [
      [-r * 0.16, r * 0.66],
      [0, r * 0.96],
      [r * 0.16, r * 0.66],
    ]);

    ctx.fillStyle = flash ? "#fffdf7" : dark;
    fillEllipse(ctx, 0, -r * 0.48 + headBob, r * 0.28, r * 0.3, 0);

    const shellGradient = ctx.createRadialGradient(-r * 0.32, -r * 0.28, r * 0.05, 0, 0, r * 1.03);
    shellGradient.addColorStop(0, "#bae6fd");
    shellGradient.addColorStop(0.32, bodyColor);
    shellGradient.addColorStop(0.76, "#0e7490");
    shellGradient.addColorStop(1, dark);
    ctx.fillStyle = flash ? "#fffdf7" : shellGradient;
    ctx.beginPath();
    ctx.ellipse(0, r * 0.13, r * 0.88 * breathe, r * 0.73 * breathe, 0, 0, TAU);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = flash ? "rgba(255,255,255,.95)" : dark;
    ctx.lineWidth = Math.max(2, r * 0.08);
    ctx.stroke();

    ctx.strokeStyle = flash ? "rgba(255,255,255,.85)" : "rgba(186,230,253,.55)";
    ctx.lineWidth = Math.max(1, r * 0.045);
    strokeEllipse(ctx, 0, r * 0.13, r * 0.74 * breathe, r * 0.58 * breathe, 0);

    const scutes = [
      { x: 0, y: r * 0.05, s: 0.23, rot: Math.PI / 6 },
      { x: -r * 0.4, y: r * 0.07, s: 0.16, rot: 0 },
      { x: r * 0.4, y: r * 0.07, s: 0.16, rot: 0 },
      { x: -r * 0.18, y: -r * 0.26, s: 0.14, rot: 0 },
      { x: r * 0.18, y: -r * 0.26, s: 0.14, rot: 0 },
      { x: -r * 0.2, y: r * 0.39, s: 0.14, rot: 0 },
      { x: r * 0.2, y: r * 0.39, s: 0.14, rot: 0 },
    ];
    for (let i = 0; i < scutes.length; i += 1) {
      const scute = scutes[i];
      ctx.fillStyle = flash
        ? "rgba(255,255,255,.7)"
        : i === 0
          ? "rgba(224,242,254,.24)"
          : "rgba(186,230,253,.12)";
      hexPath(ctx, scute.x, scute.y, r * scute.s, scute.rot);
      ctx.fill();
      ctx.strokeStyle = flash ? "rgba(255,255,255,.95)" : "rgba(186,230,253,.44)";
      ctx.lineWidth = Math.max(0.8, r * 0.03);
      ctx.stroke();
    }

    ctx.fillStyle = flash ? "#fffdf7" : "#e0f2fe";
    ctx.shadowColor = "#38bdf8";
    ctx.shadowBlur = r * 0.35;
    fillCircle(ctx, 0, r * 0.07, r * 0.065);
    ctx.shadowBlur = 0;

    for (let i = 0; i < 8; i += 1) {
      const angle = (i / 8) * TAU + Math.PI / 8;
      ctx.fillStyle = flash ? "#fffdf7" : i % 2 === 0 ? "#7dd3fc" : "#bae6fd";
      fillCircle(ctx, Math.cos(angle) * r * 0.82, r * 0.13 + Math.sin(angle) * r * 0.66, r * 0.045);
    }

    const headGradient = ctx.createRadialGradient(-r * 0.15, -r * 0.66 + headBob, r * 0.03, 0, -r * 0.57, r * 0.52);
    headGradient.addColorStop(0, "#e0f2fe");
    headGradient.addColorStop(0.42, bodyColor);
    headGradient.addColorStop(1, dark);
    ctx.fillStyle = flash ? "#fffdf7" : headGradient;
    ctx.beginPath();
    ctx.ellipse(0, -r * 0.58 + headBob, r * 0.43, r * 0.39, 0, 0, TAU);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = flash ? "rgba(255,255,255,.95)" : dark;
    ctx.lineWidth = Math.max(1.2, r * 0.05);
    ctx.stroke();

    ctx.fillStyle = flash ? "#fffdf7" : "rgba(224,242,254,.32)";
    fillEllipse(ctx, 0, -r * 0.47 + headBob, r * 0.31, r * 0.19, 0);
    ctx.fillStyle = flash ? "#fffdf7" : "#bae6fd";
    fillEllipse(ctx, -r * 0.18, -r * 0.77 + headBob, r * 0.095, r * 0.06, -0.25);
    fillEllipse(ctx, r * 0.18, -r * 0.77 + headBob, r * 0.095, r * 0.06, 0.25);

    for (let i = 0; i < 2; i += 1) {
      const side = i === 0 ? -1 : 1;
      const ex = side * r * 0.16;
      const ey = -r * 0.64 + headBob;
      if (blinking) {
        drawClosedEye(ctx, ex, ey, r * 0.14, dark);
      } else {
        drawGlossyEye(ctx, ex, ey, r * 0.1, dark, "#7dd3fc");
      }
      ctx.fillStyle = flash ? "rgba(255,255,255,.8)" : "rgba(125,211,252,.35)";
      fillCircle(ctx, side * r * 0.32, -r * 0.48 + headBob, r * 0.055);
    }

    ctx.strokeStyle = flash ? "rgba(255,255,255,.95)" : dark;
    ctx.lineWidth = Math.max(1, r * 0.035);
    ctx.beginPath();
    ctx.moveTo(-r * 0.11, -r * 0.43 + headBob);
    ctx.quadraticCurveTo(0, -r * 0.34 + headBob, r * 0.11, -r * 0.43 + headBob);
    ctx.stroke();

    drawSpark(ctx, r * 0.62, -r * 0.8, r * 0.09, "#e0f2fe", 0.42 + 0.3 * Math.sin(time * 3.4 + seed));
    ctx.restore();
  }

  function drawBomberPuff(ctx, enemy, time, radius, flash) {
    const r = radius;
    const seed = finite(enemy.seed, 0);
    const bodyColor = enemy.color || "#fb7185";
    const dark = enemy.dark || "#881337";
    const pulse = 0.5 + 0.5 * Math.sin(time * 5.2 + seed);
    const puff = 1 + pulse * 0.055;
    const wobble = Math.sin(time * 3.7 + seed) * 0.05;

    ctx.save();
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    ctx.save();
    ctx.strokeStyle = "rgba(251,113,133," + (0.12 + pulse * 0.12).toFixed(3) + ")";
    ctx.lineWidth = Math.max(1, r * 0.05);
    ctx.setLineDash([r * 0.18, r * 0.16]);
    ctx.lineDashOffset = -time * r * 0.5;
    strokeCircle(ctx, 0, 0, r * 1.35);
    ctx.restore();

    ctx.fillStyle = flash ? "#fffdf7" : dark;
    fillPolygon(ctx, [
      [-r * 0.22, r * 0.58],
      [-r * 0.44, r * 0.96],
      [0, r * 0.82],
      [r * 0.44, r * 0.96],
      [r * 0.22, r * 0.58],
    ]);
    ctx.strokeStyle = flash ? "rgba(255,255,255,.8)" : "rgba(136,19,55,.5)";
    ctx.lineWidth = Math.max(1, r * 0.04);
    ctx.beginPath();
    ctx.moveTo(-r * 0.25, r * 0.72);
    ctx.lineTo(0, r * 0.88);
    ctx.lineTo(r * 0.25, r * 0.72);
    ctx.stroke();

    for (let i = 0; i < 2; i += 1) {
      const side = i === 0 ? -1 : 1;
      ctx.fillStyle = flash ? "#fffdf7" : "rgba(251,113,133,.9)";
      fillEllipse(ctx, side * r * 0.76, r * 0.18, r * 0.24, r * 0.15, side * 0.45);
      ctx.strokeStyle = flash ? "rgba(255,255,255,.8)" : "rgba(136,19,55,.5)";
      ctx.lineWidth = Math.max(0.8, r * 0.035);
      strokeEllipse(ctx, side * r * 0.76, r * 0.18, r * 0.24, r * 0.15, side * 0.45);
    }

    for (let i = 0; i < 14; i += 1) {
      const angle = (i / 14) * TAU + 0.08 * Math.sin(seed + time * 0.9);
      ctx.save();
      ctx.rotate(angle);
      ctx.fillStyle = flash ? "#fffdf7" : i % 2 === 0 ? "#fb7185" : "#f43f5e";
      fillPolygon(ctx, [
        [-r * 0.09, -r * 0.7],
        [0, -r * (1.13 + (i % 3) * 0.045)],
        [r * 0.09, -r * 0.7],
      ]);
      ctx.fillStyle = flash ? "rgba(255,255,255,.8)" : "rgba(136,19,55,.32)";
      fillPolygon(ctx, [
        [-r * 0.09, -r * 0.78],
        [0, -r * (1.03 + (i % 3) * 0.04)],
        [r * 0.09, -r * 0.78],
      ]);
      ctx.restore();
    }

    ctx.save();
    ctx.rotate(wobble);
    const bodyGradient = ctx.createRadialGradient(-r * 0.28, -r * 0.35, r * 0.04, 0, 0, r * 0.94);
    bodyGradient.addColorStop(0, "#ffe4e6");
    bodyGradient.addColorStop(0.28, bodyColor);
    bodyGradient.addColorStop(1, dark);
    ctx.fillStyle = flash ? "#fffdf7" : bodyGradient;
    fillEllipse(ctx, 0, 0, r * 0.84 * puff, r * 0.76 * puff, 0);
    ctx.strokeStyle = flash ? "rgba(255,255,255,.95)" : "rgba(255,228,230,.4)";
    ctx.lineWidth = Math.max(1.2, r * 0.055);
    strokeEllipse(ctx, 0, 0, r * 0.84 * puff, r * 0.76 * puff, 0);

    ctx.fillStyle = flash ? "#ffffff" : "rgba(255,228,230,.42)";
    fillEllipse(ctx, 0, r * 0.24, r * 0.51, r * 0.32, 0);
    ctx.fillStyle = flash ? "rgba(255,255,255,.8)" : "rgba(255,255,255,.25)";
    fillEllipse(ctx, -r * 0.3, -r * 0.31, r * 0.22, r * 0.09, -0.5);

    ctx.fillStyle = flash ? "rgba(255,255,255,.65)" : "rgba(136,19,55,.24)";
    fillCircle(ctx, -r * 0.38, -r * 0.02, r * 0.055);
    fillCircle(ctx, r * 0.31, -r * 0.18, r * 0.045);
    fillCircle(ctx, r * 0.17, r * 0.3, r * 0.05);
    fillCircle(ctx, -r * 0.16, r * 0.37, r * 0.035);

    for (let i = 0; i < 2; i += 1) {
      const side = i === 0 ? -1 : 1;
      drawGlossyEye(ctx, side * r * 0.22, -r * 0.17, r * 0.13, "#3f0d1a", "#fecdd3");
      ctx.strokeStyle = flash ? "rgba(255,255,255,.95)" : dark;
      ctx.lineWidth = Math.max(1.2, r * 0.05);
      ctx.beginPath();
      ctx.moveTo(side * r * 0.1, -r * 0.4);
      ctx.lineTo(side * r * 0.38, -r * 0.31);
      ctx.stroke();
      ctx.fillStyle = flash ? "#fffdf7" : "rgba(251,113,133,.8)";
      fillCircle(ctx, side * r * 0.45, r * 0.04, r * 0.11);
    }

    ctx.fillStyle = flash ? "#fffdf7" : "#7f1d1d";
    fillEllipse(ctx, 0, r * 0.17, r * 0.09, r * 0.07, 0);
    ctx.strokeStyle = flash ? "#fffdf7" : "#7f1d1d";
    ctx.lineWidth = Math.max(1, r * 0.035);
    ctx.beginPath();
    ctx.arc(0, r * 0.19, r * 0.12, 0.18, Math.PI - 0.18);
    ctx.stroke();

    ctx.strokeStyle = flash ? "#fffdf7" : "#7f1d1d";
    ctx.lineWidth = Math.max(2, r * 0.07);
    ctx.beginPath();
    ctx.moveTo(r * 0.18, -r * 0.7);
    ctx.bezierCurveTo(r * 0.36, -r * 0.89, r * 0.22, -r * 1.02, r * 0.38, -r * 1.14);
    ctx.stroke();
    const sparkX = r * 0.39 + Math.sin(time * 8 + seed) * r * 0.045;
    const sparkY = -r * 1.17 + Math.cos(time * 7 + seed) * r * 0.035;
    const flame = ctx.createRadialGradient(sparkX, sparkY, 0, sparkX, sparkY, r * 0.28);
    flame.addColorStop(0, "rgba(255,251,235,.98)");
    flame.addColorStop(0.35, "rgba(253,186,116,.9)");
    flame.addColorStop(1, "rgba(251,113,133,0)");
    ctx.fillStyle = flame;
    fillCircle(ctx, sparkX, sparkY, r * 0.28);
    drawSpark(ctx, sparkX, sparkY, r * 0.12, "#fff7ed", 0.9);
    ctx.strokeStyle = "rgba(253,186,116,.8)";
    ctx.lineWidth = Math.max(0.8, r * 0.035);
    for (let i = 0; i < 4; i += 1) {
      const a = (i / 4) * TAU + seed + time * 2;
      ctx.beginPath();
      ctx.moveTo(sparkX + Math.cos(a) * r * 0.18, sparkY + Math.sin(a) * r * 0.18);
      ctx.lineTo(sparkX + Math.cos(a) * r * 0.27, sparkY + Math.sin(a) * r * 0.27);
      ctx.stroke();
    }

    for (let i = 0; i < 3; i += 1) {
      const phase = (time * 0.62 + seed * 0.11 + i * 0.34) % 1;
      ctx.save();
      ctx.globalAlpha = (1 - phase) * 0.46;
      ctx.strokeStyle = "#fecdd3";
      ctx.lineWidth = Math.max(0.8, r * 0.035);
      strokeCircle(
        ctx,
        Math.sin(seed + i * 2.4) * r * 0.9,
        r * 0.2 - phase * r * 0.8,
        r * (0.06 + phase * 0.05)
      );
      ctx.restore();
    }

    ctx.restore();
    ctx.restore();
  }

  function drawPhantomFox(ctx, enemy, time, radius, flash) {
    const r = radius;
    const seed = finite(enemy.seed, 0);
    const dark = enemy.dark || "#701a75";
    const hover = Math.sin(time * 2.15 + seed) * r * 0.075;
    const flicker = 0.5 + 0.5 * Math.sin(time * 3.1 + seed);

    ctx.save();
    ctx.translate(0, hover - r * 0.03);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    const aura = ctx.createRadialGradient(0, r * 0.12, r * 0.05, 0, r * 0.05, r * 1.55);
    aura.addColorStop(0, "rgba(232,121,249,.28)");
    aura.addColorStop(0.42, "rgba(192,132,252,.12)");
    aura.addColorStop(1, "rgba(88,28,135,0)");
    ctx.fillStyle = aura;
    fillCircle(ctx, 0, r * 0.05, r * 1.55);

    ctx.save();
    ctx.globalAlpha = 0.18 + flicker * 0.13;
    ctx.strokeStyle = "#f5d0fe";
    ctx.lineWidth = 1.2;
    ctx.setLineDash([r * 0.09, r * 0.13]);
    ctx.lineDashOffset = -time * r * 0.35;
    strokeCircle(ctx, 0, r * 0.05, r * 1.22);
    ctx.restore();

    const tails = [];
    for (let i = 0; i < 9; i += 1) {
      const spread = (i - 4) / 4;
      const angle = -Math.PI * 0.88 + (i / 8) * Math.PI * 0.76 + Math.sin(time * 1.7 + seed + i * 0.6) * 0.055;
      const length = r * (1.28 + 0.14 * Math.cos(spread * Math.PI * 0.55));
      tails.push({
        startX: spread * r * 0.15,
        startY: r * 0.34,
        ctrlX: Math.cos(angle) * r * 0.82 + spread * r * 0.08,
        ctrlY: r * 0.34 + Math.sin(angle) * r * 0.92,
        tipX: Math.cos(angle) * length,
        tipY: r * 0.34 + Math.sin(angle) * length * 0.94,
        color: i % 2 === 0 ? "#f0abfc" : "#d8b4fe",
      });
    }

    ctx.save();
    for (let pass = 0; pass < 2; pass += 1) {
      ctx.lineWidth = pass === 0 ? r * 0.23 : r * 0.105;
      ctx.globalAlpha = pass === 0 ? 0.62 : 0.92;
      for (let i = 0; i < tails.length; i += 1) {
        const tail = tails[i];
        ctx.strokeStyle = pass === 0 ? "rgba(88,28,135,.8)" : tail.color;
        ctx.beginPath();
        ctx.moveTo(tail.startX, tail.startY);
        ctx.quadraticCurveTo(tail.ctrlX, tail.ctrlY, tail.tipX, tail.tipY);
        ctx.stroke();
      }
    }
    ctx.restore();

    for (let i = 0; i < tails.length; i += 1) {
      const tail = tails[i];
      ctx.save();
      ctx.globalAlpha = 0.55 + flicker * 0.3;
      ctx.fillStyle = i % 2 === 0 ? "#fdf4ff" : "#f5d0fe";
      fillCircle(ctx, tail.tipX, tail.tipY, r * 0.055);
      ctx.shadowColor = "#e879f9";
      ctx.shadowBlur = r * 0.35;
      fillCircle(ctx, tail.tipX, tail.tipY, r * 0.032);
      ctx.restore();
    }

    const bodyGradient = ctx.createLinearGradient(0, -r * 0.16, 0, r * 0.82);
    bodyGradient.addColorStop(0, "#fdf4ff");
    bodyGradient.addColorStop(0.5, "#e9d5ff");
    bodyGradient.addColorStop(1, "#a855f7");
    ctx.fillStyle = flash ? "#fffdf7" : bodyGradient;
    ctx.beginPath();
    ctx.moveTo(-r * 0.34, r * 0.02);
    ctx.quadraticCurveTo(-r * 0.48, r * 0.5, -r * 0.25, r * 0.73);
    ctx.quadraticCurveTo(0, r * 0.86, r * 0.25, r * 0.73);
    ctx.quadraticCurveTo(r * 0.48, r * 0.5, r * 0.34, r * 0.02);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = flash ? "rgba(255,255,255,.95)" : "rgba(112,26,117,.5)";
    ctx.lineWidth = Math.max(1, r * 0.045);
    ctx.stroke();

    ctx.fillStyle = flash ? "#fffdf7" : "#c084fc";
    ctx.beginPath();
    ctx.moveTo(-r * 0.32, r * 0.12);
    ctx.quadraticCurveTo(0, r * 0.4, r * 0.32, r * 0.12);
    ctx.quadraticCurveTo(r * 0.1, r * 0.26, -r * 0.32, r * 0.12);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = flash ? "#fffdf7" : "#f5d0fe";
    fillEllipse(ctx, -r * 0.22, r * 0.6, r * 0.12, r * 0.07, -0.15);
    fillEllipse(ctx, r * 0.22, r * 0.6, r * 0.12, r * 0.07, 0.15);

    for (let i = 0; i < 2; i += 1) {
      const side = i === 0 ? -1 : 1;
      ctx.fillStyle = flash ? "#fffdf7" : "#a855f7";
      ctx.beginPath();
      ctx.moveTo(side * r * 0.38, -r * 0.5);
      ctx.lineTo(side * r * 0.47, -r * 1.01);
      ctx.quadraticCurveTo(side * r * 0.2, -r * 0.9, side * r * 0.08, -r * 0.62);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = flash ? "rgba(255,255,255,.9)" : dark;
      ctx.lineWidth = Math.max(1, r * 0.04);
      ctx.stroke();
      ctx.fillStyle = flash ? "#fffdf7" : "#f0abfc";
      ctx.beginPath();
      ctx.moveTo(side * r * 0.33, -r * 0.57);
      ctx.lineTo(side * r * 0.39, -r * 0.88);
      ctx.lineTo(side * r * 0.2, -r * 0.66);
      ctx.closePath();
      ctx.fill();
    }

    const headGradient = ctx.createRadialGradient(-r * 0.16, -r * 0.58, r * 0.03, 0, -r * 0.35, r * 0.55);
    headGradient.addColorStop(0, "#ffffff");
    headGradient.addColorStop(0.45, "#f5e8ff");
    headGradient.addColorStop(1, "#c084fc");
    ctx.fillStyle = flash ? "#fffdf7" : headGradient;
    ctx.beginPath();
    ctx.ellipse(0, -r * 0.33, r * 0.44, r * 0.4, 0, 0, TAU);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = flash ? "rgba(255,255,255,.95)" : "rgba(112,26,117,.45)";
    ctx.lineWidth = Math.max(1, r * 0.045);
    ctx.stroke();

    ctx.fillStyle = flash ? "#fffdf7" : "#fdf4ff";
    fillEllipse(ctx, 0, -r * 0.18, r * 0.25, r * 0.18, 0);
    ctx.fillStyle = flash ? "#fffdf7" : "#f0abfc";
    fillEllipse(ctx, -r * 0.12, -r * 0.16, r * 0.09, r * 0.065, -0.2);
    fillEllipse(ctx, r * 0.12, -r * 0.16, r * 0.09, r * 0.065, 0.2);

    for (let i = 0; i < 2; i += 1) {
      const side = i === 0 ? -1 : 1;
      const ex = side * r * 0.19;
      const ey = -r * 0.4;
      ctx.fillStyle = "#ffdf8a";
      ctx.shadowColor = "#fbbf24";
      ctx.shadowBlur = r * 0.22;
      ctx.beginPath();
      ctx.ellipse(ex, ey, r * 0.105, r * 0.065, side * 0.12, 0, TAU);
      ctx.closePath();
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = "#4a1d4f";
      fillEllipse(ctx, ex, ey, r * 0.028, r * 0.061, side * 0.12);
      ctx.fillStyle = "#fffbe6";
      fillCircle(ctx, ex - r * 0.022, ey - r * 0.025, r * 0.018);
      ctx.strokeStyle = flash ? "rgba(255,255,255,.9)" : "#701a75";
      ctx.lineWidth = Math.max(0.8, r * 0.03);
      ctx.beginPath();
      ctx.moveTo(ex - side * r * 0.11, ey - r * 0.1);
      ctx.quadraticCurveTo(ex, ey - r * 0.14, ex + side * r * 0.11, ey - r * 0.1);
      ctx.stroke();
    }

    ctx.fillStyle = "#701a75";
    fillPolygon(ctx, [
      [0, -r * 0.25],
      [-r * 0.055, -r * 0.19],
      [0, -r * 0.15],
      [r * 0.055, -r * 0.19],
    ]);
    ctx.strokeStyle = "#701a75";
    ctx.lineWidth = Math.max(0.8, r * 0.025);
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.15);
    ctx.quadraticCurveTo(-r * 0.05, -r * 0.1, -r * 0.09, -r * 0.14);
    ctx.moveTo(0, -r * 0.15);
    ctx.quadraticCurveTo(r * 0.05, -r * 0.1, r * 0.09, -r * 0.14);
    ctx.stroke();

    ctx.strokeStyle = "rgba(112,26,117,.48)";
    ctx.lineWidth = Math.max(0.7, r * 0.022);
    for (let i = 0; i < 2; i += 1) {
      const side = i === 0 ? -1 : 1;
      for (let k = 0; k < 2; k += 1) {
        ctx.beginPath();
        ctx.moveTo(side * r * 0.25, -r * 0.16 + k * r * 0.04);
        ctx.lineTo(side * r * 0.55, -r * 0.2 + k * r * 0.075);
        ctx.stroke();
      }
    }

    drawSpark(
      ctx,
      0,
      -r * 0.66,
      r * (0.065 + 0.012 * Math.sin(time * 3 + seed)),
      "#ffdf8a",
      0.9
    );

    ctx.fillStyle = flash ? "#fffdf7" : "rgba(240,171,252,.85)";
    for (let i = 0; i < 2; i += 1) {
      const side = i === 0 ? -1 : 1;
      fillCircle(ctx, side * r * 0.31, -r * 0.26, r * 0.055);
    }

    for (let i = 0; i < 3; i += 1) {
      const phase = (time * 0.45 + seed * 0.12 + i * 0.31) % 1;
      ctx.save();
      ctx.globalAlpha = (1 - phase) * 0.38;
      ctx.strokeStyle = "#e879f9";
      ctx.lineWidth = Math.max(0.8, r * 0.03);
      ctx.beginPath();
      ctx.arc(
        Math.sin(seed + i * 2.8) * r * 0.72,
        r * 0.18 - phase * r * 0.95,
        r * (0.09 + phase * 0.08),
        0.2,
        Math.PI - 0.2
      );
      ctx.stroke();
      ctx.restore();
    }

    for (let i = 0; i < 3; i += 1) {
      const a = time * 1.6 + seed + i * 2.1;
      drawSpark(
        ctx,
        Math.cos(a) * r * 1.18,
        Math.sin(a) * r * 0.9 - r * 0.1,
        r * 0.045,
        i % 2 === 0 ? "#fdf4ff" : "#f0abfc",
        0.3 + 0.25 * Math.sin(time * 4 + i)
      );
    }

    ctx.restore();
  }

  function drawWardenGolem(ctx, enemy, time, radius, flash) {
    const r = radius;
    const seed = finite(enemy.seed, 0);
    const bodyColor = enemy.color || "#fb923c";
    const dark = enemy.dark || "#7c2d12";
    const pulse = 0.5 + 0.5 * Math.sin(time * 2.4 + seed);
    const breathe = Math.sin(time * 1.9 + seed) * r * 0.018;
    const fistShift = Math.max(0, Math.sin(time * 2.2 + seed)) * r * 0.035;

    ctx.save();
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    const aura = ctx.createRadialGradient(0, r * 0.05, r * 0.1, 0, r * 0.05, r * 1.52);
    aura.addColorStop(0, "rgba(251,146,60,.25)");
    aura.addColorStop(0.48, "rgba(194,65,12,.11)");
    aura.addColorStop(1, "rgba(124,45,18,0)");
    ctx.fillStyle = aura;
    fillCircle(ctx, 0, r * 0.05, r * 1.52);

    ctx.save();
    ctx.globalAlpha = 0.18 + pulse * 0.16;
    ctx.strokeStyle = "#fb923c";
    ctx.lineWidth = Math.max(1.2, r * 0.05);
    ctx.beginPath();
    ctx.ellipse(0, r * 0.93, r * (0.98 + pulse * 0.08), r * 0.22, 0, 0, TAU);
    ctx.stroke();
    ctx.restore();

    ctx.fillStyle = flash ? "#fffdf7" : "#431407";
    for (let i = 0; i < 2; i += 1) {
      const side = i === 0 ? -1 : 1;
      fillPolygon(ctx, [
        [side * r * 0.44, -r * 0.54],
        [side * r * 0.74, -r * 0.95],
        [side * r * 0.79, -r * 0.43],
        [side * r * 0.61, -r * 0.28],
      ]);
      ctx.strokeStyle = flash ? "rgba(255,255,255,.8)" : "rgba(251,146,60,.35)";
      ctx.lineWidth = Math.max(0.8, r * 0.035);
      ctx.stroke();
    }

    ctx.fillStyle = flash ? "#fffdf7" : dark;
    fillEllipse(ctx, -r * 0.38, r * 0.73, r * 0.28, r * 0.2, -0.08);
    fillEllipse(ctx, r * 0.38, r * 0.73, r * 0.28, r * 0.2, 0.08);
    ctx.fillStyle = flash ? "#fffdf7" : "#9a3412";
    for (let i = 0; i < 2; i += 1) {
      const side = i === 0 ? -1 : 1;
      for (let k = 0; k < 3; k += 1) {
        fillCircle(ctx, side * r * (0.27 + k * 0.09), r * 0.86, r * 0.045);
      }
    }

    ctx.strokeStyle = flash ? "#fffdf7" : dark;
    ctx.lineWidth = Math.max(4, r * 0.34);
    for (let i = 0; i < 2; i += 1) {
      const side = i === 0 ? -1 : 1;
      ctx.beginPath();
      ctx.moveTo(side * r * 0.6, -r * 0.2);
      ctx.quadraticCurveTo(side * r * 0.82, r * 0.05, side * r * 0.91, r * 0.28 - fistShift);
      ctx.stroke();
    }

    const fistGradient = ctx.createRadialGradient(-r * 0.15, -r * 0.2, r * 0.02, 0, 0, r * 0.43);
    fistGradient.addColorStop(0, "#fdba74");
    fistGradient.addColorStop(0.45, bodyColor);
    fistGradient.addColorStop(1, "#7c2d12");
    for (let i = 0; i < 2; i += 1) {
      const side = i === 0 ? -1 : 1;
      const fx = side * r * 0.94;
      const fy = r * 0.3 - fistShift;
      ctx.fillStyle = flash ? "#fffdf7" : fistGradient;
      fillEllipse(ctx, fx, fy, r * 0.3, r * 0.27, side * 0.15);
      ctx.strokeStyle = flash ? "rgba(255,255,255,.95)" : "rgba(67,20,7,.8)";
      ctx.lineWidth = Math.max(1.2, r * 0.05);
      strokeEllipse(ctx, fx, fy, r * 0.3, r * 0.27, side * 0.15);
      ctx.strokeStyle = flash ? "rgba(255,255,255,.75)" : "#ff9f5a";
      ctx.lineWidth = Math.max(1, r * 0.035);
      ctx.shadowColor = "#fb923c";
      ctx.shadowBlur = r * 0.2;
      ctx.beginPath();
      ctx.moveTo(fx - side * r * 0.12, fy + r * 0.16);
      ctx.lineTo(fx, fy + r * 0.02);
      ctx.lineTo(fx - side * r * 0.06, fy - r * 0.13);
      ctx.stroke();
      ctx.shadowBlur = 0;
    }

    const torsoGradient = ctx.createRadialGradient(-r * 0.26, -r * 0.36, r * 0.04, 0, 0, r * 1.02);
    torsoGradient.addColorStop(0, "#9a3412");
    torsoGradient.addColorStop(0.42, "#7c2d12");
    torsoGradient.addColorStop(0.82, "#431407");
    torsoGradient.addColorStop(1, "#1c0a04");
    ctx.fillStyle = flash ? "#fffdf7" : torsoGradient;
    ctx.beginPath();
    ctx.moveTo(-r * 0.71, -r * 0.33);
    ctx.quadraticCurveTo(-r * 0.94, r * 0.04, -r * 0.66, r * 0.57);
    ctx.quadraticCurveTo(-r * 0.34, r * 0.87, 0, r * 0.8 + breathe);
    ctx.quadraticCurveTo(r * 0.38, r * 0.88, r * 0.67, r * 0.55);
    ctx.quadraticCurveTo(r * 0.94, r * 0.03, r * 0.7, -r * 0.36);
    ctx.quadraticCurveTo(r * 0.36, -r * 0.58, 0, -r * 0.5);
    ctx.quadraticCurveTo(-r * 0.37, -r * 0.59, -r * 0.71, -r * 0.33);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = flash ? "rgba(255,255,255,.95)" : "rgba(28,10,4,.85)";
    ctx.lineWidth = Math.max(1.5, r * 0.065);
    ctx.stroke();

    for (let i = 0; i < 2; i += 1) {
      const side = i === 0 ? -1 : 1;
      const shoulder = ctx.createRadialGradient(side * r * 0.55, -r * 0.44, r * 0.02, side * r * 0.62, -r * 0.31, r * 0.34);
      shoulder.addColorStop(0, "#c2410c");
      shoulder.addColorStop(0.55, "#7c2d12");
      shoulder.addColorStop(1, "#431407");
      ctx.fillStyle = flash ? "#fffdf7" : shoulder;
      fillEllipse(ctx, side * r * 0.62, -r * 0.34, r * 0.3, r * 0.24, side * 0.2);
      ctx.strokeStyle = flash ? "rgba(255,255,255,.9)" : "rgba(28,10,4,.9)";
      ctx.lineWidth = Math.max(1, r * 0.045);
      strokeEllipse(ctx, side * r * 0.62, -r * 0.34, r * 0.3, r * 0.24, side * 0.2);
      ctx.strokeStyle = flash ? "rgba(255,255,255,.7)" : "rgba(253,186,116,.55)";
      ctx.lineWidth = Math.max(0.8, r * 0.03);
      ctx.beginPath();
      ctx.arc(side * r * 0.58, -r * 0.38, r * 0.16, 3.4, 5.2);
      ctx.stroke();
    }

    ctx.save();
    ctx.strokeStyle = flash ? "rgba(255,220,180,.85)" : "#ff9f5a";
    ctx.lineWidth = Math.max(1, r * 0.035);
    ctx.shadowColor = "#fb923c";
    ctx.shadowBlur = r * 0.34;
    const cracks = [
      [
        [-r * 0.48, -r * 0.05],
        [-r * 0.31, r * 0.06],
        [-r * 0.38, r * 0.24],
        [-r * 0.19, r * 0.39],
      ],
      [
        [r * 0.43, -r * 0.24],
        [r * 0.27, -r * 0.06],
        [r * 0.35, r * 0.13],
        [r * 0.22, r * 0.3],
      ],
      [
        [-r * 0.13, -r * 0.42],
        [-r * 0.04, -r * 0.23],
        [-r * 0.11, -r * 0.08],
      ],
    ];
    for (let i = 0; i < cracks.length; i += 1) {
      ctx.beginPath();
      ctx.moveTo(cracks[i][0][0], cracks[i][0][1]);
      for (let k = 1; k < cracks[i].length; k += 1) {
        ctx.lineTo(cracks[i][k][0], cracks[i][k][1]);
      }
      ctx.stroke();
    }
    ctx.restore();

    const coreGlow = ctx.createRadialGradient(0, r * 0.06, r * 0.02, 0, r * 0.06, r * 0.36);
    coreGlow.addColorStop(0, "rgba(255,251,235,.95)");
    coreGlow.addColorStop(0.34, "rgba(253,186,116,.82)");
    coreGlow.addColorStop(0.72, "rgba(251,146,60,.24)");
    coreGlow.addColorStop(1, "rgba(251,146,60,0)");
    ctx.fillStyle = coreGlow;
    fillCircle(ctx, 0, r * 0.06, r * 0.36);

    const core = ctx.createRadialGradient(-r * 0.04, r * 0.02, r * 0.01, 0, r * 0.06, r * 0.22);
    core.addColorStop(0, "#fff7ed");
    core.addColorStop(0.36, "#fdba74");
    core.addColorStop(0.82, "#fb923c");
    core.addColorStop(1, "#c2410c");
    ctx.fillStyle = flash ? "#fffdf7" : core;
    ctx.shadowColor = "#fb923c";
    ctx.shadowBlur = r * (0.45 + pulse * 0.3);
    fillCircle(ctx, 0, r * 0.06, r * (0.185 + pulse * 0.015));
    ctx.shadowBlur = 0;
    ctx.strokeStyle = flash ? "rgba(255,255,255,.9)" : "rgba(255,237,213,.72)";
    ctx.lineWidth = Math.max(0.8, r * 0.035);
    strokeCircle(ctx, 0, r * 0.06, r * 0.115);

    const headGradient = ctx.createRadialGradient(-r * 0.13, -r * 0.73, r * 0.02, 0, -r * 0.62, r * 0.48);
    headGradient.addColorStop(0, "#9a3412");
    headGradient.addColorStop(0.5, "#7c2d12");
    headGradient.addColorStop(1, "#431407");
    ctx.fillStyle = flash ? "#fffdf7" : headGradient;
    ctx.beginPath();
    ctx.moveTo(-r * 0.45, -r * 0.58);
    ctx.quadraticCurveTo(-r * 0.49, -r * 0.85, -r * 0.2, -r * 0.9);
    ctx.quadraticCurveTo(0, -r * 0.99, r * 0.22, -r * 0.89);
    ctx.quadraticCurveTo(r * 0.49, -r * 0.84, r * 0.45, -r * 0.57);
    ctx.quadraticCurveTo(r * 0.28, -r * 0.43, 0, -r * 0.45);
    ctx.quadraticCurveTo(-r * 0.28, -r * 0.43, -r * 0.45, -r * 0.58);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = flash ? "rgba(255,255,255,.95)" : "rgba(28,10,4,.9)";
    ctx.lineWidth = Math.max(1.2, r * 0.05);
    ctx.stroke();

    ctx.fillStyle = flash ? "#fffdf7" : "#c2410c";
    fillPolygon(ctx, [
      [-r * 0.26, -r * 0.88],
      [-r * 0.34, -r * 1.08],
      [-r * 0.12, -r * 0.93],
    ]);
    fillPolygon(ctx, [
      [r * 0.26, -r * 0.88],
      [r * 0.34, -r * 1.08],
      [r * 0.12, -r * 0.93],
    ]);

    for (let i = 0; i < 2; i += 1) {
      const side = i === 0 ? -1 : 1;
      const ex = side * r * 0.16;
      const ey = -r * 0.66;
      ctx.fillStyle = "#fffbeb";
      ctx.shadowColor = "#fdba74";
      ctx.shadowBlur = r * 0.28;
      fillEllipse(ctx, ex, ey, r * 0.095, r * 0.07, side * 0.1);
      ctx.shadowBlur = 0;
      ctx.fillStyle = flash ? "#fffdf7" : "#7c2d12";
      fillCircle(ctx, ex, ey + r * 0.006, r * 0.04);
      ctx.fillStyle = "#fff7ed";
      fillCircle(ctx, ex - r * 0.024, ey - r * 0.024, r * 0.017);
      ctx.strokeStyle = flash ? "rgba(255,255,255,.95)" : "#431407";
      ctx.lineWidth = Math.max(1.5, r * 0.06);
      ctx.beginPath();
      ctx.moveTo(side * r * 0.05, -r * 0.78);
      ctx.lineTo(side * r * 0.28, -r * 0.73);
      ctx.stroke();
      ctx.fillStyle = flash ? "#fffdf7" : "#c2410c";
      fillCircle(ctx, side * r * 0.36, -r * 0.54, r * 0.05);
    }

    ctx.strokeStyle = flash ? "rgba(255,255,255,.95)" : "#ff9f5a";
    ctx.lineWidth = Math.max(1, r * 0.04);
    ctx.shadowColor = "#fb923c";
    ctx.shadowBlur = r * 0.24;
    ctx.beginPath();
    ctx.moveTo(-r * 0.2, -r * 0.51);
    ctx.quadraticCurveTo(-r * 0.08, -r * 0.45, 0, -r * 0.51);
    ctx.quadraticCurveTo(r * 0.08, -r * 0.45, r * 0.2, -r * 0.51);
    ctx.stroke();
    ctx.shadowBlur = 0;

    for (let i = 0; i < 5; i += 1) {
      const phase = (time * 0.38 + seed * 0.17 + i * 0.19) % 1;
      const x = Math.sin(seed * 1.8 + i * 2.2) * r * 1.02;
      const y = -r * 0.35 - phase * r * 1.02;
      ctx.save();
      ctx.globalAlpha = (1 - phase) * 0.72;
      ctx.fillStyle = i % 2 === 0 ? "#fdba74" : "#fb923c";
      fillCircle(ctx, x, y, r * (0.032 + phase * 0.025));
      ctx.restore();
    }

    drawSteam(ctx, time, seed + 1.2, r, "rgba(251,146,60,.6)");
    ctx.restore();
  }

  function drawExtraEnemy(ctx, enemy, time) {
    if (!ctx || !enemy || !DRAWABLE_TYPES[enemy.type]) return false;
    const radius = Math.max(6, finite(enemy.radius, 18));
    const stamp = finite(time, 0);
    const flash = finite(enemy.flash, 0) > 0;

    ctx.save();
    if (enemy.type === "hopper") {
      drawHopper(ctx, enemy, stamp, radius, flash);
    } else if (enemy.type === "spark_bug") {
      drawSparkBug(ctx, enemy, stamp, radius, flash);
    } else if (enemy.type === "shield_turtle") {
      drawShieldTurtle(ctx, enemy, stamp, radius, flash);
    } else if (enemy.type === "bomber_puff") {
      drawBomberPuff(ctx, enemy, stamp, radius, flash);
    } else if (enemy.type === "phantom_fox") {
      drawPhantomFox(ctx, enemy, stamp, radius, flash);
    } else if (enemy.type === "warden_golem") {
      drawWardenGolem(ctx, enemy, stamp, radius, flash);
    } else {
      ctx.restore();
      return false;
    }
    ctx.restore();
    return true;
  }

  global.CapySurvivorExpansion = {
    EXTRA_WEAPONS: EXTRA_WEAPONS,
    EXTRA_COOLDOWNS: EXTRA_COOLDOWNS,
    EXTRA_SYNERGIES: EXTRA_SYNERGIES,
    EXTRA_BUILD_REC: EXTRA_BUILD_REC,
    EXTRA_ENEMIES: EXTRA_ENEMIES,
    drawExtraEnemy: drawExtraEnemy,
  };
})(typeof window !== "undefined" ? window : globalThis);
