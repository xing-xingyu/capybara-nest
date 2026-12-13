/* 个人生活模块：水豚总览 / 消费账单与离线 OCR / 学习跑步打卡与番茄钟 / 多学期课表 */
"use strict";

// ==================== 1. 首页总览逻辑 ====================

async function loadOverview() {
  try {
    const data = await apiJson("/api/overview");
    state.settings = data.settings || {};
    state.categories = data.categories || [];
    const sched = data.schedule || {};
    const inVacation = Boolean(sched.in_vacation);
    if (sched.current_week) {
      state.currentWeek = sched.current_week;
      if (!state.viewingWeek) state.viewingWeek = state.currentWeek;
    }

    if (!localStorage.getItem("capybara_theme") && state.settings.theme) {
      applyTheme(state.settings.theme, false);
    }

    // 同步隐私模式提示
    const isDemo = state.settings.data_mode === "demo";
    $("dataModeLabel").textContent = isDemo ? "🎭 交作业脱敏模式" : "🔒 个人真实模式";
    $("toggleDataModeBtn").textContent = isDemo ? "恢复真实名单" : "切脱敏演示";

    // Hero 横幅（假期 / 非教学周没有教学周次，优雅降级为假期徽章）
    $("ovWeekBadge").textContent = inVacation
      ? "🌴 假期 · 非教学周"
      : `第 ${sched.current_week} 周 · ${sched.week_parity_label}`;
    $("mobileWeekBadge").textContent = inVacation ? "假期" : `第${sched.current_week}周`;
    $("ovSeasonBadge").textContent = data.schedule.season_label;
    $("ovDateBadge").textContent = `${data.schedule.today_str} ${data.schedule.weekday_label}`;
    $("ovGreeting").textContent = `欢迎回到水豚小窝，${state.settings.owner_name || "韩翔宇"} ✨`;
    $("ovQuote").textContent = (typeof getDailyQuoteText === "function" && getDailyQuoteText()) || data.quote;

    // 卡片 1：今日课程与倒计时
    const tList = data.schedule.today_courses || [];
    $("ovCourseCount").textContent = `今日 ${tList.length} 节`;
    $("ovCountdownText").textContent = data.schedule.countdown_text;
    const focusCls = data.schedule.current_class || data.schedule.next_class;
    $("ovNextRoomText").textContent = focusCls
      ? `地点：${focusCls.location || "线上课程"}（第${focusCls.start_period}-${focusCls.end_period}节）`
      : "今日课程已全部结束或无课，记得按时打卡 🍊";

    // 卡片 2：本月消费与预算进度
    const exp = data.expense;
    animateNumber($("ovSpendAmount"), Number(exp.total_spend) || 0, (v) => `¥${v.toFixed(2)}`);
    const pct = Math.min(100, Number(exp.budget_ratio));
    const bar = $("ovBudgetBar");
    bar.style.width = `${pct}%`;
    bar.classList.toggle("fill-danger", exp.is_over_budget);
    $("ovBudgetFoot").textContent = exp.is_over_budget
      ? `⚠️ 已超支 ¥${Math.abs(exp.remaining_budget).toFixed(2)}（预算 ¥${exp.monthly_budget.toFixed(0)}）`
      : `预算 ¥${exp.monthly_budget.toFixed(0)} · 剩余 ¥${exp.remaining_budget.toFixed(2)}（已用 ${exp.budget_ratio}%）`;

    // 卡片 3：学习打卡
    const st = data.checkins.study;
    $("ovStudyStreak").textContent = `连续 ${st.streak_days} 天`;
    animateNumber($("ovStudyToday"), Number(st.today_min) || 0, (v) => `${Math.round(v)} 分钟`);
    $("ovStudyTotal").textContent = `累计 ${st.total_hours} 小时（${st.count} 次）`;

    // 卡片 4：跑步打卡
    const rn = data.checkins.run;
    $("ovRunPace").textContent = `均配 ${rn.avg_pace}`;
    animateNumber($("ovRunTotalKm"), Number(rn.total_km) || 0, (v) => `${v.toFixed(2)} km`);
    $("ovRunGoalBar").style.width = `${rn.goal_pct}%`;
    $("ovRunGoalFoot").textContent = `目标 ${rn.goal_km} km（${rn.goal_pct}%）`;

    // 中区双卡：学委作业速览 + 文体部量化归档概览
    const hwSum = data.homework_summary;
    if (hwSum && hwSum.has_task) {
      $("ovHwTitle").textContent = `${hwSum.title}（已交 ${hwSum.submitted_count}/${hwSum.total_students} 人）`;
      $("ovHwBar").style.width = `${Math.min(100, hwSum.completion_rate)}%`;
      $("ovHwMeta").textContent = `截止 ${hwSum.deadline || "未设置"} · 未交 ${hwSum.missing_count} 人 · 完成率 ${hwSum.completion_rate}%`;
    } else {
      $("ovHwTitle").textContent = "暂无进行中的作业任务";
      $("ovHwBar").style.width = "0%";
      $("ovHwMeta").textContent = "点击右侧「去查漏」新建任务，支持散文件与整班 ZIP 一键归档";
    }
    const qSum = data.quant_summary;
    if (qSum) {
      $("ovQuantTitle").textContent = `${qSum.activity_count} 场活动 · ${qSum.photo_count} 张原图`;
      $("ovQuantMeta").textContent = qSum.latest_folder
        ? `最近归档：${qSum.latest_folder}（${qSum.latest_date}）`
        : "默认存放目录：D:\\量化（按「月日+活动名」自动建目录）";
    }

    // 今日课程时间轴
    const tl = $("ovTodayTimeline");
    if (!tList.length) {
      tl.innerHTML = `<div class="empty-hint">今天没有排课，可以泡杯热茶安心写代码或去田径场跑两圈 🦫</div>`;
    } else {
      tl.innerHTML = tList
        .map(
          (c) => `
          <div class="timeline-item" style="border-left-color:${escapeHtml(c.color || "#E87A35")}">
            <div class="tl-time">${escapeHtml(c.start_time)} - ${escapeHtml(c.end_time)}</div>
            <div>
              <div class="tl-name">${escapeHtml(c.course_name)}</div>
              <div class="tl-meta">第 ${c.start_period}-${c.end_period} 节 · ${escapeHtml(c.location || "线上课程")}${c.note ? " · " + escapeHtml(c.note) : ""}</div>
            </div>
          </div>`
        )
        .join("");
    }

    // 首页学委人数统计 + 默认展示前几位（按学号升序）
    $("ovRosterStats").textContent = `共 ${data.roster.total} 人（男 ${data.roster.male} / 女 ${data.roster.female}）`;
    quickSearchStudents($("ovStudentSearch").value);
  } catch (err) {
    showToast(`总览加载失败：${err.message}`);
  }
}

async function quickSearchStudents(keyword = "") {
  try {
    const data = await apiJson(`/api/students?keyword=${encodeURIComponent(keyword.trim())}`);
    const list = (data.items || []).slice(0, 8);
    const box = $("ovQuickStudentList");
    if (!list.length) {
      box.innerHTML = `<div class="empty-hint">未找到匹配的同学记录</div>`;
      return;
    }
    box.innerHTML = list
      .map(
        (s) => `
        <div class="qs-row">
          <div class="qs-main">
            <strong>${escapeHtml(s.name)}</strong>
            <span class="pill pill-soft">${escapeHtml(s.student_id)}</span>
            <span class="gender-tag ${s.gender === "男" ? "gender-m" : "gender-f"}">${escapeHtml(s.gender)}</span>
            <span class="muted-text">${escapeHtml(s.phone)}</span>
          </div>
          <div class="qs-actions">
            <button class="btn-mini" type="button" onclick="copyText('${escapeHtml(s.student_id)}','学号')">学号</button>
            <button class="btn-mini" type="button" onclick="copyText('${escapeHtml(s.phone)}','手机号')">电话</button>
          </div>
        </div>`
      )
      .join("");
  } catch (err) {
    console.error(err);
  }
}

// ==================== 2. 消费账单与离线 OCR ====================

function populateCategorySelects(categories) {
  const filterSel = $("expCatFilter");
  const curFilter = filterSel.value || "全部";
  filterSel.innerHTML = `<option value="全部">全部分类</option>` +
    categories.map((c) => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`).join("");
  filterSel.value = curFilter;

  const modalSel = $("expCategory");
  modalSel.innerHTML = categories
    .map((c) => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`)
    .join("");
}

async function loadExpenses() {
  try {
    const monthParam = state.expenseMonth || "";
    const cat = $("expCatFilter").value || "全部";
    const txType = $("expTypeFilter").value || "全部";
    const kw = $("expKeywordInput").value.trim();

    const params = new URLSearchParams();
    if (monthParam) params.set("month", monthParam);
    if (cat !== "全部") params.set("category", cat);
    if (txType !== "全部") params.set("tx_type", txType);
    if (kw) params.set("keyword", kw);

    const data = await apiJson(`/api/expenses?${params.toString()}`);
    state.categories = data.categories || [];
    state.expensesCache = data.items || [];
    populateCategorySelects(state.categories);

    // 月份下拉选项
    const mSel = $("expMonthSelect");
    const months = data.available_months || [];
    mSel.innerHTML =
      months.map((m) => `<option value="${escapeHtml(m)}">${escapeHtml(m)} 月</option>`).join("") +
      `<option value="全部">全部月份</option>`;
    if (!state.expenseMonth) {
      state.expenseMonth = data.analytics.month;
    }
    mSel.value = state.expenseMonth;

    // 指标卡与预算进度条（切换“全部月份”时动态更新标题与累计预算说明）
    const a = data.analytics;
    const isAll = Boolean(a.is_all_months);
    const spendTitleEl = $("expTotalSpend").closest(".kpi-card").querySelector(".kpi-title");
    const incomeTitleEl = $("expTotalIncome").closest(".kpi-card").querySelector(".kpi-title");
    const budgetTitleEl = $("expBudgetPct").closest(".kpi-card").querySelector(".kpi-title");
    if (spendTitleEl) spendTitleEl.textContent = isAll ? `全部累计支出（共 ${a.month_count} 个月）` : `${a.month} 总支出`;
    if (incomeTitleEl) incomeTitleEl.textContent = isAll ? "全部累计收入" : `${a.month} 总收入`;
    if (budgetTitleEl) budgetTitleEl.textContent = isAll ? `累计预算参考（${a.month_count} 个月）` : "月度预算预警";

    $("expTotalSpend").textContent = `¥${a.total_spend.toFixed(2)}`;
    $("expCountChip").textContent = `${a.spend_count} 笔支出`;
    $("expAvgFoot").textContent = `笔均 ¥${a.avg_spend.toFixed(2)} · 单笔最高 ¥${a.max_spend.toFixed(2)}`;
    $("expTotalIncome").textContent = `¥${a.total_income.toFixed(2)}`;
    $("expNetFoot").textContent = `${isAll ? "累计净结余" : "本月净结余"} ¥${a.net_balance.toFixed(2)}`;
    $("expBudgetPct").textContent = `${a.budget_ratio}%`;
    const bar = $("expBudgetBar");
    bar.style.width = `${Math.min(100, a.budget_ratio)}%`;
    bar.classList.toggle("fill-danger", a.is_over_budget);
    $("expBudgetText").textContent = a.is_over_budget
      ? `⚠️ 已超支 ¥${Math.abs(a.remaining_budget).toFixed(2)}（${isAll ? "累计预算" : "预算"} ¥${a.monthly_budget.toFixed(0)}）`
      : `${isAll ? "累计预算" : "预算"} ¥${a.monthly_budget.toFixed(0)} · 剩余 ¥${a.remaining_budget.toFixed(2)}`;

    // matplotlib 高清统计图
    $("expTrendChartImg").src = a.trend_chart;
    $("expCategoryChartImg").src = a.category_chart;

    // 账单明细表
    const rows = data.items || [];
    $("expTableCount").textContent = `共 ${rows.length} 条记录`;
    const tbody = $("expTableBody");
    if (!rows.length) {
      tbody.innerHTML = `<tr><td colspan="7" class="empty-hint">当前筛选条件下暂无消费记录</td></tr>`;
    } else {
      tbody.innerHTML = rows
        .map((e) => {
          const isIncome = e.tx_type === "收入";
          const amtText = `${isIncome ? "+" : "-"}¥${Number(e.amount).toFixed(2)}`;
          return `
            <tr>
              <td><strong>${escapeHtml(e.tx_date)}</strong> <span class="muted-text">${escapeHtml(e.tx_time || "")}</span></td>
              <td><strong>${escapeHtml(e.merchant)}</strong></td>
              <td><span class="pill pill-soft">${escapeHtml(e.category)}</span></td>
              <td>${escapeHtml(e.platform || "手动录入")}</td>
              <td class="${isIncome ? "text-success" : "text-danger"}">${amtText}</td>
              <td class="muted-text">${escapeHtml(e.note || "")}</td>
              <td>
                <button class="btn-mini" type="button" onclick="openEditExpense(${e.id})">编辑</button>
                <button class="btn-mini" type="button" onclick="removeExpense(${e.id})">删除</button>
              </td>
            </tr>`;
        })
        .join("");
    }
  } catch (err) {
    showToast(`消费数据加载失败：${err.message}`);
  }
}

function openAddExpense() {
  $("expenseModalTitle").textContent = "手动记一笔";
  $("expEditId").value = "";
  $("expDate").value = todayIso();
  $("expTime").value = new Date().toTimeString().slice(0, 5);
  $("expMerchant").value = "";
  $("expAmount").value = "";
  $("expType").value = "支出";
  $("expCategory").value = "餐饮美食";
  $("expPlatform").value = "手动录入";
  $("expNote").value = "";
  openModal("expenseModal");
}

window.openEditExpense = function (id) {
  const item = state.expensesCache.find((x) => x.id === id);
  if (!item) return;
  $("expenseModalTitle").textContent = "编辑消费记录";
  $("expEditId").value = item.id;
  $("expDate").value = item.tx_date;
  $("expTime").value = item.tx_time || "12:00";
  $("expMerchant").value = item.merchant;
  $("expAmount").value = item.amount;
  $("expType").value = item.tx_type;
  $("expCategory").value = item.category;
  $("expPlatform").value = item.platform || "手动录入";
  $("expNote").value = item.note || "";
  openModal("expenseModal");
};

window.removeExpense = async function (id) {
  const ok = await showConfirmDialog("确定删除这条消费账单记录吗？", {
    doubleConfirm: true,
    danger: true,
    okText: "删除账单",
  });
  if (!ok) return;
  try {
    await apiJson(`/api/expenses/${id}`, { method: "DELETE" });
    showToast("已删除该条账单记录");
    loadExpenses();
  } catch (err) {
    showToast(err.message);
  }
};

async function handleOcrFiles(fileList) {
  if (!fileList || !fileList.length) return;
  const fd = new FormData();
  for (const f of fileList) {
    fd.append("files", f);
  }
  setLoading(true, `噜噜正在离线识别 ${fileList.length} 张账单截图，请稍等 2~4 秒...`);
  try {
    const res = await apiJson("/api/expenses/ocr", { method: "POST", body: fd });
    state.ocrDraftItems = res.items || [];
    $("ocrModalSub").textContent =
      `已识别平台：${(res.platforms || []).join(" / ") || "未知"}，共提取 ${state.ocrDraftItems.length} 条记录（内部流转/退款/重复项已自动取消勾选）`;
    renderOcrPreviewTable();
    openModal("ocrModal");
  } catch (err) {
    showToast(err.message);
  } finally {
    setLoading(false);
    $("ocrFileInput").value = "";
  }
}

function renderOcrPreviewTable() {
  const tbody = $("ocrPreviewBody");
  if (!state.ocrDraftItems.length) {
    tbody.innerHTML = `<tr><td colspan="8" class="empty-hint">未在截图中识别到标准账单行，请确认上传的是微信或支付宝账单列表截图</td></tr>`;
    updateOcrSelectedCount();
    return;
  }
  const catOptions = (cur) =>
    state.categories
      .map((c) => `<option value="${escapeHtml(c)}" ${c === cur ? "selected" : ""}>${escapeHtml(c)}</option>`)
      .join("");

  tbody.innerHTML = state.ocrDraftItems
    .map(
      (it, idx) => `
      <tr data-ocr-idx="${idx}">
        <td><input type="checkbox" class="ocr-chk" ${it.default_selected ? "checked" : ""} /></td>
        <td><input type="text" class="ocr-date" value="${escapeHtml(it.tx_date)}" /></td>
        <td><input type="text" class="ocr-time" value="${escapeHtml(it.tx_time)}" /></td>
        <td><input type="text" class="ocr-merchant" value="${escapeHtml(it.merchant)}" /></td>
        <td><select class="ocr-cat">${catOptions(it.category)}</select></td>
        <td>
          <select class="ocr-type">
            <option value="支出" ${it.tx_type === "支出" ? "selected" : ""}>支出</option>
            <option value="收入" ${it.tx_type === "收入" ? "selected" : ""}>收入</option>
          </select>
        </td>
        <td><input type="number" step="0.01" class="ocr-amount" value="${Number(it.amount).toFixed(2)}" /></td>
        <td>
          ${it.skip_reason ? `<span class="skip-badge">${escapeHtml(it.skip_reason)}</span>` : `<span class="ok-badge">推荐导入</span>`}
        </td>
      </tr>`
    )
    .join("");

  tbody.querySelectorAll(".ocr-chk").forEach((chk) => {
    chk.addEventListener("change", updateOcrSelectedCount);
  });
  updateOcrSelectedCount();
}

function updateOcrSelectedCount() {
  const n = document.querySelectorAll("#ocrPreviewBody .ocr-chk:checked").length;
  $("ocrSelectedCount").textContent = `已选 ${n} 条准备入库`;
}

async function confirmOcrImport() {
  const rows = document.querySelectorAll("#ocrPreviewBody tr[data-ocr-idx]");
  const selected = [];
  rows.forEach((tr) => {
    const idx = Number(tr.dataset.ocrIdx);
    const chk = tr.querySelector(".ocr-chk");
    if (!chk || !chk.checked) return;
    const orig = state.ocrDraftItems[idx] || {};
    selected.push({
      tx_date: tr.querySelector(".ocr-date").value.trim(),
      tx_time: tr.querySelector(".ocr-time").value.trim(),
      merchant: tr.querySelector(".ocr-merchant").value.trim(),
      category: tr.querySelector(".ocr-cat").value,
      tx_type: tr.querySelector(".ocr-type").value,
      amount: parseFloat(tr.querySelector(".ocr-amount").value),
      platform: orig.platform || "微信",
      note: orig.note || "OCR截图导入",
    });
  });

  if (!selected.length) {
    showToast("请至少勾选 1 条要导入的账单记录");
    return;
  }

  try {
    const res = await apiJson("/api/expenses/batch", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ items: selected }),
    });
    closeModal("ocrModal");
    showToast(`成功导入 ${res.added} 条账单${res.skipped ? `（自动去重跳过 ${res.skipped} 条）` : ""} 🍊`);
    // 自动切到导入账单所在月份，方便立刻看图表变化
    if (selected[0]?.tx_date?.length >= 7) {
      state.expenseMonth = selected[0].tx_date.slice(0, 7);
    }
    loadExpenses();
  } catch (err) {
    showToast(err.message);
  }
}

async function promptEditBudget() {
  const current = state.settings.monthly_budget || "1500";
  const val = await showPromptDialog("请输入新的每月消费预算金额（元）：", current, "number");
  if (val === null) return;
  const num = parseFloat(val);
  if (isNaN(num) || num <= 0) {
    showToast("请输入大于 0 的预算数字");
    return;
  }
  await apiJson("/api/settings", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ monthly_budget: num }),
  });
  state.settings.monthly_budget = String(num);
  showToast(`月度预算已更新为 ¥${num.toFixed(0)} ✨`);
  if (state.currentPage === "overview") loadOverview();
  if (state.currentPage === "expenses") loadExpenses();
}

// ==================== 3. 学习打卡（含番茄钟）& 跑步打卡 ====================

async function loadCheckins() {
  try {
    const data = await apiJson("/api/checkins");
    const st = data.stats.study;
    const rn = data.stats.run;

    // 学习统计与图表
    $("stStreakVal").textContent = `${st.streak_days} 天`;
    $("stTodayVal").textContent = `${st.today_min} 分钟`;
    $("stTotalVal").textContent = `${st.total_hours} 小时`;
    $("studyChartImg").src = st.chart;

    const sBox = $("studyList");
    const sItems = data.study_items || [];
    if (!sItems.length) {
      sBox.innerHTML = `<div class="empty-hint">还没有学习打卡记录，开启番茄钟或手动记一笔吧 📚</div>`;
    } else {
      sBox.innerHTML = sItems
        .map(
          (it) => `
          <div class="checkin-row">
            <div>
              <strong>${escapeHtml(it.subject)}</strong>
              <span class="pill pill-accent" style="margin-left:6px;">${it.duration_min} 分钟</span>
              <span class="pill pill-soft" style="margin-left:4px;">${escapeHtml(it.mood || "元气满满")}</span>
              <div class="muted-text" style="margin-top:4px;">${escapeHtml(it.checkin_date)}${it.content ? " · " + escapeHtml(it.content) : ""}</div>
            </div>
            <button class="btn-mini" type="button" onclick="deleteStudy(${it.id})">删除</button>
          </div>`
        )
        .join("");
    }

    // 跑步统计、目标进度条与图表
    $("runGoalTitle").textContent = `本学期跑步里程目标：${rn.total_km} / ${rn.goal_km} km（已完成 ${rn.goal_pct}%）`;
    $("runGoalBar").style.width = `${rn.goal_pct}%`;
    $("runGoalMeta").textContent = `平均配速 ${rn.avg_pace} · 连续打卡 ${rn.streak_days} 天 · 累计 ${rn.count} 次（总时长 ${rn.total_min} 分钟）`;
    $("runChartImg").src = rn.chart;

    const rTbody = $("runTableBody");
    const rItems = data.run_items || [];
    if (!rItems.length) {
      rTbody.innerHTML = `<tr><td colspan="7" class="empty-hint">还没有跑步记录，快去操场刷一圈吧 🏃‍♂️</td></tr>`;
    } else {
      rTbody.innerHTML = rItems
        .map(
          (r) => `
          <tr>
            <td><strong>${escapeHtml(r.run_date)}</strong></td>
            <td><strong>${Number(r.distance_km).toFixed(2)} km</strong></td>
            <td>${Number(r.duration_min).toFixed(1)} 分钟</td>
            <td><span class="pill pill-accent">${escapeHtml(r.pace_text)}</span></td>
            <td>${escapeHtml(r.location || "")}</td>
            <td class="muted-text">${escapeHtml(r.note || "")}</td>
            <td><button class="btn-mini" type="button" onclick="deleteRun(${r.id})">删除</button></td>
          </tr>`
        )
        .join("");
    }
  } catch (err) {
    showToast(`打卡数据加载失败：${err.message}`);
  }
}

window.deleteStudy = async function (id) {
  await apiJson(`/api/checkins/study/${id}`, { method: "DELETE" });
  showToast("已删除学习打卡记录");
  loadCheckins();
};

window.deleteRun = async function (id) {
  await apiJson(`/api/checkins/run/${id}`, { method: "DELETE" });
  showToast("已删除跑步记录");
  loadCheckins();
};

function updateRunPacePreview() {
  const dist = parseFloat($("runDistance").value);
  const dur = parseFloat($("runDuration").value);
  if (!dist || !dur || dist <= 0 || dur <= 0) {
    $("runPacePreview").textContent = `预计配速：--'--"/km`;
    return;
  }
  const secPerKm = (dur * 60) / dist;
  let m = Math.floor(secPerKm / 60);
  let s = Math.round(secPerKm - m * 60);
  if (s === 60) {
    m += 1;
    s = 0;
  }
  $("runPacePreview").textContent = `预计配速：${m}'${String(s).padStart(2, "0")}"/km`;
}

// 番茄钟计时逻辑
function renderPomoClock() {
  const m = Math.floor(state.pomoRemainSec / 60);
  const s = state.pomoRemainSec % 60;
  $("pomoDisplay").textContent = `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

function setPomoMinutes(mins) {
  stopPomoTimer();
  state.pomoTotalSec = mins * 60;
  state.pomoRemainSec = mins * 60;
  renderPomoClock();
  $("pomoStatusPill").textContent = "待开始";
  $("pomoStartBtn").textContent = "开始专注";
  $("pomoLuluImg").src = "/static/img/lulu/lulu3d_11_sohu01.webp";
  document.querySelectorAll("[data-pomo-min]").forEach((b) => {
    b.classList.toggle("active", Number(b.dataset.pomoMin) === mins);
  });
}

function stopPomoTimer() {
  if (state.pomoTimer) {
    clearInterval(state.pomoTimer);
    state.pomoTimer = null;
  }
}

async function finishPomoAndLog() {
  stopPomoTimer();
  playGentleChime();
  const elapsedSec = state.pomoTotalSec - state.pomoRemainSec;
  const loggedMin = Math.max(1, Math.round((elapsedSec > 30 ? elapsedSec : state.pomoTotalSec) / 60));
  const subject = $("pomoSubjectInput").value.trim() || "自主专注学习";
  await apiJson("/api/checkins/study", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      checkin_date: todayIso(),
      subject,
      duration_min: loggedMin,
      mood: "专注高效",
      content: `完成噜噜番茄钟专注 ${loggedMin} 分钟`,
    }),
  });
  $("pomoLuluImg").src = "/static/img/lulu/lulu3d_03_laugh.jpg";
  $("pomoStatusPill").textContent = "已打卡 🎉";
  $("pomoStartBtn").textContent = "开始专注";
  state.pomoRemainSec = state.pomoTotalSec;
  renderPomoClock();
  showToast(`太棒啦！已自动记录「${subject}」${loggedMin} 分钟学习打卡 🍊`);
  loadCheckins();
}

// ==================== 4. 多学期课表（自动夏/冬作息 + 离线 OCR + Excel 导入导出） ====================

async function loadSchedule(weekNum = state.viewingWeek, semesterId = state.activeSemesterId, realToday = false) {
  try {
    const params = new URLSearchParams({
      season: state.seasonMode,
    });
    if (realToday) {
      // 「回到本周」：让后端严格按真实日期解析真实当前学期 + 真实当前周
      params.set("real_today", "1");
    } else {
      if (weekNum && Number(weekNum) > 0) params.set("week", String(weekNum));
      if (semesterId && Number(semesterId) > 0) params.set("semester_id", String(semesterId));
    }

    const data = await apiJson(`/api/schedule?${params.toString()}`);
    const activeSem = data.active_semester || { id: 1, name: data.semester_name, total_weeks: 18 };
    state.activeSemesterId = activeSem.id;
    state.totalWeeks = activeSem.total_weeks || 18;
    state.currentWeek = data.current_week;
    state.viewingWeek = data.week_data.week_num;

    $("schPageTitle").textContent = `📅 ${activeSem.name}课表（1–${state.totalWeeks} 周）`;

    // 填充多学期选择器（始终选中本次返回的学期，回到本周时会自动切回真实当前学期）
    state.semestersList = data.semesters || [];
    const semSel = $("semesterSelect");
    semSel.innerHTML = state.semestersList
      .map(
        (s) =>
          `<option value="${s.id}" ${s.id === activeSem.id ? "selected" : ""}>${escapeHtml(s.name)}</option>`
      )
      .join("");
    semSel.value = String(activeSem.id);

    // 填充 1 ~ totalWeeks 周下拉框
    const wSel = $("weekSelect");
    wSel.innerHTML = "";
    for (let w = 1; w <= state.totalWeeks; w++) {
      const opt = document.createElement("option");
      opt.value = String(w);
      opt.textContent = `第 ${w} 周（${w % 2 === 1 ? "单周" : "双周"}）`;
      wSel.appendChild(opt);
    }
    wSel.value = String(state.viewingWeek);

    const wd = data.week_data;
    $("schWeekBadge").textContent = `第 ${wd.week_num} 周 · ${wd.week_parity_label}${wd.week_num === state.currentWeek ? "（当前周）" : ""}`;
    $("schSeasonBadge").textContent = wd.season_label;
    $("schTimeRuleText").textContent =
      wd.season === "summer"
        ? "当前执行夏季作息（5/1–9/30）：上午 08:20-10:00 / 10:20-12:00 · 下午 14:20-16:00 / 16:20-18:00"
        : "当前执行冬季作息（10/1–4/30）：上午 08:20-10:00 / 10:20-12:00 · 下午 14:00-15:40 / 16:00-17:40";

    renderTimetable(wd);
    updateSchUndoBtn();

    // 真实今天处于寒暑假 / 非教学周时，温柔提示（此时课表已停靠到最近学期）
    if (realToday && data.in_vacation) {
      showToast(data.vacation_notice || "今天是假期，没有安排课程哦，好好休息吧～ 🌴");
    }
  } catch (err) {
    showToast(`课表加载失败：${err.message}`);
  }
}

async function handleScheduleOcrFile(file) {
  if (!file) return;
  const fd = new FormData();
  fd.append("file", file);
  fd.append("default_weeks", `1-${state.totalWeeks || 18}`);
  setLoading(true, "噜噜正在用离线 OCR 识别课表截图中的课程与教室...");
  try {
    const res = await apiJson("/api/schedule/ocr", { method: "POST", body: fd });
    state.schOcrDraftItems = res.items || [];
    state.schOcrWeekNumHint = res.week_num_hint || null;
    state.schOcrSemHint = res.semester_hint || "";

    // 填充确认弹窗里的“导入目标学期”下拉框，若截图里的学期名匹配已有学期则自动选中；若尚未创建则提供一键自动创建选项！
    const targetSel = $("schOcrTargetSem");
    let matchedSemId = state.activeSemesterId;
    let foundMatched = false;
    if (res.semester_hint) {
      const hintNorm = res.semester_hint.replace("学年", "");
      const found = state.semestersList.find(
        (s) => s.name === res.semester_hint || s.name.replace("学年", "") === hintNorm
      );
      if (found) {
        matchedSemId = found.id;
        foundMatched = true;
      }
    }
    let optsHtml = state.semestersList
      .map((s) => `<option value="${s.id}" ${s.id === matchedSemId && foundMatched ? "selected" : (!foundMatched && s.id === state.activeSemesterId ? "selected" : "")}>${escapeHtml(s.name)}</option>`)
      .join("");
    if (res.semester_hint && !foundMatched) {
      optsHtml = `<option value="AUTO_CREATE" selected>✨ 自动新建「${escapeHtml(res.semester_hint)}」并导入</option>` + optsHtml;
    }
    targetSel.innerHTML = optsHtml;

    const targetWk = state.schOcrWeekNumHint || state.viewingWeek || 1;
    $("schOcrTargetWeekInput").value = String(targetWk);

    const wkTip = state.schOcrWeekNumHint
      ? `已自动识别为「第 ${state.schOcrWeekNumHint} 周」，仅写入该周（不会覆盖其他周！）`
      : "未检测到具体周次，可手动填写上方周次数字";
    $("schOcrModalSub").textContent =
      `识别到 ${state.schOcrDraftItems.length} 门课程${res.semester_hint ? " · 截图学期：" + res.semester_hint : ""} · ${wkTip}`;
    renderSchOcrTable();
    openModal("schOcrModal");
  } catch (err) {
    showToast(err.message);
  } finally {
    setLoading(false);
    $("schOcrFileInput").value = "";
  }
}

function renderSchOcrTable() {
  const tbody = $("schOcrPreviewBody");
  if (!state.schOcrDraftItems.length) {
    tbody.innerHTML = `<tr><td colspan="7" class="empty-hint">未在截图中识别到标准周课表卡片，请尝试截取清晰的周视图课表</td></tr>`;
    return;
  }
  const dayOpts = (cur) =>
    [1, 2, 3, 4, 5, 6, 7]
      .map((d) => `<option value="${d}" ${d === cur ? "selected" : ""}>周${"一二三四五六日"[d - 1]}</option>`)
      .join("");

  tbody.innerHTML = state.schOcrDraftItems
    .map(
      (c, idx) => `
      <tr data-sch-idx="${idx}">
        <td><input type="checkbox" class="sch-chk" checked /></td>
        <td><input type="text" class="sch-name" value="${escapeHtml(c.course_name)}" /></td>
        <td><select class="sch-wd">${dayOpts(Number(c.weekday))}</select></td>
        <td><input type="number" min="1" max="11" class="sch-sp" value="${c.start_period}" /></td>
        <td><input type="number" min="1" max="11" class="sch-ep" value="${c.end_period}" /></td>
        <td><input type="text" class="sch-loc" value="${escapeHtml(c.location || "")}" /></td>
        <td><input type="text" class="sch-weeks" value="${escapeHtml(c.weeks_spec || "1-18")}" /></td>
      </tr>`
    )
    .join("");
}

function getSchUndoStack(semId) {
  try {
    const map = JSON.parse(localStorage.getItem("capybara_sch_undo") || "{}");
    return Array.isArray(map[String(semId)]) ? map[String(semId)] : [];
  } catch {
    return [];
  }
}

function pushSchUndoBatch(semId, ids) {
  if (!ids || !ids.length) return;
  try {
    const map = JSON.parse(localStorage.getItem("capybara_sch_undo") || "{}");
    const key = String(semId);
    const stack = Array.isArray(map[key]) ? map[key] : [];
    stack.push(ids);
    map[key] = stack.slice(-8);
    localStorage.setItem("capybara_sch_undo", JSON.stringify(map));
  } catch {}
  updateSchUndoBtn();
}

function popSchUndoBatch(semId) {
  try {
    const map = JSON.parse(localStorage.getItem("capybara_sch_undo") || "{}");
    const key = String(semId);
    const stack = Array.isArray(map[key]) ? map[key] : [];
    const batch = stack.pop() || [];
    map[key] = stack;
    localStorage.setItem("capybara_sch_undo", JSON.stringify(map));
    updateSchUndoBtn();
    return batch;
  } catch {
    return [];
  }
}

function updateSchUndoBtn() {
  const btn = $("schUndoImportBtn");
  if (!btn) return;
  const stack = getSchUndoStack(state.activeSemesterId);
  if (stack.length > 0) {
    const lastLen = stack[stack.length - 1].length;
    btn.style.display = "inline-flex";
    btn.textContent = `↩️ 撤销上次导入 (${lastLen}门)`;
  } else {
    btn.style.display = "none";
  }
}

async function confirmScheduleOcrImport() {
  const rows = document.querySelectorAll("#schOcrPreviewBody tr[data-sch-idx]");
  const items = [];
  rows.forEach((tr) => {
    if (!tr.querySelector(".sch-chk")?.checked) return;
    const orig = state.schOcrDraftItems[Number(tr.dataset.schIdx)] || {};
    items.push({
      course_name: tr.querySelector(".sch-name").value.trim(),
      weekday: parseInt(tr.querySelector(".sch-wd").value, 10),
      start_period: parseInt(tr.querySelector(".sch-sp").value, 10),
      end_period: parseInt(tr.querySelector(".sch-ep").value, 10),
      location: tr.querySelector(".sch-loc").value.trim(),
      weeks_spec: tr.querySelector(".sch-weeks").value.trim() || "1-18",
      color: orig.color || "#F08A38",
      note: orig.note || "截图导入",
    });
  });
  if (!items.length) return showToast("请至少勾选 1 门要导入的课程");

  let targetSemVal = $("schOcrTargetSem").value;
  let targetSemId = state.activeSemesterId;
  try {
    if (targetSemVal === "AUTO_CREATE" && state.schOcrSemHint) {
      const mYear = state.schOcrSemHint.match(/(20\d{2})-(20\d{2})/);
      const isSecond = state.schOcrSemHint.includes("第二学期");
      const guessStart = mYear ? (isSecond ? `${mYear[2]}-03-02` : `${mYear[1]}-09-07`) : "2026-09-07";
      const created = await apiJson("/api/semesters", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: state.schOcrSemHint, start_date: guessStart, total_weeks: 18 }),
      });
      targetSemId = created.id;
    } else {
      targetSemId = Number(targetSemVal) || state.activeSemesterId;
    }
    const res = await apiJson("/api/schedule/batch", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ semester_id: targetSemId, items }),
    });
    pushSchUndoBatch(targetSemId, res.added_ids || []);
    closeModal("schOcrModal");
    if (targetSemId !== state.activeSemesterId) {
      state.activeSemesterId = targetSemId;
      await apiJson(`/api/semesters/${targetSemId}/activate`, { method: "POST" });
    }
    const showWeek = parseInt($("schOcrTargetWeekInput").value, 10) || state.schOcrWeekNumHint || state.viewingWeek;
    showToast(`成功导入 ${res.added} 门课程到第 ${showWeek} 周（误导可随时点「↩️ 撤销上次导入」）📅`);
    loadSchedule(showWeek, targetSemId);
  } catch (err) {
    showToast(err.message);
  }
}

function renderTimetable(wd) {
  const table = $("timetableGrid");
  const headerCells =
    `<th style="width:82px;">节次 / 时间</th>` +
    wd.days
      .map(
        (d) =>
          `<th class="${d.is_today ? "today-col" : ""}">
            <div>${escapeHtml(d.label)}</div>
            <div style="font-size:11px;font-weight:600;opacity:0.86;margin-top:2px;">${escapeHtml(d.short_date)}</div>
          </th>`
      )
      .join("");

  let bodyRows = "";
  for (const pInfo of wd.periods) {
    const p = pInfo.period;
    let rowHtml = `<tr>
      <td class="period-cell">
        <div class="period-num">第 ${p} 节</div>
        <div class="period-clock">${escapeHtml(pInfo.start)}<br/>${escapeHtml(pInfo.end)}</div>
      </td>`;

    for (let dayIdx = 1; dayIdx <= 7; dayIdx++) {
      const cell = wd.grid[p]?.[dayIdx];
      if (cell === "occupied") {
        continue;
      }
      if (!cell) {
        rowHtml += `<td class="slot-empty" title="点击快速添加周${dayIdx}第${p}节课程" onclick="openQuickAddCourse(${dayIdx}, ${p})"></td>`;
      } else {
        const span = Number(cell.span) || 2;
        const payload = encodeURIComponent(JSON.stringify(cell));
        rowHtml += `
          <td class="slot-course" rowspan="${span}">
            <div class="course-card" style="background:${escapeHtml(cell.color || "#F08A38")}" onclick="openEditCourse('${payload}')">
              <div>
                <div class="course-title">${escapeHtml(cell.course_name)}</div>
                <div class="course-loc">📍 ${escapeHtml(cell.location || "线上课程")}</div>
              </div>
              <span class="course-tag">${escapeHtml(cell.start_time)}-${escapeHtml(cell.end_time)} · ${escapeHtml(cell.weeks_spec)}周</span>
            </div>
          </td>`;
      }
    }
    rowHtml += `</tr>`;
    bodyRows += rowHtml;
  }

  table.innerHTML = `<thead><tr>${headerCells}</tr></thead><tbody>${bodyRows}</tbody>`;
}

function openAddCourse(weekday = 1, startPeriod = 1) {
  $("courseModalTitle").textContent = "添加新课程";
  $("courseEditId").value = "";
  $("courseName").value = "";
  $("courseWeekday").value = String(weekday);
  $("courseWeeks").value = "1-18";
  $("courseStart").value = String(startPeriod);
  $("courseEnd").value = String(Math.min(11, Number(startPeriod) + 1));
  $("courseLocation").value = "伊滨校区 ";
  $("courseColor").value = "#F08A38";
  $("courseNote").value = "";
  $("deleteCourseBtn").style.display = "none";
  openModal("courseModal");
}

window.openQuickAddCourse = function (weekday, period) {
  openAddCourse(weekday, period);
};

window.openEditCourse = function (encodedJson) {
  const c = JSON.parse(decodeURIComponent(encodedJson));
  $("courseModalTitle").textContent = `课程详情 · ${c.course_name}`;
  $("courseEditId").value = c.id;
  $("courseName").value = c.course_name;
  $("courseWeekday").value = String(c.weekday);
  $("courseWeeks").value = c.weeks_spec;
  $("courseStart").value = c.start_period;
  $("courseEnd").value = c.end_period;
  $("courseLocation").value = c.location || "";
  $("courseColor").value = c.color || "#F08A38";
  $("courseNote").value = c.note || "";
  $("deleteCourseBtn").style.display = "inline-flex";
  openModal("courseModal");
};


function switchCheckinTab(tabName) {
  document.querySelectorAll("[data-checkin-tab]").forEach((b) => {
    b.classList.toggle("active", b.dataset.checkinTab === tabName);
  });
  document.querySelectorAll("#page-checkins .checkin-panel").forEach((p) => {
    p.classList.toggle("active", p.id === `checkinTab-${tabName}`);
  });
}

CapybaraRegistry.registerPage("overview", () => loadOverview());
CapybaraRegistry.registerPage("expenses", () => loadExpenses());
CapybaraRegistry.registerPage("checkins", () => loadCheckins());
CapybaraRegistry.registerPage("schedule", () => loadSchedule(state.viewingWeek));

CapybaraRegistry.registerInit(() => {
  // 首页学委即时搜索
  $("ovStudentSearch").addEventListener("input", (e) => quickSearchStudents(e.target.value));

  // 预算编辑
  $("ovEditBudgetBtn").addEventListener("click", promptEditBudget);
  $("expEditBudgetBtn").addEventListener("click", promptEditBudget);

  // 消费页事件
  $("expMonthSelect").addEventListener("change", (e) => {
    state.expenseMonth = e.target.value;
    loadExpenses();
  });
  $("expCatFilter").addEventListener("change", loadExpenses);
  $("expTypeFilter").addEventListener("change", loadExpenses);
  $("expKeywordInput").addEventListener("input", loadExpenses);
  $("openAddExpenseBtn").addEventListener("click", openAddExpense);

  $("exportExpXlsxBtn").addEventListener("click", () => {
    window.location.href = `/api/expenses/export?month=${encodeURIComponent(state.expenseMonth || "")}&fmt=xlsx`;
  });

  // 消费弹窗提交
  $("expenseForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const editId = $("expEditId").value;
    const payload = {
      tx_date: $("expDate").value,
      tx_time: $("expTime").value || "00:00",
      merchant: $("expMerchant").value.trim(),
      amount: parseFloat($("expAmount").value),
      tx_type: $("expType").value,
      category: $("expCategory").value,
      platform: $("expPlatform").value,
      note: $("expNote").value.trim(),
    };
    try {
      if (editId) {
        await apiJson(`/api/expenses/${editId}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        showToast("账单已更新 ✨");
      } else {
        await apiJson("/api/expenses", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        showToast("记账成功 🍊");
      }
      closeModal("expenseModal");
      if (payload.tx_date.length >= 7) state.expenseMonth = payload.tx_date.slice(0, 7);
      loadExpenses();
    } catch (err) {
      showToast(err.message);
    }
  });

  // OCR 拖拽与点击上传
  const dropZone = $("ocrDropZone");
  const fileInput = $("ocrFileInput");
  dropZone.addEventListener("click", () => fileInput.click());
  fileInput.addEventListener("change", (e) => handleOcrFiles(e.target.files));
  dropZone.addEventListener("dragover", (e) => {
    e.preventDefault();
    dropZone.classList.add("dragover");
  });
  dropZone.addEventListener("dragleave", () => dropZone.classList.remove("dragover"));
  dropZone.addEventListener("drop", (e) => {
    e.preventDefault();
    dropZone.classList.remove("dragover");
    handleOcrFiles(e.dataTransfer.files);
  });

  $("ocrSelectValidBtn").addEventListener("click", () => {
    document.querySelectorAll("#ocrPreviewBody tr[data-ocr-idx]").forEach((tr) => {
      const it = state.ocrDraftItems[Number(tr.dataset.ocrIdx)];
      tr.querySelector(".ocr-chk").checked = Boolean(it?.default_selected);
    });
    updateOcrSelectedCount();
  });
  $("ocrSelectAllBtn").addEventListener("click", () => {
    document.querySelectorAll("#ocrPreviewBody .ocr-chk").forEach((c) => (c.checked = true));
    updateOcrSelectedCount();
  });
  $("ocrUnselectAllBtn").addEventListener("click", () => {
    document.querySelectorAll("#ocrPreviewBody .ocr-chk").forEach((c) => (c.checked = false));
    updateOcrSelectedCount();
  });
  $("confirmOcrImportBtn").addEventListener("click", confirmOcrImport);

  // 打卡页双 Tab
  document.querySelectorAll("[data-checkin-tab]").forEach((btn) => {
    btn.addEventListener("click", () => switchCheckinTab(btn.dataset.checkinTab));
  });

  // 番茄钟控制
  document.querySelectorAll("[data-pomo-min]").forEach((btn) => {
    btn.addEventListener("click", () => setPomoMinutes(Number(btn.dataset.pomoMin)));
  });
  $("pomoStartBtn").addEventListener("click", () => {
    if (state.pomoTimer) {
      stopPomoTimer();
      $("pomoStartBtn").textContent = "继续专注";
      $("pomoStatusPill").textContent = "已暂停";
      return;
    }
    $("pomoStartBtn").textContent = "暂停";
    $("pomoStatusPill").textContent = "专注进行中 🔥";
    $("pomoLuluImg").src = "/static/img/lulu/lulu3d_13_xiaonie03.gif";
    state.pomoTimer = setInterval(() => {
      state.pomoRemainSec -= 1;
      renderPomoClock();
      if (state.pomoRemainSec <= 0) {
        finishPomoAndLog();
      }
    }, 1000);
  });
  $("pomoResetBtn").addEventListener("click", () => setPomoMinutes(Math.round(state.pomoTotalSec / 60)));
  $("pomoFinishLogBtn").addEventListener("click", finishPomoAndLog);

  // 学习打卡提交
  $("studyDate").value = todayIso();
  $("studyForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    try {
      await apiJson("/api/checkins/study", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          checkin_date: $("studyDate").value,
          subject: $("studySubject").value.trim(),
          duration_min: parseInt($("studyDuration").value, 10),
          mood: $("studyMood").value,
          content: $("studyContent").value.trim(),
        }),
      });
      $("studyContent").value = "";
      showToast("学习打卡成功，离学霸又近一步啦 📚");
      loadCheckins();
    } catch (err) {
      showToast(err.message);
    }
  });

  // 跑步打卡提交与配速实时预览
  $("runDate").value = todayIso();
  $("runDistance").addEventListener("input", updateRunPacePreview);
  $("runDuration").addEventListener("input", updateRunPacePreview);
  $("runForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    try {
      const res = await apiJson("/api/checkins/run", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          run_date: $("runDate").value,
          location: $("runLocation").value.trim(),
          distance_km: parseFloat($("runDistance").value),
          duration_min: parseFloat($("runDuration").value),
          note: $("runNote").value.trim(),
        }),
      });
      $("runDistance").value = "";
      $("runDuration").value = "";
      $("runNote").value = "";
      updateRunPacePreview();
      showToast(`跑步打卡成功！本次配速 ${res.pace_text} 🏃‍♂️`);
      loadCheckins();
    } catch (err) {
      showToast(err.message);
    }
  });

  $("editRunGoalBtn").addEventListener("click", async () => {
    const val = await showPromptDialog("请输入本学期跑步总里程目标（公里）：", state.settings.semester_run_goal_km || "100", "number");
    if (val === null) return;
    const num = parseFloat(val);
    if (isNaN(num) || num <= 0) return showToast("请输入大于 0 的目标公里数");
    await apiJson("/api/settings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ semester_run_goal_km: num }),
    });
    state.settings.semester_run_goal_km = String(num);
    showToast(`学期跑步目标已更新为 ${num} km 🏅`);
    loadCheckins();
  });

  // 多学期与课表控制
  $("semesterSelect").addEventListener("change", async (e) => {
    const newId = Number(e.target.value);
    state.activeSemesterId = newId;
    await apiJson(`/api/semesters/${newId}/activate`, { method: "POST" });
    loadSchedule(1, newId);
    showToast("已切换当前激活学期 📅");
  });
  $("openNewSemesterBtn").addEventListener("click", () => {
    const syncStartDate = () => {
      const y = $("newSemYear").value;
      const t = $("newSemTerm").value;
      const m = y.match(/(20\d{2})-(20\d{2})/);
      if (m) {
        $("newSemStart").value = t === "第一学期" ? `${m[1]}-09-07` : `${m[2]}-03-01`;
      }
    };
    $("newSemYear").onchange = syncStartDate;
    $("newSemTerm").onchange = syncStartDate;
    syncStartDate();
    openModal("semesterModal");
  });
  $("semesterForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const semName = `${$("newSemYear").value}${$("newSemTerm").value}`;
    try {
      const res = await apiJson("/api/semesters", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: semName,
          start_date: $("newSemStart").value,
          total_weeks: parseInt($("newSemWeeks").value, 10) || 18,
        }),
      });
      closeModal("semesterModal");
      state.activeSemesterId = res.id;
      showToast(`已创建并切换到「${semName}」✨`);
      loadSchedule(1, res.id);
    } catch (err) {
      showToast(err.message);
    }
  });
  $("schOcrUploadBtn").addEventListener("click", () => $("schOcrFileInput").click());
  $("schOcrFileInput").addEventListener("change", (e) => handleScheduleOcrFile(e.target.files?.[0]));

  // 课表截图支持直接从微信/文件夹拖拽到拖拽条或整个课表页
  const schDrop = $("schOcrDropZone");
  const schPage = $("page-schedule");
  schDrop.addEventListener("click", () => $("schOcrFileInput").click());
  [schDrop, schPage].forEach((zone) => {
    zone.addEventListener("dragover", (e) => {
      e.preventDefault();
      schDrop.classList.add("dragover");
    });
    zone.addEventListener("dragleave", (e) => {
      if (e.target === zone) schDrop.classList.remove("dragover");
    });
    zone.addEventListener("drop", (e) => {
      e.preventDefault();
      schDrop.classList.remove("dragover");
      const files = Array.from(e.dataTransfer?.files || []);
      if (!files.length) return;
      const first = files[0];
      if (first.name.toLowerCase().endsWith(".xlsx") || first.name.toLowerCase().endsWith(".xlsm")) {
        // 拖入 Excel 课表也自动走导入
        const fd = new FormData();
        fd.append("file", first);
        fd.append("semester_id", String(state.activeSemesterId));
        apiJson("/api/schedule/import", { method: "POST", body: fd })
          .then((res) => {
            pushSchUndoBatch(state.activeSemesterId, res.added_ids || []);
            showToast(`已从拖入的 Excel 导入 ${res.added} 门课程（支持一键撤销）📅`);
            loadSchedule(state.viewingWeek, state.activeSemesterId);
          })
          .catch((err) => showToast(err.message));
      } else if (first.type.startsWith("image/") || /\.(jpg|jpeg|png|webp|bmp)$/i.test(first.name)) {
        handleScheduleOcrFile(first);
      } else {
        showToast("请拖入课表图片（JPG/PNG）或课表 Excel 文件哦～");
      }
    });
  });

  // 全局阻止浏览器默认拖放跳转行为，防止拖偏几像素把页面覆盖掉
  window.addEventListener("dragover", (e) => e.preventDefault());
  window.addEventListener("drop", (e) => e.preventDefault());

  // 全局 Ctrl+V 粘贴任意截图直接触发当前页面对应的离线 OCR（消费账单 / 课表 / 绩点）
  document.addEventListener("paste", (e) => {
    const items = Array.from(e.clipboardData?.items || []);
    const imgItem = items.find((it) => it.type && it.type.startsWith("image/"));
    if (!imgItem) return;
    const file = imgItem.getAsFile();
    if (!file) return;
    if (state.currentPage === "schedule") {
      e.preventDefault();
      handleScheduleOcrFile(file);
    } else if (state.currentPage === "expenses") {
      e.preventDefault();
      handleOcrFiles([file]);
    } else if (state.currentPage === "gpa") {
      e.preventDefault();
      handleGpaUploadFile(file);
    }
  });

  $("schOcrTargetWeekInput").addEventListener("input", () => {
    const wk = $("schOcrTargetWeekInput").value.trim();
    if (wk) {
      document.querySelectorAll("#schOcrPreviewBody .sch-weeks").forEach((inp) => (inp.value = wk));
    }
  });
  $("schOcrOnlyThisWeekBtn").addEventListener("click", () => {
    const wk = String($("schOcrTargetWeekInput").value || state.schOcrWeekNumHint || state.viewingWeek || 1);
    document.querySelectorAll("#schOcrPreviewBody .sch-weeks").forEach((inp) => (inp.value = wk));
    showToast(`已将所有课程周次设为「第 ${wk} 周」`);
  });
  $("schOcrAllWeeksBtn").addEventListener("click", () => {
    const targetSemId = Number($("schOcrTargetSem").value) || state.activeSemesterId;
    const semObj = state.semestersList.find((s) => s.id === targetSemId);
    const maxW = semObj?.total_weeks || state.totalWeeks || 18;
    document.querySelectorAll("#schOcrPreviewBody .sch-weeks").forEach((inp) => (inp.value = `1-${maxW}`));
    showToast(`已将所有课程周次设为全学期「1-${maxW}」`);
  });
  $("confirmSchOcrImportBtn").addEventListener("click", confirmScheduleOcrImport);
  $("schExportExcelBtn").addEventListener("click", () => {
    window.location.href = `/api/schedule/export?semester_id=${state.activeSemesterId}`;
  });
  $("schImportExcelBtn").addEventListener("click", () => $("schExcelImportInput").click());
  $("schExcelImportInput").addEventListener("change", async (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    const fd = new FormData();
    fd.append("file", f);
    fd.append("semester_id", String(state.activeSemesterId));
    try {
      const res = await apiJson("/api/schedule/import", { method: "POST", body: fd });
      pushSchUndoBatch(state.activeSemesterId, res.added_ids || []);
      showToast(`已从 Excel 导入 ${res.added} 门课程（支持一键撤销）📅`);
      loadSchedule(state.viewingWeek, state.activeSemesterId);
    } catch (err) {
      showToast(err.message);
    } finally {
      e.target.value = "";
    }
  });

  $("schUndoImportBtn").addEventListener("click", async () => {
    const batch = popSchUndoBatch(state.activeSemesterId);
    if (!batch.length) return showToast("没有可撤销的导入记录");
    try {
      const res = await apiJson("/api/courses/batch-delete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids: batch }),
      });
      showToast(`已一键撤销上次导入的 ${res.deleted} 门课程 ↩️`);
      loadSchedule(state.viewingWeek, state.activeSemesterId);
    } catch (err) {
      showToast(err.message);
    }
  });

  $("schClearSemBtn").addEventListener("click", async () => {
    const semText = $("semesterSelect").selectedOptions?.[0]?.textContent || "当前学期";
    const hasMultiple = (state.semestersList || []).length > 1;
    const msg = hasMultiple
      ? `确定删除整个「${semText}」及其全部课表吗？\n删除后下拉框将不再显示该学期（不会影响其他学期）。`
      : `当前仅剩「${semText}」一个学期，确定清空其全部课程吗？`;
    const ok = await showConfirmDialog(msg, {
      doubleConfirm: true,
      danger: true,
      tag: "⚠️ 高危删除 · 需二次确认",
      okText: hasMultiple ? "删除本学期" : "清空全部课程",
    });
    if (!ok) return;
    try {
      if (hasMultiple) {
        await apiJson(`/api/semesters/${state.activeSemesterId}`, { method: "DELETE" });
        state.activeSemesterId = null;
        showToast(`已删除「${semText}」并从学期下拉框移除 🗑️`);
        loadSchedule(null, null);
      } else {
        const res = await apiJson(`/api/semesters/${state.activeSemesterId}/courses`, { method: "DELETE" });
        showToast(`已清空「${semText}」共 ${res.deleted} 门课程 🗑️`);
        loadSchedule(state.viewingWeek, state.activeSemesterId);
      }
    } catch (err) {
      showToast(err.message);
    }
  });

  $("prevWeekBtn").addEventListener("click", () => {
    if (state.viewingWeek > 1) loadSchedule(state.viewingWeek - 1);
  });
  $("nextWeekBtn").addEventListener("click", () => {
    if (state.viewingWeek < state.totalWeeks) loadSchedule(state.viewingWeek + 1);
  });
  $("weekSelect").addEventListener("change", (e) => loadSchedule(Number(e.target.value)));
  // 回到本周：请求 real_today=1，由后端按真实日期切回真实当前学期 + 真实当前周
  // （浏览历史学期不会污染真实今天所属学期的判断；假期时后端返回 nearest_semester 停靠并给出提示）
  $("backCurrentWeekBtn").addEventListener("click", () => loadSchedule(null, null, true));
  $("openAddCourseBtn").addEventListener("click", openAddCourse);


  document.querySelectorAll("[data-season-mode]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.seasonMode = btn.dataset.seasonMode;
      document.querySelectorAll("[data-season-mode]").forEach((b) => {
        b.classList.toggle("active", b.dataset.seasonMode === state.seasonMode);
      });
      loadSchedule(state.viewingWeek);
    });
  });

  $("courseForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const editId = $("courseEditId").value;
    const payload = {
      course_name: $("courseName").value.trim(),
      weekday: parseInt($("courseWeekday").value, 10),
      weeks_spec: $("courseWeeks").value.trim(),
      start_period: parseInt($("courseStart").value, 10),
      end_period: parseInt($("courseEnd").value, 10),
      location: $("courseLocation").value.trim(),
      color: $("courseColor").value,
      note: $("courseNote").value.trim(),
    };
    try {
      if (editId) {
        await apiJson(`/api/courses/${editId}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        showToast("课程已更新 📅");
      } else {
        payload.semester_id = state.activeSemesterId;
        await apiJson("/api/courses", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        showToast("新课程已添加 📅");
      }
      closeModal("courseModal");
      loadSchedule(state.viewingWeek);
    } catch (err) {
      showToast(err.message);
    }
  });

  $("deleteCourseBtn").addEventListener("click", async () => {
    const id = $("courseEditId").value;
    if (!id) return;
    const ok = await showConfirmDialog("确定删除这门课程安排吗？", {
      doubleConfirm: true,
      danger: true,
      okText: "删除课程",
    });
    if (!ok) return;
    await apiJson(`/api/courses/${id}`, { method: "DELETE" });
    closeModal("courseModal");
    showToast("课程已删除");
    loadSchedule(state.viewingWeek);
  });

  renderPomoClock();
});
