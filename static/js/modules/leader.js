/* 学委、部长与秘密基地模块：作业收缴查漏 / 量化条照片墙 / 秘密基地与树洞日记 / 学期战报与一键备份 */
"use strict";

// ==================== 6. 噜噜秘密基地聊天室 ====================

function renderSecretProfile(p) {
  if (!p || typeof p !== "object") return;
  const levelBadgeEl = $("secretLevelBadge");
  const intimacyEl = $("secretIntimacyText");
  const barEl = $("secretLevelBar");
  if (levelBadgeEl) levelBadgeEl.textContent = p.level_name || "Lv.1 泡汤初遇";
  if (intimacyEl) intimacyEl.textContent = `亲密度 ${p.intimacy || 0} 分 · 已投喂 ${p.oranges || 0} 颗小橘子`;
  if (barEl && p.level_pct != null) {
    barEl.style.width = `${p.level_pct}%`;
  }
}

function renderSecretState(data, opts = {}) {
  const p = data.profile || {};
  renderSecretProfile(p);

  // 联动同步左侧小宠与秘密基地的情绪状态
  if (typeof syncLuluProfile === "function") {
    syncLuluProfile(p, {
      markInteracted: Boolean(opts.markInteracted),
      applyVisual: opts.applyVisual !== undefined ? Boolean(opts.applyVisual) : state.pokeCount === 0,
    });
  }

  const box = $("chatMessagesBox");
  const msgs = data.messages || [];
  box.innerHTML = msgs
    .map((m) => {
      const isUser = m.sender === "user";
      const avatarHtml = isUser
        ? ""
        : `<img class="chat-avatar" src="/static/img/lulu/lulu3d_03_laugh.jpg" alt="噜噜" />`;
      const tagHtml = !isUser && m.tag ? `<div><span class="chat-tag">${escapeHtml(m.tag)}</span></div>` : "";
      const stickerHtml = !isUser && m.sticker ? `<img class="chat-sticker" src="${escapeHtml(m.sticker)}" alt="噜噜表情" />` : "";
      const timeShort = (m.created_at || "").slice(11, 16);
      return `
        <div class="chat-msg ${isUser ? "user" : "lulu"}">
          ${avatarHtml}
          <div>
            <div class="chat-bubble">${tagHtml}${escapeHtml(m.content)}${stickerHtml}</div>
            <div class="chat-time">${escapeHtml(timeShort)}</div>
          </div>
        </div>`;
    })
    .join("");
  box.scrollTop = box.scrollHeight;
}

async function loadSecretBase() {
  try {
    const data = await apiJson("/api/lulu/chat");
    renderSecretState(data);
    loadMoodDiaries();
  } catch (err) {
    showToast(`秘密基地加载失败：${err.message}`);
  }
}

function switchSecretTab(tabName) {
  document.querySelectorAll("[data-secret-tab]").forEach((b) => {
    b.classList.toggle("active", b.dataset.secretTab === tabName);
  });
  document.querySelectorAll(".secret-tab-pane").forEach((p) => {
    p.classList.toggle("active", p.id === `secretTab-${tabName}`);
  });
  if (tabName === "diary") {
    if (!$("diaryDateInput").value) $("diaryDateInput").value = todayIso();
    loadMoodDiaries();
  }
}

async function loadMoodDiaries() {
  try {
    const data = await apiJson("/api/diaries");
    const items = data.items || [];
    $("diaryCountPill").textContent = `${items.length} 篇日记`;
    const box = $("diaryListBox");
    if (!items.length) {
      box.innerHTML = `<div class="empty-hint" style="padding:26px 0;">树洞还空空的～写下第一篇心情小日记，噜噜立刻给你回信 💌</div>`;
      return;
    }
    box.innerHTML = items
      .map(
        (d) => `
        <article class="diary-item">
          <div class="diary-item-head">
            <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
              <span class="pill pill-accent" style="font-size:11px;">${escapeHtml(d.mood)}</span>
              <strong>${escapeHtml(d.title || "无题小记")}</strong>
              <span class="muted-text" style="font-size:12px;">${escapeHtml(d.diary_date)}</span>
            </div>
            <button class="btn-mini" type="button" onclick="removeMoodDiary(${d.id})">删除</button>
          </div>
          <div class="diary-item-content">${escapeHtml(d.content)}</div>
          ${
            d.lulu_reply
              ? `<div class="diary-lulu-reply">
                   <img src="${escapeHtml(d.sticker || "/static/img/lulu/lulu3d_07_balloon.jpg")}" alt="噜噜回信" />
                   <div><strong>🦫 噜噜的树洞回信：</strong><br/>${escapeHtml(d.lulu_reply)}</div>
                 </div>`
              : ""
          }
        </article>`
      )
      .join("");
  } catch (err) {
    console.error(err);
  }
}

window.removeMoodDiary = async function (diaryId) {
  const ok = await showConfirmDialog("确定删除这条心情树洞日记吗？", {
    doubleConfirm: true,
    danger: true,
    okText: "删除日记",
  });
  if (!ok) return;
  await apiJson(`/api/diaries/${diaryId}`, { method: "DELETE" });
  showToast("已删除该篇日记");
  loadMoodDiaries();
};

// ==================== 5.6 学委 · 作业一键收缴与归档查漏 ====================

function formatBytes(sz) {
  const n = Number(sz) || 0;
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / 1024 / 1024).toFixed(2)} MB`;
}

function switchHwTab(tabName) {
  state.hwActiveTab = tabName;
  document.querySelectorAll("[data-hw-tab]").forEach((b) => {
    b.classList.toggle("active", b.dataset.hwTab === tabName);
  });
  document.querySelectorAll(".hw-tab-pane").forEach((p) => {
    p.classList.toggle("active", p.id === `hwTab-${tabName}`);
  });
  if (state.hwCurrentStatus) renderHomeworkTables();
}

function renderHwSavedNameBadge(savedName) {
  const txt = String(savedName || "");
  if (txt === "[线上已交]") {
    return `<span class="pill" style="background:rgba(14,165,233,0.14);color:#0369a1;border:1px solid rgba(14,165,233,0.34);font-weight:700;">🌐 ${escapeHtml(txt)}</span>`;
  }
  if (txt === "[纸质版已交]") {
    return `<span class="pill" style="background:rgba(245,158,11,0.15);color:#b45309;border:1px solid rgba(245,158,11,0.34);font-weight:700;">📄 ${escapeHtml(txt)}</span>`;
  }
  return `<code>${escapeHtml(txt)}</code>`;
}

function renderHomeworkTables() {
  const st = state.hwCurrentStatus;
  if (!st) return;

  const rawKw = ($("hwSearchInput")?.value || "").trim();
  const kw = rawKw.toLowerCase();
  const clearBtn = $("hwSearchClearBtn");
  if (clearBtn) clearBtn.style.display = rawKw ? "" : "none";

  const matchStudent = (s) => {
    if (!kw) return true;
    const hay = `${s.student_id || ""} ${s.name || ""} ${s.phone || ""}`.toLowerCase();
    return hay.includes(kw);
  };

  // 未交名单（学号升序）
  const allMissing = st.missing_students || [];
  const filteredMissing = allMissing.filter(matchStudent);
  const mBody = $("hwMissingBody");
  if (!allMissing.length) {
    mBody.innerHTML = `<tr><td colspan="6" class="empty-hint">🎉 全班同学都交齐啦，辛苦学委！</td></tr>`;
  } else if (!filteredMissing.length) {
    mBody.innerHTML = `<tr><td colspan="6" class="empty-hint">未交名单中未找到匹配「${escapeHtml(rawKw)}」的同学（可点上方提示切换查看「已交归档」）</td></tr>`;
  } else {
    mBody.innerHTML = filteredMissing
      .map(
        (s, idx) => `
          <tr>
            <td class="muted-text">${idx + 1}</td>
            <td><strong>${escapeHtml(s.student_id)}</strong></td>
            <td><strong>${escapeHtml(s.name)}</strong></td>
            <td><span class="gender-tag ${s.gender === "男" ? "gender-m" : "gender-f"}">${escapeHtml(s.gender || "-")}</span></td>
            <td>${escapeHtml(s.phone || "-")}</td>
            <td style="white-space:nowrap;">
              <button class="btn-mini" type="button" onclick="markHwOnlineSubmitted('${escapeHtml(s.student_id)}','${escapeHtml(s.name)}')">🌐 线上已交</button>
              <button class="btn-mini" type="button" onclick="markHwPaperSubmitted('${escapeHtml(s.student_id)}','${escapeHtml(s.name)}')">📄 纸质已交</button>
              <button class="btn-mini" type="button" onclick="copyText('${escapeHtml(s.phone || s.name)}','联系方式')">复制联系</button>
            </td>
          </tr>`
      )
      .join("");
  }

  // 已交名单
  const allSubRows = [];
  for (const stu of st.submitted_students || []) {
    for (const sub of stu.submissions || []) {
      allSubRows.push({ stu, sub });
    }
  }
  const filteredSubRows = allSubRows.filter(({ stu, sub }) => {
    if (!kw) return true;
    const hay = `${stu.student_id || ""} ${stu.name || ""} ${stu.phone || ""} ${sub.saved_filename || ""} ${sub.original_filename || ""}`.toLowerCase();
    return hay.includes(kw);
  });
  const sBody = $("hwSubmittedBody");
  if (!allSubRows.length) {
    sBody.innerHTML = `<tr><td colspan="7" class="empty-hint">还没有归档作业文件，直接拖入上方上传区即可自动匹配归档～</td></tr>`;
  } else if (!filteredSubRows.length) {
    sBody.innerHTML = `<tr><td colspan="7" class="empty-hint">已交归档中未找到匹配「${escapeHtml(rawKw)}」的记录</td></tr>`;
  } else {
    sBody.innerHTML = filteredSubRows
      .map(
        ({ stu, sub }) => `
          <tr>
            <td><strong>${escapeHtml(stu.student_id)}</strong></td>
            <td><strong>${escapeHtml(stu.name)}</strong></td>
            <td>${renderHwSavedNameBadge(sub.saved_filename)}</td>
            <td class="muted-text">${escapeHtml(sub.original_filename)}</td>
            <td class="muted-text">${formatBytes(sub.file_size)}</td>
            <td class="muted-text">${escapeHtml((sub.submitted_at || "").slice(5, 16))}</td>
            <td><button class="btn-mini" type="button" onclick="removeHwSubmission(${sub.id}, ${sub.saved_path ? "true" : "false"})">删除</button></td>
          </tr>`
      )
      .join("");
  }

  // 未识别文件
  const allUnmatched = st.unmatched_submissions || [];
  const filteredUnmatched = allUnmatched.filter((sub) => {
    if (!kw) return true;
    const hay = `${sub.original_filename || ""} ${sub.saved_filename || ""}`.toLowerCase();
    return hay.includes(kw);
  });
  const uBody = $("hwUnmatchedBody");
  if (!allUnmatched.length) {
    uBody.innerHTML = `<tr><td colspan="5" class="empty-hint">全部上传文件均已精准匹配到班级同学 ✨</td></tr>`;
  } else if (!filteredUnmatched.length) {
    uBody.innerHTML = `<tr><td colspan="5" class="empty-hint">未识别文件中未找到匹配「${escapeHtml(rawKw)}」的文件</td></tr>`;
  } else {
    uBody.innerHTML = filteredUnmatched
      .map(
        (sub) => `
          <tr>
            <td><strong>${escapeHtml(sub.original_filename)}</strong></td>
            <td><code>${escapeHtml(sub.saved_filename)}</code></td>
            <td class="muted-text">${formatBytes(sub.file_size)}</td>
            <td class="muted-text">${escapeHtml((sub.submitted_at || "").slice(5, 16))}</td>
            <td><button class="btn-mini" type="button" onclick="removeHwSubmission(${sub.id}, ${sub.saved_path ? "true" : "false"})">删除</button></td>
          </tr>`
      )
      .join("");
  }

  // 实时跨页签定位提示条
  const hintBox = $("hwSearchHint");
  if (hintBox) {
    if (!kw) {
      hintBox.style.display = "none";
      hintBox.innerHTML = "";
    } else {
      const curTab = state.hwActiveTab || "missing";
      const pills = [
        `<span class="pill pill-soft">定位：未交 ${filteredMissing.length} · 已交 ${filteredSubRows.length}${filteredUnmatched.length ? ` · 未识别 ${filteredUnmatched.length}` : ""}</span>`,
      ];
      if (curTab !== "missing" && filteredMissing.length > 0) {
        pills.push(`<button class="btn-mini" type="button" onclick="switchHwTab('missing')">👉 看未交 (${filteredMissing.length})</button>`);
      }
      if (curTab !== "submitted" && filteredSubRows.length > 0) {
        pills.push(`<button class="btn-mini" type="button" onclick="switchHwTab('submitted')">👉 看已交 (${filteredSubRows.length})</button>`);
      }
      if (curTab !== "unmatched" && filteredUnmatched.length > 0) {
        pills.push(`<button class="btn-mini" type="button" onclick="switchHwTab('unmatched')">👉 看未识别 (${filteredUnmatched.length})</button>`);
      }
      hintBox.innerHTML = pills.join("");
      hintBox.style.display = "flex";
    }
  }
}
window.switchHwTab = switchHwTab;

async function loadHomeworkPage(keepTaskId = null) {
  try {
    const data = await apiJson("/api/homework/tasks");
    state.hwTasks = data.tasks || [];
    const rootDir = data.root_dir || "D:\\学委作业";
    $("hwRootDirPill").textContent = `📂 ${rootDir}`;

    const sel = $("hwTaskSelect");
    if (!state.hwTasks.length) {
      sel.innerHTML = `<option value="">（暂无作业任务）</option>`;
      $("hwDeadlinePill").textContent = "截止：-";
      $("hwEmptyGuide").style.display = "block";
      $("hwActiveWorkspace").style.display = "none";
      $("hwDetailCard").style.display = "none";
      state.hwActiveTaskId = null;
      return;
    }

    $("hwEmptyGuide").style.display = "none";
    $("hwActiveWorkspace").style.display = "flex";
    $("hwDetailCard").style.display = "block";

    sel.innerHTML = state.hwTasks
      .map(
        (t) =>
          `<option value="${t.id}">${escapeHtml(t.title)}${t.course_name ? `（${escapeHtml(t.course_name)}）` : ""} · 已交 ${t.matched_count || 0} 人</option>`
      )
      .join("");

    const targetId =
      keepTaskId && state.hwTasks.some((t) => t.id === Number(keepTaskId))
        ? Number(keepTaskId)
        : state.hwActiveTaskId && state.hwTasks.some((t) => t.id === state.hwActiveTaskId)
        ? state.hwActiveTaskId
        : state.hwTasks[0].id;
    state.hwActiveTaskId = targetId;
    sel.value = String(targetId);
    await loadHomeworkTaskDetail(targetId);
  } catch (err) {
    showToast(`作业模块加载失败：${err.message}`);
  }
}

async function loadHomeworkTaskDetail(taskId) {
  if (!taskId) return;
  try {
    const data = await apiJson(`/api/homework/tasks/${taskId}`);
    const task = data.task;
    const st = data.status;
    state.hwCurrentStatus = st;

    $("hwDeadlinePill").textContent = `截止：${task.deadline || "未设置"}`;
    $("hwRenameToggle").checked = task.rename_rule !== "none";
    $("hwProgressTitle").textContent = `收缴进度：已交 ${st.submitted_count} / ${st.total_students} 人（未交 ${st.missing_count} 人）`;
    $("hwProgressPct").textContent = `${st.completion_rate}%`;
    $("hwProgressFill").style.width = `${Math.min(100, st.completion_rate)}%`;
    $("hwFolderMeta").textContent = `本地归档目录：${task.folder_path}`;

    $("hwMissingBadge").textContent = st.missing_count;
    $("hwSubmittedBadge").textContent = st.submitted_count;
    $("hwUnmatchedBadge").textContent = st.unmatched_count;
    $("hwReminderPreview").textContent = st.reminder_text || "";

    renderHomeworkTables();
  } catch (err) {
    showToast(err.message);
  }
}

async function handleHwUploadFiles(fileList) {
  if (!state.hwActiveTaskId) return showToast("请先新建或选择一个作业任务");
  const files = Array.from(fileList || []);
  if (!files.length) return;
  const fd = new FormData();
  files.forEach((f) => fd.append("files", f));
  fd.append("rename_rule", $("hwRenameToggle").checked ? "id_name" : "none");
  setLoading(true, `噜噜正在批量匹配学号姓名并归档 ${files.length} 份作业...`);
  try {
    const res = await apiJson(`/api/homework/tasks/${state.hwActiveTaskId}/upload`, {
      method: "POST",
      body: fd,
    });
    const replacedTip = res.replaced ? `，覆盖旧作业 ${res.replaced} 人` : "";
    showToast(`成功归档 ${res.uploaded} 份作业（精准匹配 ${res.matched} 人${replacedTip}，未识别 ${res.unmatched} 份）📝`);
    await loadHomeworkPage(state.hwActiveTaskId);
  } catch (err) {
    showToast(err.message);
  } finally {
    setLoading(false);
    $("hwFilesInput").value = "";
  }
}

window.markHwPaperSubmitted = async function (studentId, studentName) {
  if (!state.hwActiveTaskId) return;
  try {
    await apiJson(`/api/homework/tasks/${state.hwActiveTaskId}/paper`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ student_id: studentId, student_name: studentName }),
    });
    showToast(`已将「${studentName}」标为纸质版已交 📄`);
    await loadHomeworkPage(state.hwActiveTaskId);
  } catch (err) {
    showToast(err.message);
  }
};

window.markHwOnlineSubmitted = async function (studentId, studentName) {
  if (!state.hwActiveTaskId) return;
  try {
    await apiJson(`/api/homework/tasks/${state.hwActiveTaskId}/online`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ student_id: studentId, student_name: studentName }),
    });
    showToast(`已将「${studentName}」标为线上已交 🌐`);
    await loadHomeworkPage(state.hwActiveTaskId);
  } catch (err) {
    showToast(err.message);
  }
};

async function handleHwZipUpload(file) {
  if (!state.hwActiveTaskId || !file) return;
  const fd = new FormData();
  fd.append("file", file);
  fd.append("rename_rule", $("hwRenameToggle").checked ? "id_name" : "none");
  setLoading(true, `噜噜正在自动拆包「${file.name}」并匹配 25 软工二班 76 人...`);
  try {
    const res = await apiJson(`/api/homework/tasks/${state.hwActiveTaskId}/upload-zip`, {
      method: "POST",
      body: fd,
    });
    const replacedTip = res.replaced ? `，覆盖旧作业 ${res.replaced} 人` : "";
    showToast(`ZIP 拆包完成！共归档 ${res.uploaded} 份（匹配 ${res.matched} 人${replacedTip}，未识别 ${res.unmatched} 份）📦`);
    await loadHomeworkPage(state.hwActiveTaskId);
  } catch (err) {
    await showXiaoyuAlert(err.message, "⚠️ ZIP 拆包失败");
  } finally {
    setLoading(false);
    $("hwZipInput").value = "";
  }
}

window.removeHwSubmission = async function (subId, hasDiskFile = true) {
  const msg = hasDiskFile
    ? "确定删除这条作业提交记录吗？（将同时从硬盘归档文件夹中永久删除对应作业文件）"
    : "确定移除这条「线上/纸质已交」登记记录吗？（移除后该同学将回到未交名单）";
  const ok = await showConfirmDialog(msg, {
    doubleConfirm: Boolean(hasDiskFile),
    danger: true,
    okText: hasDiskFile ? "确认删除文件" : "确认移除",
  });
  if (!ok) return;
  const res = await apiJson(`/api/homework/submissions/${subId}`, { method: "DELETE" });
  showToast(res.file_deleted ? "已删除提交记录及硬盘对应作业文件 🗑️" : "已移除该条提交记录");
  loadHomeworkPage(state.hwActiveTaskId);
};

// ==================== 5.7 文体部部长 · 量化条照片墙 ====================

function updateQuantFolderPreview() {
  const d = $("qDateInput").value;
  const nm = $("qNameInput").value.trim();
  const root = ($("quantRootDirPill").textContent || "📂 D:\\量化").replace(/^📂\s*/, "");
  if (d && nm) {
    const parts = d.split("-");
    const m = parseInt(parts[1], 10);
    const day = parseInt(parts[2], 10);
    $("qFolderPreview").textContent = `自动生成目录预览：${root}\\${m}月${day}日${nm}`;
  } else {
    $("qFolderPreview").textContent = `自动生成目录预览：${root}\\<月>月<日>日<活动名>`;
  }
}

// 量化照片墙请求序号：递增序号保证只有最新一次请求能渲染，
// 防止「进入页面时的旧请求晚返回」把刚新增后的最新列表覆盖掉
let quantGallerySeq = 0;

async function loadQuantGallery() {
  const seq = ++quantGallerySeq;
  try {
    const kw = ($("quantSearchInput")?.value || "").trim();
    const params = new URLSearchParams();
    if (kw) params.set("keyword", kw);
    if (state.quantTag && state.quantTag !== "全部") params.set("tag", state.quantTag);

    const data = await apiJson(`/api/quant/records?${params.toString()}`);
    if (seq !== quantGallerySeq) return null; // 过期响应：已有更新的请求在跑，直接丢弃

    $("quantRootDirPill").textContent = `📂 ${data.root_dir || "D:\\量化"}`;
    const items = data.items || [];
    const totalPhotos = items.reduce((acc, r) => acc + (r.images?.length || 0), 0);
    $("quantCountBadge").textContent = `${items.length} 场活动 · ${totalPhotos} 张原图`;

    const grid = $("quantGalleryGrid");
    if (!items.length) {
      grid.innerHTML = `<section class="card" style="grid-column:1/-1;text-align:center;padding:38px 18px;">
        <div style="font-size:34px;margin-bottom:8px;">🏅</div>
        <div style="font-weight:800;font-size:15px;">还没有归档的量化条活动呢～</div>
        <div class="muted-text" style="margin-top:6px;">点击右上角「＋ 新增量化条活动」，上传照片后会自动建好「11月25日搬运仓库」这样的本地原图目录！</div>
      </section>`;
      return items;
    }

    // 按「YYYY年M月」时间轴分组渲染照片墙
    const groupedHtml = [];
    let lastMonthKey = "";
    for (const rec of items) {
      const mMatch = String(rec.activity_date || "").match(/^(\d{4})-(\d{2})/);
      const monthKey = mMatch ? `${mMatch[1]}年${parseInt(mMatch[2], 10)}月` : "其他日期";
      if (monthKey !== lastMonthKey) {
        lastMonthKey = monthKey;
        groupedHtml.push(`<div class="quant-month-head">📅 ${escapeHtml(monthKey)}</div>`);
      }
      const imgs = rec.images || [];
      const thumbs = imgs.length
        ? `<div class="quant-thumbs">
            ${imgs
              .map(
                (im) => `
                <div class="quant-thumb-wrap">
                  <img class="quant-thumb" src="/api/quant/image/${im.id}" alt="${escapeHtml(im.filename)}" onclick="openImageLightbox('/api/quant/image/${im.id}', '${escapeHtml(rec.folder_name)} · ${escapeHtml(im.filename)}')" />
                  <button class="quant-thumb-del" type="button" title="移除这张图片索引" onclick="event.stopPropagation();deleteSingleQuantImage(${im.id})">✕</button>
                </div>`
              )
              .join("")}
          </div>`
        : `<div class="muted-text" style="font-size:12.5px;padding:12px 0;">暂无照片，点下方「＋ 补传图片」添加原图</div>`;
      groupedHtml.push(`
        <article class="card quant-card" data-record-id="${rec.id}">
          <div class="quant-card-head">
            <div>
              <div class="quant-card-title">${escapeHtml(rec.folder_name)}</div>
              <div class="muted-text" style="font-size:12px;margin-top:2px;">📅 ${escapeHtml(rec.activity_date)} · 共 ${imgs.length} 张原图</div>
            </div>
            <span class="pill pill-accent" style="font-size:11px;">${escapeHtml(rec.tag || "其他活动")}</span>
          </div>
          ${rec.note ? `<div class="muted-text" style="font-size:12.5px;">📝 ${escapeHtml(rec.note)}</div>` : ""}
          ${thumbs}
          <div class="quant-card-foot">
            <div style="display:flex;gap:6px;">
              <button class="btn-mini" type="button" onclick="triggerQuantAppend(${rec.id})">＋ 补传图片</button>
              <button class="btn-mini" type="button" onclick="openLocalFolderApi('${escapeHtml(rec.folder_path.replace(/\\/g, "\\\\"))}')">📂 打开文件夹</button>
            </div>
            <button class="btn-mini" type="button" onclick="removeQuantRecord(${rec.id}, '${escapeHtml(rec.folder_name)}')">删除索引</button>
          </div>
        </article>`);
    }
    grid.innerHTML = groupedHtml.join("");
    return items;
  } catch (err) {
    if (seq !== quantGallerySeq) return null;
    showToast(`量化照片墙加载失败：${err.message}`);
    return null;
  }
}

/**
 * 新增记录后：把刚归档的卡片平滑滚入视野并高亮闪烁一下
 */
function focusQuantRecord(recordId) {
  const grid = $("quantGalleryGrid");
  if (!grid || recordId == null) return;
  const card = grid.querySelector(`[data-record-id="${recordId}"]`);
  if (!card) return;
  card.scrollIntoView({ behavior: "smooth", block: "center" });
  card.classList.add("just-added");
  setTimeout(() => card.classList.remove("just-added"), 2400);
}

window.openImageLightbox = function (src, title) {
  $("lightboxImg").src = src;
  $("lightboxTitle").textContent = title || "量化条高清预览";
  openModal("imageLightboxModal");
};

window.openLocalFolderApi = async function (folderPath) {
  try {
    const res = await apiJson("/api/open-folder", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ folder_path: folderPath }),
    });
    showToast(res.message || "已在资源管理器中打开文件夹 📂");
  } catch (err) {
    showToast(err.message);
  }
};

window.triggerQuantAppend = function (recordId) {
  const inp = document.createElement("input");
  inp.type = "file";
  inp.accept = "image/*";
  inp.multiple = true;
  inp.onchange = async () => {
    const files = Array.from(inp.files || []);
    if (!files.length) return;
    const fd = new FormData();
    files.forEach((f) => fd.append("images", f));
    setLoading(true, `正在补传 ${files.length} 张量化条原图...`);
    try {
      const res = await apiJson(`/api/quant/records/${recordId}/images`, { method: "POST", body: fd });
      showToast(`已补传 ${res.added} 张原图到活动文件夹 📸`);
      await loadQuantGallery();
    } catch (err) {
      showToast(err.message);
    } finally {
      setLoading(false);
    }
  };
  inp.click();
};

window.deleteSingleQuantImage = async function (imageId) {
  const ok = await showConfirmDialog("确定从照片墙移除这张图片的索引吗？（硬盘原图会保留不删除）", {
    doubleConfirm: false,
    danger: true,
    okText: "移除图片",
  });
  if (!ok) return;
  await apiJson(`/api/quant/image/${imageId}`, { method: "DELETE" });
  showToast("已移除该张图片索引");
  await loadQuantGallery();
};

async function runRandomRosterPicker() {
  const gender = $("rpGenderSelect").value;
  const count = parseInt($("rpCountSelect").value, 10) || 1;
  const params = new URLSearchParams();
  if (gender !== "全部") params.set("gender", gender);
  const data = await apiJson(`/api/students?${params.toString()}`);
  const pool = data.items || [];
  if (!pool.length) return showToast("当前筛选范围内没有同学");

  const stage = $("rpStageBox");
  const chips = $("rpResultChips");
  const btn = $("rpStartBtn");
  btn.disabled = true;
  chips.innerHTML = "";

  let ticks = 0;
  const timer = setInterval(() => {
    const sample = pool[Math.floor(Math.random() * pool.length)];
    stage.textContent = `${sample.name}（${sample.student_id}）`;
    ticks += 1;
    if (ticks >= 18) {
      clearInterval(timer);
      // Fisher-Yates 无放回抽样
      const shuffled = pool.slice();
      for (let i = shuffled.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
      }
      const winners = shuffled.slice(0, Math.min(count, shuffled.length));
      playGentleChime();
      stage.textContent = winners.length === 1 ? `🎉 ${winners[0].name}（${winners[0].student_id}）` : `🎉 已抽出 ${winners.length} 位幸运同学！`;
      chips.innerHTML = winners
        .map((w) => `<span class="rp-winner-chip">${escapeHtml(w.name)} · ${escapeHtml(w.student_id)}</span>`)
        .join("");
      btn.disabled = false;
    }
  }, 65);
}

window.removeQuantRecord = async function (recordId, name) {
  const ok = await showConfirmDialog(`确定从照片墙移除「${name}」的索引记录吗？（放心，硬盘上的原图文件夹会保留不会删除）`, {
    doubleConfirm: true,
    danger: true,
    okText: "删除索引",
  });
  if (!ok) return;
  await apiJson(`/api/quant/records/${recordId}`, { method: "DELETE" });
  showToast(`已移除「${name}」索引`);
  await loadQuantGallery();
};

// ==================== 7. 学期成长与工作战报 & 一键备份恢复 ====================

async function loadSemesterReport() {
  try {
    const data = await apiJson("/api/report/semester");
    const r = data.report;
    $("repOwnerBadge").textContent = `${state.settings.owner_name || "韩翔宇"} · ${state.settings.class_name || "25级软件工程二班"}`;
    $("repLevelBadge").textContent = `${r.lulu.level_name} (${r.lulu.intimacy}分)`;
    $("repHeadline").textContent = `这学期你已经攒下了超多闪闪发光的记录 ✨`;
    $("repHighlightsList").innerHTML = (r.highlights || []).map((h) => `<li>${escapeHtml(h)}</li>`).join("");
    $("repChartImg").src = r.report_chart;

    const cards = [
      { title: "累计消费账单", chip: `${r.expenses.count} 笔`, val: `¥${Number(r.expenses.total_amount).toFixed(2)}`, foot: `最常消费：${r.expenses.top_category || "暂无"}` },
      { title: "学习专注打卡", chip: `${r.study.count} 次`, val: `${Number(r.study.total_hours).toFixed(1)} 小时`, foot: `最常投入：${r.study.top_subject || "暂无"}` },
      { title: "阳光跑步里程", chip: `${r.running.goal_pct}% 目标`, val: `${Number(r.running.total_km).toFixed(2)} km`, foot: `平均配速 ${r.running.avg_pace || "-"} · ${r.running.count} 次` },
      { title: "学委作业收缴", chip: `${r.homework.task_count} 次任务`, val: `${r.homework.submission_count} 份`, foot: `平均完成率 ${r.homework.avg_completion_rate}% · 班级 ${r.roster.student_count} 人` },
      { title: "文体部量化归档", chip: `${r.quant.activity_count} 场活动`, val: `${r.quant.photo_count} 张原图`, foot: `已安全归档至本地量化目录` },
      { title: "树洞与噜噜羁绊", chip: `${r.lulu.oranges} 颗橘子`, val: `${r.diary.count} 篇日记`, foot: `${r.lulu.level_name} · 亲密度 ${r.lulu.intimacy} 分` },
    ];
    $("repKpiGrid").innerHTML = cards
      .map(
        (c) => `
        <article class="card kpi-card">
          <div class="kpi-top"><span class="kpi-title">${escapeHtml(c.title)}</span><span class="kpi-chip">${escapeHtml(c.chip)}</span></div>
          <div class="kpi-number">${escapeHtml(c.val)}</div>
          <div class="kpi-foot">${escapeHtml(c.foot)}</div>
        </article>`
      )
      .join("");
  } catch (err) {
    showToast(`战报加载失败：${err.message}`);
  }
}

async function sendSecretMessage(text) {
  const clean = text.trim();
  if (!clean) return;
  try {
    const data = await apiJson("/api/lulu/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message: clean }),
    });
    if (data.reply?.sticker) {
      $("secretLuluImg").src = data.reply.sticker;
    }
    renderSecretState(data, { markInteracted: true, applyVisual: true });
  } catch (err) {
    showToast(err.message);
  }
}

async function triggerSecretToy(actionName) {
  try {
    const data = await apiJson(`/api/lulu/action/${actionName}`, { method: "POST" });
    if (data.reply?.sticker) {
      $("secretLuluImg").src = data.reply.sticker;
    }
    renderSecretState(data, { markInteracted: true, applyVisual: true });
  } catch (err) {
    showToast(err.message);
  }
}


CapybaraRegistry.registerPage("secret", () => loadSecretBase());
CapybaraRegistry.registerPage("homework", () => loadHomeworkPage());
CapybaraRegistry.registerPage("quant", () => loadQuantGallery());
CapybaraRegistry.registerPage("report", () => loadSemesterReport());

CapybaraRegistry.registerInit(() => {
  // 噜噜秘密基地与树洞日记事件
  document.querySelectorAll("[data-secret-tab]").forEach((btn) => {
    btn.addEventListener("click", () => switchSecretTab(btn.dataset.secretTab));
  });
  $("diaryForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    try {
      const res = await apiJson("/api/diaries", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          diary_date: $("diaryDateInput").value || todayIso(),
          mood: $("diaryMoodInput").value,
          title: $("diaryTitleInput").value.trim(),
          content: $("diaryContentInput").value.trim(),
        }),
      });
      $("diaryTitleInput").value = "";
      $("diaryContentInput").value = "";
      showToast("日记已放进树洞，噜噜给你写了暖心回信哦 💌");
      loadMoodDiaries();
      if (res.profile) {
        renderSecretProfile(res.profile);
        if (typeof syncLuluProfile === "function") {
          syncLuluProfile(res.profile, { markInteracted: true, applyVisual: true });
        }
      }
    } catch (err) {
      showToast(err.message);
    }
  });

  // 学委作业收缴与归档查漏事件
  document.querySelectorAll("[data-hw-tab]").forEach((btn) => {
    btn.addEventListener("click", () => switchHwTab(btn.dataset.hwTab));
  });
  $("hwTaskSelect").addEventListener("change", (e) => {
    const tid = Number(e.target.value);
    if (tid) {
      state.hwActiveTaskId = tid;
      loadHomeworkTaskDetail(tid);
    }
  });
  $("openNewHwTaskBtn").addEventListener("click", () => {
    $("hwTitleInput").value = "";
    $("hwCourseInput").value = "";
    $("hwDeadlineInput").value = todayIso();
    $("hwRenameRuleInput").value = "id_name";
    openModal("newHwTaskModal");
  });
  $("newHwTaskForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    try {
      const res = await apiJson("/api/homework/tasks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: $("hwTitleInput").value.trim(),
          course_name: $("hwCourseInput").value.trim(),
          deadline: $("hwDeadlineInput").value,
          rename_rule: $("hwRenameRuleInput").value,
        }),
      });
      closeModal("newHwTaskModal");
      showToast("作业任务创建成功，本地归档文件夹已建好 📝");
      await loadHomeworkPage(res.id);
    } catch (err) {
      showToast(err.message);
    }
  });
  const hwDrop = $("hwDropZone");
  const hwInput = $("hwFilesInput");
  hwDrop.addEventListener("click", () => hwInput.click());
  hwInput.addEventListener("change", (e) => handleHwUploadFiles(e.target.files));
  hwDrop.addEventListener("dragover", (e) => {
    e.preventDefault();
    hwDrop.classList.add("dragover");
  });
  hwDrop.addEventListener("dragleave", () => hwDrop.classList.remove("dragover"));
  hwDrop.addEventListener("drop", (e) => {
    e.preventDefault();
    hwDrop.classList.remove("dragover");
    handleHwUploadFiles(e.dataTransfer.files);
  });
  $("hwUploadZipBtn").addEventListener("click", () => $("hwZipInput").click());
  $("hwZipInput").addEventListener("change", (e) => handleHwZipUpload(e.target.files?.[0]));
  $("hwCopyReminderBtn").addEventListener("click", () => {
    const txt = state.hwCurrentStatus?.reminder_text;
    if (!txt) return showToast("暂无可复制的催交通知");
    copyText(txt, "班群催交通知");
  });
  $("hwSearchInput")?.addEventListener("input", renderHomeworkTables);
  $("hwSearchClearBtn")?.addEventListener("click", () => {
    const inp = $("hwSearchInput");
    if (inp) {
      inp.value = "";
      inp.focus();
    }
    renderHomeworkTables();
  });
  $("hwOpenFolderBtn").addEventListener("click", () => {
    const t = state.hwTasks.find((x) => x.id === state.hwActiveTaskId);
    if (!t) return showToast("请先选择一个作业任务");
    openLocalFolderApi(t.folder_path);
  });
  $("hwCopyPathBtn").addEventListener("click", () => {
    const t = state.hwTasks.find((x) => x.id === state.hwActiveTaskId);
    if (!t) return showToast("请先选择一个作业任务");
    copyText(t.folder_path, "归档目录路径");
  });
  $("hwDownloadZipBtn").addEventListener("click", () => {
    if (!state.hwActiveTaskId) return showToast("请先选择一个作业任务");
    window.location.href = `/api/homework/tasks/${state.hwActiveTaskId}/zip`;
  });
  $("hwDeleteTaskBtn").addEventListener("click", async () => {
    const t = state.hwTasks.find((x) => x.id === state.hwActiveTaskId);
    if (!t) return;
    const ok = await showConfirmDialog(`确定删除作业任务「${t.title}」的索引记录吗？（不会删除硬盘里已归档的作业文件）`, {
      doubleConfirm: true,
      danger: true,
      okText: "删除任务索引",
    });
    if (!ok) return;
    await apiJson(`/api/homework/tasks/${t.id}`, { method: "DELETE" });
    showToast(`已删除任务「${t.title}」`);
    state.hwActiveTaskId = null;
    loadHomeworkPage();
  });
  $("hwChangeRootBtn").addEventListener("click", async () => {
    const cur = ($("hwRootDirPill").textContent || "").replace(/^📂\s*/, "");
    const nextDir = await showPromptDialog("请输入作业归档根目录路径（如 D:\\学委作业）", cur, "text");
    if (!nextDir || !nextDir.trim()) return;
    await apiJson("/api/settings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ homework_root_dir: nextDir.trim() }),
    });
    showToast("已更新作业归档根目录 📂");
    loadHomeworkPage(state.hwActiveTaskId);
  });

  // 文体部部长量化条照片墙事件
  $("quantSearchInput").addEventListener("input", loadQuantGallery);
  document.querySelectorAll("[data-qtag]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      state.quantTag = btn.dataset.qtag;
      document.querySelectorAll("[data-qtag]").forEach((b) => {
        b.classList.toggle("active", b.dataset.qtag === state.quantTag);
      });
      await loadQuantGallery();
    });
  });
  $("quantChangeRootBtn").addEventListener("click", async () => {
    const cur = ($("quantRootDirPill").textContent || "").replace(/^📂\s*/, "");
    const nextDir = await showPromptDialog("请输入量化条原图存放根目录（如 D:\\量化）", cur, "text");
    if (!nextDir || !nextDir.trim()) return;
    await apiJson("/api/settings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ quant_root_dir: nextDir.trim() }),
    });
    showToast("已更新量化存放根目录 📂");
    await loadQuantGallery();
  });
  $("openNewQuantBtn").addEventListener("click", () => {
    $("qDateInput").value = todayIso();
    $("qNameInput").value = "";
    $("qTagInput").value = "志愿搬运";
    $("qNoteInput").value = "";
    state.quantPendingFiles = [];
    $("qImgsInput").value = "";
    $("qImgsLabel").textContent = "尚未选择图片";
    updateQuantFolderPreview();
    openModal("quantRecordModal");
  });
  $("qDateInput").addEventListener("input", updateQuantFolderPreview);
  $("qNameInput").addEventListener("input", updateQuantFolderPreview);
  const qDrop = $("qImgDropZone");
  const qInp = $("qImgsInput");
  const addQuantFiles = (fileList) => {
    const arr = Array.from(fileList || []).filter((f) => f.type.startsWith("image/") || /\.(png|jpe?g|webp|gif|bmp)$/i.test(f.name));
    if (!arr.length) return;
    state.quantPendingFiles = state.quantPendingFiles.concat(arr);
    $("qImgsLabel").textContent = `✅ 已选 ${state.quantPendingFiles.length} 张图片：${state.quantPendingFiles.map((x) => x.name).slice(0, 3).join("、")}${state.quantPendingFiles.length > 3 ? " 等" : ""}`;
  };
  qDrop.addEventListener("click", () => qInp.click());
  qInp.addEventListener("change", (e) => addQuantFiles(e.target.files));
  qDrop.addEventListener("dragover", (e) => {
    e.preventDefault();
    qDrop.classList.add("dragover");
  });
  qDrop.addEventListener("dragleave", () => qDrop.classList.remove("dragover"));
  qDrop.addEventListener("drop", (e) => {
    e.preventDefault();
    qDrop.classList.remove("dragover");
    addQuantFiles(e.dataTransfer.files);
  });
  document.addEventListener("paste", (e) => {
    if (!$("quantRecordModal").classList.contains("open")) return;
    const files = Array.from(e.clipboardData?.items || [])
      .filter((it) => it.type.startsWith("image/"))
      .map((it) => it.getAsFile())
      .filter(Boolean);
    if (files.length) {
      e.preventDefault();
      addQuantFiles(files);
      showToast(`已粘贴 ${files.length} 张剪贴板图片 📸`);
    }
  });
  $("quantRecordForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const fd = new FormData();
    fd.append("activity_date", $("qDateInput").value);
    fd.append("activity_name", $("qNameInput").value.trim());
    fd.append("tag", $("qTagInput").value);
    fd.append("note", $("qNoteInput").value.trim());
    state.quantPendingFiles.forEach((f) => fd.append("images", f));
    setLoading(true, "正在创建本地目录并归档量化条原图...");
    try {
      const res = await apiJson("/api/quant/records", { method: "POST", body: fd });
      closeModal("quantRecordModal");
      // 归档成功后清空待传图片，避免下次打开弹窗时重复上传旧图
      state.quantPendingFiles = [];
      $("qImgsInput").value = "";
      $("qImgsLabel").textContent = "尚未选择图片";

      // 归档成功后立刻清空搜索框与标签筛选，并把标签高亮同步回「全部」，
      // 保证刚新增的记录必定出现在照片墙里（不再需要刷新网页）
      const searchInput = $("quantSearchInput");
      if (searchInput) searchInput.value = "";
      state.quantTag = "";
      document.querySelectorAll("[data-qtag]").forEach((b) => {
        b.classList.toggle("active", b.dataset.qtag === "全部");
      });

      showToast(`已归档「${res.folder_name}」（${res.saved_images} 张原图）🏅`);
      // await 到照片墙真正渲染完成后再收起 loading，并把新记录平滑滚入视野
      await loadQuantGallery();
      focusQuantRecord(res.id);
    } catch (err) {
      showToast(err.message);
    } finally {
      setLoading(false);
    }
  });

  // 学期战报 & 一键备份恢复事件
  $("refreshReportBtn").addEventListener("click", loadSemesterReport);
  $("openBackupModalBtn").addEventListener("click", () => openModal("backupModal"));
  $("reportOpenBackupBtn").addEventListener("click", () => openModal("backupModal"));
  $("exportBackupBtn").addEventListener("click", () => {
    window.location.href = "/api/backup/export";
    showToast("正在下载完整数据备份快照 (.zip) 💾");
  });
  $("restoreBackupBtn").addEventListener("click", () => $("restoreBackupInput").click());
  $("restoreBackupInput").addEventListener("change", async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = "";
    const ok = await showConfirmDialog(
      `确定从备份文件「${file.name}」恢复全部本地数据吗？系统会先校验文件完整性并自动保存一份恢复前安全副本。`,
      { doubleConfirm: true, danger: true, okText: "确认恢复数据" }
    );
    if (!ok) return;
    const fd = new FormData();
    fd.append("file", file);
    setLoading(true, "正在校验并安全恢复备份数据...");
    try {
      await apiJson("/api/backup/restore", { method: "POST", body: fd });
      closeModal("backupModal");
      showToast("数据恢复成功！正在刷新界面 🎉");
      loadOverview();
      if (state.currentPage === "report") loadSemesterReport();
    } catch (err) {
      await showXiaoyuAlert(err.message, "⚠️ 备份恢复被拦截");
    } finally {
      setLoading(false);
    }
  });

  // 噜噜秘密基地事件
  $("chatForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const text = $("chatInput").value;
    $("chatInput").value = "";
    await sendSecretMessage(text);
  });
  document.querySelectorAll("[data-quick-msg]").forEach((btn) => {
    btn.addEventListener("click", () => sendSecretMessage(btn.dataset.quickMsg));
  });
  $("toyFortuneBtn").addEventListener("click", () => triggerSecretToy("fortune"));
  $("toyPraiseBtn").addEventListener("click", () => triggerSecretToy("praise"));
  $("toyFeedBtn").addEventListener("click", () => triggerSecretToy("feed"));
  $("clearChatBtn").addEventListener("click", async () => {
    const ok = await showConfirmDialog("确定清空秘密基地的全部历史聊天记录吗？", {
      doubleConfirm: true,
      danger: true,
      okText: "清空聊天记录",
    });
    if (!ok) return;
    await apiJson("/api/lulu/chat", { method: "DELETE" });
    showToast("聊天记录已清空，重新开始唠嗑吧 ♨️");
    loadSecretBase();
  });


});
