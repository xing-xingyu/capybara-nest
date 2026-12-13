/* 水豚游乐场统一音频与轻快 BGM 引擎（纯 Web Audio 零外部依赖，自动手势解锁 + 柔和限幅防破音） */
(function (global) {
  "use strict";

  const SFX_KEY = "capybara_arcade_sfx_v1";
  const BGM_KEY = "capybara_arcade_bgm_v1";

  let sfxEnabled = readBool(SFX_KEY, true);
  let bgmEnabled = readBool(BGM_KEY, true);
  let sharedCtx = null;
  let bgmMaster = null;
  let sfxMaster = null;
  let currentGameId = null;
  let bgmTimer = null;
  let bgmStep = 0;
  const listeners = new Set();
  const trackedContexts = new Set();

  function readBool(key, fallback) {
    try {
      const v = global.localStorage?.getItem(key);
      if (v === "0" || v === "false") return false;
      if (v === "1" || v === "true") return true;
    } catch {}
    return fallback;
  }

  function writeBool(key, val) {
    try {
      global.localStorage?.setItem(key, val ? "1" : "0");
    } catch {}
  }

  // 柔和包装原生 AudioContext，自动登记并保证首次用户手势时全部同步解锁 + 防止过小增益听不清
  const NativeAudioCtx = global.AudioContext || global.webkitAudioContext;
  if (NativeAudioCtx && !NativeAudioCtx.__capybaraPatched) {
    const PatchedAudioContext = function (...args) {
      const ctx = new NativeAudioCtx(...args);
      trackedContexts.add(ctx);
      return ctx;
    };
    PatchedAudioContext.prototype = NativeAudioCtx.prototype;
    Object.setPrototypeOf(PatchedAudioContext, NativeAudioCtx);
    PatchedAudioContext.__capybaraPatched = true;
    global.AudioContext = PatchedAudioContext;
    if (global.webkitAudioContext) global.webkitAudioContext = PatchedAudioContext;
  }

  function ensureContext() {
    if (!NativeAudioCtx) return null;
    if (!sharedCtx || sharedCtx.state === "closed") {
      sharedCtx = new NativeAudioCtx();
      trackedContexts.add(sharedCtx);

      const compressor = sharedCtx.createDynamicsCompressor();
      compressor.threshold.value = -10;
      compressor.knee.value = 18;
      compressor.ratio.value = 4;
      compressor.attack.value = 0.005;
      compressor.release.value = 0.12;
      compressor.connect(sharedCtx.destination);

      sfxMaster = sharedCtx.createGain();
      sfxMaster.gain.value = sfxEnabled ? 0.92 : 0;
      sfxMaster.connect(compressor);

      bgmMaster = sharedCtx.createGain();
      bgmMaster.gain.value = bgmEnabled ? 0.24 : 0;
      bgmMaster.connect(compressor);
    }
    if (sharedCtx.state === "suspended") {
      sharedCtx.resume().catch(() => {});
    }
    return sharedCtx;
  }

  function unlockAll() {
    const ctx = ensureContext();
    if (ctx && ctx.state === "suspended") {
      ctx.resume().catch(() => {});
      try {
        const buf = ctx.createBuffer(1, 1, 22050);
        const src = ctx.createBufferSource();
        src.buffer = buf;
        src.connect(ctx.destination);
        src.start(0);
      } catch {}
    }
    trackedContexts.forEach((c) => {
      if (!c || c.state === "closed") {
        trackedContexts.delete(c);
        return;
      }
      if (c.state === "suspended") {
        c.resume().catch(() => {});
      }
    });
  }

  // 在捕获阶段监听所有用户手势，100% 解除浏览器/桌面端自动播放静音限制
  if (typeof global.addEventListener === "function") {
    ["pointerdown", "mousedown", "touchstart", "keydown", "click"].forEach((evt) => {
      global.addEventListener(evt, unlockAll, { capture: true, passive: true });
    });
    global.document?.addEventListener(
      "click",
      (e) => {
        const btn = e.target?.closest?.("#arcadeHubRoot button, #fruitGameStageWrap button");
        if (!btn) return;
        if (btn.classList.contains("arcade-play") || btn.classList.contains("arcade-back")) return;
        playUiChime("click");
      },
      { passive: true },
    );
  }

  function notify() {
    const state = { sfxEnabled, bgmEnabled, currentGameId };
    listeners.forEach((fn) => {
      try {
        fn(state);
      } catch {}
    });
  }

  // 每款游戏定制的轻快五声音阶/街机循环旋律
  const BGM_THEMES = {
    onsen: {
      tempoMs: 240,
      wave: "triangle",
      bassWave: "sine",
      notes: [523.25, 659.25, 783.99, 659.25, 587.33, 659.25, 523.25, 0, 587.33, 783.99, 880.0, 783.99, 659.25, 587.33, 523.25, 0],
      bass: [261.63, 0, 196.0, 0, 220.0, 0, 196.0, 0, 174.61, 0, 196.0, 0, 261.63, 0, 196.0, 0],
    },
    ocean: {
      tempoMs: 250,
      wave: "sine",
      bassWave: "triangle",
      notes: [392.0, 493.88, 587.33, 659.25, 587.33, 493.88, 440.0, 0, 523.25, 659.25, 783.99, 659.25, 587.33, 493.88, 392.0, 0],
      bass: [196.0, 0, 246.94, 0, 220.0, 0, 196.0, 0, 261.63, 0, 220.0, 0, 196.0, 0, 146.83, 0],
    },
    heroic: {
      tempoMs: 185,
      wave: "triangle",
      bassWave: "sawtooth",
      notes: [440.0, 523.25, 659.25, 523.25, 587.33, 659.25, 783.99, 659.25, 880.0, 783.99, 659.25, 587.33, 523.25, 587.33, 659.25, 0],
      bass: [110.0, 110.0, 164.81, 0, 146.83, 146.83, 196.0, 0, 130.81, 130.81, 196.0, 0, 146.83, 164.81, 110.0, 0],
    },
    space: {
      tempoMs: 165,
      wave: "square",
      bassWave: "sawtooth",
      notes: [523.25, 0, 659.25, 783.99, 1046.5, 0, 783.99, 659.25, 587.33, 0, 698.46, 880.0, 783.99, 659.25, 587.33, 0],
      bass: [130.81, 130.81, 196.0, 130.81, 146.83, 146.83, 220.0, 146.83, 174.61, 174.61, 220.0, 174.61, 196.0, 196.0, 146.83, 196.0],
    },
  };

  function themeForGame(gameId) {
    if (gameId === "fish") return BGM_THEMES.ocean;
    if (gameId === "raiden") return BGM_THEMES.space;
    if (gameId === "survivor" || gameId === "td" || gameId === "slither") return BGM_THEMES.heroic;
    return BGM_THEMES.onsen;
  }

  function playBgmTick() {
    if (!bgmEnabled || !currentGameId) return;
    const ctx = ensureContext();
    if (!ctx || ctx.state !== "running" || !bgmMaster) return;

    const theme = themeForGame(currentGameId);
    const i = bgmStep % theme.notes.length;
    bgmStep += 1;

    const now = ctx.currentTime;
    const dur = (theme.tempoMs / 1000) * 0.84;

    const leadFreq = theme.notes[i];
    if (leadFreq > 0) {
      const osc = ctx.createOscillator();
      const env = ctx.createGain();
      osc.type = theme.wave;
      osc.frequency.setValueAtTime(leadFreq, now);
      const peak = theme.wave === "square" ? 0.14 : 0.24;
      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(peak, now + 0.015);
      env.gain.exponentialRampToValueAtTime(0.0008, now + dur);
      osc.connect(env);
      env.connect(bgmMaster);
      osc.start(now);
      osc.stop(now + dur + 0.02);
    }

    const bassFreq = theme.bass[i];
    if (bassFreq > 0) {
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const env = ctx.createGain();
      osc.type = theme.bassWave;
      osc.frequency.setValueAtTime(bassFreq, now);
      filter.type = "lowpass";
      filter.frequency.value = 460;
      const peak = theme.bassWave === "sawtooth" ? 0.14 : 0.22;
      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(peak, now + 0.018);
      env.gain.exponentialRampToValueAtTime(0.0008, now + dur * 0.92);
      osc.connect(filter);
      filter.connect(env);
      env.connect(bgmMaster);
      osc.start(now);
      osc.stop(now + dur + 0.02);
    }
  }

  function startBgm(gameId) {
    currentGameId = gameId || "onsen";
    stopBgmTimerOnly();
    if (!bgmEnabled) {
      notify();
      return;
    }
    unlockAll();
    bgmStep = 0;
    const theme = themeForGame(currentGameId);
    playBgmTick();
    bgmTimer = global.setInterval(playBgmTick, theme.tempoMs);
    notify();
  }

  function stopBgmTimerOnly() {
    if (bgmTimer !== null) {
      global.clearInterval(bgmTimer);
      bgmTimer = null;
    }
  }

  function stopBgm() {
    currentGameId = null;
    stopBgmTimerOnly();
    notify();
  }

  function playUiChime(kind = "click") {
    if (!sfxEnabled) return;
    const ctx = ensureContext();
    if (!ctx || !sfxMaster) return;
    const now = ctx.currentTime;
    const presets = {
      click: { notes: [698.46, 880], step: 0.042, dur: 0.11, wave: "triangle", peak: 0.34 },
      launch: { notes: [523.25, 659.25, 783.99, 1046.5], step: 0.055, dur: 0.16, wave: "triangle", peak: 0.38 },
      back: { notes: [659.25, 523.25, 392.0], step: 0.048, dur: 0.14, wave: "sine", peak: 0.36 },
      toggle: { notes: [523.25, 783.99], step: 0.055, dur: 0.14, wave: "triangle", peak: 0.36 },
      success: { notes: [523.25, 659.25, 783.99], step: 0.055, dur: 0.15, wave: "triangle", peak: 0.38 },
    };
    const cfg = presets[kind] || presets.click;
    cfg.notes.forEach((freq, idx) => {
      const t = now + idx * cfg.step;
      const osc = ctx.createOscillator();
      const env = ctx.createGain();
      osc.type = cfg.wave;
      osc.frequency.setValueAtTime(freq, t);
      env.gain.setValueAtTime(0.0001, t);
      env.gain.linearRampToValueAtTime(cfg.peak, t + 0.01);
      env.gain.exponentialRampToValueAtTime(0.001, t + cfg.dur);
      osc.connect(env);
      env.connect(sfxMaster);
      osc.start(t);
      osc.stop(t + cfg.dur + 0.02);
    });
  }

  function setSfxEnabled(next) {
    sfxEnabled = Boolean(next);
    writeBool(SFX_KEY, sfxEnabled);
    if (sfxMaster && sharedCtx) {
      sfxMaster.gain.setValueAtTime(sfxEnabled ? 0.92 : 0, sharedCtx.currentTime);
    }
    if (sfxEnabled) {
      unlockAll();
      playUiChime("toggle");
    }
    notify();
  }

  function setBgmEnabled(next) {
    bgmEnabled = Boolean(next);
    writeBool(BGM_KEY, bgmEnabled);
    if (bgmMaster && sharedCtx) {
      bgmMaster.gain.setValueAtTime(bgmEnabled ? 0.24 : 0, sharedCtx.currentTime);
    }
    if (bgmEnabled && currentGameId) {
      startBgm(currentGameId);
    } else if (!bgmEnabled) {
      stopBgmTimerOnly();
    }
    notify();
  }

  function setBgmDuck(factor = 1) {
    if (!bgmMaster || !sharedCtx || !bgmEnabled) return;
    const clamped = Math.max(0.15, Math.min(1, Number(factor) || 1));
    try {
      bgmMaster.gain.setTargetAtTime(0.24 * clamped, sharedCtx.currentTime, 0.08);
    } catch (_) {
      bgmMaster.gain.setValueAtTime(0.24 * clamped, sharedCtx.currentTime);
    }
  }

  global.CapybaraArcadeAudio = {
    get sfxEnabled() {
      return sfxEnabled;
    },
    get bgmEnabled() {
      return bgmEnabled;
    },
    get currentGameId() {
      return currentGameId;
    },
    isSfxEnabled: () => sfxEnabled,
    isBgmEnabled: () => bgmEnabled,
    setSfxEnabled,
    setBgmEnabled,
    setBgmDuck,
    toggleSfx: () => {
      setSfxEnabled(!sfxEnabled);
      return sfxEnabled;
    },
    toggleBgm: () => {
      setBgmEnabled(!bgmEnabled);
      return bgmEnabled;
    },
    startBgm,
    stopBgm,
    unlock: unlockAll,
    getContext: ensureContext,
    playUiChime,
    playUiClick: () => playUiChime("click"),
    subscribe(fn) {
      if (typeof fn !== "function") return () => {};
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
  };
})(typeof window !== "undefined" ? window : globalThis);
