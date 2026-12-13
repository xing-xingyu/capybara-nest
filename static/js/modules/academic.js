/* 学业与点名模块：25软工二班点名册 / 随机点名抽取器 / 洛师三步综测智算中心 / 个人 GPA 模拟器 */
"use strict";

// ==================== 5. 学委 · 25级软件工程二班点名册 ====================

async function loadRoster() {
  try {
    const kw = $("rosterSearchInput").value.trim();
    const params = new URLSearchParams();
    if (kw) params.set("keyword", kw);
    if (state.rosterGender !== "全部") params.set("gender", state.rosterGender);

    const data = await apiJson(`/api/students?${params.toString()}`);
    $("cntAll").textContent = data.counts.total;
    $("cntMale").textContent = data.counts.male;
    $("cntFemale").textContent = data.counts.female;

    const tbody = $("rosterTableBody");
    const rows = data.items || [];
    if (!rows.length) {
      tbody.innerHTML = `<tr><td colspan="6" class="empty-hint">未找到匹配的同学信息</td></tr>`;
      return;
    }

    // 后端已严格按学号从小到大排序（251164077 -> 251164152），且不含宿舍号
    tbody.innerHTML = rows
      .map(
        (s, idx) => `
        <tr>
          <td class="muted-text">${idx + 1}</td>
          <td><strong>${escapeHtml(s.student_id)}</strong></td>
          <td><strong>${escapeHtml(s.name)}</strong></td>
          <td><span class="gender-tag ${s.gender === "男" ? "gender-m" : "gender-f"}">${escapeHtml(s.gender)}</span></td>
          <td>${escapeHtml(s.phone || "-")}</td>
          <td>
            <button class="btn-mini" type="button" onclick="copyText('${escapeHtml(s.student_id)}','学号')">复制学号</button>
            <button class="btn-mini" type="button" onclick="copyText('${escapeHtml(s.phone)}','手机号')">复制手机</button>
            <button class="btn-mini" type="button" onclick="removeStudent(${s.id},'${escapeHtml(s.name)}')">删除</button>
          </td>
        </tr>`
      )
      .join("");
  } catch (err) {
    showToast(`点名册加载失败：${err.message}`);
  }
}

window.removeStudent = async function (id, name) {
  const ok = await showConfirmDialog(`确定从点名册中移除同学「${name}」吗？`, {
    doubleConfirm: true,
    danger: true,
    okText: "确认移除",
  });
  if (!ok) return;
  await apiJson(`/api/students/${id}`, { method: "DELETE" });
  showToast(`已移除 ${name}`);
  loadRoster();
};

// ==================== 5.5 洛师学分绩点与综测智算中心（极简三步向导） ====================

function initGpaPage() {
  renderSimTable();
  runPersonalGpaSim();
}

function switchGpaTab(tabName) {
  state.gpaActiveTab = tabName;
  document.querySelectorAll("[data-gpa-tab]").forEach((b) => {
    b.classList.toggle("active", b.dataset.gpaTab === tabName);
  });
  document.querySelectorAll("#page-gpa .checkin-panel").forEach((p) => {
    p.classList.toggle("active", p.id === `gpaTab-${tabName}`);
  });
}

function setSingleStep(step) {
  state.singleStep = step;
  document.querySelectorAll("#singleStepsBar .w-step").forEach((el) => {
    const s = Number(el.dataset.sStep);
    el.classList.toggle("active", s === step);
    el.classList.toggle("done", s < step);
  });
  [1, 2, 3].forEach((n) => {
    const pane = $(`singlePane-${n}`);
    if (pane) pane.classList.toggle("active", n === step);
  });
}

function setAnnualStep(step) {
  state.annualStep = step;
  document.querySelectorAll("#annualStepsBar .w-step").forEach((el) => {
    const s = Number(el.dataset.aStep);
    el.classList.toggle("active", s === step);
    el.classList.toggle("done", s < step);
  });
  [1, 2, 3].forEach((n) => {
    const pane = $(`annualPane-${n}`);
    if (pane) pane.classList.toggle("active", n === step);
  });
}

function showXiaoyuAlert(message, tag = "⚠️ 校验提醒") {
  return showConfirmDialog(message, {
    tag,
    danger: true,
    doubleConfirm: false,
    okText: "我知道了",
  });
}

function updateSingleCourseSummary() {
  const checked = state.singleCourses.filter((c) => c.enabled);
  const sumCred = checked.reduce((acc, c) => acc + (parseFloat(c.credit) || 0), 0);
  const quantChecked = state.singleHasQuant && $("singleUseQuantChk")?.checked;
  const extra = quantChecked ? `（含量化 +3.0 = ${(sumCred + 3).toFixed(1)}）` : "";
  $("singleSelectedSummary").textContent = `已选 ${checked.length} 门 · 共 ${sumCred.toFixed(1)} 学分${extra}`;
}

function renderSingleCourseGrid() {
  const box = $("singleCourseGrid");
  box.innerHTML = state.singleCourses
    .map(
      (c, idx) => `
      <div class="gpa-course-chip ${c.enabled ? "enabled" : "disabled"}" data-s-cidx="${idx}">
        <label class="gpa-chip-top">
          <span style="display:flex;align-items:center;gap:6px;">
            <input type="checkbox" class="gpa-c-chk" ${c.enabled ? "checked" : ""} />
            <span>${escapeHtml(c.name)}</span>
          </span>
          <span class="pill ${c.course_type === "任选" ? "pill-soft" : "pill-accent"}" style="font-size:10.5px;">${escapeHtml(c.course_type || "必修")}</span>
        </label>
        <div class="gpa-chip-meta">
          <span>学分 <input type="number" step="0.5" min="0" max="12" class="gpa-c-cred" value="${c.credit}" /></span>
          ${c.code ? `<span class="muted-text" style="font-size:11px;">#${escapeHtml(c.code)}</span>` : ""}
        </div>
      </div>`
    )
    .join("");

  box.querySelectorAll(".gpa-course-chip").forEach((el) => {
    const idx = Number(el.dataset.sCidx);
    el.querySelector(".gpa-c-chk").addEventListener("change", (e) => {
      state.singleCourses[idx].enabled = e.target.checked;
      el.classList.toggle("enabled", e.target.checked);
      el.classList.toggle("disabled", !e.target.checked);
      updateSingleCourseSummary();
    });
    el.querySelector(".gpa-c-cred").addEventListener("input", (e) => {
      const v = parseFloat(e.target.value);
      if (!isNaN(v) && v >= 0) {
        state.singleCourses[idx].credit = v;
        updateSingleCourseSummary();
      }
    });
  });
  updateSingleCourseSummary();
}

async function handleSingleParseNext() {
  if (!state.singleGradeFile) {
    showToast("请先选择或拖入教务成绩表哦～");
    return;
  }
  const fd = new FormData();
  fd.append("grade_file", state.singleGradeFile);
  if (state.singleQuantFile) {
    fd.append("quant_file", state.singleQuantFile);
  }
  setLoading(true, "噜噜正在识别教务成绩表头与课程学分...");
  try {
    const res = await apiJson("/api/gpa/parse-single", { method: "POST", body: fd });
    state.singleCourses = res.courses || [];
    state.singleStudents = res.students || [];
    state.singleHasQuant = Boolean(res.has_quant);
    state.singleQuantMonths = res.quant_months || [];

    $("singleFormatBadge").textContent = `${res.format_detected} · ${state.singleStudents.length} 人`;
    const qWrap = $("singleUseQuantWrap");
    if (state.singleHasQuant) {
      qWrap.style.display = "inline-flex";
      $("singleUseQuantChk").checked = true;
    } else {
      qWrap.style.display = "none";
      $("singleUseQuantChk").checked = false;
    }
    renderSingleCourseGrid();
    const savedNames = JSON.parse(localStorage.getItem("capybara_last_gpa_courses") || "[]");
    const applyBtn = $("singleApplySavedBtn");
    if (applyBtn) {
      const hitCount = state.singleCourses.filter((c) => savedNames.includes(c.name)).length;
      applyBtn.style.display = hitCount > 0 ? "inline-flex" : "none";
    }
    setSingleStep(2);
    showToast(`识别成功！共 ${state.singleCourses.length} 门课程，请核对勾选培养方案课程 🎓`);
  } catch (err) {
    await showXiaoyuAlert(err.message, "小宇提示 · 表格识别失败");
  } finally {
    setLoading(false);
  }
}

async function handleSingleCalculate() {
  const checkedCnt = state.singleCourses.filter((c) => c.enabled).length;
  if (!checkedCnt) {
    showToast("请至少勾选 1 门培养方案中的课程！");
    return;
  }
  const useQuant = state.singleHasQuant && $("singleUseQuantChk").checked;
  setLoading(true, "噜噜正在按洛师官方公式精准计算单学期绩点与排名...");
  try {
    const res = await apiJson("/api/gpa/calculate-single", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        courses: state.singleCourses,
        students: state.singleStudents,
        has_quant: useQuant,
        quant_months: state.singleQuantMonths,
      }),
    });
    state.singleLastResult = res.result;
    // 自动记住本次勾选的培养方案课程名，方便下次一键复用
    const checkedNames = state.singleCourses.filter((c) => c.enabled).map((c) => c.name);
    localStorage.setItem("capybara_last_gpa_courses", JSON.stringify(checkedNames));
    renderSingleResult(res.result);
    setSingleStep(3);
    showToast("单学期综测计算完成！可一键导出美化 Excel 或 Word 备查表 ✨");
  } catch (err) {
    await showXiaoyuAlert(err.message, "小宇提示 · 计算失败");
  } finally {
    setLoading(false);
  }
}

function renderSingleResult(r) {
  if (!r) return;
  $("sKpiCourseChip").textContent = `${r.selected_courses.length} 门 · ${r.total_credits} 学分`;
  $("sKpiStuCnt").textContent = `${r.total_students} 人`;
  $("sKpiFailFoot").textContent =
    r.failed_student_count > 0
      ? `全科及格 ${r.pass_all_count} 人 · 挂科 ${r.failed_student_count} 人 (${r.failed_total_items} 科次)`
      : `全班 ${r.pass_all_count} 人全科及格 🎉`;
  $("sKpiAvg").textContent = Number(r.class_avg_gpa).toFixed(3);
  $("sKpiRange").textContent = `最高 ${Number(r.max_gpa).toFixed(3)} · 最低 ${Number(r.min_gpa).toFixed(3)}`;

  const top1 = r.ranked_rows?.[0];
  $("sKpiTop1").textContent = top1 ? `${top1.name}（${top1.student_id}）` : "-";
  $("sKpiTop1Sub").textContent = top1
    ? `综测 ${Number(top1.comp_gpa).toFixed(3)} · 学习 ${Number(top1.study_gpa).toFixed(3)}`
    : "-";

  $("singleResultTip").textContent = r.use_quant
    ? `参评 ${r.selected_courses.length} 门共 ${r.total_credits} 学分 + 量化 3.0 学分 = ${r.total_credits_with_quant} 总学分`
    : `参评 ${r.selected_courses.length} 门共 ${r.total_credits} 学分（本次未纳入量化）`;

  $("singleDistChart").src = r.gpa_dist_chart;
  $("singleAvgChart").src = r.course_avg_chart;
  renderSingleRankTable();
}

function renderSingleRankTable() {
  const r = state.singleLastResult;
  if (!r) return;
  const kw = ($("singleSearchInput")?.value || "").trim();
  const rows = (r.ranked_rows || []).filter(
    (s) => !kw || String(s.name).includes(kw) || String(s.student_id).includes(kw)
  );
  const tbody = $("singleRankBody");
  if (!rows.length) {
    tbody.innerHTML = `<tr><td colspan="10" class="empty-hint">未找到匹配的同学</td></tr>`;
    return;
  }
  tbody.innerHTML = rows
    .map((s) => {
      const failBadge =
        s.failed_count > 0
          ? `<span class="skip-badge" title="${escapeHtml(s.failed_courses.map((f) => `${f.course_name}(${f.score})`).join("、"))}">⚠️ 挂 ${s.failed_count} 科</span>`
          : `<span class="ok-badge">全科及格</span>`;
      const qVal = r.use_quant && s.quant_score !== null ? Number(s.quant_score).toFixed(2).replace(/\.?0+$/, "") : "-";
      const qRank = r.use_quant && s.quant_rank ? `#${s.quant_rank} (${s.quant_pct}%)` : "-";
      return `
        <tr>
          <td><strong>#${s.comp_rank}</strong></td>
          <td>${escapeHtml(s.student_id)}</td>
          <td><strong>${escapeHtml(s.name)}</strong></td>
          <td>${Number(s.study_gpa).toFixed(3)}</td>
          <td class="muted-text">#${s.study_rank} (${Number(s.study_pct).toFixed(2)}%)</td>
          <td>${qVal}</td>
          <td class="muted-text">${qRank}</td>
          <td><strong style="color:var(--accent-deep);">${Number(s.comp_gpa).toFixed(3)}</strong></td>
          <td><span class="pill pill-accent">${Number(s.comp_pct).toFixed(2)}%</span></td>
          <td>${failBadge}</td>
        </tr>`;
    })
    .join("");
}

async function exportSingleXlsx() {
  if (!state.singleLastResult) return showToast("请先完成单学期计算");
  const className = state.settings.class_name || "25级软件工程二班";
  const semLabel = "单学期综测";
  const useQuant = state.singleHasQuant && $("singleUseQuantChk").checked;
  setLoading(true, "正在生成洛师标准多 Sheet 公式美化 Excel...");
  try {
    const res = await fetch("/api/gpa/export-single-xlsx", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        courses: state.singleCourses,
        students: state.singleStudents,
        has_quant: useQuant,
        quant_months: state.singleQuantMonths,
        class_name: className,
        semester_label: semLabel,
      }),
    });
    if (!res.ok) {
      const errJson = await res.json().catch(() => ({}));
      throw new Error(errJson.error || "导出失败");
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${className}_${semLabel}_美化综测表.xlsx`;
    a.click();
    URL.revokeObjectURL(url);
    showToast("已导出单学期美化 Excel（可直接上传至「🏆 学年综测」合并汇总）📊");
  } catch (err) {
    showToast(err.message);
  } finally {
    setLoading(false);
  }
}

// ---- 学年综测（严格校验 Step 1 导出表 + Step 2 挂科补考勾 1 绩点 + Step 3 结果导出） ----

async function handleAnnualParseNext() {
  if (!state.annualFile1Obj || !state.annualFile2Obj) {
    showToast("请先分别选择第一学期与第二学期两份由本系统导出的美化综测表 (.xlsx)");
    return;
  }
  const fd = new FormData();
  fd.append("file1", state.annualFile1Obj);
  fd.append("file2", state.annualFile2Obj);
  setLoading(true, "噜噜正在严格校验两份美化表格并自动筛查两学期挂科记录...");
  try {
    const res = await apiJson("/api/gpa/parse-annual", { method: "POST", body: fd });
    state.annualS1Data = res.s1;
    state.annualS2Data = res.s2;
    state.annualFailedItems = res.failed_items || [];
    state.annualMakeupPassed = new Set();

    $("annualMatchSummary").textContent = `已校验通过 · 匹配 ${res.common_student_count} 名同学（上学期 ${res.s1.subjects.length} 门 + 下学期 ${res.s2.subjects.length} 门）`;
    renderAnnualFailTable();
    setAnnualStep(2);
    showToast(`校验通过！共筛出 ${state.annualFailedItems.length} 科次挂科记录，请勾选补考已通过项目 🏆`);
  } catch (err) {
    await showXiaoyuAlert(err.message, "小宇提示 · 表格来源校验未通过");
  } finally {
    setLoading(false);
  }
}

function renderAnnualFailTable() {
  const list = state.annualFailedItems || [];
  const passedCnt = state.annualMakeupPassed.size;
  $("annualFailBadge").textContent = `${list.length} 科次挂科 · 已勾补考过 ${passedCnt} 科`;

  if (!list.length) {
    $("annualZeroFailBanner").style.display = "block";
    $("annualFailTableWrap").style.display = "none";
    return;
  }
  $("annualZeroFailBanner").style.display = "none";
  $("annualFailTableWrap").style.display = "block";
  $("annualFailBody").innerHTML = list
    .map((item) => {
      const checked = state.annualMakeupPassed.has(item.key);
      return `
        <tr>
          <td><span class="pill ${item.sem_code === "s1" ? "pill-soft" : "pill-accent"}" style="font-size:11px;">${escapeHtml(item.sem_label)}</span></td>
          <td>${escapeHtml(item.student_id)}</td>
          <td><strong>${escapeHtml(item.student_name)}</strong></td>
          <td>${escapeHtml(item.course)}</td>
          <td>${item.credit}</td>
          <td class="text-danger"><strong>${item.score}</strong></td>
          <td>
            <button class="btn-mini ${checked ? "active" : ""}" type="button" onclick="toggleAnnualMakeup('${escapeHtml(item.key)}')">
              ${checked ? "✅ 补考通过（该科绩点 = 1）" : "❌ 未通过（该科绩点 = 0）"}
            </button>
          </td>
        </tr>`;
    })
    .join("");
}

window.toggleAnnualMakeup = function (key) {
  if (state.annualMakeupPassed.has(key)) {
    state.annualMakeupPassed.delete(key);
  } else {
    state.annualMakeupPassed.add(key);
  }
  renderAnnualFailTable();
};

async function handleAnnualCalculate() {
  if (!state.annualS1Data || !state.annualS2Data) {
    showToast("请先完成第 ① 步上传与校验");
    return;
  }
  setLoading(true, "噜噜正在合并两学期学分绩点与量化分，计算学年总排名...");
  try {
    const res = await apiJson("/api/gpa/calculate-annual", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        s1: state.annualS1Data,
        s2: state.annualS2Data,
        makeup_passed: Array.from(state.annualMakeupPassed),
      }),
    });
    state.annualLastResult = res.result;
    renderAnnualResult(res.result);
    setAnnualStep(3);
    showToast("学年综测计算完成！可导出补考标黄 Excel 或学年 Word 备查表 🏆");
  } catch (err) {
    await showXiaoyuAlert(err.message, "小宇提示 · 学年计算失败");
  } finally {
    setLoading(false);
  }
}

function renderAnnualResult(r) {
  if (!r) return;
  $("aKpiCreditChip").textContent = `${r.yearly_total_credits} / ${r.yearly_total_credits_with_quant} 学分`;
  $("aKpiStuCnt").textContent = `${r.total_students} 人`;
  $("aKpiMakeupFoot").textContent = `补考通过 ${r.makeup_passed_count} 科次（记 1 绩点）· 仍未过 ${r.failed_student_count} 人`;
  $("aKpiAvg").textContent = Number(r.class_avg_gpa).toFixed(3);
  $("aKpiRange").textContent = `最高 ${Number(r.max_gpa).toFixed(3)} · 最低 ${Number(r.min_gpa).toFixed(3)}`;

  const top1 = r.ranked_rows?.[0];
  $("aKpiTop1").textContent = top1 ? `${top1.name}（${top1.student_id}）` : "-";
  $("aKpiTop1Sub").textContent = top1
    ? `学年综测 ${Number(top1.comp_gpa).toFixed(3)} · 学年学习 ${Number(top1.study_gpa).toFixed(3)}`
    : "-";

  $("annualResultTip").textContent = `上学期 ${r.s1_total_credits} 学分 + 下学期 ${r.s2_total_credits} 学分 = ${r.yearly_total_credits} 学习总学分（含双学期量化共 ${r.yearly_total_credits_with_quant} 学分）`;
  $("annualDistChart").src = r.gpa_dist_chart;
  $("annualAvgChart").src = r.course_avg_chart;
  renderAnnualRankTable();
}

function renderAnnualRankTable() {
  const r = state.annualLastResult;
  if (!r) return;
  const kw = ($("annualSearchInput")?.value || "").trim();
  const rows = (r.ranked_rows || []).filter(
    (s) => !kw || String(s.name).includes(kw) || String(s.student_id).includes(kw)
  );
  const tbody = $("annualRankBody");
  if (!rows.length) {
    tbody.innerHTML = `<tr><td colspan="8" class="empty-hint">未找到匹配的同学</td></tr>`;
    return;
  }
  tbody.innerHTML = rows
    .map((s) => {
      const tags = [];
      if (s.passed_makeup?.length) {
        tags.push(`<span class="pill pill-accent" style="font-size:11px;" title="${escapeHtml(s.passed_makeup.join("、"))}">补考过 ${s.passed_makeup.length} 科(=1)</span>`);
      }
      if (s.still_failed?.length) {
        tags.push(`<span class="skip-badge" title="${escapeHtml(s.still_failed.join("、"))}">未过 ${s.still_failed.length} 科</span>`);
      }
      if (!tags.length) tags.push(`<span class="ok-badge">全年无挂科</span>`);
      return `
        <tr>
          <td><strong>#${s.comp_rank}</strong></td>
          <td>${escapeHtml(s.student_id)}</td>
          <td><strong>${escapeHtml(s.name)}</strong></td>
          <td>${Number(s.study_gpa).toFixed(3)}</td>
          <td class="muted-text">#${s.study_rank} (${Number(s.study_pct).toFixed(2)}%)</td>
          <td><strong style="color:var(--accent-deep);">${Number(s.comp_gpa).toFixed(3)}</strong></td>
          <td><span class="pill pill-accent">${Number(s.comp_pct).toFixed(2)}%</span></td>
          <td>${tags.join(" ")}</td>
        </tr>`;
    })
    .join("");
}

async function exportAnnualXlsx() {
  if (!state.annualLastResult) return showToast("请先完成学年综测计算");
  const className = state.settings.class_name || "25级软件工程二班";
  setLoading(true, "正在生成学年综测美化 Excel（补考通过单元格自动标黄）...");
  try {
    const res = await fetch("/api/gpa/export-annual-xlsx", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        s1: state.annualS1Data,
        s2: state.annualS2Data,
        makeup_passed: Array.from(state.annualMakeupPassed),
        class_name: className,
      }),
    });
    if (!res.ok) {
      const errJson = await res.json().catch(() => ({}));
      throw new Error(errJson.error || "导出失败");
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${className}_学年综测与备查表.xlsx`;
    a.click();
    URL.revokeObjectURL(url);
    showToast("已导出学年美化 Excel（补考通过已写入 1 并标黄色高亮）📊");
  } catch (err) {
    showToast(err.message);
  } finally {
    setLoading(false);
  }
}

function openDocxExportModal(mode) {
  state.docxPendingMode = mode;
  const className = state.settings.class_name || "25级软件工程二班";
  $("docxClassInput").value = className;
  if (mode === "annual") {
    $("docxModalBadge").textContent = "学年版 · 量化列留空";
    $("docxTermInput").value = "2025 — 2026 学年";
  } else {
    $("docxModalBadge").textContent = "单学期 · 12 列完整";
    $("docxTermInput").value = "2025 — 2026 学年第二学期";
  }
  openModal("gpaDocxModal");
}

async function submitDocxExport(e) {
  e.preventDefault();
  const mode = state.docxPendingMode || "semester";
  const className = $("docxClassInput").value.trim() || "25级软件工程二班";
  const body = {
    mode,
    college_name: $("docxCollegeInput").value.trim() || "信息技术学院",
    term_title: $("docxTermInput").value.trim(),
    class_name: className,
    monitor_name: $("docxMonitorInput").value.trim() || "王耀鹏",
    leader_name: $("docxLeaderInput").value.trim() || "韩翔宇",
  };
  if (mode === "annual") {
    body.s1 = state.annualS1Data;
    body.s2 = state.annualS2Data;
    body.makeup_passed = Array.from(state.annualMakeupPassed);
  } else {
    body.courses = state.singleCourses;
    body.students = state.singleStudents;
    body.has_quant = state.singleHasQuant && $("singleUseQuantChk").checked;
    body.quant_months = state.singleQuantMonths;
  }
  closeModal("gpaDocxModal");
  setLoading(true, "正在生成洛阳师范学院 Word 综测备查表...");
  try {
    const res = await fetch("/api/gpa/export-docx", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (!res.ok) {
      const errJson = await res.json().catch(() => ({}));
      throw new Error(errJson.error || "导出 Word 备查表失败");
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${className}_${mode === "annual" ? "学年综测备查表" : "单学期综测备查表"}.docx`;
    a.click();
    URL.revokeObjectURL(url);
    showToast("Word 综测备查表 (.docx) 生成成功，可直接打印签字 📝");
  } catch (err) {
    showToast(err.message);
  } finally {
    setLoading(false);
  }
}

function renderSimTable() {
  const tbody = $("simTableBody");
  tbody.innerHTML = state.simRows
    .map((row, idx) => {
      const sc = parseFloat(row.score);
      const gp = isNaN(sc) ? "-" : sc < 60 ? "0.00" : ((sc - 50) / 10).toFixed(2);
      return `
        <tr data-sim-idx="${idx}">
          <td><input type="text" class="sim-name" value="${escapeHtml(row.name)}" /></td>
          <td><input type="number" step="0.5" min="0.5" max="10" class="sim-cred" value="${row.credit}" /></td>
          <td><input type="text" class="sim-score" value="${escapeHtml(row.score)}" placeholder="留空=待考" /></td>
          <td><strong>${gp}</strong></td>
          <td><button class="btn-mini" type="button" onclick="removeSimRow(${idx})">✕</button></td>
        </tr>`;
    })
    .join("");

  tbody.querySelectorAll("tr[data-sim-idx]").forEach((tr) => {
    const idx = Number(tr.dataset.simIdx);
    tr.querySelector(".sim-name").addEventListener("input", (e) => (state.simRows[idx].name = e.target.value));
    tr.querySelector(".sim-cred").addEventListener("input", (e) => (state.simRows[idx].credit = parseFloat(e.target.value) || 0));
    tr.querySelector(".sim-score").addEventListener("input", (e) => (state.simRows[idx].score = e.target.value));
  });
}

window.removeSimRow = function (idx) {
  state.simRows.splice(idx, 1);
  renderSimTable();
  runPersonalGpaSim();
};

async function runPersonalGpaSim() {
  try {
    const target = $("simTargetGpa").value;
    const res = await apiJson("/api/gpa/simulate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ items: state.simRows, target_gpa: target }),
    });
    $("simResultGpa").textContent = Number(res.current_gpa).toFixed(4);
    $("simCreditInfo").textContent = `已计入 ${res.done_credits} 学分 · 待考 ${res.pending_credits} 学分（洛师 5.0 绩点制）`;
    if (res.target_tip) $("simReverseBox").textContent = res.target_tip;
  } catch (err) {
    console.error(err);
  }
}

async function loadScheduleIntoSimulator() {
  try {
    const data = await apiJson(`/api/schedule?semester_id=${state.activeSemesterId}`);
    const seen = new Set();
    const rows = [];
    for (const c of data.all_courses || []) {
      const baseName = c.course_name.replace(/（.*）/, "").trim();
      if (seen.has(baseName)) continue;
      seen.add(baseName);
      rows.push({ name: baseName, credit: 3.0, score: "" });
    }
    if (!rows.length) return showToast("当前学期课表为空");
    state.simRows = rows;
    renderSimTable();
    runPersonalGpaSim();
    showToast(`已从当前学期课表导入 ${rows.length} 门课程，快填入预估分试试吧 🎓`);
  } catch (err) {
    showToast(err.message);
  }
}


CapybaraRegistry.registerPage("roster", () => loadRoster());
CapybaraRegistry.registerPage("gpa", () => initGpaPage());

CapybaraRegistry.registerInit(() => {
  // 绩点与综测页面事件（极简三步向导）
  document.querySelectorAll("[data-gpa-tab]").forEach((btn) => {
    btn.addEventListener("click", () => switchGpaTab(btn.dataset.gpaTab));
  });
  $("openGpaGuideBtn").addEventListener("click", () => openModal("gpaGuideModal"));
  $("downloadQuantTemplateBtn").addEventListener("click", () => {
    window.location.href = "/api/gpa/quant-template";
  });

  // 通用拖拽/选文件槽绑定器
  const bindUploadSlot = (dropId, inputId, labelId, stateKey, onPicked) => {
    const drop = $(dropId);
    const inp = $(inputId);
    const lbl = $(labelId);
    const pick = (file) => {
      if (!file) return;
      state[stateKey] = file;
      lbl.textContent = `✅ 已选择：${file.name}`;
      drop.classList.add("has-file");
      if (onPicked) onPicked(file);
    };
    drop.addEventListener("click", () => inp.click());
    inp.addEventListener("change", (e) => {
      const f = e.target.files?.[0];
      pick(f);
      e.target.value = "";
    });
    drop.addEventListener("dragover", (e) => {
      e.preventDefault();
      drop.classList.add("dragover");
    });
    drop.addEventListener("dragleave", () => drop.classList.remove("dragover"));
    drop.addEventListener("drop", (e) => {
      e.preventDefault();
      drop.classList.remove("dragover");
      pick(e.dataTransfer.files?.[0]);
    });
  };

  const refreshSingleResetBtn = () => {
    const hasAny = Boolean(state.singleGradeFile || state.singleQuantFile);
    $("singleResetAllBtn").style.display = hasAny ? "inline-flex" : "none";
  };
  const clearSingleGradeSlot = () => {
    state.singleGradeFile = null;
    $("singleGradeInput").value = "";
    $("singleGradeLabel").textContent = "点击选择或拖入教务系统导出的 .xlsx / .csv / 成绩截图";
    $("singleGradeDrop").classList.remove("has-file");
    $("replaceSingleGradeBtn").style.display = "none";
    $("clearSingleGradeBtn").style.display = "none";
    refreshSingleResetBtn();
  };
  const clearSingleQuantSlot = () => {
    state.singleQuantFile = null;
    $("singleQuantInput").value = "";
    $("singleQuantLabel").textContent = "点击选择或拖入纯量化表（若成绩表内已自带「量化」Sheet 可留空）";
    $("singleQuantDrop").classList.remove("has-file");
    $("clearSingleQuantBtn").style.display = "none";
    refreshSingleResetBtn();
  };
  const resetSingleWizard = (notify = true) => {
    clearSingleGradeSlot();
    clearSingleQuantSlot();
    state.singleCourses = [];
    state.singleStudents = [];
    state.singleHasQuant = false;
    state.singleQuantMonths = [];
    state.singleLastResult = null;
    if ($("singleSearchInput")) $("singleSearchInput").value = "";
    setSingleStep(1);
    if (notify) showToast("已清空上一次成绩表，直接上传下一学期表格即可继续计算 ✨");
  };

  bindUploadSlot("singleGradeDrop", "singleGradeInput", "singleGradeLabel", "singleGradeFile", () => {
    $("replaceSingleGradeBtn").style.display = "inline-flex";
    $("clearSingleGradeBtn").style.display = "inline-flex";
    refreshSingleResetBtn();
  });
  bindUploadSlot("singleQuantDrop", "singleQuantInput", "singleQuantLabel", "singleQuantFile", () => {
    $("clearSingleQuantBtn").style.display = "inline-flex";
    refreshSingleResetBtn();
  });
  $("replaceSingleGradeBtn").addEventListener("click", () => $("singleGradeInput").click());
  $("clearSingleGradeBtn").addEventListener("click", clearSingleGradeSlot);
  $("clearSingleQuantBtn").addEventListener("click", clearSingleQuantSlot);
  $("singleResetAllBtn").addEventListener("click", () => resetSingleWizard(true));
  $("singleStartNewBtn").addEventListener("click", () => resetSingleWizard(true));
  document.querySelectorAll("#singleStepsBar .w-step").forEach((el) => {
    el.addEventListener("click", () => {
      const target = Number(el.dataset.sStep);
      if (target < state.singleStep) setSingleStep(target);
    });
  });

  $("singleParseNextBtn").addEventListener("click", handleSingleParseNext);
  $("singleBack1Btn").addEventListener("click", () => setSingleStep(1));
  $("singleBack2Btn").addEventListener("click", () => setSingleStep(2));
  $("singleCheckAllBtn").addEventListener("click", () => {
    state.singleCourses.forEach((c) => (c.enabled = true));
    renderSingleCourseGrid();
  });
  $("singleUncheckAllBtn").addEventListener("click", () => {
    state.singleCourses.forEach((c) => (c.enabled = false));
    renderSingleCourseGrid();
  });
  $("singleCheckReqBtn").addEventListener("click", () => {
    state.singleCourses.forEach((c) => {
      c.enabled = !["任选", "公选", "选修"].includes(c.course_type);
    });
    renderSingleCourseGrid();
  });
  $("singleApplySavedBtn").addEventListener("click", () => {
    const savedNames = JSON.parse(localStorage.getItem("capybara_last_gpa_courses") || "[]");
    if (!savedNames.length) return showToast("暂无历史勾课方案");
    state.singleCourses.forEach((c) => {
      c.enabled = savedNames.includes(c.name);
    });
    renderSingleCourseGrid();
    showToast("已一键套用上次勾选的培养方案课程 ✨");
  });
  $("singleUseQuantChk").addEventListener("change", updateSingleCourseSummary);
  $("singleCalcBtn").addEventListener("click", handleSingleCalculate);
  $("singleExportXlsxBtn").addEventListener("click", exportSingleXlsx);
  $("singleExportDocxBtn").addEventListener("click", () => openDocxExportModal("semester"));
  $("singleSearchInput").addEventListener("input", renderSingleRankTable);

  // 学年综测双槽与三步事件（支持单槽更换/清除与一键重算新学年）
  const refreshAnnualResetBtn = () => {
    const hasAny = Boolean(state.annualFile1Obj || state.annualFile2Obj);
    $("annualResetAllBtn").style.display = hasAny ? "inline-flex" : "none";
  };
  const clearAnnualSlot1 = () => {
    state.annualFile1Obj = null;
    $("annualFile1").value = "";
    $("annualFile1Label").textContent = "点击选择或拖入上学期导出的美化综测表 (.xlsx)";
    $("annualDrop1").classList.remove("has-file");
    $("replaceAnnual1Btn").style.display = "none";
    $("clearAnnual1Btn").style.display = "none";
    refreshAnnualResetBtn();
  };
  const clearAnnualSlot2 = () => {
    state.annualFile2Obj = null;
    $("annualFile2").value = "";
    $("annualFile2Label").textContent = "点击选择或拖入下学期导出的美化综测表 (.xlsx)";
    $("annualDrop2").classList.remove("has-file");
    $("replaceAnnual2Btn").style.display = "none";
    $("clearAnnual2Btn").style.display = "none";
    refreshAnnualResetBtn();
  };
  const resetAnnualWizard = (notify = true) => {
    clearAnnualSlot1();
    clearAnnualSlot2();
    state.annualS1Data = null;
    state.annualS2Data = null;
    state.annualFailedItems = [];
    state.annualMakeupPassed = new Set();
    state.annualLastResult = null;
    if ($("annualSearchInput")) $("annualSearchInput").value = "";
    setAnnualStep(1);
    if (notify) showToast("已清空两学期美化表，可重新上传计算新学年 🏆");
  };

  bindUploadSlot("annualDrop1", "annualFile1", "annualFile1Label", "annualFile1Obj", () => {
    $("replaceAnnual1Btn").style.display = "inline-flex";
    $("clearAnnual1Btn").style.display = "inline-flex";
    refreshAnnualResetBtn();
  });
  bindUploadSlot("annualDrop2", "annualFile2", "annualFile2Label", "annualFile2Obj", () => {
    $("replaceAnnual2Btn").style.display = "inline-flex";
    $("clearAnnual2Btn").style.display = "inline-flex";
    refreshAnnualResetBtn();
  });
  $("replaceAnnual1Btn").addEventListener("click", () => $("annualFile1").click());
  $("clearAnnual1Btn").addEventListener("click", clearAnnualSlot1);
  $("replaceAnnual2Btn").addEventListener("click", () => $("annualFile2").click());
  $("clearAnnual2Btn").addEventListener("click", clearAnnualSlot2);
  $("annualResetAllBtn").addEventListener("click", () => resetAnnualWizard(true));
  $("annualStartNewBtn").addEventListener("click", () => resetAnnualWizard(true));
  document.querySelectorAll("#annualStepsBar .w-step").forEach((el) => {
    el.addEventListener("click", () => {
      const target = Number(el.dataset.aStep);
      if (target < state.annualStep) setAnnualStep(target);
    });
  });

  $("annualParseNextBtn").addEventListener("click", handleAnnualParseNext);
  $("annualBack1Btn").addEventListener("click", () => setAnnualStep(1));
  $("annualBack2Btn").addEventListener("click", () => setAnnualStep(2));
  $("annualPassAllBtn").addEventListener("click", () => {
    state.annualFailedItems.forEach((it) => state.annualMakeupPassed.add(it.key));
    renderAnnualFailTable();
  });
  $("annualClearAllBtn").addEventListener("click", () => {
    state.annualMakeupPassed.clear();
    renderAnnualFailTable();
  });
  $("annualCalcBtn").addEventListener("click", handleAnnualCalculate);
  $("annualExportXlsxBtn").addEventListener("click", exportAnnualXlsx);
  $("annualExportDocxBtn").addEventListener("click", () => openDocxExportModal("annual"));
  $("annualSearchInput").addEventListener("input", renderAnnualRankTable);

  // Word 备查表导出弹窗表单提交
  $("gpaDocxForm").addEventListener("submit", submitDocxExport);

  $("simAddRowBtn").addEventListener("click", () => {
    state.simRows.push({ name: "新课程", credit: 2.0, score: "" });
    renderSimTable();
  });
  $("simLoadScheduleBtn").addEventListener("click", loadScheduleIntoSimulator);
  $("simCalcBtn").addEventListener("click", () => {
    renderSimTable();
    runPersonalGpaSim();
  });


  // 点名册页事件
  $("rosterSearchInput").addEventListener("input", loadRoster);
  document.querySelectorAll("#page-roster .pill-filter").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.rosterGender = btn.dataset.gender;
      document.querySelectorAll("#page-roster .pill-filter").forEach((b) => {
        b.classList.toggle("active", b.dataset.gender === state.rosterGender);
      });
      loadRoster();
    });
  });
  $("openRandomPickerBtn").addEventListener("click", () => {
    $("rpStageBox").textContent = "点击下方按钮开始滚动抽取 ✨";
    $("rpResultChips").innerHTML = "";
    openModal("randomPickerModal");
  });
  $("rpStartBtn").addEventListener("click", runRandomRosterPicker);
  $("openAddStudentBtn").addEventListener("click", () => {
    $("stuIdInput").value = "";
    $("stuNameInput").value = "";
    $("stuGenderInput").value = "男";
    $("stuPhoneInput").value = "";
    openModal("studentModal");
  });
  $("studentForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    try {
      await apiJson("/api/students", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          student_id: $("stuIdInput").value.trim(),
          name: $("stuNameInput").value.trim(),
          gender: $("stuGenderInput").value,
          phone: $("stuPhoneInput").value.trim(),
        }),
      });
      closeModal("studentModal");
      showToast("同学信息已保存（自动按学号升序排列）✨");
      loadRoster();
    } catch (err) {
      showToast(err.message);
    }
  });

  $("importRosterBtn").addEventListener("click", () => $("rosterFileInput").click());
  $("rosterFileInput").addEventListener("change", async (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    const fd = new FormData();
    fd.append("file", f);
    try {
      const res = await apiJson("/api/students/import", { method: "POST", body: fd });
      showToast(`成功导入 ${res.imported} 名同学（已自动按学号升序排列）📋`);
      loadRoster();
    } catch (err) {
      showToast(err.message);
    } finally {
      e.target.value = "";
    }
  });

  $("exportRosterBtn").addEventListener("click", () => {
    const kw = $("rosterSearchInput").value.trim();
    const params = new URLSearchParams();
    if (kw) params.set("keyword", kw);
    if (state.rosterGender !== "全部") params.set("gender", state.rosterGender);
    window.location.href = `/api/students/export?${params.toString()}`;
  });

});
