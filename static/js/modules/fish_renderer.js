/*
 * 🎨 大鱼吃小鱼 · 3D 珊瑚海电影级视觉渲染引擎（fish_renderer.js）
 * 由噜噜主控设计：
 * 1. 加载全部 36 张透明 3D 卡通立绘（static/img/fish3d/*.webp），并通过 8 分段正弦切片实现真实摆尾游泳形变与呼吸缩放。
 * 2. 为其余特色物种、定制主角、终极双 Boss 及海底互动道具提供皮克斯风多光层 3D 解剖渲染。
 * 3. 无缝渐变四大海域（阳光珊瑚礁 / 梦幻荧光水母林 / 黄金沉船湾 / 星光深海王城）+ 跃出海面天空浪层 + 丁达尔光束 + 屏外大鱼柔和红波预警。
 */
"use strict";

(function initFishRenderer(global) {
  if (!global || !global.document) return;

  const SPRITE_BASE = "/static/img/fish3d/";
  const LULU_HERO_IMG = "/static/img/lulu/lulu3d_extra_08.webp";
  const LULU_FALLBACK_IMG = "/static/img/lulu/lulu3d_03_laugh.jpg";

  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function hexToRgb(hex) {
    const clean = String(hex || "#1e88e5").replace("#", "");
    const n = parseInt(clean.length === 3
      ? clean.split("").map((c) => c + c).join("")
      : clean, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }

  function lerpHex(c1, c2, t) {
    const a = hexToRgb(c1);
    const b = hexToRgb(c2);
    const r = Math.round(lerp(a[0], b[0], t));
    const g = Math.round(lerp(a[1], b[1], t));
    const bl = Math.round(lerp(a[2], b[2], t));
    return `rgb(${r},${g},${bl})`;
  }

  function createSpriteBank() {
    const cache = new Map();
    const luluImg = new Image();
    luluImg.src = LULU_HERO_IMG;
    luluImg.onerror = () => {
      if (!luluImg.dataset.fb) {
        luluImg.dataset.fb = "1";
        luluImg.src = LULU_FALLBACK_IMG;
      }
    };

    function get(filename) {
      if (!filename) return null;
      let entry = cache.get(filename);
      if (!entry) {
        const img = new Image();
        entry = { img, ready: false, failed: false };
        img.onload = () => { entry.ready = true; };
        img.onerror = () => { entry.failed = true; };
        img.src = filename.startsWith("/") ? filename : SPRITE_BASE + filename;
        cache.set(filename, entry);
      }
      return entry.ready ? entry.img : null;
    }

    function preloadAll(catalog) {
      const files = new Set([
        "fl_crown.webp", "fl_star_emblem.webp", "fl_gem_chest.webp",
        "fl_oyster_pearl.webp", "fl_sea_turtle.webp", "fl_dolphin.webp",
        "fl_octopus.webp", "fl_jellyfish.webp", "fl_coral_prop.webp",
        "fl_spiral_shell.webp", "great_white.webp", "orca.webp", "clownfish.webp",
      ]);
      if (catalog && Array.isArray(catalog.SPECIES)) {
        catalog.SPECIES.forEach((s) => { if (s.sprite) files.add(s.sprite); });
      }
      if (catalog && catalog.HEROES) {
        const heroes = Array.isArray(catalog.HEROES) ? catalog.HEROES : Object.values(catalog.HEROES);
        heroes.forEach((h) => { if (h && h.sprite) files.add(h.sprite); });
      }
      files.forEach((f) => get(f));
    }

    return { get, preloadAll, getLulu: () => (luluImg.complete && luluImg.naturalWidth > 0 ? luluImg : null) };
  }

  /**
   * 8 分段正弦摆尾 3D 精灵绘制（鱼头稳、鱼尾顺滑摆动 + 呼吸弹性 + 轻微高光）
   */
  function drawAnimated3DSprite(ctx, img, radius, time, phase, opts = {}) {
    if (!img) return false;
    const scaleX = opts.scaleX || 2.38;
    const scaleY = opts.scaleY || 2.38;
    const w = radius * scaleX;
    const h = radius * scaleY;
    const strips = opts.noWave ? 1 : 8;
    const wagAmp = opts.wagAmp != null ? opts.wagAmp : radius * 0.11;
    const wagFreq = opts.wagFreq || 5.8;
    const pulse = 1 + Math.sin(time * 3.2 + phase) * 0.028;

    ctx.save();
    ctx.scale(pulse, 2 - pulse);

    if (opts.tintFilter) {
      ctx.filter = opts.tintFilter;
    }

    if (strips <= 1) {
      ctx.drawImage(img, -w / 2, -h / 2, w, h);
    } else {
      const sw = img.naturalWidth || img.width;
      const sh = img.naturalHeight || img.height;
      const srcSlice = sw / strips;
      const dstSlice = w / strips;
      for (let i = 0; i < strips; i++) {
        // 鱼面向右：i=0 是尾巴，i=strips-1 是头部（头部几乎不动，尾部摆幅最大）
        const tailFactor = Math.pow(1 - i / (strips - 1), 1.45);
        const dy = Math.sin(time * wagFreq + phase - i * 0.45) * wagAmp * tailFactor;
        const sx = i * srcSlice;
        const dx = -w / 2 + i * dstSlice;
        ctx.drawImage(
          img,
          sx, 0, srcSlice + 0.6, sh,
          dx, -h / 2 + dy, dstSlice + 0.8, h
        );
      }
    }

    // 轻微湿润水光高光
    if (opts.caustic !== false) {
      ctx.filter = "none";
      const glint = ctx.createRadialGradient(-w * 0.05, -h * 0.22, 1, 0, -h * 0.12, radius * 0.85);
      glint.addColorStop(0, "rgba(255,255,255,0.22)");
      glint.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = glint;
      ctx.beginPath();
      ctx.ellipse(0, -h * 0.12, radius * 0.72, radius * 0.34, -0.1, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
    return true;
  }

  /**
   * 3D 质感辅助：带球面高光与暗部描边的渐变椭圆
   */
  function draw3DBody(ctx, rx, ry, topCol, midCol, botCol, strokeCol) {
    const g = ctx.createRadialGradient(rx * 0.12, -ry * 0.35, ry * 0.08, 0, 0, Math.max(rx, ry) * 1.15);
    g.addColorStop(0, topCol);
    g.addColorStop(0.55, midCol);
    g.addColorStop(1, botCol);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    if (strokeCol) {
      ctx.strokeStyle = strokeCol;
      ctx.lineWidth = Math.max(1.5, ry * 0.08);
      ctx.stroke();
    }
    // 顶部软高光
    ctx.fillStyle = "rgba(255,255,255,0.36)";
    ctx.beginPath();
    ctx.ellipse(rx * 0.08, -ry * 0.42, rx * 0.48, ry * 0.2, -0.1, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawGlossyEye(ctx, x, y, r, irisCol = "#132238", angry = false) {
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "rgba(15,28,48,0.65)";
    ctx.lineWidth = Math.max(1.2, r * 0.16);
    ctx.stroke();

    ctx.fillStyle = irisCol;
    ctx.beginPath();
    ctx.arc(r * 0.18, 0, r * 0.62, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(r * 0.35, -r * 0.25, r * 0.26, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(-r * 0.12, r * 0.24, r * 0.12, 0, Math.PI * 2);
    ctx.fill();

    if (angry) {
      ctx.strokeStyle = "#1f1224";
      ctx.lineWidth = Math.max(2, r * 0.34);
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(-r * 0.9, -r * 0.95);
      ctx.lineTo(r * 0.95, -r * 0.4);
      ctx.stroke();
    }
    ctx.restore();
  }

  /**
   * 定制 3D 卡通解剖绘制器（覆盖无独立 PNG 的特色物种、定制主角与 Boss）
   */
  function drawProcedural3DCreature(ctx, kind, r, time, phase, bank, extra = {}) {
    const wag = Math.sin(time * 7.2 + phase);
    const slow = Math.sin(time * 3.8 + phase);

    switch (kind) {
      case "hero_pink": {
        // 仙气粉尾鱼：珍珠粉 3D 立体身体 + 丝绸飘带长尾 + 闪亮大眼
        ctx.save();
        // 丝绸半透明大尾鳍
        for (let layer = 0; layer < 2; layer++) {
          const wg = ctx.createLinearGradient(-r * 0.6, 0, -r * 2.1, 0);
          wg.addColorStop(0, layer === 0 ? "rgba(255,108,180,0.92)" : "rgba(255,190,228,0.8)");
          wg.addColorStop(1, "rgba(255,220,245,0.22)");
          ctx.fillStyle = wg;
          ctx.beginPath();
          ctx.moveTo(-r * 0.65, 0);
          ctx.bezierCurveTo(-r * 1.25, -r * (0.95 - layer * 0.2) + wag * r * 0.25, -r * 1.95, -r * 0.5 + wag * r * 0.32, -r * 2.15, -r * 0.18 + wag * r * 0.28);
          ctx.quadraticCurveTo(-r * 1.45, wag * r * 0.12, -r * 2.1, r * 0.32 + wag * r * 0.28);
          ctx.bezierCurveTo(-r * 1.6, r * (0.95 - layer * 0.2) + wag * r * 0.2, -r * 1.1, r * 0.45, -r * 0.65, 0);
          ctx.fill();
        }
        // 飘逸背鳍
        ctx.fillStyle = "rgba(255,148,205,0.86)";
        ctx.beginPath();
        ctx.moveTo(-r * 0.25, -r * 0.62);
        ctx.quadraticCurveTo(-r * 0.55, -r * 1.28 + slow * r * 0.12, r * 0.35, -r * 0.66);
        ctx.closePath();
        ctx.fill();
        // 珍珠粉 3D 鱼身
        draw3DBody(ctx, r * 1.04, r * 0.74, "#ffe2f4", "#ff7db8", "#c83b84", "#7b1d52");
        // 奶油腮红
        ctx.fillStyle = "rgba(255,215,235,0.6)";
        ctx.beginPath();
        ctx.ellipse(r * 0.25, r * 0.22, r * 0.22, r * 0.13, 0, 0, Math.PI * 2);
        ctx.fill();
        drawGlossyEye(ctx, r * 0.46, -r * 0.14, r * 0.23, "#42163b");
        // 微笑小嘴
        ctx.strokeStyle = "#7b1d52";
        ctx.lineWidth = Math.max(1.5, r * 0.08);
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.arc(r * 0.84, r * 0.12, r * 0.14, 0.3, Math.PI * 0.85);
        ctx.stroke();
        ctx.restore();
        return;
      }

      case "hero_royal": {
        // 蓝金皇家斗鱼：宝石蓝 + 液态金王冠丝绸尾
        ctx.save();
        const tg = ctx.createLinearGradient(-r * 0.5, 0, -r * 2.25, 0);
        tg.addColorStop(0, "#1d58d8");
        tg.addColorStop(0.55, "#42a5ff");
        tg.addColorStop(1, "#ffd86b");
        ctx.fillStyle = tg;
        ctx.beginPath();
        ctx.moveTo(-r * 0.55, 0);
        ctx.bezierCurveTo(-r * 1.2, -r * 1.35 + wag * r * 0.28, -r * 2.15, -r * 0.95 + wag * r * 0.35, -r * 2.2, wag * r * 0.22);
        ctx.bezierCurveTo(-r * 2.1, r * 1.05 + wag * r * 0.35, -r * 1.15, r * 1.25 + wag * r * 0.2, -r * 0.55, 0);
        ctx.fill();
        // 金边背鳍
        ctx.fillStyle = "#ffc947";
        ctx.beginPath();
        ctx.moveTo(-r * 0.55, -r * 0.5);
        ctx.quadraticCurveTo(-r * 0.1, -r * 1.38 + slow * r * 0.1, r * 0.42, -r * 0.56);
        ctx.closePath();
        ctx.fill();
        draw3DBody(ctx, r * 1.06, r * 0.68, "#7ce2ff", "#2569e6", "#102875", "#0b1a4d");
        // 金色鳞纹
        ctx.strokeStyle = "rgba(255,222,115,0.75)";
        ctx.lineWidth = Math.max(1.4, r * 0.07);
        for (let i = -1; i <= 1; i++) {
          ctx.beginPath();
          ctx.arc(r * (0.05 + i * 0.26), 0, r * 0.22, -0.7, 0.7);
          ctx.stroke();
        }
        drawGlossyEye(ctx, r * 0.52, -r * 0.12, r * 0.21, "#0b1a4d");
        ctx.restore();
        return;
      }

      case "hero_capy": {
        // 真·全身 3D 立体划水小水豚（彻底告别圆头像！饱满 3D 侧身 + 四腿蓝色脚蹼实时划水 + 迷你氧气瓶 + 蓝色潜水镜 + 头顶小橘子）
        ctx.save();
        const kickA = Math.sin(time * 9.5 + phase) * 0.42;
        const kickB = Math.sin(time * 9.5 + phase + Math.PI) * 0.42;

        // 1. 远侧小短腿 + 蓝绿小脚蹼（实时交替划水）
        ctx.save();
        ctx.translate(-r * 0.62, r * 0.46);
        ctx.rotate(-0.35 + kickB);
        ctx.fillStyle = "#b56f2e";
        ctx.beginPath();
        ctx.roundRect(-r * 0.14, 0, r * 0.28, r * 0.34, r * 0.12);
        ctx.fill();
        ctx.fillStyle = "#0ea5e9";
        ctx.beginPath();
        ctx.ellipse(-r * 0.18, r * 0.32, r * 0.28, r * 0.12, -0.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        ctx.save();
        ctx.translate(r * 0.24, r * 0.44);
        ctx.rotate(0.25 + kickA);
        ctx.fillStyle = "#b56f2e";
        ctx.beginPath();
        ctx.roundRect(-r * 0.12, 0, r * 0.24, r * 0.32, r * 0.11);
        ctx.fill();
        ctx.fillStyle = "#0ea5e9";
        ctx.beginPath();
        ctx.ellipse(-r * 0.14, r * 0.3, r * 0.24, r * 0.11, -0.15, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        // 2. 饱满梨形 3D 侧身躯干（柔和暖焦糖皮克斯球面光影）
        const bodyGrad = ctx.createRadialGradient(-r * 0.05, -r * 0.32, r * 0.1, -r * 0.12, r * 0.04, r * 1.18);
        bodyGrad.addColorStop(0, "#ffe4b5");
        bodyGrad.addColorStop(0.42, "#eba455");
        bodyGrad.addColorStop(0.84, "#b86b24");
        bodyGrad.addColorStop(1, "#7c4010");
        ctx.fillStyle = bodyGrad;
        ctx.strokeStyle = "#5c2e0a";
        ctx.lineWidth = Math.max(1.8, r * 0.075);
        ctx.beginPath();
        ctx.ellipse(-r * 0.16, r * 0.08, r * 0.94, r * 0.64, -0.06, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // 奶油暖肚皮高光
        ctx.fillStyle = "rgba(255,244,218,0.52)";
        ctx.beginPath();
        ctx.ellipse(-r * 0.08, r * 0.36, r * 0.62, r * 0.24, -0.04, 0, Math.PI * 2);
        ctx.fill();

        // 3. 背部迷你 3D 黄色潜水氧气瓶 + 固定绑带 + 呼吸管
        ctx.save();
        ctx.strokeStyle = "#334155";
        ctx.lineWidth = Math.max(2, r * 0.09);
        ctx.beginPath();
        ctx.moveTo(-r * 0.34, -r * 0.44);
        ctx.lineTo(-r * 0.34, r * 0.56);
        ctx.moveTo(-r * 0.06, -r * 0.46);
        ctx.lineTo(-r * 0.06, r * 0.58);
        ctx.stroke();

        const tankG = ctx.createLinearGradient(-r * 0.62, -r * 0.78, -r * 0.62, -r * 0.42);
        tankG.addColorStop(0, "#fef08a");
        tankG.addColorStop(0.55, "#f59e0b");
        tankG.addColorStop(1, "#92400e");
        ctx.fillStyle = tankG;
        ctx.strokeStyle = "#451a03";
        ctx.lineWidth = Math.max(1.5, r * 0.06);
        ctx.beginPath();
        ctx.roundRect(-r * 0.66, -r * 0.78, r * 0.76, r * 0.34, r * 0.16);
        ctx.fill();
        ctx.stroke();
        // 气阀头
        ctx.fillStyle = "#94a3b8";
        ctx.beginPath();
        ctx.roundRect(r * 0.08, -r * 0.68, r * 0.14, r * 0.14, 3);
        ctx.fill();
        // 氧气瓶冒出的小气泡
        ctx.fillStyle = "rgba(224,248,255,0.85)";
        const bubY = ((time * 28) % 18) * (r / 28);
        ctx.beginPath();
        ctx.arc(r * 0.14 - bubY * 0.3, -r * 0.82 - bubY, Math.max(2, r * 0.08), 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        // 4. 标志性呆萌大头（方圆 3D 水豚吻部 + 立体小耳朵）
        // 小圆耳
        ctx.fillStyle = "#c97b32";
        ctx.strokeStyle = "#5c2e0a";
        ctx.lineWidth = Math.max(1.5, r * 0.065);
        ctx.beginPath();
        ctx.ellipse(r * 0.24, -r * 0.56, r * 0.17, r * 0.14, -0.35, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#8a4615";
        ctx.beginPath();
        ctx.ellipse(r * 0.25, -r * 0.55, r * 0.08, r * 0.06, -0.35, 0, Math.PI * 2);
        ctx.fill();

        // 大头本体
        const headG = ctx.createRadialGradient(r * 0.56, -r * 0.34, r * 0.08, r * 0.54, -r * 0.1, r * 0.72);
        headG.addColorStop(0, "#ffe8bf");
        headG.addColorStop(0.5, "#f0a957");
        headG.addColorStop(1, "#a85c1b");
        ctx.fillStyle = headG;
        ctx.strokeStyle = "#5c2e0a";
        ctx.lineWidth = Math.max(1.8, r * 0.075);
        ctx.beginPath();
        ctx.roundRect(r * 0.12, -r * 0.54, r * 0.96, r * 0.78, [r * 0.38, r * 0.34, r * 0.32, r * 0.38]);
        ctx.fill();
        ctx.stroke();

        // 水豚大鼻子 & 乖巧小嘴
        ctx.fillStyle = "#6b3410";
        ctx.beginPath();
        ctx.ellipse(r * 0.96, -r * 0.1, r * 0.11, r * 0.14, 0.15, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "#5c2e0a";
        ctx.lineWidth = Math.max(1.5, r * 0.065);
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(r * 0.95, r * 0.04);
        ctx.quadraticCurveTo(r * 0.86, r * 0.16, r * 0.74, r * 0.1);
        ctx.stroke();

        // 粉红小腮红
        ctx.fillStyle = "rgba(255,148,162,0.52)";
        ctx.beginPath();
        ctx.ellipse(r * 0.62, r * 0.08, r * 0.16, r * 0.09, 0, 0, Math.PI * 2);
        ctx.fill();

        // 5. 3D 蓝色潜水护目镜（带镜片反光 + 绑带 + 里面呆萌亮晶晶大眼）
        ctx.strokeStyle = "#0284c7";
        ctx.lineWidth = Math.max(2, r * 0.09);
        ctx.beginPath();
        ctx.moveTo(r * 0.14, -r * 0.22);
        ctx.lineTo(r * 0.48, -r * 0.22);
        ctx.stroke();

        // 眼睛
        drawGlossyEye(ctx, r * 0.66, -r * 0.22, r * 0.16, "#241309");

        // 半透明蓝水晶护目镜罩
        const gogG = ctx.createLinearGradient(r * 0.44, -r * 0.42, r * 0.92, -r * 0.04);
        gogG.addColorStop(0, "rgba(186,246,255,0.62)");
        gogG.addColorStop(0.5, "rgba(56,189,248,0.28)");
        gogG.addColorStop(1, "rgba(14,165,233,0.48)");
        ctx.fillStyle = gogG;
        ctx.strokeStyle = "#38bdf8";
        ctx.lineWidth = Math.max(2.2, r * 0.095);
        ctx.beginPath();
        ctx.roundRect(r * 0.44, -r * 0.42, r * 0.48, r * 0.36, r * 0.14);
        ctx.fill();
        ctx.stroke();
        // 镜片高光斜条
        ctx.strokeStyle = "rgba(255,255,255,0.78)";
        ctx.lineWidth = Math.max(1.5, r * 0.06);
        ctx.beginPath();
        ctx.moveTo(r * 0.54, -r * 0.35);
        ctx.lineTo(r * 0.68, -r * 0.14);
        ctx.stroke();

        // 6. 近侧小短腿 + 蓝绿小脚蹼（叠在躯干前方更有 3D 层次！）
        ctx.save();
        ctx.translate(-r * 0.52, r * 0.44);
        ctx.rotate(-0.28 + kickA);
        ctx.fillStyle = "#dc9142";
        ctx.strokeStyle = "#5c2e0a";
        ctx.lineWidth = Math.max(1.5, r * 0.065);
        ctx.beginPath();
        ctx.roundRect(-r * 0.15, 0, r * 0.3, r * 0.36, r * 0.12);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#38bdf8";
        ctx.strokeStyle = "#0369a1";
        ctx.beginPath();
        ctx.ellipse(-r * 0.2, r * 0.34, r * 0.3, r * 0.13, -0.22, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();

        ctx.save();
        ctx.translate(r * 0.34, r * 0.42);
        ctx.rotate(0.28 + kickB);
        ctx.fillStyle = "#dc9142";
        ctx.strokeStyle = "#5c2e0a";
        ctx.lineWidth = Math.max(1.5, r * 0.065);
        ctx.beginPath();
        ctx.roundRect(-r * 0.13, 0, r * 0.26, r * 0.34, r * 0.11);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#38bdf8";
        ctx.strokeStyle = "#0369a1";
        ctx.beginPath();
        ctx.ellipse(-r * 0.14, r * 0.32, r * 0.26, r * 0.11, -0.18, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();

        // 7. 头顶 3D 立体小橘子 + 嫩绿小叶子！
        const og = ctx.createRadialGradient(r * 0.48, -r * 0.84, r * 0.04, r * 0.56, -r * 0.74, r * 0.28);
        og.addColorStop(0, "#fff08a");
        og.addColorStop(0.5, "#ff8c1a");
        og.addColorStop(1, "#c2410c");
        ctx.fillStyle = og;
        ctx.strokeStyle = "#7c2d12";
        ctx.lineWidth = Math.max(1.4, r * 0.06);
        ctx.beginPath();
        ctx.ellipse(r * 0.56, -r * 0.72, r * 0.26, r * 0.22, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // 橘子小绿叶
        ctx.fillStyle = "#22c55e";
        ctx.strokeStyle = "#14532d";
        ctx.beginPath();
        ctx.ellipse(r * 0.72, -r * 0.94, r * 0.14, r * 0.07, -0.45, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.restore();
        return;
      }

      case "swordfish": {
        // 长枪剑鱼：流线金属蓝银身体 + 锋利长矛剑嘴 + 高耸风帆背鳍
        ctx.save();
        // 新月高速尾鳍
        ctx.fillStyle = "#1f5fa8";
        ctx.beginPath();
        ctx.moveTo(-r * 0.9, 0);
        ctx.lineTo(-r * 1.65, -r * 0.72 + wag * r * 0.2);
        ctx.quadraticCurveTo(-r * 1.25, 0, -r * 1.65, r * 0.72 + wag * r * 0.2);
        ctx.closePath();
        ctx.fill();
        // 高耸风帆背鳍
        const sail = ctx.createLinearGradient(0, -r * 1.15, 0, -r * 0.3);
        sail.addColorStop(0, "#66d9ff");
        sail.addColorStop(1, "#1b4d96");
        ctx.fillStyle = sail;
        ctx.beginPath();
        ctx.moveTo(-r * 0.4, -r * 0.42);
        ctx.quadraticCurveTo(r * 0.15, -r * 1.25, r * 0.48, -r * 0.42);
        ctx.closePath();
        ctx.fill();
        // 银色锋利剑嘴
        const sp = ctx.createLinearGradient(r * 0.8, 0, r * 2.15, 0);
        sp.addColorStop(0, "#cbd5e1");
        sp.addColorStop(0.5, "#ffffff");
        sp.addColorStop(1, "#64748b");
        ctx.fillStyle = sp;
        ctx.beginPath();
        ctx.moveTo(r * 0.85, -r * 0.13);
        ctx.lineTo(r * 2.15, 0);
        ctx.lineTo(r * 0.85, r * 0.13);
        ctx.closePath();
        ctx.fill();
        draw3DBody(ctx, r * 1.22, r * 0.46, "#b4e7ff", "#2e78cf", "#133163", "#0b1e40");
        drawGlossyEye(ctx, r * 0.68, -r * 0.08, r * 0.16, "#0b1e40");
        ctx.restore();
        return;
      }

      case "manta_ray": {
        // 魔鬼鱼（蝠鲼）：优雅菱形大双翼实时扇动 + 细长鞭尾
        const flap = Math.sin(time * 5.2 + phase) * r * 0.32;
        ctx.save();
        // 鞭尾
        ctx.strokeStyle = "#223466";
        ctx.lineWidth = Math.max(2, r * 0.09);
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(-r * 0.7, 0);
        ctx.quadraticCurveTo(-r * 1.45, wag * r * 0.25, -r * 2.1, wag * r * 0.12);
        ctx.stroke();
        // 大双翼
        const mg = ctx.createRadialGradient(r * 0.1, -r * 0.2, r * 0.1, 0, 0, r * 1.4);
        mg.addColorStop(0, "#7ab8ff");
        mg.addColorStop(0.55, "#2b4d9c");
        mg.addColorStop(1, "#14224d");
        ctx.fillStyle = mg;
        ctx.beginPath();
        ctx.moveTo(r * 1.05, 0);
        ctx.quadraticCurveTo(r * 0.18, -r * 1.28 + flap, -r * 0.92, -r * 0.15);
        ctx.lineTo(-r * 0.92, r * 0.15);
        ctx.quadraticCurveTo(r * 0.18, r * 1.28 - flap, r * 1.05, 0);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = "#0e193b";
        ctx.lineWidth = Math.max(1.6, r * 0.06);
        ctx.stroke();
        // 奶油色腹部弧斑
        ctx.fillStyle = "rgba(232,245,255,0.72)";
        ctx.beginPath();
        ctx.ellipse(r * 0.15, r * 0.16, r * 0.48, r * 0.22, 0.1, 0, Math.PI * 2);
        ctx.fill();
        drawGlossyEye(ctx, r * 0.62, -r * 0.16, r * 0.14, "#0e193b");
        ctx.restore();
        return;
      }

      case "anglerfish": {
        // 深海提灯笼鱼：紫蓝胖球 + 发光金灯笼钓竿 + 呆萌小尖牙
        ctx.save();
        // 尾鳍
        ctx.fillStyle = "#52357a";
        ctx.beginPath();
        ctx.moveTo(-r * 0.85, 0);
        ctx.lineTo(-r * 1.45, -r * 0.55 + wag * r * 0.18);
        ctx.lineTo(-r * 1.45, r * 0.55 + wag * r * 0.18);
        ctx.closePath();
        ctx.fill();
        // 发光钓竿
        ctx.strokeStyle = "#a78bfa";
        ctx.lineWidth = Math.max(2, r * 0.08);
        ctx.beginPath();
        ctx.moveTo(r * 0.25, -r * 0.72);
        ctx.bezierCurveTo(r * 0.85, -r * 1.38, r * 1.48, -r * 0.85, r * 1.42, -r * 0.24 + slow * r * 0.1);
        ctx.stroke();
        // 金色发光灯笼
        const lx = r * 1.42;
        const ly = -r * 0.24 + slow * r * 0.1;
        const glow = ctx.createRadialGradient(lx, ly, 1, lx, ly, r * 0.68);
        glow.addColorStop(0, "rgba(255,248,160,0.98)");
        glow.addColorStop(0.4, "rgba(255,196,64,0.45)");
        glow.addColorStop(1, "rgba(255,196,64,0)");
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(lx, ly, r * 0.68, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#fff8b8";
        ctx.beginPath();
        ctx.arc(lx, ly, r * 0.18, 0, Math.PI * 2);
        ctx.fill();

        draw3DBody(ctx, r * 1.0, r * 0.88, "#8c6bc9", "#4f3085", "#241145", "#160a2e");
        // 小尖牙嘴
        ctx.fillStyle = "#190b2e";
        ctx.beginPath();
        ctx.ellipse(r * 0.68, r * 0.28, r * 0.34, r * 0.24, 0.15, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#ffffff";
        for (let t = -1; t <= 1; t++) {
          ctx.beginPath();
          ctx.moveTo(r * (0.52 + t * 0.15), r * 0.44);
          ctx.lineTo(r * (0.58 + t * 0.15), r * 0.26);
          ctx.lineTo(r * (0.64 + t * 0.15), r * 0.44);
          ctx.fill();
        }
        drawGlossyEye(ctx, r * 0.38, -r * 0.24, r * 0.2, "#241145");
        ctx.restore();
        return;
      }

      case "electric_eel": {
        // 电鳗：多节波浪蛇形发光体 + 跳跃金蓝电弧
        ctx.save();
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        const pts = [];
        for (let i = 0; i <= 7; i++) {
          const px = r * (1.15 - i * 0.36);
          const py = Math.sin(time * 9 + phase - i * 0.8) * r * (0.1 + i * 0.04);
          pts.push([px, py]);
        }
        // 外发光
        ctx.strokeStyle = "rgba(80,235,255,0.45)";
        ctx.lineWidth = r * 0.85;
        ctx.beginPath();
        pts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
        ctx.stroke();
        // 主体
        const eg = ctx.createLinearGradient(r, 0, -r * 1.4, 0);
        eg.addColorStop(0, "#38bdf8");
        eg.addColorStop(0.5, "#1d4ed8");
        eg.addColorStop(1, "#0f172a");
        ctx.strokeStyle = eg;
        ctx.lineWidth = r * 0.56;
        ctx.beginPath();
        pts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
        ctx.stroke();
        // 金色脊线闪电
        ctx.strokeStyle = "#fde047";
        ctx.lineWidth = Math.max(1.8, r * 0.11);
        ctx.beginPath();
        pts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y - r * 0.12) : ctx.lineTo(x, y - r * 0.12 + (i % 2 ? -3 : 3))));
        ctx.stroke();
        drawGlossyEye(ctx, pts[0][0] - r * 0.12, pts[0][1] - r * 0.08, r * 0.16, "#0f172a");
        ctx.restore();
        return;
      }

      case "lionfish": {
        // 火焰狮子鱼：放射状红白羽毛长鳍 + 斑马纹 3D 球体
        ctx.save();
        for (let i = 0; i < 9; i++) {
          const ang = -Math.PI * 0.85 + (i / 8) * Math.PI * 1.7;
          ctx.strokeStyle = i % 2 === 0 ? "#ef4444" : "#fff1f2";
          ctx.lineWidth = Math.max(2.2, r * 0.12);
          ctx.lineCap = "round";
          ctx.beginPath();
          ctx.moveTo(Math.cos(ang) * r * 0.45, Math.sin(ang) * r * 0.45);
          ctx.lineTo(Math.cos(ang) * r * 1.55 + wag * r * 0.1, Math.sin(ang) * r * 1.42);
          ctx.stroke();
        }
        draw3DBody(ctx, r * 0.92, r * 0.72, "#ff9a8b", "#e11d48", "#881337", "#4c0519");
        // 白条纹
        ctx.strokeStyle = "rgba(255,245,245,0.88)";
        ctx.lineWidth = Math.max(2, r * 0.13);
        for (let x = -0.45; x <= 0.35; x += 0.38) {
          ctx.beginPath();
          ctx.moveTo(r * x, -r * 0.6);
          ctx.lineTo(r * (x - 0.1), r * 0.6);
          ctx.stroke();
        }
        drawGlossyEye(ctx, r * 0.45, -r * 0.14, r * 0.2, "#4c0519");
        ctx.restore();
        return;
      }

      case "sunfish": {
        // 呆萌翻车鱼（Mola Mola）：超高上下双桨鳍 + 银蓝圆盘身 + O型小嘴
        ctx.save();
        ctx.fillStyle = "#4b7cb3";
        // 上桨鳍
        ctx.beginPath();
        ctx.moveTo(-r * 0.35, -r * 0.72);
        ctx.quadraticCurveTo(-r * 0.15, -r * 1.85 + slow * r * 0.15, r * 0.22, -r * 0.72);
        ctx.closePath();
        ctx.fill();
        // 下桨鳍
        ctx.beginPath();
        ctx.moveTo(-r * 0.35, r * 0.72);
        ctx.quadraticCurveTo(-r * 0.15, r * 1.85 - slow * r * 0.15, r * 0.22, r * 0.72);
        ctx.closePath();
        ctx.fill();
        draw3DBody(ctx, r * 0.96, r * 1.02, "#d8f0ff", "#79a8d8", "#355a8a", "#1e3a5f");
        drawGlossyEye(ctx, r * 0.42, -r * 0.16, r * 0.21, "#1e3a5f");
        // 呆萌 O 型小嘴
        ctx.fillStyle = "#1e3a5f";
        ctx.beginPath();
        ctx.ellipse(r * 0.88, r * 0.08, r * 0.1, r * 0.13, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        return;
      }

      case "flying_fish": {
        // 银翼飞鱼：宽大闪亮半透明滑翔双翼
        ctx.save();
        ctx.fillStyle = "#2b7cb8";
        ctx.beginPath();
        ctx.moveTo(-r * 0.8, 0);
        ctx.lineTo(-r * 1.48, -r * 0.48 + wag * r * 0.16);
        ctx.lineTo(-r * 1.48, r * 0.56 + wag * r * 0.16);
        ctx.closePath();
        ctx.fill();
        // 银色宽翼
        const wg = ctx.createLinearGradient(0, -r * 1.25, 0, r * 0.2);
        wg.addColorStop(0, "rgba(186,246,255,0.92)");
        wg.addColorStop(1, "rgba(56,189,248,0.42)");
        ctx.fillStyle = wg;
        ctx.beginPath();
        ctx.moveTo(r * 0.25, -r * 0.1);
        ctx.quadraticCurveTo(-r * 0.45, -r * 1.45 + slow * r * 0.22, -r * 1.05, -r * 0.35);
        ctx.closePath();
        ctx.fill();
        draw3DBody(ctx, r * 1.08, r * 0.46, "#e6faff", "#38bdf8", "#0c4a6e", "#082f49");
        drawGlossyEye(ctx, r * 0.62, -r * 0.06, r * 0.17, "#082f49");
        ctx.restore();
        return;
      }

      case "blue_ring_octopus": {
        // 蓝环章鱼：金黄圆头 + 发光蓝宝环 + 8 条卷曲波浪触手
        ctx.save();
        for (let i = 0; i < 6; i++) {
          const offset = (i - 2.5) * r * 0.22;
          ctx.strokeStyle = i % 2 === 0 ? "#f59e0b" : "#d97706";
          ctx.lineWidth = Math.max(2.4, r * 0.16);
          ctx.lineCap = "round";
          ctx.beginPath();
          ctx.moveTo(-r * 0.35, offset * 0.55);
          ctx.bezierCurveTo(
            -r * 0.95, offset + Math.sin(time * 6 + i) * r * 0.2,
            -r * 1.4, offset * 1.2 - Math.cos(time * 5 + i) * r * 0.24,
            -r * 1.72, offset * 0.95 + wag * r * 0.18
          );
          ctx.stroke();
        }
        draw3DBody(ctx, r * 0.92, r * 0.82, "#fef08a", "#f59e0b", "#b45309", "#78350f");
        // 标志性荧光蓝环
        ctx.strokeStyle = "#38bdf8";
        ctx.lineWidth = Math.max(1.8, r * 0.09);
        [[-0.2, -0.28], [-0.45, 0.12], [0.08, 0.32]].forEach(([bx, by]) => {
          ctx.beginPath();
          ctx.arc(r * bx, r * by, r * 0.16, 0, Math.PI * 2);
          ctx.stroke();
        });
        drawGlossyEye(ctx, r * 0.45, -r * 0.14, r * 0.21, "#1e3a8a");
        ctx.restore();
        return;
      }

      case "moorish_idol": {
        // 神仙条纹鱼：优雅菱形神仙鱼身 + 轮廓剪裁黑白金竖条 + 超长丝带背鳍 + 精致尾鳍
        ctx.save();
        // 透明飘尾
        ctx.fillStyle = "rgba(255,244,179,0.88)";
        ctx.beginPath();
        ctx.moveTo(-r * 0.85, 0);
        ctx.lineTo(-r * 1.48, -r * 0.56 + wag * r * 0.2);
        ctx.quadraticCurveTo(-r * 1.18, 0, -r * 1.48, r * 0.56 + wag * r * 0.2);
        ctx.closePath();
        ctx.fill();
        // 超长飘逸丝带背鳍
        ctx.strokeStyle = "#fff8dc";
        ctx.lineWidth = Math.max(2.6, r * 0.14);
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(r * 0.05, -r * 0.82);
        ctx.bezierCurveTo(-r * 0.45, -r * 1.85, -r * 1.25, -r * 1.4 + slow * r * 0.25, -r * 1.85, -r * 0.88 + wag * r * 0.22);
        ctx.stroke();
        // 优雅菱形神仙鱼身体（带轮廓剪裁，绝不溢出成方块！）
        ctx.beginPath();
        ctx.moveTo(r * 1.12, 0.06 * r);
        ctx.quadraticCurveTo(r * 0.42, -r * 1.05, -r * 0.35, -r * 0.84);
        ctx.quadraticCurveTo(-r * 0.96, -r * 0.38, -r * 0.92, 0);
        ctx.quadraticCurveTo(-r * 0.96, r * 0.38, -r * 0.35, r * 0.86);
        ctx.quadraticCurveTo(r * 0.42, r * 1.02, r * 1.12, 0.06 * r);
        ctx.closePath();
        ctx.save();
        ctx.clip();
        const bg = ctx.createLinearGradient(-r, -r, r, r);
        bg.addColorStop(0, "#fef9c3");
        bg.addColorStop(0.5, "#fde047");
        bg.addColorStop(1, "#eab308");
        ctx.fillStyle = bg;
        ctx.fillRect(-r * 1.2, -r * 1.2, r * 2.4, r * 2.4);
        ctx.fillStyle = "#1e293b";
        ctx.fillRect(-r * 0.62, -r * 1.2, r * 0.32, r * 2.4);
        ctx.fillRect(r * 0.04, -r * 1.2, r * 0.3, r * 2.4);
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(-r * 0.3, -r * 1.2, r * 0.34, r * 2.4);
        // 顶部柔和 3D 球面高光
        ctx.fillStyle = "rgba(255,255,255,0.34)";
        ctx.beginPath();
        ctx.ellipse(r * 0.05, -r * 0.46, r * 0.65, r * 0.24, -0.1, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        ctx.strokeStyle = "#0f172a";
        ctx.lineWidth = Math.max(1.5, r * 0.07);
        ctx.stroke();
        drawGlossyEye(ctx, r * 0.56, -r * 0.14, r * 0.19, "#0f172a");
        ctx.restore();
        return;
      }

      case "parrotfish": {
        // 蓝鹦鹉鱼：虹彩青蓝绿渐变 + 俏皮小嘴
        ctx.save();
        ctx.fillStyle = "#0ea5e9";
        ctx.beginPath();
        ctx.moveTo(-r * 0.82, 0);
        ctx.lineTo(-r * 1.48, -r * 0.62 + wag * r * 0.18);
        ctx.lineTo(-r * 1.48, r * 0.62 + wag * r * 0.18);
        ctx.closePath();
        ctx.fill();
        draw3DBody(ctx, r * 1.08, r * 0.68, "#7ef9ff", "#06b6d4", "#1d4ed8", "#1e3a8a");
        ctx.fillStyle = "#fb7185";
        ctx.beginPath();
        ctx.ellipse(r * 0.32, r * 0.22, r * 0.22, r * 0.12, 0, 0, Math.PI * 2);
        ctx.fill();
        drawGlossyEye(ctx, r * 0.54, -r * 0.12, r * 0.19, "#0f172a");
        ctx.restore();
        return;
      }

      case "kraken_king": {
        // 终极 Boss 1：深海巨型章鱼王（8条狂舞大触手 + 裂纹海盗金冠 + 炽金威严双眸）
        ctx.save();
        for (let i = 0; i < 8; i++) {
          const offset = (i - 3.5) * r * 0.24;
          const tg = ctx.createLinearGradient(0, 0, -r * 1.9, 0);
          tg.addColorStop(0, "#7e22ce");
          tg.addColorStop(1, "#be123c");
          ctx.strokeStyle = tg;
          ctx.lineWidth = Math.max(5, r * 0.17);
          ctx.lineCap = "round";
          ctx.beginPath();
          ctx.moveTo(-r * 0.2, offset * 0.45);
          ctx.bezierCurveTo(
            -r * 0.95, offset + Math.sin(time * 5 + i) * r * 0.28,
            -r * 1.5, offset * 1.15 - Math.cos(time * 4.5 + i) * r * 0.3,
            -r * 1.95, offset + wag * r * 0.25
          );
          ctx.stroke();
        }
        draw3DBody(ctx, r * 0.98, r * 0.92, "#e879f9", "#7e22ce", "#3b0764", "#1e0536");
        drawGlossyEye(ctx, r * 0.42, -r * 0.14, r * 0.22, "#facc15", true);
        // 戴上 3D 金皇冠
        const crown = bank.get("fl_crown.webp");
        if (crown) {
          ctx.drawImage(crown, -r * 0.48, -r * 1.48, r * 0.96, r * 0.78);
        }
        ctx.restore();
        return;
      }

      case "treasure_megalodon": {
        // 终极 Boss 2：宝藏装甲巨鲨（大白鲨 3D 精灵 + 黄金霸主战甲光环 + 宝石背冠）
        ctx.save();
        const gw = bank.get("great_white.webp");
        if (gw) {
          drawAnimated3DSprite(ctx, gw, r, time, phase, {
            scaleX: 2.55,
            scaleY: 2.45,
            tintFilter: "contrast(1.18) saturate(1.25) hue-rotate(-14deg)",
          });
        } else {
          draw3DBody(ctx, r * 1.35, r * 0.72, "#94a3b8", "#334155", "#0f172a", "#020617");
        }
        // 金色霸气战甲光环
        ctx.strokeStyle = "rgba(255,210,76,0.75)";
        ctx.lineWidth = Math.max(3, r * 0.05);
        ctx.beginPath();
        ctx.ellipse(0, 0, r * 1.24, r * 0.72, 0, 0, Math.PI * 2);
        ctx.stroke();
        const crown = bank.get("fl_crown.webp");
        if (crown) {
          ctx.drawImage(crown, -r * 0.1, -r * 1.18, r * 0.72, r * 0.58);
        }
        ctx.restore();
        return;
      }

      default: {
        // 通用精致 3D 珊瑚鱼兜底
        ctx.save();
        ctx.fillStyle = extra.accent || "#38bdf8";
        ctx.beginPath();
        ctx.moveTo(-r * 0.75, 0);
        ctx.lineTo(-r * 1.38, -r * 0.58 + wag * r * 0.18);
        ctx.lineTo(-r * 1.38, r * 0.58 + wag * r * 0.18);
        ctx.closePath();
        ctx.fill();
        draw3DBody(ctx, r * 1.02, r * 0.7, "#e0f2fe", extra.accent || "#38bdf8", "#0369a1", "#0c4a6e");
        drawGlossyEye(ctx, r * 0.48, -r * 0.12, r * 0.2, "#0c4a6e");
        ctx.restore();
      }
    }
  }

  /**
   * 统一绘制任意生物（优先 3D 透明精灵 + 实时摆尾，否则走 3D 解剖绘制）
   */
  function drawCreature(ctx, spec, r, time, phase, bank, opts = {}) {
    const img = spec && spec.sprite ? bank.get(spec.sprite) : null;
    if (img) {
      drawAnimated3DSprite(ctx, img, r, time, phase, {
        scaleX: opts.scaleX || 2.42,
        scaleY: opts.scaleY || 2.42,
        wagAmp: opts.wagAmp != null ? opts.wagAmp : r * 0.1,
        tintFilter: opts.tintFilter || null,
        noWave: opts.noWave || false,
      });
    } else {
      drawProcedural3DCreature(ctx, (spec && (spec.renderKind || spec.id)) || "default", r, time, phase, bank, spec || {});
    }

    // 河豚膨胀刺光环
    if (opts.puffed) {
      ctx.save();
      ctx.strokeStyle = "rgba(255,220,90,0.85)";
      ctx.lineWidth = Math.max(2, r * 0.08);
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.arc(0, 0, r * 1.18, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 被冰封效果
    if (opts.frozen) {
      ctx.save();
      ctx.fillStyle = "rgba(165,243,252,0.42)";
      ctx.strokeStyle = "rgba(224,242,254,0.92)";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(-r * 1.15, -r * 0.95, r * 2.3, r * 1.9, r * 0.3);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // 眩晕 / 致盲星星环
    if (opts.stunned || opts.blinded) {
      ctx.save();
      for (let i = 0; i < 3; i++) {
        const a = time * 5.2 + (i * Math.PI * 2) / 3;
        const sx = Math.cos(a) * r * 0.62;
        const sy = -r * 0.95 + Math.sin(a) * r * 0.22;
        ctx.fillStyle = opts.blinded ? "#e879f9" : "#fde047";
        ctx.beginPath();
        ctx.arc(sx, sy, Math.max(3, r * 0.11), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  /**
   * 绘制主角专属外观进化（中阶彩虹尾迹 / 高阶星光背鳍 / 称霸黄金王冠 + 巨无霸战甲）
   */
  function drawHeroEvolutionOverlay(ctx, player, time, bank, progressPct, allEncUnlocked) {
    const r = player.r * (player.giantTimer > 0 ? 1.85 : 1);
    ctx.save();

    // 3D 巨无霸幻影金色战甲光环
    if (player.giantTimer > 0) {
      const gg = ctx.createRadialGradient(0, 0, r * 0.6, 0, 0, r * 1.48);
      gg.addColorStop(0, "rgba(255,224,102,0)");
      gg.addColorStop(0.7, "rgba(255,196,46,0.34)");
      gg.addColorStop(1, "rgba(255,240,150,0)");
      ctx.fillStyle = gg;
      ctx.beginPath();
      ctx.arc(0, 0, r * 1.48, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#fde047";
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(0, 0, r * 1.18, 0, Math.PI * 2);
      ctx.stroke();
    }

    // 狂热暴走彩虹光环
    if (player.frenzyTimer > 0) {
      const hue = (time * 260) % 360;
      ctx.strokeStyle = `hsla(${hue},95%,65%,0.85)`;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, 0, r * 1.24 + Math.sin(time * 12) * 3, 0, Math.PI * 2);
      ctx.stroke();
    }

    // 泡泡护盾
    if (player.shield > 0) {
      const sg = ctx.createRadialGradient(-r * 0.25, -r * 0.3, r * 0.1, 0, 0, r * 1.32);
      sg.addColorStop(0, "rgba(255,255,255,0.28)");
      sg.addColorStop(0.78, "rgba(56,220,255,0.12)");
      sg.addColorStop(1, "rgba(125,249,255,0.68)");
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.arc(0, 0, r * 1.32, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "rgba(186,250,255,0.9)";
      ctx.lineWidth = 2.4;
      ctx.stroke();
    }

    // 特殊鱼 Buff 光效
    if (player.buffElectric > 0) {
      ctx.strokeStyle = "rgba(103,232,249,0.88)";
      ctx.lineWidth = 2.4;
      ctx.setLineDash([7, 5]);
      ctx.beginPath();
      ctx.arc(0, 0, r * 1.45, time * 4, time * 4 + Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    if (player.buffSpikes > 0) {
      ctx.fillStyle = "#fde047";
      for (let i = 0; i < 10; i++) {
        const a = time * 2.5 + (i * Math.PI * 2) / 10;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * r * 1.05, Math.sin(a) * r * 1.05);
        ctx.lineTo(Math.cos(a) * r * 1.32, Math.sin(a) * r * 1.32);
        ctx.lineTo(Math.cos(a + 0.14) * r * 1.05, Math.sin(a + 0.14) * r * 1.05);
        ctx.fill();
      }
    }

    // 高阶星光背鳍（进度 >= 50%）
    if (progressPct >= 50) {
      const starGlow = ctx.createRadialGradient(0, -r * 0.72, 1, 0, -r * 0.72, r * 0.55);
      starGlow.addColorStop(0, allEncUnlocked ? "rgba(255,220,85,0.9)" : "rgba(186,230,253,0.75)");
      starGlow.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = starGlow;
      ctx.beginPath();
      ctx.arc(0, -r * 0.72, r * 0.55, 0, Math.PI * 2);
      ctx.fill();
    }

    // 称霸黄金王冠（进度 >= 92% 或已称霸）
    if (progressPct >= 92 || player.sovereign) {
      const crown = bank.get("fl_crown.webp");
      const bob = Math.sin(time * 4.2) * 3.5;
      if (crown) {
        const cw = Math.max(24, r * 0.74);
        ctx.drawImage(crown, -cw * 0.45, -r * 1.38 + bob, cw, cw * 0.82);
      }
    }

    ctx.restore();
  }

  /**
   * 绘制互动 3D 海底道具（宝箱、海龟移动集市、受困小海豚、黄金秘境漩涡）
   */
  function drawInteractiveProp(ctx, type, x, y, r, time, bank, extra = {}) {
    ctx.save();
    ctx.translate(x, y);

    if (type === "chest") {
      // 闪耀沉船海盗宝箱
      const halo = ctx.createRadialGradient(0, -r * 0.1, r * 0.2, 0, 0, r * 1.75);
      halo.addColorStop(0, "rgba(255,232,120,0.72)");
      halo.addColorStop(0.55, "rgba(255,180,45,0.22)");
      halo.addColorStop(1, "rgba(255,180,45,0)");
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(0, 0, r * 1.75, 0, Math.PI * 2);
      ctx.fill();

      // 宝箱木身
      const wg = ctx.createLinearGradient(0, -r * 0.7, 0, r * 0.75);
      wg.addColorStop(0, "#b86b28");
      wg.addColorStop(1, "#5c2f0c");
      ctx.fillStyle = wg;
      ctx.strokeStyle = "#facc15";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(-r * 0.95, -r * 0.45, r * 1.9, r * 1.2, 8);
      ctx.fill();
      ctx.stroke();

      // 微开金光盖
      ctx.fillStyle = "#8c4a16";
      ctx.beginPath();
      ctx.roundRect(-r * 1.0, -r * 0.85, r * 2.0, r * 0.46, [12, 12, 3, 3]);
      ctx.fill();
      ctx.stroke();

      // 溢出钻石金光
      const gem = bank.get("fl_gem_chest.webp");
      if (gem) {
        ctx.drawImage(gem, -r * 0.42, -r * 0.8 + Math.sin(time * 5) * 2.5, r * 0.84, r * 0.84);
      }
      // 金锁扣
      ctx.fillStyle = "#fde047";
      ctx.beginPath();
      ctx.roundRect(-r * 0.2, -r * 0.32, r * 0.4, r * 0.46, 5);
      ctx.fill();
    } else if (type === "merchant") {
      // 神秘海龟移动小集市
      const dir = extra.dir || 1;
      ctx.scale(dir, 1);
      // 珊瑚小货摊顶棚
      ctx.fillStyle = "#f97316";
      ctx.strokeStyle = "#fff7ed";
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(-r * 0.85, -r * 0.75);
      ctx.lineTo(r * 0.85, -r * 0.75);
      ctx.lineTo(r * 1.05, -r * 0.38);
      ctx.lineTo(-r * 1.05, -r * 0.38);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // 支柱
      ctx.strokeStyle = "#fde68a";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-r * 0.65, -r * 0.38);
      ctx.lineTo(-r * 0.65, 0);
      ctx.moveTo(r * 0.65, -r * 0.38);
      ctx.lineTo(r * 0.65, 0);
      ctx.stroke();
      // 3D 海龟本体
      const turtle = bank.get("fl_sea_turtle.webp");
      if (turtle) {
        drawAnimated3DSprite(ctx, turtle, r * 0.92, time, 0.5, { scaleX: 2.3, scaleY: 2.3, wagAmp: 3 });
      }
      // 顶棚小星星招牌
      const star = bank.get("fl_star_emblem.webp");
      if (star) {
        ctx.drawImage(star, -r * 0.3, -r * 1.28 + Math.sin(time * 4) * 3, r * 0.6, r * 0.6);
      }
    } else if (type === "dolphin_net") {
      // 受困于泡泡网的小海豚
      const dol = bank.get("fl_dolphin.webp");
      if (dol) {
        drawAnimated3DSprite(ctx, dol, r * 0.85, time, 1.2, { scaleX: 2.2, scaleY: 2.2 });
      }
      // 发光泡泡网
      ctx.strokeStyle = "rgba(186,230,253,0.92)";
      ctx.fillStyle = "rgba(56,189,248,0.18)";
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(0, 0, r * 1.15, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      for (let i = -2; i <= 2; i++) {
        ctx.moveTo(i * r * 0.38, -r * 1.05);
        ctx.lineTo(i * r * 0.38, r * 1.05);
        ctx.moveTo(-r * 1.05, i * r * 0.38);
        ctx.lineTo(r * 1.05, i * r * 0.38);
      }
      ctx.stroke();
    } else if (type === "vortex") {
      // 黄金秘境旋转漩涡门
      for (let ring = 3; ring >= 1; ring--) {
        ctx.save();
        ctx.rotate(time * (ring % 2 === 0 ? 2.6 : -3.4));
        const rr = r * (0.42 + ring * 0.3);
        const vg = ctx.createRadialGradient(0, 0, rr * 0.15, 0, 0, rr);
        vg.addColorStop(0, "rgba(255,250,200,0.9)");
        vg.addColorStop(0.55, ring === 3 ? "rgba(56,189,248,0.4)" : "rgba(250,204,21,0.58)");
        vg.addColorStop(1, "rgba(250,204,21,0)");
        ctx.fillStyle = vg;
        ctx.beginPath();
        ctx.arc(0, 0, rr, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = ring % 2 === 0 ? "#fde047" : "#67e8f9";
        ctx.lineWidth = 3;
        ctx.setLineDash([12, 10]);
        ctx.beginPath();
        ctx.arc(0, 0, rr * 0.85, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    } else if (type === "star") {
      const star = bank.get("fl_star_emblem.webp");
      const sc = 1 + Math.sin(time * 6 + x) * 0.1;
      ctx.scale(sc, sc);
      if (star) {
        ctx.drawImage(star, -r * 1.25, -r * 1.25, r * 2.5, r * 2.5);
      } else {
        ctx.fillStyle = "#fde047";
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    ctx.restore();
  }

  /**
   * 四大海域无缝演变背景 + 跃出海面天空浪层 + 丁达尔光束 + 珊瑚/沉船/深海柱
   */
  function renderOceanWorld(ctx, opts) {
    const {
      W, H, surfaceY, time, biomes, progressPct, inVortex, bank,
      decorations, bubbles,
    } = opts;

    // 1. 计算当前海域平滑混合
    const bList = biomes && biomes.length ? biomes : [
      { minPct: 0, topColor: "#28b4e5", midColor: "#1478b5", deepColor: "#0a3b70", lightRay: "rgba(255,248,200,0.16)", sandTop: "#ebd08b", sandBot: "#c79a4e" },
    ];
    let idx = 0;
    for (let i = 0; i < bList.length; i++) {
      if (progressPct >= (bList[i].minPct || 0)) idx = i;
    }
    const cur = bList[idx];
    const next = bList[Math.min(idx + 1, bList.length - 1)];
    const span = Math.max(1, (next.minPct || 100) - (cur.minPct || 0));
    const blend = idx === bList.length - 1 ? 0 : clamp((progressPct - (cur.minPct || 0)) / span, 0, 1) * 0.45;

    const topCol = inVortex ? "#f59e0b" : lerpHex(cur.topColor, next.topColor, blend);
    const midCol = inVortex ? "#b45309" : lerpHex(cur.midColor, next.midColor, blend);
    const deepCol = inVortex ? "#5c2708" : lerpHex(cur.deepColor, next.deepColor, blend);

    // 2. 上方天空层（供跃出海面特技使用）
    const skyH = Math.max(44, surfaceY);
    const sky = ctx.createLinearGradient(0, 0, 0, skyH);
    if (inVortex) {
      sky.addColorStop(0, "#fef3c7");
      sky.addColorStop(1, "#fcd34d");
    } else if (idx >= 3) {
      sky.addColorStop(0, "#10133a");
      sky.addColorStop(1, "#2b2966");
    } else if (idx === 2) {
      sky.addColorStop(0, "#f97316");
      sky.addColorStop(1, "#fde68a");
    } else {
      sky.addColorStop(0, "#7dd3fc");
      sky.addColorStop(1, "#e0f2fe");
    }
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, skyH + 6);

    // 3. 海洋主体渐变
    const water = ctx.createLinearGradient(0, surfaceY, 0, H);
    water.addColorStop(0, topCol);
    water.addColorStop(0.55, midCol);
    water.addColorStop(1, deepCol);
    ctx.fillStyle = water;
    ctx.fillRect(0, surfaceY, W, H - surfaceY);

    // 4. 波动海面水线高光
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(0, surfaceY);
    for (let x = 0; x <= W; x += 24) {
      const wy = surfaceY + Math.sin(x * 0.022 + time * 3.4) * 3.5;
      ctx.lineTo(x, wy);
    }
    ctx.lineTo(W, surfaceY + 14);
    ctx.lineTo(0, surfaceY + 14);
    ctx.closePath();
    ctx.fillStyle = inVortex ? "rgba(255,248,180,0.42)" : "rgba(224,248,255,0.34)";
    ctx.fill();
    ctx.restore();

    // 5. 丁达尔光束（随时间摇曳）
    ctx.save();
    const rayCol = inVortex ? "rgba(255,245,160,0.22)" : (cur.lightRay || "rgba(255,248,200,0.15)");
    for (let i = 0; i < 6; i++) {
      const rx = (i * 0.19 + 0.05) * W + Math.sin(time * 0.4 + i) * 28;
      const rw = 46 + (i % 3) * 22;
      const rg = ctx.createLinearGradient(rx, surfaceY, rx + 70, H * 0.88);
      rg.addColorStop(0, rayCol);
      rg.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.moveTo(rx, surfaceY);
      ctx.lineTo(rx + rw, surfaceY);
      ctx.lineTo(rx + rw + 115, H * 0.9);
      ctx.lineTo(rx + 45, H * 0.9);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // 6. 远景海底山脉剪影
    ctx.fillStyle = "rgba(8,28,58,0.28)";
    ctx.beginPath();
    ctx.moveTo(0, H);
    for (let x = 0; x <= W; x += 40) {
      const h = H - 96 - Math.sin(x * 0.0085 + 0.8) * 34 - Math.cos(x * 0.02) * 16;
      ctx.lineTo(x, h);
    }
    ctx.lineTo(W, H);
    ctx.closePath();
    ctx.fill();

    // 7. 摇曳海草 + 3D 珊瑚装饰 + 海底沙滩
    if (Array.isArray(decorations)) {
      decorations.forEach((d) => {
        if (d.kind === "kelp") {
          ctx.strokeStyle = idx === 1 ? "#2dd4bf" : (idx === 3 ? "#818cf8" : "#16a34a");
          ctx.lineWidth = d.w;
          ctx.lineCap = "round";
          ctx.beginPath();
          ctx.moveTo(d.x, H - 24);
          const sway = Math.sin(time * 2.1 + d.phase) * 16;
          ctx.quadraticCurveTo(d.x + sway, H - 24 - d.h * 0.55, d.x + sway * 1.4, H - 24 - d.h);
          ctx.stroke();
        }
      });
    }

    // 沙滩
    const sand = ctx.createLinearGradient(0, H - 46, 0, H);
    sand.addColorStop(0, inVortex ? "#fde047" : (cur.sandTop || "#ebd08b"));
    sand.addColorStop(1, inVortex ? "#ca8a04" : (cur.sandBot || "#c79a4e"));
    ctx.fillStyle = sand;
    ctx.beginPath();
    ctx.moveTo(0, H - 30);
    for (let x = 0; x <= W; x += 60) {
      ctx.lineTo(x, H - 34 + Math.sin(x * 0.015) * 6);
    }
    ctx.lineTo(W, H);
    ctx.lineTo(0, H);
    ctx.closePath();
    ctx.fill();

    // 3D 珊瑚 & 珍珠蚌点缀
    const coralImg = bank.get("fl_coral_prop.webp");
    const shellImg = bank.get("fl_spiral_shell.webp");
    if (Array.isArray(decorations)) {
      decorations.forEach((d) => {
        if (d.kind === "coral" && coralImg) {
          ctx.drawImage(coralImg, d.x - d.s / 2, H - 26 - d.s * 0.85, d.s, d.s);
        } else if (d.kind === "shell" && shellImg) {
          ctx.drawImage(shellImg, d.x - d.s / 2, H - 18 - d.s * 0.72, d.s, d.s);
        }
      });
    }

    // 8. 柔和上升泡泡
    if (Array.isArray(bubbles)) {
      ctx.strokeStyle = "rgba(255,255,255,0.46)";
      ctx.lineWidth = 1.4;
      bubbles.forEach((b) => {
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
        ctx.stroke();
      });
    }
  }

  /**
   * 屏外大鱼柔和暗红水波边缘预警（绝不在鱼身上贴文字！）
   */
  function renderOffscreenDangerRipples(ctx, W, H, player, npcs, time) {
    if (!player || player.giantTimer > 0) return;
    ctx.save();
    for (let i = 0; i < npcs.length; i++) {
      const n = npcs[i];
      if (!n || n.r <= player.r * 1.04) continue;
      const offLeft = n.x < 10 && n.vx > 0 && n.x > -180;
      const offRight = n.x > W - 10 && n.vx < 0 && n.x < W + 180;
      if (!offLeft && !offRight) continue;
      const pulse = 0.35 + 0.35 * Math.sin(time * 12);
      const ex = offLeft ? 0 : W;
      const ey = clamp(n.y, 70, H - 55);
      const rg = ctx.createRadialGradient(ex, ey, 6, ex, ey, 72);
      rg.addColorStop(0, `rgba(255,68,98,${pulse})`);
      rg.addColorStop(1, "rgba(255,68,98,0)");
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.arc(ex, ey, 72, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  global.CapybaraFishRenderer = {
    createSpriteBank,
    drawAnimated3DSprite,
    drawProcedural3DCreature,
    drawCreature,
    drawHeroEvolutionOverlay,
    drawInteractiveProp,
    renderOceanWorld,
    renderOffscreenDangerRipples,
  };
})(typeof window !== "undefined" ? window : globalThis);
