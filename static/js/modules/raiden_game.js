(function () {
  "use strict";

  const W = 560, H = 720, TAU = Math.PI * 2;
  const WARMUP = 15, REINFORCEMENTS_AT = 30, BOSS_WARNING_AT = 43, WARNING_DURATION = 2.5;
  const CORE_RADIUS = 5, GRAZE_RADIUS = 22, LASER_WARNING = 1.2;
  const PILOT = "/static/img/lulu/lulu3d_07_balloon.jpg";
  const PILOT_FALLBACK = "/static/img/lulu/lulu3d_03_laugh.jpg";
  const FLIGHT = ["KeyA", "KeyD", "KeyW", "KeyS", "ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"];
  const WEAPONS = {
    S: { name: "橘瓣散射炮", color: "#ffc56d", cadence: .143 },
    L: { name: "贯穿能量激光", color: "#70efee", cadence: .086 },
    M: { name: "追踪柚子导弹", color: "#b4f57d", cadence: .205 },
  };
  const SPREAD_ANGLES = [0, .054, .154, .275, .43];
  const ENEMIES = {
    scout: { color: "#91effb", hp: 2, r: 13, value: 65, speed: 103 },
    sniper: { color: "#ffbe75", hp: 5, r: 16, value: 115, speed: 100 },
    laser: { color: "#ff6d83", hp: 16, r: 26, value: 240, speed: 90, hold: 3.8 },
    missile: { color: "#ff805f", hp: 9, r: 20, value: 155, speed: 94 },
    splitter: { color: "#c897ff", hp: 13, r: 24, value: 195, speed: 89, hold: 2.6 },
    charger: { color: "#ffd45c", hp: 5, r: 17, value: 130, speed: 104, hold: 2 },
    carrier: { color: "#71ffcf", hp: 18, r: 30, value: 285, speed: 88, hold: 4.6 },
    escort: { color: "#9be8bc", hp: 3, r: 11, value: 45, speed: 134 },
  };
  const SCOUT_ROUTES = [[280], [100], [410, 160], [220], [370], [76, 324], [480], [178, 390]];
  const LANES = [54, 167, 280, 393, 506];
  const PATROLS = [
    ["scout", "sniper", "scout"], ["scout", "missile", "scout", "scout"],
    ["sniper", "splitter", "scout"], ["scout", "charger", "sniper", "scout"],
  ];
  const FORMATIONS = [
    { order: [2, 1, 3, 0, 4], ships: ["laser", "sniper", "missile", "charger", "scout"] },
    { order: [0, 1, 2, 3, 4], ships: ["splitter", "scout", "carrier", "sniper", "charger"] },
    { order: [4, 2, 0, 3, 1], ships: ["missile", "laser", "sniper", "scout", "splitter"] },
    { order: [0, 4, 2, 1, 3], ships: ["charger", "missile", "carrier", "splitter", "sniper"] },
  ];
  const BOSSES = [
    { name: "双翼螺旋母舰", color: "#cba4ff", hp: 340 },
    { name: "蓄力扫射激光战舰", color: "#ff748d", hp: 405 },
    { name: "分裂星际要塞", color: "#77f1c8", hp: 440 },
  ];
  const DROPS = { ...WEAPONS, B: { color: "#ff9e77" }, shield: { color: "#a4bcff" } };
  const CARRIER_DROPS = ["S", "L", "M", "B", "shield"];
  const random = (lo, hi) => lo + Math.random() * (hi - lo);
  const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));

  function segmentDistance(x, y, dx, dy) {
    const lengthSquared = dx * dx + dy * dy;
    const along = lengthSquared ? clamp(-(x * dx + y * dy) / lengthSquared, 0, 1) : 0;
    return Math.hypot(x + dx * along, y + dy * along);
  }

  function steerProjectile(projectile, target, turnRate, dt) {
    const course = Math.atan2(projectile.vy, projectile.vx);
    const aim = Math.atan2(target.y - projectile.y, target.x - projectile.x);
    const turn = Math.atan2(Math.sin(aim - course), Math.cos(aim - course));
    const angle = course + clamp(turn, -turnRate * dt, turnRate * dt);
    projectile.vx = Math.cos(angle) * projectile.speed;
    projectile.vy = Math.sin(angle) * projectile.speed;
  }

  function disc(ctx, x, y, r, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.fill();
  }

  function hull(ctx, points, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(...points[0]);
    for (const point of points.slice(1)) ctx.lineTo(...point);
    ctx.closePath();
    ctx.fill();
  }

  function mount(container, hostApi) {
    const root = document.createElement("section");
    root.className = "raiden-flight";
    root.innerHTML = `
      <style>
        .raiden-flight{--trim:#ffd092;position:relative;display:grid;justify-items:center;isolation:isolate;
          overflow:hidden;color:#f5f5ff;border:1px solid #574d79;border-radius:17px;
          background:radial-gradient(ellipse at 50% 30%,#292042,#0a1022 68%);font-family:system-ui,sans-serif}
        .raiden-flight .rf-field{position:relative;width:min(100%,560px);background:#080e21;box-shadow:0 0 65px #796fff40}
        .raiden-flight canvas{display:block;width:100%;height:auto;aspect-ratio:7/9;touch-action:none}
        .raiden-flight canvas:focus-visible,.raiden-flight button:focus-visible{outline:3px solid #a5ecff;outline-offset:-4px}
        .raiden-flight .rf-menu{position:absolute;inset:0;display:grid;place-items:center;overflow:auto;padding:14px;
          background:linear-gradient(165deg,#080e21a0,#10142edc 62%,#251332d6)}
        .raiden-flight [hidden]{display:none}
        .raiden-flight .rf-panel{width:min(100%,350px);text-align:center}
        .raiden-flight .rf-pilot{display:block;width:82px;height:82px;object-fit:cover;border-radius:50%;
          border:2px solid #ffd092;box-shadow:0 0 25px #ffbd7270;margin:0 auto 1rem}
        .raiden-flight h2{font-weight:900;letter-spacing:.07em;line-height:1.05;margin:0;color:#fff1e3;font-size:clamp(27px,5vw,48px)}
        .raiden-flight p{font-size:14px;color:#e5ddff;margin:11px 0}
        .raiden-flight button{cursor:pointer;border:1px solid #a496c5;background:#2a2144;color:#fff8ed;
          border-radius:6px;padding:6px 10px;font:700 13px system-ui}
        .raiden-flight button:hover{filter:brightness(1.2)}
        .raiden-flight [data-start]{border-color:#ffd092;background:var(--trim);color:#23162d;font-size:16px;padding:.65em 1.7em}
        .raiden-flight footer{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:7px;width:min(100%,560px);
          padding:6px;box-sizing:border-box;background:#151528;font-size:12px}
        .raiden-flight [data-bomb]{color:#ffce9d}
      </style>
      <div class="rf-field">
        <canvas width="${W}" height="${H}" tabindex="0" aria-label="星际水豚雷电游戏画面"></canvas>
        <div class="rf-menu"><div class="rf-panel">
          <img class="rf-pilot" src="${PILOT}" alt="领航员噜噜">
          <h2>星际水豚雷电</h2>
          <p data-result aria-live="polite">穿过敌机编队，迎战巨型星际 Boss。</p>
          <button type="button" data-start>驾驶水豚战机</button>
          <p>WASD / 方向键 / 拖拽移动　·　自动连发</p>
          <p>空格 / X / 右键释放温泉核爆</p>
          <p>贴近弹幕擦弹，充满能量可获得一次核爆</p>
        </div></div>
      </div>
      <footer><span>S 散射　L 激光　M 追踪　B 核爆　🛡️ 护盾</span>
        <button type="button" data-bomb hidden>温泉核爆</button><button type="button" data-finish hidden>结算</button>
      </footer>`;
    const canvas = root.querySelector("canvas");
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("当前浏览器无法绘制游戏画面");
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    ctx.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0);
    container.append(root);
    const menu = root.querySelector(".rf-menu");
    const result = root.querySelector("[data-result]");
    const startButton = root.querySelector("[data-start]");
    const bombButton = root.querySelector("[data-bomb]");
    const finishButton = root.querySelector("[data-finish]");
    const pilot = root.querySelector(".rf-pilot");
    const listeners = new AbortController();
    const listen = (node, event, fn) => node.addEventListener(event, fn, { signal: listeners.signal });
    function fallbackPilot() {
      if (!pilot.src.endsWith(PILOT_FALLBACK)) pilot.src = PILOT_FALLBACK;
    }
    listen(pilot, "error", fallbackPilot);
    if (pilot.complete && !pilot.naturalWidth) fallbackPilot();
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const stars = Array.from({ length: 210 }, () => ({
      x: random(0, W), y: random(0, H), size: random(.45, 1.65), layer: Math.floor(random(0, 3)),
      phase: random(0, TAU),
    }));
    const nebula = [
      [80, 280, 255, "#ad419f73"], [403, 483, 303, "#3a52cc75"], [266, 365, 222, "#3dbdc95c"],
      [135, 519, 160, "#dc557255"], [460, 104, 197, "#9166ef50"],
    ].map(([x, y, r, color]) => {
      const glow = ctx.createRadialGradient(x, y, 0, x, y, r);
      glow.addColorStop(0, color);
      glow.addColorStop(.53, color.slice(0, 7) + "22");
      glow.addColorStop(1, "transparent");
      return glow;
    });
    const pressed = new Set();
    let player, boss, pointer, audio, audioMaster, frame, time = 0, last = 0;
    let enemies, shots, bullets, beams, drops, particles, ray, pulse, pulseOrigin, shake;
    let stage, wave, waveAge, formation, carrierDrops, nextGroup, queue, warning, wreck, bursts, grazeLabels;
    let bossesDefeated, maxPower, score;
    let running = false, disposed = false;
    let lastExplosionSound = -Infinity;
    let lastGrazeSound = -Infinity;

    function syncAudioGain() {
      if (audioMaster) {
        audioMaster.gain.value = window.CapybaraArcadeAudio?.isSfxEnabled?.() === false ? 0 : 0.88;
      }
    }

    function unlockAudio() {
      window.CapybaraArcadeAudio?.unlock?.();
      const Audio = window.AudioContext || window.webkitAudioContext;
      if (!Audio) return;
      try {
        if (!audio || audio.state === "closed") {
          audio = new Audio();
          audioMaster = audio.createGain();
          syncAudioGain();
          const compressor = audio.createDynamicsCompressor();
          compressor.threshold.value = -10;
          compressor.knee.value = 12;
          compressor.ratio.value = 12;
          compressor.attack.value = 0.003;
          compressor.release.value = 0.09;
          audioMaster.connect(compressor);
          const peakGuard = audio.createWaveShaper();
          peakGuard.curve = Float32Array.from({ length: 257 }, (_, i) =>
            0.72 * Math.tanh((i / 128 - 1) / 0.72)
          );
          compressor.connect(peakGuard);
          peakGuard.connect(audio.destination);
        }
        if (audio.state === "suspended" || audio.state === "interrupted") {
          audio.resume().catch(() => {});
        }
      } catch {
        audio = audioMaster = null;
      }
    }

    function sound(frequency, duration, type = "sine", volume = .32, end = frequency * .52, delay = 0) {
      if (!audioMaster || window.CapybaraArcadeAudio?.isSfxEnabled?.() === false) return;
      const voice = audio.createOscillator();
      const gain = audio.createGain();
      const at = audio.currentTime + delay;
      voice.type = type;
      voice.frequency.setValueAtTime(frequency, at);
      voice.frequency.exponentialRampToValueAtTime(end, at + duration);
      gain.gain.setValueAtTime(.0001, at);
      gain.gain.linearRampToValueAtTime(volume, at + .006);
      gain.gain.exponentialRampToValueAtTime(.001, at + duration);
      voice.connect(gain).connect(audioMaster);
      voice.start(at);
      voice.stop(at + duration);
    }

    function start() {
      if (running || disposed) return;
      player = { x: W / 2, y: H - 85, vx: 0, vy: 0, hp: 3, bombs: 2, shield: false, inv: 0,
        weapon: "S", power: 1, cooldown: 0, bombLock: 0, exhaustClock: 0,
        charge: 0, grazeCombo: 0, grazeClock: 0,
        drones: [-1, 1].map((side) => ({ side, x: W / 2, y: H - 85 })) };
      boss = pointer = null;
      enemies = [];
      shots = [];
      bullets = [];
      beams = [];
      drops = [];
      particles = [];
      bursts = [];
      grazeLabels = [];
      queue = [];
      wreck = null;
      ray = pulse = shake = time = waveAge = formation = carrierDrops = bossesDefeated = score = 0;
      lastExplosionSound = lastGrazeSound = -Infinity;
      stage = wave = maxPower = 1;
      nextGroup = .6;
      warning = false;
      pressed.clear();
      running = true;
      menu.hidden = true;
      finishButton.hidden = bombButton.hidden = false;
      canvas.focus({ preventScroll: true });
    }

    async function finish() {
      if (!running) return;
      running = false;
      clearInput();
      const summary = `${score} 分　·　第 ${wave} 波　·　击破 ${bossesDefeated} 架 Boss`;
      result.textContent = summary;
      menu.hidden = false;
      finishButton.hidden = bombButton.hidden = true;
      startButton.focus({ preventScroll: true });
      const completedPlayer = player;
      try {
        const row = await hostApi.reportScore(score, { wave, bossesDefeated, maxPower });
        if (row?.is_new_record && !disposed && completedPlayer === player) result.textContent = `新纪录！ ${summary}`;
      } catch {
        if (!disposed && completedPlayer === player) result.textContent = `${summary}　·　成绩保存失败`;
      }
    }

    function getTargets() {
      return boss ? [boss, ...enemies] : enemies;
    }

    function explode(x, y, color, count) {
      for (let i = 0; i < count; i++) {
        const angle = random(0, TAU), speed = random(28, 225);
        const life = random(.17, .68);
        particles.push({ x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, life, max: life,
          color: i % 3 ? color : "#fff4c9", r: random(1.6, 6.2) });
      }
    }

    function addDrop(x, y, type, vx = 0, vy = 64) {
      drops.push({ x: clamp(x, 22, W - 22), y: Math.max(62, y), vx, vy, type, phase: random(0, TAU) });
    }

    function starburst(x, y, color, size) {
      explode(x, y, color, Math.round(size));
      bursts.push({ x, y, color, size, life: .46 });
    }

    function damage(target, amount, fromBomb = false, fromY = Infinity) {
      if (target.hp <= 0) return;
      if (target.type === "missile") {
        target.hp = Math.max(0, target.hp - amount);
        if (!target.hp) {
          target.gone = true;
          score += 35;
          starburst(target.x, target.y, "#ff7c65", 9);
          sound(285, .095, "triangle", .16);
        }
        return;
      }
      if (target.armor > 0 && (fromBomb || fromY >= target.y)) {
        const absorbed = fromBomb ? target.armor : Math.min(target.armor, amount * .84);
        target.armor -= absorbed;
        if (!fromBomb) amount -= absorbed;
        if (!target.armor) starburst(target.x, target.y + target.r, "#90ffe1", 14);
      }
      target.hp = Math.max(0, target.hp - amount);
      target.flash = .095;
      if (target !== boss) {
        if (target.hp) return;
        score += target.value;
        starburst(target.x, target.y, target.color, target.drop ? 26 : 12);
        if (target.drop) {
          bursts.push({ x: target.x - 9, y: target.y + 10, color: "#ff995d", size: 17, life: .36 });
          shake = Math.max(shake, .15);
        }
        if (!fromBomb && time - lastExplosionSound >= .045) {
          lastExplosionSound = time;
          sound(target.drop ? 175 : 242, .15, "triangle", .24);
        }
        if (target.drop) addDrop(target.x, target.y, target.drop);
        return;
      }
      const phase = target.hp > target.maxHp * 2 / 3 ? 1 : target.hp > target.maxHp / 3 ? 2 : 3;
      if (target.hp && phase === target.phase) return;
      bullets = [];
      beams = [];
      shake = .38;
      starburst(target.x, target.y, "#ff936a", 49);
      if (!fromBomb) sound(112, .4, "triangle", .44, 34);
      if (target.hp) {
        target.phase = phase;
        target.shotClock = 1.15;
        target.spiralClock = .62;
        target.phaseFlash = 1.3;
        return;
      }
      score += 2000 + wave * 500;
      bossesDefeated++;
      wreck = { ...target, age: 0, burstIndex: 0 };
      boss = null;
    }

    function laser(x, y, width, amount) {
      for (const t of getTargets()) {
        if (t.y < y && t.y >= 62 && Math.abs(t.x - x) < t.r + width / 2) damage(t, amount);
      }
      for (const t of bullets) {
        if (t.type === "missile" && t.y < y && t.y >= 62 && Math.abs(t.x - x) < t.r + width / 2) damage(t, amount);
      }
    }

    function missile(x, y, angle, speed, weapon, damage, auxiliary = false) {
      shots.push({ x, y, vx: Math.sin(angle) * speed, vy: -Math.cos(angle) * speed,
        speed, weapon, damage, auxiliary });
    }

    function fire() {
      const { x, y, weapon, power } = player;
      const spread = WEAPONS[weapon];
      player.cooldown += spread.cadence;
      if (weapon === "L") {
        ray = .11;
        laser(x, y, 6 + power * 5, .54 + power * .24);
      } else {
        const count = weapon === "S" ? 2 * power - 1 : 1 + Math.floor(power / 2);
        for (let i = 0; i < count; i++) {
          const slot = i - (count - 1) / 2;
          const angle = weapon === "S" ? Math.sign(slot) * SPREAD_ANGLES[Math.abs(slot)] : slot * .26;
          const speed = weapon === "S" ? 495 : 340;
          missile(x + slot * 3, y - 25, angle, speed, weapon,
            weapon === "S" ? .78 + power * .055 : 1.08 + power * .105);
        }
      }
      if (power >= 4) {
        for (const drone of player.drones) {
          if (weapon === "L") laser(drone.x, drone.y, 5, power === 5 ? .34 : .27);
          else missile(drone.x, drone.y - 9, drone.side * .13, 365, "M", power === 5 ? .62 : .46, true);
        }
      }
      sound(weapon === "M" ? 490 : 720, .045, "triangle", .115);
    }

    function bomb() {
      if (!running || !player.bombs || player.bombLock > 0) return;
      player.bombs--;
      player.bombLock = 1;
      player.inv = Math.max(player.inv, 1.2);
      bullets = [];
      beams = [];
      pulse = .84;
      pulseOrigin = { x: player.x, y: player.y };
      shake = .45;
      explode(player.x, player.y, "#ffc980", 74);
      sound(89, .65, "sawtooth", .40, 30);
      for (const target of getTargets()) {
        damage(target, target === boss ? 40 + player.power * 5 : target.hp, true);
      }
    }

    function takeHit() {
      if (player.inv > 0) return;
      explode(player.x, player.y, player.shield ? "#95dfff" : "#ff8f8d", 23);
      sound(180, .28, "triangle", .31, 53);
      shake = .25;
      player.inv = 1.65;
      player.grazeCombo = player.grazeClock = 0;
      if (player.shield) player.shield = false;
      else player.hp--;
    }

    function shootFrom(source, angle, speed, color, radius = 4, type = "orb") {
      const bullet = { x: source.x, y: source.y + source.r * .33, vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed, speed, color, r: radius, type, age: 0 };
      bullets.push(bullet);
      return bullet;
    }

    function aimFrom(source) {
      return Math.atan2(player.y - source.y - source.r * .33, player.x - source.x);
    }

    function ring(source, count, speed, color, rotation, radius = 4) {
      for (let i = 0; i < count; i++) {
        shootFrom(source, rotation + TAU * i / count, speed, color, radius);
      }
    }

    function splitOrb(source, angle, count, giant = false) {
      const speed = giant ? 110 : wave === 1 ? 87 : 121;
      const orb = shootFrom(source, angle, speed, giant ? "#abffdb" : "#c897ff", giant ? 18 : 11, "split");
      orb.fuse = giant ? 1.47 : 1.25;
      orb.fragments = count;
      orb.giant = giant;
    }

    function startBeam(owner, offset = 0, sweep = 0) {
      const x = owner.x + offset, y = owner.y + (offset ? 30 : owner.r * .9);
      const targetX = clamp(player.x + Math.sign(offset) * 54, 22, W - 22);
      const angle = Math.atan2(Math.max(145, player.y - y), targetX - x);
      beams.push({ owner, x, y, angle, sweep, age: 0, duration: sweep ? 1.05 : .54, width: sweep ? 14 : 12 });
    }

    function escortPair(source) {
      for (const side of [-1, 1]) {
        const home = clamp(source.x + side * (source.r + 18), 22, W - 22);
        enemies.push({ ...ENEMIES.escort, kind: "escort", x: home, y: source.y + 13, home,
          sway: 14, phase: side, flash: 0, shotClock: 1 + side * .22 });
      }
    }

    function enemyAttack(e) {
      const aim = aimFrom(e);
      const speed = wave === 1 ? 95 : 146 + Math.min(wave - 2, 9) * 5;
      switch (e.kind) {
        case "sniper":
          e.lock = { x: player.x, y: player.y, remaining: 3, wait: .32, speed: speed + 130 };
          break;
        case "laser":
          startBeam(e);
          break;
        case "missile": {
          const rocket = shootFrom(e, aim, speed * .76, "#ff6258", 8, "missile");
          rocket.hp = 3.4 + Math.min(2.4, (wave - 1) * .35);
          break;
        }
        case "splitter":
          splitOrb(e, clamp(aim, .87, Math.PI - .87), Math.min(8, 6 + Math.floor(wave / 2)));
          break;
        case "charger":
          e.chargeX = clamp(player.x, 19, W - 19);
          e.chargeY = Math.max(e.y + 180, player.y);
          e.chargeTime = .65;
          break;
        case "carrier":
          escortPair(e);
          break;
        default:
          shootFrom(e, aim, speed, e.color, 3.8);
      }
    }

    function bossVolley(ship, dt) {
      const { cycle, phase } = ship;
      const speed = 139 + Math.min(cycle, 7) * 8 + (phase - 1) * 9;
      ship.shotClock -= dt;
      if (ship.style === 0) {
        ship.spiralClock -= dt;
        if (ship.spiralClock <= 0) {
          const turn = ship.spiralIndex++ * .265;
          for (const side of [-1, 1]) {
            const wing = { x: ship.x + side * 58, y: ship.y + 12, r: 0 };
            const angle = Math.PI / 2 + side * turn;
            shootFrom(wing, angle, speed, side > 0 ? "#ffd297" : "#cc9dff", 4.7);
            if (cycle >= 1 || phase === 3) shootFrom(wing, angle + side * .14, speed * .85, "#ebacf8", 3.6);
          }
          ship.spiralClock += Math.max(.115, .23 - (phase - 1) * .035 - cycle * .012);
        }
        if (ship.shotClock > 0) return;
        const wings = 2 + Math.min(2, cycle + (phase === 3 ? 1 : 0));
        for (const side of [-1, 1]) {
          const cannon = { x: ship.x + side * 82, y: ship.y + 24, r: 0 };
          for (let i = -wings; i <= wings; i++) {
            shootFrom(cannon, Math.PI / 2 + side * .27 + i * .18, speed * 1.17, "#ffb27d", 4.4, "bolt");
          }
        }
        ship.shotClock = 2.45 - (phase - 1) * .24;
        return;
      }
      if (ship.shotClock > 0) return;
      const volley = ship.volley++;
      if (ship.style === 1) {
        if (volley % 2 === 0) {
          startBeam(ship, -65, -.31 - phase * .035);
          startBeam(ship, 65, .31 + phase * .035);
          ship.shotClock = 2.58;
        } else {
          ring(ship, 13 + phase * 2 + Math.min(cycle, 6), 84 + Math.min(cycle, 7) * 3,
            "#fbb690", volley * .21, 5.2);
          ship.shotClock = Math.max(.95, 1.85 - phase * .17 - cycle * .06);
        }
        return;
      }
      if (volley % 3 === 0) escortPair(ship);
      if (volley % 3 === 1) splitOrb(ship, clamp(aimFrom(ship), .92, Math.PI - .92), 8, true);
      if (volley % 3 !== 1 || phase === 3) {
        const petals = 5 + Math.min(3, cycle + phase - 1);
        for (let i = 0; i < petals; i++) {
          const center = i * TAU / petals + volley * .29;
          for (let j = -2; j <= 2; j++) {
            shootFrom(ship, center + j * .13, speed - Math.abs(j) * 24, j ? "#9eebdf" : "#ffd09a", j ? 4 : 5.4);
          }
        }
      }
      ship.shotClock = Math.max(.85, 1.68 - (phase - 1) * .18 - cycle * .055);
    }

    function spawnFormation() {
      const group = formation++;
      const scout = wave === 1 && nextGroup < WARMUP;
      const patrol = wave === 1 && !scout;
      const plan = FORMATIONS[group % FORMATIONS.length];
      const reverse = (group + stage) % 2;
      const routes = scout ? SCOUT_ROUTES[group] : patrol ? [280, reverse ? 401 : 151, reverse ? 113 : 455, 504]
        : plan.order.map((lane) => LANES[reverse ? 4 - lane : lane]);
      const roster = scout ? routes.map(() => "scout") : patrol ? PATROLS[group - SCOUT_ROUTES.length] : plan.ships;
      const toughness = wave === 1 ? 1 : 2.15 + Math.min(1.15, (wave - 2) * .15);
      for (const [slot, kind] of roster.entries()) {
        const home = routes[slot], spec = ENEMIES[kind];
        const supply = slot === 0 && (!scout || group % 2 === 0);
        const drop = supply ? (scout ? "S" : CARRIER_DROPS[carrierDrops++ % CARRIER_DROPS.length]) : null;
        queue.push({ ...spec, kind, home, x: home, y: -spec.r, flash: 0, drop,
          hp: Math.ceil(spec.hp * toughness),
          armor: kind === "carrier" ? 13 + Math.min(10, wave * 1.5) : 0,
          at: nextGroup + slot * (scout ? .52 : patrol ? .45 : .29), sway: scout ? 8 : 13,
          phase: group * .91 + slot * .78, dock: 142 + slot % 3 * 37,
          shotClock: scout ? 2.05 + slot * .48 : 1.63 + slot * .25,
        });
      }
      if (wave >= 3) {
        const flank = reverse ? [220, 448, 105] : [340, 112, 455];
        for (const [slot, kind] of ["sniper", "charger", "missile"].entries()) {
          const home = flank[slot], spec = ENEMIES[kind];
          queue.push({ ...spec, kind, home, x: home, y: -spec.r, flash: 0, hp: Math.ceil(spec.hp * toughness),
            at: nextGroup + .93 + slot * .31, sway: 17, phase: group * .84 + slot, shotClock: 1.92 + slot * .29 });
        }
        queue.sort((a, b) => a.at - b.at);
      }
      if (scout) nextGroup = formation < SCOUT_ROUTES.length ? nextGroup + 1.8 : WARMUP;
      else if (patrol) nextGroup = Math.min(REINFORCEMENTS_AT, nextGroup + 4.1);
      else nextGroup += Math.max(2.13, 2.68 - (wave - 2) * .085);
    }

    function useDrop(drop) {
      if (drop.type === "B") player.bombs++;
      else if (drop.type === "shield") player.shield = true;
      else {
        if (player.weapon === drop.type) player.power = Math.min(5, player.power + 1);
        else {
          player.weapon = drop.type;
          player.cooldown = ray = 0;
        }
        maxPower = Math.max(maxPower, player.power);
      }
      explode(drop.x, drop.y, DROPS[drop.type].color, 12);
      sound(590, .12, "triangle", .30, 710);
      sound(890, .13, "triangle", .28, 1320, .075);
    }

    function steer(dt) {
      let dx = Number(pressed.has("KeyD") || pressed.has("ArrowRight")) - Number(pressed.has("KeyA") || pressed.has("ArrowLeft"));
      let dy = Number(pressed.has("KeyS") || pressed.has("ArrowDown")) - Number(pressed.has("KeyW") || pressed.has("ArrowUp"));
      const length = Math.hypot(dx, dy);
      if (length) { dx *= 308 / length; dy *= 308 / length; }
      else if (pointer) {
        dx = clamp((pointer.x - player.x) * 12, -570, 570);
        dy = clamp((pointer.y - player.y) * 12, -570, 570);
      }
      const drag = 1 - Math.exp(-15 * dt);
      player.vx += (dx - player.vx) * drag;
      player.vy += (dy - player.vy) * drag;
      player.x = clamp(player.x + player.vx * dt, 19, W - 19);
      player.y = clamp(player.y + player.vy * dt, 78, H - 32);
      for (const drone of player.drones) {
        const deployed = player.power >= 4;
        const bob = deployed && !reducedMotion ? Math.sin(time * 4 + drone.side) * 4 : 0;
        const offset = deployed ? drone.side * (player.power === 5 ? 53 : 44) : 0;
        const targetX = clamp(player.x + offset, 13, W - 13);
        drone.x += (targetX - drone.x) * (1 - Math.exp(-8 * dt));
        drone.y += (player.y + (deployed ? 13 : 0) + bob - drone.y) * (1 - Math.exp(-9 * dt));
      }
    }

    function leaveExhaust(dt) {
      if (reducedMotion) return;
      player.exhaustClock -= dt;
      if (player.exhaustClock > 0) return;
      player.exhaustClock += .045;
      for (const offset of [-9, 9]) {
        const life = random(.13, .25);
        particles.push({ x: player.x + offset, y: player.y + 16, vx: random(-18, 18), vy: random(60, 125),
          color: offset > 0 ? "#638cff" : "#79ddff", r: random(1.4, 3.1), life, max: life });
      }
    }

    function advanceStage(dt) {
      if (wreck) {
        wreck.age += dt;
        const sequence = [[-52, 13], [68, -11], [-98, 29], [35, 29], [0, 5], [98, 25]];
        if (wreck.burstIndex < sequence.length && wreck.age >= .16 * (wreck.burstIndex + 1)) {
          const [dx, dy] = sequence[wreck.burstIndex++];
          starburst(wreck.x + dx, wreck.y + dy, dx ? "#ff9766" : "#fff2ac", dx ? 29 : 65);
          shake = Math.max(shake, dx ? .17 : .35);
          if (player.bombLock <= 0) sound(dx ? 142 : 91, .17, "triangle", .24, 48);
        }
        if (wreck.age >= 1.15) {
          const rewards = ["B", "S", "L", player.weapon, "M", player.weapon, "shield"];
          rewards.forEach((type, i) => {
            const rank = i - 3;
            const x = clamp(wreck.x, 174, W - 174);
            addDrop(x + rank * 34, wreck.y + Math.abs(rank) * 7, type, rank * 24, 52 + Math.abs(rank) * 4);
          });
          wreck = null;
          stage++;
          wave++;
          waveAge = 0;
          nextGroup = 2.15;
          formation = 0;
        }
        return;
      }
      if (boss) return;

      waveAge += dt;
      if (wave === 1 && waveAge + 1e-9 >= REINFORCEMENTS_AT) {
        wave = 2;
        formation = 0;
        nextGroup = REINFORCEMENTS_AT;
      }
      if (waveAge + 1e-9 >= BOSS_WARNING_AT && !warning) {
        warning = true;
        bullets = [];
        beams = [];
        for (const e of enemies) e.lock = null;
        for (let i = 0; i < 4; i++) sound(i % 2 ? 620 : 420, .32, "triangle", .32, 360, i * .48);
      }
      if (waveAge + 1e-9 >= BOSS_WARNING_AT + WARNING_DURATION) {
        const style = (stage - 1) % BOSSES.length, cycle = Math.floor((stage - 1) / BOSSES.length);
        const profile = BOSSES[style];
        const maxHp = profile.hp + (stage - 1) * 32 + cycle * 62;
        boss = { ...profile, style, cycle, x: W / 2, y: -67, r: style === 2 ? 71 : 64,
          hp: maxHp, maxHp, phase: 1, flash: 0, phaseFlash: 0,
          shotClock: .55, spiralClock: 0, spiralIndex: 0, volley: 0, course: 0 };
        warning = false;
        enemies = [];
        queue = [];
        return;
      }
      while (nextGroup <= 39 && waveAge + 1e-9 >= nextGroup) spawnFormation();
      while (queue.length && waveAge + 1e-9 >= queue[0].at) {
        enemies.push(queue.shift());
      }
    }

    function updateEnemy(e, dt, activeLasers) {
      e.flash = Math.max(0, e.flash - dt);
      if (e.lock && !warning) {
        const lock = e.lock;
        lock.wait -= dt;
        if (lock.wait <= 0) {
          const angle = Math.atan2(lock.y - e.y - e.r * .33, lock.x - e.x);
          shootFrom(e, angle, lock.speed, "#ffd889", 3.6, "bolt");
          lock.wait += .125;
          if (!--lock.remaining) e.lock = null;
        }
      }
      if (e.chargeTime > 0) {
        e.chargeTime -= dt;
        if (e.chargeTime <= 0) {
          const angle = Math.atan2(e.chargeY - e.y, e.chargeX - e.x);
          const speed = wave === 1 ? 460 : 560;
          e.dive = { vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, angle };
        }
      } else if (e.dive) {
        e.x += e.dive.vx * dt;
        e.y += e.dive.vy * dt;
        if (e.y >= e.chargeY) {
          e.x = e.chargeX;
          e.dive.vx = 0;
          e.dive.vy = wave === 1 ? 460 : 560;
          e.dive.angle = Math.PI / 2;
        }
      } else if (!activeLasers.has(e)) {
        const hold = e.hold > 0 && e.y >= e.dock && !warning;
        if (hold) {
          e.hold -= dt;
          e.drift = (e.drift || 0) + dt * .55;
        }
        else e.y += (e.speed + Math.min(wave - 1, 8) * 3 + (warning ? 46 : 0)) * dt;
        e.x = e.home + Math.sin(e.y * .014 + e.phase + (e.drift || 0)) * e.sway;
        e.shotClock -= dt;
        if (!warning && e.shotClock <= 0 && e.y > 78 && e.y < H - 155) {
          enemyAttack(e);
          e.shotClock = (wave === 1 ? 2.9 : 2.34) + (e.kind === "laser" ? 1.05 : 0);
        }
      }
      if (Math.hypot(e.x - player.x, e.y - player.y) < e.r + CORE_RADIUS && player.inv <= 0) {
        takeHit();
        damage(e, e.hp, true);
      }
    }

    function rewardGraze(b) {
      b.grazed = true;
      player.grazeClock = 2.45;
      player.grazeCombo++;
      score += 20 + Math.min(40, (player.grazeCombo - 1) * 4);
      player.charge += 8;
      const earnedBomb = player.charge >= 100;
      if (earnedBomb) {
        player.charge -= 100;
        player.bombs++;
      }
      const { x, y } = b.near;
      explode(x, y, "#ffd56b", earnedBomb ? 19 : 6);
      const label = earnedBomb ? "GRAZE　+1 温泉核爆" : player.grazeCombo > 1 ? `GRAZE ×${player.grazeCombo}` : "GRAZE";
      grazeLabels.push({ x: clamp(x, 104, W - 104), y: Math.max(94, y - 14), life: .68, label });
      if (earnedBomb || time - lastGrazeSound > .075) {
        lastGrazeSound = time;
        sound(earnedBomb ? 1090 : 1450, .078, "sine", earnedBomb ? .20 : .11, earnedBomb ? 1940 : 2050);
      }
    }

    function updateBullets(dt, previous) {
      // A split can append fragments. Move those on the next frame.
      const count = bullets.length;
      for (let i = 0; i < count; i++) {
        const b = bullets[i];
        if (b.gone) continue;
        b.age += dt;
        if (b.type === "missile" && b.age < 4.6) steerProjectile(b, player, wave === 1 ? 1 : 1.27, dt);
        const dx = b.vx * dt, dy = b.vy * dt;
        const distance = segmentDistance(b.x - previous.x, b.y - previous.y,
          dx - (player.x - previous.x), dy - (player.y - previous.y));
        b.x += dx;
        b.y += dy;
        const hitRadius = CORE_RADIUS + b.r, grazeRadius = GRAZE_RADIUS + b.r;
        if (distance <= hitRadius) {
          b.near = null;
          b.grazed = true;
          if (player.inv <= 0) {
            takeHit();
            b.gone = true;
            continue;
          }
        } else if (!b.grazed && player.inv <= 0 && distance <= grazeRadius) {
          b.near = { x: b.x, y: b.y };
        }
        if (b.near && !b.grazed && Math.hypot(b.x - player.x, b.y - player.y) > grazeRadius) rewardGraze(b);
        if (b.type === "split" && b.age >= b.fuse) {
          b.gone = true;
          starburst(b.x, b.y, b.color, b.giant ? 24 : 12);
          ring({ x: b.x, y: b.y, r: 0 }, b.fragments, b.giant ? 175 + Math.min(stage, 10) * 4 : wave === 1 ? 101 : 155,
            b.color, Math.atan2(b.vy, b.vx) + Math.PI / b.fragments, b.giant ? 5.7 : 4.4);
        }
      }
    }

    function beamAngle(beam) {
      return beam.angle + beam.sweep * clamp((beam.age - LASER_WARNING) / beam.duration, 0, 1);
    }

    function updateBeams(dt) {
      beams = beams.filter((b) => b.owner.hp && b.age < LASER_WARNING + b.duration);
      for (const b of beams) {
        const oldAge = b.age;
        b.age += dt;
        if (b.age < LASER_WARNING) continue;
        if (oldAge < LASER_WARNING && (!b.sweep || b.sweep > 0)) sound(192, .24, "sawtooth", .24, 66);
        const angle = beamAngle(b);
        if (segmentDistance(b.x - player.x, b.y - player.y, Math.cos(angle) * 1100,
          Math.sin(angle) * 1100) < b.width + CORE_RADIUS) takeHit();
      }
    }

    function update(dt) {
      time += dt;
      player.inv = Math.max(0, player.inv - dt);
      player.bombLock = Math.max(0, player.bombLock - dt);
      player.grazeClock = Math.max(0, player.grazeClock - dt);
      if (!player.grazeClock) player.grazeCombo = 0;
      ray = Math.max(0, ray - dt);
      pulse = Math.max(0, pulse - dt);
      shake = Math.max(0, shake - dt);
      advanceStage(dt);
      const previous = { x: player.x, y: player.y };
      steer(dt);
      leaveExhaust(dt);
      player.cooldown -= dt;
      if (player.cooldown <= 0) fire();

      const activeLasers = new Set(beams.map((b) => b.owner));
      if (boss) {
        if (!activeLasers.has(boss)) {
          boss.y = Math.min(152, boss.y + 145 * dt);
          boss.course += dt * (.39 + boss.phase * .13);
          const span = [116, 96, 74][boss.style];
          boss.x = W / 2 + Math.sin(boss.course) * span;
        }
        boss.flash = Math.max(0, boss.flash - dt);
        boss.phaseFlash = Math.max(0, boss.phaseFlash - dt);
        if (boss.y > 103) {
          bossVolley(boss, dt);
          const dy = player.y - boss.y;
          for (const offset of [-74, 0, 74]) {
            if (Math.hypot((player.x - boss.x - offset) * (offset ? 1.7 : 1.15), dy) < (offset ? 33 : 53)) takeHit();
          }
        }
      }
      for (let i = 0, count = enemies.length; i < count; i++) {
        if (enemies[i].hp) updateEnemy(enemies[i], dt, activeLasers);
      }
      const targets = [...enemies, ...(boss ? [boss] : []), ...bullets.filter((b) => b.type === "missile")]
        .filter((target) => target.hp > 0 && target.y >= 54);
      for (const s of shots) {
        if (s.weapon === "M") {
          let nearest, distance = Infinity;
          for (const t of targets) {
            if (!t.hp) continue;
            const length = Math.hypot(t.x - s.x, t.y - s.y);
            if (length < distance) { distance = length; nearest = t; }
          }
          if (nearest) steerProjectile(s, nearest, 8, dt);
        }
        const dx = s.vx * dt, dy = s.vy * dt;
        // Resolve the first intersection when overlapping hulls or missiles share a lane.
        let target, firstHit = Infinity;
        for (const t of targets) {
          if (!t.hp || t.gone || segmentDistance(s.x - t.x, s.y - t.y, dx, dy) >= t.r) continue;
          const along = ((t.x - s.x) * s.vx + (t.y - s.y) * s.vy) / s.speed;
          const offset = ((t.x - s.x) * s.vy - (t.y - s.y) * s.vx) / s.speed;
          const entry = Math.max(0, along - Math.sqrt(Math.max(0, t.r * t.r - offset * offset)));
          if (entry < firstHit) { target = t; firstHit = entry; }
        }
        if (target) { damage(target, s.damage, false, s.y); s.gone = true; }
        s.x += dx;
        s.y += dy;
      }
      updateBullets(dt, previous);
      updateBeams(dt);
      for (const drop of drops) {
        drop.y += drop.vy * dt;
        drop.x = clamp(drop.x + (drop.vx + Math.sin(time * 3 + drop.phase) * 16) * dt, 20, W - 20);
        drop.vx *= Math.exp(-2 * dt);
        if (Math.hypot(drop.x - player.x, drop.y - player.y) < 25) {
          useDrop(drop);
          drop.gone = true;
        }
      }
      for (const p of particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; }
      for (const burst of bursts) burst.life -= dt;
      for (const label of grazeLabels) { label.life -= dt; label.y -= 23 * dt; }
      const visible = (p) => !p.gone && p.x > -36 && p.x < W + 36 && p.y > -50 && p.y < H + 35;
      shots = shots.filter(visible);
      bullets = bullets.filter(visible);
      drops = drops.filter(visible);
      enemies = enemies.filter((e) => e.hp && e.y < H + 40);
      particles = particles.filter((p) => p.life > 0);
      bursts = bursts.filter((burst) => burst.life > 0);
      grazeLabels = grazeLabels.filter((label) => label.life > 0);
      if (!player.hp) void finish();
    }

    function planet(clock) {
      ctx.save();
      ctx.translate(W * .77 + Math.sin(clock * .018) * 85, ((clock * 5 + 305) % (H + 450)) - 210);
      ctx.rotate(-.27 + Math.sin(clock * .035) * .09);
      const r = 101;
      const halo = ctx.createRadialGradient(0, 0, r * .88, 0, 0, r * 1.25);
      halo.addColorStop(0, "#80aaf380");
      halo.addColorStop(1, "#7453cb00");
      disc(ctx, 0, 0, r * 1.25, halo);

      function rings(from, to) {
        ["#a5bbe675", "#9393c544", "#e7bb9466", "#889ac063", "#b6a8d83e", "#7793b94f"].forEach((color, i) => {
          ctx.beginPath();
          ctx.ellipse(0, 8, 126 + i * 7, 26 + i * 2, 0, from, to);
          ctx.strokeStyle = color;
          ctx.lineWidth = [2, 5, 3, 6, 2, 1][i];
          ctx.stroke();
        });
      }
      rings(Math.PI, TAU);
      ctx.save();
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, TAU);
      ctx.clip();
      const gas = ctx.createLinearGradient(0, -r, 0, r);
      ["#696891", "#c5a3a5", "#935d82", "#e6a590", "#654d79", "#78678e"].forEach((color, i, all) =>
        gas.addColorStop(i / (all.length - 1), color)
      );
      ctx.fillStyle = gas;
      ctx.fillRect(-r, -r, r * 2, r * 2);
      for (let i = 0; i < 24; i++) {
        const y = i * 8.8 - r - 2;
        const flow = Math.sin(clock * .19 + i * .55) * 14;
        ctx.beginPath();
        ctx.moveTo(-r, y + 14);
        ctx.bezierCurveTo(-30 + flow, y - 11, 49 + flow, y + 7, r, y - 5);
        ctx.strokeStyle = i % 3 ? "#ffc2a826" : "#3f365b4a";
        ctx.lineWidth = 1 + i % 4;
        ctx.stroke();
      }
      const shade = ctx.createRadialGradient(-42, -49, 13, -4, 5, r * 1.05);
      shade.addColorStop(0, "#ffdaca34");
      shade.addColorStop(.53, "#211a481d");
      shade.addColorStop(.92, "#0a10286b");
      shade.addColorStop(1, "#080d21dd");
      disc(ctx, 0, 0, r, shade);
      ctx.restore();
      rings(0, Math.PI);
      ctx.restore();
    }

    function background(clock) {
      ctx.fillStyle = "#080d21";
      ctx.fillRect(0, 0, W, H);
      for (let i = 0; i < nebula.length; i++) {
        ctx.save();
        ctx.translate(Math.sin(clock * .034 + i) * 45, Math.sin(clock * .023 + i) * 42);
        ctx.fillStyle = nebula[i];
        ctx.fillRect(-46, -43, W + 92, H + 86);
        ctx.restore();
      }
      planet(clock);
      for (const star of stars) {
        const y = (star.y + clock * (9 + star.layer * 28)) % H;
        ctx.globalAlpha = .79 + Math.sin(clock * 1.4 + star.phase) * .2;
        ctx.fillStyle = ["#aaa9e158", "#a8cfef96", "#fff1dfdb"][star.layer];
        ctx.fillRect(star.x, y, star.size, star.size * (1 + star.layer * .66));
        if (star.layer === 2 && star.size > 1.55) ctx.fillRect(star.x - 2, y + 1.5, 5.5, .7);
      }
      ctx.globalAlpha = 1;
    }

    function line(points, color, width = 1) {
      ctx.beginPath();
      ctx.moveTo(...points[0]);
      for (const point of points.slice(1)) ctx.lineTo(...point);
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.stroke();
    }

    function metal(height, colors) {
      const gradient = ctx.createLinearGradient(-height * .28, -height, height * .3, height);
      colors.forEach((color, i) => gradient.addColorStop(i / (colors.length - 1), color));
      return gradient;
    }

    function drones() {
      if (player.power < 4) return;
      for (const drone of player.drones) {
        ctx.save();
        ctx.translate(drone.x, drone.y);
        ctx.rotate(player.vx * .00065);
        const color = WEAPONS[player.weapon].color;
        disc(ctx, 0, 0, 17, color + "28");
        hull(ctx, [[0, -13], [12, 5], [6, 9], [0, 5], [-6, 9], [-12, 5]], "#304572");
        hull(ctx, [[0, -12], [10, 4], [4, 5], [0, 2], [-4, 5], [-10, 4]], "#c9f0ff");
        line([[-8, 4], [0, -7], [8, 4]], color, 2);
        disc(ctx, 0, 2, 2.7, "#f8ffff");
        line([[0, 10], [0, 16 + Math.sin(time * 38 + drone.side) * 3]], "#61bfff", 2);
        ctx.restore();
      }
    }

    function ship() {
      const { x, y } = player;
      ctx.save();
      if (player.inv > 0 && Math.floor(player.inv * 11) % 2 && !reducedMotion) ctx.globalAlpha = .5;
      ctx.translate(x, y);
      ctx.rotate(player.vx * .00055);
      const thrust = 44 + Math.sin(time * 47) * 6;
      const exhaust = ctx.createLinearGradient(0, 15, 0, thrust);
      exhaust.addColorStop(0, "#f0ffff");
      exhaust.addColorStop(.32, "#52dfff");
      exhaust.addColorStop(.72, "#5475efb0");
      exhaust.addColorStop(1, "#365dff00");
      const gold = metal(28, ["#ffeac3", "#ffbf5f", "#f9d198", "#a34b2b", "#52294b"]);
      const silver = metal(33, ["#f5ffff", "#bfd9ef", "#6f8fb1", "#ebf3fc", "#425b83"]);
      for (const wing of [-1, 1]) {
        const u = wing * 10;
        hull(ctx, [[u - 5, 15], [u + 5, 15], [u + 2, thrust - 6], [u, thrust], [u - 3, thrust - 7]], exhaust);
        hull(ctx, [[0, -19], [wing * 11, -15], [wing * 32, 13], [wing * 32, 22],
          [wing * 18, 17], [wing * 13, 23], [wing * 6, 14]], "#243855");
        hull(ctx, [[wing * 5, -16], [wing * 13, -11], [wing * 31, 15], [wing * 23, 16],
          [wing * 13, 11], [wing * 8, 13]], gold);
        hull(ctx, [[wing * 9, -5], [wing * 19, 6], [wing * 27, 18], [wing * 16, 15]], silver);
        line([[wing * 14, -5], [wing * 24, 8], [wing * 28, 14]], "#39cafa66", 4);
        line([[wing * 14, -5], [wing * 24, 8], [wing * 28, 14]], "#a2fcff", 1.5);
        ctx.fillStyle = "#324867";
        ctx.fillRect(u - 4.5, 15, 9, 6);
        ctx.fillStyle = "#c4fbff";
        ctx.fillRect(u - 3.2, 20, 6.4, 1.6);
      }
      hull(ctx, [[0, -34], [7, -23], [13, -7], [13, 10], [6, 23], [-6, 23],
        [-13, 10], [-13, -7], [-7, -23]], silver);
      line([[0, -32], [4, -23], [7, -17]], "#fff6e2", 1.5);
      disc(ctx, 0, -3, 12, "#283656");
      disc(ctx, 0, -3, 10.8, "#b9edff");
      ctx.save();
      ctx.beginPath();
      ctx.arc(0, -3, 9.6, 0, TAU);
      ctx.clip();
      if (pilot.complete && pilot.naturalWidth) {
        const crop = Math.min(pilot.naturalWidth, pilot.naturalHeight);
        ctx.drawImage(pilot, (pilot.naturalWidth - crop) / 2, (pilot.naturalHeight - crop) / 2,
          crop, crop, -10, -13, 20, 20);
      } else disc(ctx, 0, -3, 10, "#304c71");
      const glass = ctx.createLinearGradient(0, -13, 0, 7);
      glass.addColorStop(0, "#f3ffffa5");
      glass.addColorStop(.37, "#b5f7ff11");
      glass.addColorStop(1, "#177dc95c");
      disc(ctx, 0, -3, 10, glass);
      ctx.restore();
      if (player.shield) {
        const hex = [[0, -42], [36, -21], [36, 21], [0, 42], [-36, 21], [-36, -21]];
        hull(ctx, hex, "#67e9ff23");
        line([...hex, hex[0]], "#58ddff55", 5);
        line([...hex, hex[0]], "#b9f9ff", 1.5);
      }
      ctx.restore();
    }

    function enemy(t) {
      ctx.save();
      ctx.translate(t.x, t.y);
      if (t === boss) {
        const armor = t.flash ? "#fff9ed" : metal(59, ["#f3f0ff", t.color, "#424266", t.color, "#241b42"]);
        for (const side of [-1, 1]) {
          const wing = (points, color) => hull(ctx, points.map(([x, y]) => [x * side, y]), color);
          if (t.style === 0) {
            wing([[0, -31], [52, -44], [103, -26], [116, 22], [78, 12], [48, 38], [0, 28]], "#312447");
            wing([[15, -25], [51, -36], [94, -24], [104, 15], [76, 4], [45, 31], [20, 21]], armor);
            line([[side * 96, -20], [side * 66, -10], [side * 48, 22]], "#eed8ff", 2);
            disc(ctx, side * 58, 12, 6, "#ffd59d");
            disc(ctx, side * 82, 24, 4, "#f7e9ff");
          } else if (t.style === 1) {
            wing([[14, -33], [48, -46], [81, -40], [96, 6], [86, 42], [44, 42], [23, 24]], "#43213a");
            wing([[33, -26], [58, -43], [76, -32], [85, 4], [76, 36], [50, 36], [47, -1]], armor);
            line([[side * 65, -26], [side * 65, 30]], "#4a1839", 17);
            line([[side * 65, -24], [side * 65, 30]], "#ff657c", 6);
            disc(ctx, side * 65, 30, 6, "#ffd9da");
          } else {
            wing([[11, -40], [63, -44], [103, -8], [99, 29], [69, 46], [28, 52]], "#193944");
            wing([[22, -32], [58, -39], [94, -5], [91, 23], [66, 39], [39, 43]], armor);
            line([[side * 60, -18], [side * 82, -2], [side * 73, 23], [side * 50, 30]], "#173647", 8);
            line([[side * 60, -18], [side * 82, -2], [side * 73, 23], [side * 50, 30]], "#a0ffe1", 2);
          }
        }
        hull(ctx, [[0, -54], [32, -35], [39, 10], [27, 36], [0, 52], [-27, 36], [-39, 10], [-32, -35]], armor);
        disc(ctx, 0, 7, t.style === 2 ? 26 : 18, "#27263c");
        disc(ctx, 0, 7, 11 + t.phase * 2, t.color);
        disc(ctx, 0, 7, 6 + Math.sin(time * 8) * 2, "#fff8d1");
      } else {
        enemyHull(t);
      }
      ctx.restore();
    }

    function enemyHull(t) {
      const r = t.r, color = t.color;
      const plating = t.flash ? "#ffffff" : metal(r, ["#d6ddff", color, "#293048", color, "#e2dcf5"]);
      const plate = (points, fill = plating) => hull(ctx, points.map(([x, y]) => [r * x, r * y]), fill);
      switch (t.kind) {
        case "sniper":
          plate([[-1.05, -.75], [-.24, -.38], [0, -.92], [.24, -.38], [1.05, -.75], [.57, .28],
            [.23, .55], [0, 1.18], [-.23, .55], [-.57, .28]]);
          line([[0, -r * .48], [0, r * 1.05]], "#432739", 7);
          line([[0, -r * .13], [0, r * 1.04]], t.lock ? "#fff7cc" : color, 2.5);
          break;
        case "laser":
          plate([[-1.03, -.57], [-.61, -.89], [.61, -.89], [1.03, -.57], [.88, .5], [.45, .79],
            [.31, .43], [-.31, .43], [-.45, .79], [-.88, .5]]);
          plate([[-.29, -.7], [.29, -.7], [.34, .95], [-.34, .95]], "#471c35");
          line([[0, -r * .48], [0, r * .9]], color, 5);
          disc(ctx, 0, r * .9, 4.5, "#ffdbdf");
          break;
        case "missile":
          plate([[-.46, -.79], [.46, -.79], [.6, .28], [0, .96], [-.6, .28]]);
          for (const side of [-1, 1]) {
            plate([[.6 * side, -.38], [1.16 * side, -.58], [1.12 * side, .48], [.72 * side, .78]], "#a4484c");
            line([[side * r * .92, -r * .28], [side * r * .92, r * .48]], "#ffd09d", 4);
          }
          disc(ctx, 0, r * .2, 4, "#ffaf8b");
          break;
        case "splitter":
          plate([[-1.13, -.08], [-.7, -.74], [0, -.93], [.7, -.74], [1.13, -.08], [.54, .78], [-.54, .78]]);
          disc(ctx, 0, r * .19, r * .5, "#422660");
          disc(ctx, 0, r * .19, r * (.28 + .045 * Math.sin(time * 8)), color);
          disc(ctx, 0, r * .19, r * .13, "#fff0ff");
          break;
        case "charger": {
          const flash = t.chargeTime > 0 && (reducedMotion || Math.floor(time * 12) % 2);
          if (t.dive) {
            ctx.rotate(t.dive.angle - Math.PI / 2);
            const tail = ctx.createLinearGradient(0, -74, 0, -4);
            tail.addColorStop(0, "#ff593300"); tail.addColorStop(.7, "#ff6039"); tail.addColorStop(1, "#fff0a0");
            hull(ctx, [[-9, -4], [0, -66 - Math.sin(time * 43) * 9], [9, -4]], tail);
          }
          plate([[-1.15, -.7], [-.33, -.45], [0, -.89], [.33, -.45], [1.15, -.7], [.49, .35], [0, 1.23], [-.49, .35]],
            flash ? "#fff0aa" : plating);
          line([[-r * .62, -r * .3], [0, r * .64], [r * .62, -r * .3]], "#a84436", 3);
          break;
        }
        case "carrier":
          plate([[-1.07, -.53], [-.64, -.78], [.64, -.78], [1.07, -.53], [1.04, .36], [.62, .76], [-.62, .76], [-1.04, .36]]);
          for (const side of [-1, 1]) {
            const x = side * r * .65;
            ctx.fillStyle = "#183348";
            ctx.fillRect(x - 5, -r * .46, 10, r);
            line([[x, -r * .29], [x, r * .41]], "#b7ffda", 2);
          }
          if (t.armor > 0) {
            ctx.beginPath();
            ctx.ellipse(0, 1, r * 1.25, r * 1.04, 0, .08, Math.PI - .08);
            ctx.fillStyle = "#76ffde44";
            ctx.fill();
            ctx.strokeStyle = "#adffe6";
            ctx.lineWidth = 1.6 + t.armor * .13;
            ctx.stroke();
          }
          break;
        default:
          plate([[-1.14, -.55], [-.32, -.18], [0, -.67], [.32, -.18], [1.14, -.55], [.66, .43], [0, .87], [-.66, .43]]);
          disc(ctx, 0, 0, r * .23, "#23394c");
          disc(ctx, 0, 0, r * .1, color);
      }
      if (t.drop) disc(ctx, -r * .62, -r * .2, 3, DROPS[t.drop].color);
    }

    function telegraphs() {
      for (const e of enemies) {
        if (e.lock) {
          const { x, y } = e.lock;
          line([[e.x, e.y + e.r * .33], [x, y]], "#ffc47e63");
          line([[x - 9, y], [x + 9, y]], "#ffd58c", 1.5);
          line([[x, y - 9], [x, y + 9]], "#ffd58c", 1.5);
        }
        if (e.chargeTime > 0) {
          line([[e.x, e.y], [e.chargeX, e.chargeY], [e.chargeX, H]], "#ffc45269", 2);
          disc(ctx, e.x, e.y, 22 + e.chargeTime * 9, "#ffba4137");
        }
      }
      for (const b of beams) {
        const angle = beamAngle(b);
        const path = [[b.x, b.y], [b.x + Math.cos(angle) * 1100, b.y + Math.sin(angle) * 1100]];
        if (b.age < LASER_WARNING) {
          const bright = reducedMotion || Math.floor(b.age * 12) % 2;
          line(path, bright ? "#ff566c66" : "#ff315238", 12);
          line(path, bright ? "#ffb4b8" : "#ff516d", bright ? 2.8 : 1.6);
          disc(ctx, b.x, b.y, 5 + b.age * 5, bright ? "#ff7281" : "#ff354e");
        } else {
          line(path, "#ff315849", b.width * 3.5);
          line(path, "#ff476dc2", b.width * 2);
          line(path, "#ff98acd9", b.width * 1.23);
          line(path, "#fff3d7", b.width * .55);
          disc(ctx, b.x, b.y, b.width * .84, "#fff0d5");
        }
      }
    }

    function enemyBullet(b) {
      if (b.type === "bolt") {
        const tail = [b.x - b.vx * .047, b.y - b.vy * .047];
        line([tail, [b.x, b.y]], b.color + "a0", 6);
        disc(ctx, b.x, b.y, b.r, "#fff3c6");
        return;
      }
      if (b.type === "missile") {
        ctx.save();
        ctx.translate(b.x, b.y);
        ctx.rotate(Math.atan2(b.vy, b.vx));
        const flare = 17 + Math.sin(b.age * 46) * 5;
        hull(ctx, [[-7, -4], [-flare, 0], [-7, 4]], "#ff532dbd");
        hull(ctx, [[-8, -6], [1, -5], [8, 0], [1, 5], [-8, 6]], "#ff594c");
        line([[-3, 0], [5, 0]], "#fff4d1", 2);
        ctx.restore();
        return;
      }
      if (b.type === "split") {
        const halo = b.r + 4 + (reducedMotion ? 2 : 3 * Math.sin(b.age * 12));
        disc(ctx, b.x, b.y, halo, b.color + "51");
        ctx.beginPath();
        ctx.arc(b.x, b.y, halo + 3, -Math.PI / 2, TAU * (b.age / b.fuse) - Math.PI / 2);
        ctx.strokeStyle = b.color;
        ctx.lineWidth = 2;
        ctx.stroke();
      }
      disc(ctx, b.x, b.y, b.r + 2, b.color + "49");
      disc(ctx, b.x, b.y, b.r, b.color);
      disc(ctx, b.x, b.y, b.r * .42, "#fff7ef");
    }

    function hud() {
      ctx.fillStyle = "#101029e8";
      ctx.fillRect(0, 0, W, 71);
      ctx.fillStyle = "#ffe0ae";
      ctx.font = "bold 16px system-ui";
      ctx.textAlign = "left";
      ctx.fillText(`第 ${wave} 波　${String(score).padStart(6, "0")} 分`, 15, 23);
      ctx.fillStyle = WEAPONS[player.weapon].color;
      ctx.font = "13px system-ui";
      ctx.fillText(`${player.weapon}  ${WEAPONS[player.weapon].name}  Lv.${player.power}`, 15, 43);
      ctx.textAlign = "right";
      ctx.fillStyle = "#ff9cb0";
      ctx.font = "bold 17px system-ui";
      ctx.fillText("♥".repeat(player.hp) + "♡".repeat(3 - player.hp), W - 14, 23);
      ctx.fillStyle = "#ffe0ae";
      ctx.font = "13px system-ui";
      ctx.fillText(`核爆 ×${player.bombs}${player.shield ? "　⛨ 护盾" : ""}`, W - 14, 43);
      ctx.fillStyle = "#3c2c47";
      ctx.fillRect(W - 206, 53, 144, 10);
      ctx.fillStyle = "#ffd474";
      ctx.fillRect(W - 206, 53, 144 * player.charge / 100, 10);
      ctx.fillText(`${player.charge}%`, W - 14, 63);
      ctx.textAlign = "left";
      ctx.fillStyle = player.grazeCombo ? "#ffd474" : "#c4aecb";
      ctx.fillText(`GRAZE ×${player.grazeCombo}`, 15, 63);
      if (boss) {
        ctx.fillStyle = "#292037";
        ctx.fillRect(14, 73, W - 28, 8);
        ctx.fillStyle = boss.color;
        ctx.fillRect(14, 73, (W - 28) * boss.hp / boss.maxHp, 8);
        ctx.fillStyle = "#ffe3f0";
        ctx.textAlign = "right";
        ctx.fillText(`第 ${stage} 关　${boss.name}　阶段 ${boss.phase}/3`, W - 14, 98);
      } else if (warning) {
        ctx.fillStyle = "#672333ec";
        ctx.fillRect(0, 148, W, 64);
        ctx.fillStyle = "#fff0ce";
        ctx.textAlign = "center";
        ctx.font = "bold 21px system-ui";
        ctx.fillText(`⚠ ${BOSSES[(stage - 1) % BOSSES.length].name}逼近`, W / 2, 187);
      }
    }

    function render(clock) {
      background(clock);
      if (!player) return;
      ctx.save();
      if (shake && !reducedMotion) ctx.translate(random(-14, 14) * shake, random(-10, 10) * shake);
      if (ray > 0) {
        const width = 4 + player.power * 3;
        ctx.fillStyle = "#66f4fb42";
        ctx.fillRect(player.x - width * 1.4, 71, width * 2.8, Math.max(0, player.y - 77));
        ctx.fillStyle = "#b7ffffbd";
        ctx.fillRect(player.x - width / 2, 71, width, Math.max(0, player.y - 77));
        if (player.power >= 4) {
          for (const drone of player.drones) {
            const height = Math.max(0, drone.y - 77);
            ctx.fillStyle = "#66f4fb37";
            ctx.fillRect(drone.x - 4, 71, 8, height);
            ctx.fillStyle = "#b7ffffa8";
            ctx.fillRect(drone.x - 1.5, 71, 3, height);
          }
        }
      }
      for (const t of enemies) if (t.hp) enemy(t);
      if (boss) enemy(boss);
      telegraphs();
      for (const s of shots) {
        ctx.strokeStyle = WEAPONS[s.weapon].color;
        ctx.lineWidth = s.weapon === "M" ? 4 : 2.8;
        ctx.beginPath();
        ctx.moveTo(s.x - s.vx * .024, s.y - s.vy * .024);
        ctx.lineTo(s.x, s.y);
        ctx.stroke();
      }
      for (const b of bullets) enemyBullet(b);
      for (const d of drops) {
        const { color } = DROPS[d.type];
        disc(ctx, d.x, d.y, 18, color + "36");
        disc(ctx, d.x, d.y, 13, color);
        ctx.fillStyle = "#241a3c";
        ctx.font = "bold 15px system-ui";
        ctx.textAlign = "center";
        ctx.fillText(d.type === "shield" ? "⛨" : d.type, d.x, d.y + 5);
      }
      drones();
      ship();
      for (const burst of bursts) {
        ctx.globalAlpha = .42 * burst.life / .46;
        ctx.strokeStyle = burst.color;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(burst.x, burst.y, burst.size * (1.35 - burst.life / .46), 0, TAU);
        ctx.stroke();
      }
      for (const p of particles) {
        ctx.globalAlpha = p.life / p.max;
        disc(ctx, p.x, p.y, p.r * ctx.globalAlpha + .65, p.color);
      }
      ctx.globalAlpha = 1;
      for (const label of grazeLabels) {
        ctx.globalAlpha = Math.min(1, label.life * 4);
        ctx.textAlign = "center";
        ctx.font = "bold 14px system-ui";
        ctx.fillStyle = "#261c31";
        ctx.fillText(label.label, label.x + 1, label.y + 2);
        ctx.fillStyle = "#ffe191";
        ctx.fillText(label.label, label.x, label.y);
      }
      ctx.globalAlpha = 1;
      if (pulse > 0) {
        ctx.strokeStyle = `rgba(255,211,147,${pulse})`;
        ctx.lineWidth = 7 + pulse * 13;
        ctx.beginPath();
        ctx.arc(pulseOrigin.x, pulseOrigin.y, 18 + (1 - pulse / .84) * (H + W), 0, TAU);
        ctx.stroke();
      }
      if (boss?.phaseFlash > 0) {
        ctx.fillStyle = "#ffd6bf";
        ctx.textAlign = "center";
        ctx.font = "bold 22px system-ui";
        ctx.fillText(`Boss 阶段 ${boss.phase}/3`, W / 2, H / 2 - 36);
      }
      ctx.restore();
      hud();
    }

    function loop(now) {
      const dt = last ? Math.min(.033, (now - last) / 1000) : 0;
      last = now;
      if (running) update(dt);
      render(reducedMotion ? 0 : now / 1000);
      bombButton.disabled = !running || player.bombs === 0 || player.bombLock > 0;
      if (running) bombButton.textContent = `温泉核爆 ×${player.bombs}`;
      frame = requestAnimationFrame(loop);
    }

    function updatePointer(event) {
      const rect = canvas.getBoundingClientRect();
      pointer.x = (event.clientX - rect.left) * W / rect.width;
      pointer.y = (event.clientY - rect.top) * H / rect.height;
    }

    function clearInput() {
      pressed.clear();
      const id = pointer?.id;
      pointer = null;
      if (id != null && canvas.hasPointerCapture(id)) canvas.releasePointerCapture(id);
    }

    const unsubscribeSfx = window.CapybaraArcadeAudio?.subscribe?.(syncAudioGain);
    for (const type of ["pointerdown", "pointerup", "click", "contextmenu"]) {
      root.addEventListener(type, unlockAudio, { signal: listeners.signal, capture: true });
    }
    listen(startButton, "click", start);
    listen(finishButton, "click", () => void finish());
    listen(bombButton, "click", () => {
      bomb();
      canvas.focus({ preventScroll: true });
    });
    listen(window, "keydown", (event) => {
      if (!running) return;
      if (!event.repeat) unlockAudio();
      if (event.code === "Space" || event.code === "KeyX") {
        if (event.code === "Space" && event.target === finishButton) return;
        event.preventDefault();
        if (!event.repeat) bomb();
      } else if (FLIGHT.includes(event.code)) {
        event.preventDefault();
        pressed.add(event.code);
      }
    });
    listen(window, "keyup", (event) => pressed.delete(event.code));
    listen(canvas, "pointerdown", (event) => {
      if (!running || event.button !== 0 || pointer) return;
      event.preventDefault();
      canvas.focus({ preventScroll: true });
      pointer = { id: event.pointerId };
      updatePointer(event);
      canvas.setPointerCapture(event.pointerId);
    });
    listen(canvas, "pointermove", (event) => {
      if (pointer?.id === event.pointerId) updatePointer(event);
    });
    for (const name of ["pointerup", "pointercancel", "lostpointercapture"]) {
      listen(canvas, name, (event) => {
        if (pointer?.id !== event.pointerId) return;
        pointer = null;
      });
    }
    listen(canvas, "contextmenu", (event) => {
      if (!running) return;
      event.preventDefault();
      bomb();
    });
    listen(window, "blur", clearInput);
    listen(document, "visibilitychange", () => { clearInput(); last = 0; });
    frame = requestAnimationFrame(loop);
    return {
      destroy() {
        if (disposed) return;
        disposed = true;
        running = false;
        listeners.abort();
        unsubscribeSfx?.();
        clearInput();
        cancelAnimationFrame(frame);
        if (audio) audio.close().catch(() => {});
        audio = audioMaster = player = boss = wreck = pulseOrigin = null;
        enemies = shots = bullets = beams = drops = particles = queue = bursts = grazeLabels = [];
        root.remove();
      },
      onThemeChange() {
        const accent = getComputedStyle(document.body).getPropertyValue("--accent").trim();
        root.style.setProperty("--trim", accent || "#ffd092");
      },
    };
  }

  window.CapybaraGames.register({
    id: "raiden", name: "星际水豚雷电", icon: "🚀",
    subtitle: "升级战机，穿过弹幕并击破多阶段星际 Boss",
    controlsHint: "WASD / 方向键 / 拖拽飞行 · 空格 / X / 右键核爆",
    mount,
  });
})();
