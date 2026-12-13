/**
 * 水豚小窝 · 模块化前端启动入口（static/js/app.js）
 * 架构说明：
 * - core.js：全局状态、工具函数、自定义「小宇提示」弹窗、CapybaraRegistry 页面注册表
 * - modules/life.js：总览 / 消费 OCR / 打卡番茄钟 / 多学期课表
 * - modules/academic.js：点名册 & 随机点名 / 洛师三步综测中心 / 个人 GPA 模拟器
 * - modules/leader.js：作业收缴与 ZIP 拆包 / 量化照片墙 / 秘密基地与树洞 / 学期战报与备份
 * 新增业务模块只需新增一个 JS 文件并调用 CapybaraRegistry.registerPage / registerInit 即可插拔扩展！
 */
"use strict";

async function handleSafeExitApp() {
  const ok = await showConfirmDialog(
    "确定安全退出《水豚小窝》后台程序吗？退出后将彻底释放全部内存与本地端口，下次双击桌面图标即可重新启动。",
    {
      tag: "⏻ 安全退出程序",
      danger: false,
      doubleConfirm: false,
      okText: "确认退出并释放内存",
    }
  );
  if (!ok) return;
  try {
    await apiJson("/api/system/shutdown", { method: "POST" });
  } catch {
    // 后台进程立即退出时连接可能瞬间断开，属于正常现象
  }
  document.body.innerHTML = `
    <div style="min-height:100vh;display:flex;align-items:center;justify-content:center;padding:24px;background:var(--bg);color:var(--text);">
      <div class="card" style="max-width:460px;width:100%;text-align:center;padding:34px 28px;display:flex;flex-direction:column;align-items:center;gap:14px;">
        <img src="/static/img/lulu/lulu3d_02_shy.jpg" alt="已退出" style="width:116px;height:116px;border-radius:24px;object-fit:cover;border:3px solid var(--accent);" />
        <h2 style="margin:0;font-size:21px;">♨️ 水豚小窝已安全退出</h2>
        <p class="muted-text" style="margin:0;font-size:14px;line-height:1.7;">后台程序与本地端口已彻底释放完毕，不占任何系统内存啦～<br/>现在可以直接关闭此浏览器标签页，下次双击桌面 <strong>🦫 水豚小窝</strong> 图标就能重新开启！</p>
      </div>
    </div>`;
  setTimeout(() => {
    try { window.close(); } catch {}
  }, 500);
}

function bindShellEvents() {
  // 侧边导航与移动端抽屉
  document.querySelectorAll(".nav-item").forEach((btn) => {
    btn.addEventListener("click", () => switchPage(btn.dataset.page));
  });
  $("mobileMenuBtn").addEventListener("click", () => $("sidebar").classList.toggle("open"));

  // 侧边栏通用折叠分组（个人生活默认展开，学委与部长 / 秘密基地默认收起；均记忆状态且跳入子项时自动展开）
  const collapsibleGroups = Array.from(document.querySelectorAll(".nav-collapsible")).map((groupEl) => {
    const groupKey = groupEl.dataset.group || groupEl.id;
    const toggleBtn = groupEl.querySelector(".nav-collapse-toggle");
    const pages = new Set(
      Array.from(groupEl.querySelectorAll(".nav-item[data-page]")).map((el) => el.dataset.page)
    );
    const storageKey = `capybara_nav_${groupKey}_open`;
    const defaultOpen = groupEl.dataset.defaultOpen === "1";

    const setOpen = (open, persist = true) => {
      groupEl.classList.toggle("is-open", Boolean(open));
      if (toggleBtn) toggleBtn.setAttribute("aria-expanded", open ? "true" : "false");
      if (persist) {
        try {
          localStorage.setItem(storageKey, open ? "1" : "0");
        } catch {}
      }
    };

    let initialOpen = defaultOpen;
    try {
      const saved = localStorage.getItem(storageKey);
      if (saved === "1" || saved === "0") initialOpen = saved === "1";
    } catch {}
    setOpen(initialOpen, false);

    if (toggleBtn) {
      toggleBtn.addEventListener("click", () => {
        setOpen(!groupEl.classList.contains("is-open"), true);
      });
    }
    return { groupEl, pages, setOpen };
  });

  window.syncCollapsibleNavForPage = (pageName) => {
    collapsibleGroups.forEach(({ groupEl, pages, setOpen }) => {
      const activeInGroup = pages.has(pageName);
      groupEl.classList.toggle("has-active", activeInGroup);
      if (activeInGroup) setOpen(true, false);
    });
  };

  // 快捷跳转按钮
  document.querySelectorAll("[data-jump]").forEach((btn) => {
    btn.addEventListener("click", () => {
      switchPage(btn.dataset.jump);
      if (btn.dataset.openOcr === "1") {
        setTimeout(() => $("ocrFileInput").click(), 180);
      }
    });
  });

  $("ovQuickRunBtn").addEventListener("click", () => {
    switchPage("checkins");
    switchCheckinTab("run");
  });

  // 主题切换
  document.querySelectorAll("[data-theme-pick]").forEach((btn) => {
    btn.addEventListener("click", () => applyTheme(btn.dataset.themePick, true));
  });

  // 真实 3D 噜噜小宠互动戳一戳（保留循环换表情 + 更新互动时间与情绪状态 + 键盘 Enter/Space 支持）
  function handleLuluPoke() {
    const wasMissing = state.luluIsMissing;
    recordLuluInteraction();
    state.pokeCount += 1;
    state.moodIndex = (state.moodIndex + 1) % LULU_PET_MOODS.length;
    const mood = LULU_PET_MOODS[state.moodIndex];

    const imgEl = $("petLuluImg");
    const bubbleEl = $("petBubbleText");
    const pokeEl = $("petPokeCount");
    if (imgEl) {
      imgEl.src = mood.img;
      imgEl.classList.remove("poke-pop");
      void imgEl.offsetWidth;
      imgEl.classList.add("poke-pop");
    }
    const accLayerEl = $("petAccLayer");
    if (accLayerEl) { accLayerEl.classList.remove("poke-pop"); void accLayerEl.offsetWidth; accLayerEl.classList.add("poke-pop"); }
    if (bubbleEl) bubbleEl.textContent = mood.text;
    if (pokeEl) pokeEl.textContent = `已贴贴 ${state.pokeCount} 次 🍊`;

    // 刷新情绪徽章与卡片状态（不覆盖刚刚戳出来的 3D 表情与气泡）
    renderLuluMoodUI({ applyVisual: false });
    if (wasMissing) {
      showToast("噜噜收到你的贴贴啦，想念值瞬间回满 🍊");
    }
  }

  const petCard = $("luluPetCard");
  if (petCard) {
    petCard.addEventListener("click", handleLuluPoke);
    petCard.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " " || e.key === "Spacebar") {
        e.preventDefault();
        handleLuluPoke();
      }
    });
  }

  // 隐私演示模式一键切换
  $("toggleDataModeBtn").addEventListener("click", async () => {
    const isDemo = state.settings.data_mode === "demo";
    const tip = isDemo
      ? "确定恢复为 25级软件工程二班真实点名册吗？"
      : "切换到「交作业脱敏演示模式」后，点名册姓名与手机号将替换为匿名演示数据（可随时一键恢复真实名单）。";
    const ok = await showConfirmDialog(tip, {
      doubleConfirm: false,
      danger: false,
      tag: "🔒 隐私模式切换",
      okText: isDemo ? "恢复真实名单" : "切换脱敏模式",
    });
    if (!ok) return;
    const endpoint = isDemo ? "/api/mode/real" : "/api/mode/demo";
    await apiJson(endpoint, { method: "POST" });
    showToast(isDemo ? "已恢复 25级软件工程二班真实点名册 🔒" : "已切换为交作业脱敏演示模式 🎭");
    loadOverview();
    if (state.currentPage === "roster") loadRoster();
  });


  // 关闭弹窗按钮与遮罩点击
  document.querySelectorAll("[data-close-modal]").forEach((btn) => {
    btn.addEventListener("click", () => closeModal(btn.dataset.closeModal));
  });
  document.querySelectorAll(".modal").forEach((m) => {
    m.addEventListener("click", (e) => {
      if (e.target === m) closeModal(m.id);
    });
  });

  $("safeExitAppBtn")?.addEventListener("click", handleSafeExitApp);
}

document.addEventListener("DOMContentLoaded", () => {
  const savedTheme = localStorage.getItem("capybara_theme") || "onsen";
  applyTheme(savedTheme, false);
  updateTimeGreetingChip();
  bindShellEvents();
  CapybaraRegistry.runInits();
  syncLuluMoodFromServer(true);
  switchPage("overview");

  // 3D 噜噜全站丝滑自动轮播（侧边栏品牌头像 + 小宠挂件定时轮换 35 张 3D 萌照与动图）
  const luluGalleryPool = [
    "/static/img/lulu/lulu3d_03_laugh.jpg",
    "/static/img/lulu/lulu3d_13_xiaonie03.gif",
    "/static/img/lulu/lulu3d_05_standing.jpg",
    "/static/img/lulu/lulu3d_extra_03.gif",
    "/static/img/lulu/lulu3d_07_balloon.jpg",
    "/static/img/lulu/lulu3d_02_shy.jpg",
    "/static/img/lulu/lulu3d_08_capbag.jpg",
    "/static/img/lulu/lulu3d_09_phone.jpg",
    "/static/img/lulu/lulu3d_10_bamboofan.jpg",
    "/static/img/lulu/lulu3d_11_sohu01.webp",
    "/static/img/lulu/lulu3d_12_sohu02.webp",
    "/static/img/lulu/lulu3d_extra_01.gif",
    "/static/img/lulu/lulu3d_extra_02.gif",
    "/static/img/lulu/lulu3d_extra_04.gif",
    "/static/img/lulu/lulu3d_extra_05.gif",
    "/static/img/lulu/lulu3d_01_toygun.jpg",
    "/static/img/lulu/lulu3d_04_sleepy.jpg",
    "/static/img/lulu/lulu3d_extra_07.webp",
    "/static/img/lulu/lulu3d_extra_08.webp",
    "/static/img/lulu/lulu3d_extra_11.webp",
    "/static/img/lulu/lulu3d_extra_16.webp",
  ];
  let brandIdx = 0;
  let lastManualPokeAt = 0;
  const brandImg = document.querySelector(".brand-photo");
  if (brandImg) {
    brandImg.style.cursor = "pointer";
    brandImg.title = "点我切换 3D 噜噜头像 ✨";
    const rotateBrandPhoto = () => {
      brandIdx = (brandIdx + 1) % luluGalleryPool.length;
      brandImg.style.transition = "opacity 0.28s ease, transform 0.28s ease";
      brandImg.style.opacity = "0.25";
      brandImg.style.transform = "scale(0.92)";
      setTimeout(() => {
        brandImg.src = luluGalleryPool[brandIdx];
        brandImg.style.opacity = "1";
        brandImg.style.transform = "scale(1)";
      }, 180);
    };
    brandImg.addEventListener("click", rotateBrandPhoto);
    setInterval(() => {
      if (!document.hidden && !brandImg.matches(":hover")) rotateBrandPhoto();
    }, 8000);
  }
  const petCardForTrack = $("luluPetCard");
  if (petCardForTrack) {
    petCardForTrack.addEventListener("click", () => { lastManualPokeAt = Date.now(); });
    setInterval(() => {
      if (document.hidden || petCardForTrack.matches(":hover")) return;
      if (Date.now() - lastManualPokeAt < 12000) return;
      if (!Array.isArray(LULU_PET_MOODS) || !LULU_PET_MOODS.length) return;
      state.moodIndex = (state.moodIndex + 1) % LULU_PET_MOODS.length;
      const m = LULU_PET_MOODS[state.moodIndex];
      const pImg = $("petLuluImg");
      const pBubble = $("petBubbleText");
      if (pImg) {
        pImg.style.transition = "opacity 0.26s ease";
        pImg.style.opacity = "0.3";
        setTimeout(() => {
          pImg.src = m.img;
          pImg.style.opacity = "1";
        }, 160);
      }
      if (pBubble) pBubble.textContent = m.text;
    }, 10000);
  }

  // 页面常驻时定期检查是否进入「久不互动想你了」状态
  const checkMissTransition = () => {
    const resolved = resolveLuluMoodState();
    if (resolved.isMissing && !state.luluIsMissing) {
      renderLuluMoodUI({ applyVisual: true });
    }
  };
  setInterval(checkMissTransition, 10 * 60 * 1000);
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) checkMissTransition();
  });
});
