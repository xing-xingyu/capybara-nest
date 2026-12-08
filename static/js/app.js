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

  // 真实 3D 噜噜小宠互动戳一戳
  $("luluPetCard").addEventListener("click", () => {
    state.pokeCount += 1;
    state.moodIndex = (state.moodIndex + 1) % LULU_PET_MOODS.length;
    const mood = LULU_PET_MOODS[state.moodIndex];
    $("petLuluImg").src = mood.img;
    $("petBubbleText").textContent = mood.text;
    $("petPokeCount").textContent = `已贴贴 ${state.pokeCount} 次 🍊`;
  });

  // 隐私演示模式一键切换
  $("toggleDataModeBtn").addEventListener("click", async () => {
    const isDemo = state.settings.data_mode === "demo";
    const tip = isDemo
      ? `确定恢复为 ${state.settings.class_name || "班级"} 预置点名册吗？`
      : "切换到「交作业脱敏演示模式」后，点名册姓名与手机号将替换为匿名演示数据（可随时一键恢复预置名单）。";
    const ok = await showConfirmDialog(tip, {
      doubleConfirm: false,
      danger: false,
      tag: "🔒 隐私模式切换",
      okText: isDemo ? "恢复真实名单" : "切换脱敏模式",
    });
    if (!ok) return;
    const endpoint = isDemo ? "/api/mode/real" : "/api/mode/demo";
    await apiJson(endpoint, { method: "POST" });
    showToast(isDemo ? `已恢复 ${state.settings.class_name || "班级"} 预置点名册 🔒` : "已切换为交作业脱敏演示模式 🎭");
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
  switchPage("overview");
});
