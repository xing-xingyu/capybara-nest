# -*- coding: utf-8 -*-
"""
数据分析与可视化模块（core/analytics.py）
功能说明：
1. 使用 pandas 进行消费账单、学习打卡、跑步打卡的分组聚合、描述性统计（总额、均值、最值、占比）。
2. 使用 math 模块精确计算跑步配速（分/公里）与卡路里估算。
3. 使用 while 循环统计学习/跑步连续打卡天数（Streak）。
4. 使用 matplotlib 绘制暖奶油水豚配色的中文高清统计图表，并转为 Base64 图片流供前端展示。
5. 支持一键将月度消费账单导出为 Excel (.xlsx) 或 CSV (.csv) 报表。
"""

import base64
import io
import math
import re
from datetime import date, datetime, timedelta
from typing import Any, Dict, List, Optional

import matplotlib
import pandas as pd

# 使用无界面 Agg 后端，确保在 Flask 多线程和 PyInstaller 打包环境下稳定绘图
matplotlib.use("Agg")
import matplotlib.pyplot as plt

# 配置中文字体，避免图表中文字显示为方块
plt.rcParams["font.sans-serif"] = ["Microsoft YaHei", "SimHei", "PingFang SC", "DejaVu Sans"]
plt.rcParams["axes.unicode_minus"] = False

# 旧账单可能带有 Emoji，绘图时移除这些符号以兼容中文字体。
_CHART_EMOJI = re.compile(
    r"[#*0-9]\ufe0f?\u20e3|"
    r"[\U0001f000-\U0001faff\u2600-\u27bf\u200d\ufe0e\ufe0f\U000e0020-\U000e007f]"
)

# 水豚温泉暖奶油图表色板
CAPY_PALETTE = [
    "#E87A35",  # 小橘子橙
    "#4C9BE8",  # 温泉晴空蓝
    "#E86F8F",  # 樱花暖粉
    "#3AAFA9",  # 青瓷薄荷
    "#E9B44C",  # 奶油蜂蜜黄
    "#9B72CF",  # 温柔香芋紫
    "#6BBF59",  # 橘叶嫩绿
    "#B5838D",  # 豆沙暖棕
    "#8B6347",  # 焦糖咖啡
]


def format_pace(distance_km: float, duration_min: float) -> str:
    """
    使用 math 模块计算跑步配速（每公里耗时）。
    示例：distance_km=5.0, duration_min=26.8 -> "5'22\"/km"
    """
    if distance_km <= 0 or duration_min <= 0:
        return "--'--\"/km"
    total_seconds_per_km = (duration_min * 60.0) / distance_km
    minutes = math.floor(total_seconds_per_km / 60.0)
    seconds = int(round(total_seconds_per_km - minutes * 60.0))
    if seconds == 60:
        minutes += 1
        seconds = 0
    return f"{minutes}'{seconds:02d}\"/km"


def calc_streak_days(date_strings: List[str], today: Optional[date] = None) -> int:
    """
    使用 while 循环计算连续打卡天数（若今天还没打卡但昨天打了，仍保留连续记录）。
    """
    if not date_strings:
        return 0
    today = today or date.today()
    date_set = set(date_strings)

    cursor = today
    if cursor.strftime("%Y-%m-%d") not in date_set:
        cursor = today - timedelta(days=1)
        if cursor.strftime("%Y-%m-%d") not in date_set:
            return 0

    streak = 0
    while cursor.strftime("%Y-%m-%d") in date_set:
        streak += 1
        cursor -= timedelta(days=1)
    return streak


def _fig_to_base64(fig: plt.Figure) -> str:
    """将 matplotlib 图像对象编码为 data:image/png;base64 字符串并释放内存。"""
    buf = io.BytesIO()
    fig.savefig(buf, format="png", dpi=140, bbox_inches="tight", facecolor=fig.get_facecolor())
    plt.close(fig)
    buf.seek(0)
    encoded = base64.b64encode(buf.read()).decode("ascii")
    return f"data:image/png;base64,{encoded}"


def _empty_chart_base64(title: str, hint: str = "暂无数据，请添加第一条记录") -> str:
    """无数据时绘制温暖的占位图表。"""
    fig, ax = plt.subplots(figsize=(6.4, 3.6))
    fig.patch.set_facecolor("#FFFBF4")
    ax.set_facecolor("#FFFBF4")
    ax.axis("off")
    ax.text(0.5, 0.58, title, ha="center", va="center", fontsize=13, fontweight="bold", color="#462A19")
    ax.text(0.5, 0.40, hint, ha="center", va="center", fontsize=10.5, color="#8B6347")
    return _fig_to_base64(fig)


def analyze_expenses(
    expenses: List[Dict[str, Any]],
    month: str,
    monthly_budget: float = 1500.0,
) -> Dict[str, Any]:
    """
    使用 pandas 与 matplotlib 计算消费核心统计指标并生成双可视化图表：
    - 当 month == "全部" 时：汇总全部月份的累计支出/收入，左侧绘制「各月消费支出趋势图」，右侧绘制「全部月份消费分类占比图」；
    - 当指定单个月份（如 "2026-12"）时：汇总该月数据，左侧绘制「每日消费支出趋势图」，右侧绘制「该月消费分类占比图」。
    """
    is_all = (month == "全部")
    month_rows = list(expenses) if is_all else [e for e in expenses if str(e.get("tx_date", "")).startswith(month)]
    spend_rows = [e for e in month_rows if e.get("tx_type") == "支出"]
    income_rows = [e for e in month_rows if e.get("tx_type") == "收入"]

    total_spend = round(sum(float(e["amount"]) for e in spend_rows), 2)
    total_income = round(sum(float(e["amount"]) for e in income_rows), 2)

    distinct_months = sorted({str(e.get("tx_date", ""))[:7] for e in month_rows if len(str(e.get("tx_date", ""))) >= 7})
    month_count = max(1, len(distinct_months)) if is_all else 1
    budget_val = round(max(1.0, float(monthly_budget)) * month_count, 2)
    budget_ratio = round((total_spend / budget_val) * 100.0, 1)
    remaining = round(budget_val - total_spend, 2)
    is_over_budget = total_spend > budget_val

    avg_spend = round(total_spend / len(spend_rows), 2) if spend_rows else 0.0
    max_spend = round(max((float(e["amount"]) for e in spend_rows), default=0.0), 2)

    # 图表 1：支出趋势图（全部月份按月汇总；单月按日汇总）
    if spend_rows:
        df = pd.DataFrame(spend_rows)
        df["amount"] = df["amount"].astype(float)

        fig, ax = plt.subplots(figsize=(6.8, 3.6))
        fig.patch.set_facecolor("#FFFBF4")
        ax.set_facecolor("#FFFDF9")

        if is_all:
            df["ym"] = df["tx_date"].str.slice(0, 7)
            grouped = df.groupby("ym", as_index=False)["amount"].sum().sort_values("ym")
            x_labels = [f"{ym}月" for ym in grouped["ym"]]
            y_vals = grouped["amount"].tolist()
            trend_title = "全部月份 · 各月消费支出趋势"
        else:
            df["day"] = df["tx_date"].str.slice(8, 10)
            grouped = df.groupby("day", as_index=False)["amount"].sum().sort_values("day")
            x_labels = [f"{int(d)}日" for d in grouped["day"]]
            y_vals = grouped["amount"].tolist()
            trend_title = f"{month} 每日消费支出趋势"

        bars = ax.bar(x_labels, y_vals, color="#F39A50", alpha=0.82, width=0.52, edgecolor="#CC5E1E", linewidth=0.8)
        ax.plot(x_labels, y_vals, color="#CC5E1E", marker="o", linewidth=2.0, markersize=5)

        for bar, val in zip(bars, y_vals):
            ax.text(
                bar.get_x() + bar.get_width() / 2,
                val + max(y_vals) * 0.03,
                f"¥{val:.0f}",
                ha="center",
                va="bottom",
                fontsize=8.5,
                color="#5C361E",
            )

        ax.set_title(trend_title, fontsize=12, fontweight="bold", color="#462A19", pad=12)
        ax.set_ylabel("金额（元）", fontsize=9.5, color="#8B6347")
        ax.grid(axis="y", linestyle="--", alpha=0.35, color="#D3A372")
        ax.spines["top"].set_visible(False)
        ax.spines["right"].set_visible(False)
        ax.spines["left"].set_color("#D3A372")
        ax.spines["bottom"].set_color("#D3A372")
        ax.tick_params(colors="#6A452B", labelsize=9)
        if len(x_labels) > 10:
            plt.setp(ax.get_xticklabels(), rotation=35, ha="right")
        trend_chart = _fig_to_base64(fig)

        # 图表 2：消费分类占比环形图
        cat_df = df.groupby("category", as_index=False)["amount"].sum().sort_values("amount", ascending=False)
        fig2, ax2 = plt.subplots(figsize=(6.2, 3.6))
        fig2.patch.set_facecolor("#FFFBF4")
        ax2.set_facecolor("#FFFBF4")

        colors = [CAPY_PALETTE[i % len(CAPY_PALETTE)] for i in range(len(cat_df))]
        wedges, texts, autotexts = ax2.pie(
            cat_df["amount"],
            labels=[_CHART_EMOJI.sub("", str(category)).strip() or "未命名分类" for category in cat_df["category"]],
            colors=colors,
            autopct="%1.1f%%",
            startangle=135,
            pctdistance=0.76,
            wedgeprops={"width": 0.44, "edgecolor": "#FFFBF4", "linewidth": 2},
            textprops={"fontsize": 9, "color": "#462A19"},
        )
        for at in autotexts:
            at.set_color("#FFFFFF")
            at.set_fontweight("bold")
            at.set_fontsize(8.5)
        ax2.text(0, 0.06, "累计总支出" if is_all else "本月总支出", ha="center", va="center", fontsize=9, color="#8B6347")
        ax2.text(0, -0.14, f"¥{total_spend:.2f}", ha="center", va="center", fontsize=12, fontweight="bold", color="#CC5E1E")
        ax2.set_title("全部月份 消费分类占比" if is_all else f"{month} 消费分类占比", fontsize=12, fontweight="bold", color="#462A19", pad=10)
        category_chart = _fig_to_base64(fig2)

        category_breakdown = [
            {
                "category": row["category"],
                "amount": round(float(row["amount"]), 2),
                "ratio": round(float(row["amount"]) / total_spend * 100.0, 1) if total_spend > 0 else 0.0,
            }
            for _, row in cat_df.iterrows()
        ]
    else:
        title_prefix = "全部月份" if is_all else month
        trend_chart = _empty_chart_base64(f"{title_prefix} 消费支出趋势", "暂无支出记录，可上传账单截图或手动记账")
        category_chart = _empty_chart_base64(f"{title_prefix} 消费分类占比", "添加支出记录后显示分类占比")
        category_breakdown = []

    return {
        "month": month,
        "is_all_months": is_all,
        "month_count": month_count,
        "total_spend": total_spend,
        "total_income": total_income,
        "net_balance": round(total_income - total_spend, 2),
        "spend_count": len(spend_rows),
        "total_count": len(month_rows),
        "avg_spend": avg_spend,
        "max_spend": max_spend,
        "monthly_budget": budget_val,
        "single_month_budget": max(1.0, float(monthly_budget)),
        "budget_ratio": budget_ratio,
        "remaining_budget": remaining,
        "is_over_budget": is_over_budget,
        "category_breakdown": category_breakdown,
        "trend_chart": trend_chart,
        "category_chart": category_chart,
    }


def analyze_checkins(
    study_rows: List[Dict[str, Any]],
    run_rows: List[Dict[str, Any]],
    semester_run_goal_km: float = 100.0,
) -> Dict[str, Any]:
    """
    统计学习打卡与跑步打卡核心指标，并生成 matplotlib 趋势可视化图表。
    """
    today_str = date.today().strftime("%Y-%m-%d")
    study_total_min = sum(int(r["duration_min"]) for r in study_rows)
    study_today_min = sum(int(r["duration_min"]) for r in study_rows if r["checkin_date"] == today_str)
    study_streak = calc_streak_days([r["checkin_date"] for r in study_rows])

    run_total_km = round(sum(float(r["distance_km"]) for r in run_rows), 2)
    run_total_min = round(sum(float(r["duration_min"]) for r in run_rows), 1)
    run_today_km = round(sum(float(r["distance_km"]) for r in run_rows if r["run_date"] == today_str), 2)
    run_streak = calc_streak_days([r["run_date"] for r in run_rows])
    run_avg_pace = format_pace(run_total_km, run_total_min) if run_total_km > 0 else "--'--\"/km"
    goal_km = max(1.0, float(semester_run_goal_km))
    run_goal_pct = round(min(100.0, (run_total_km / goal_km) * 100.0), 1)

    # 图表 1：学习时长趋势柱状图（最近 10 个打卡日）
    if study_rows:
        sdf = pd.DataFrame(study_rows)
        sdf["duration_min"] = sdf["duration_min"].astype(int)
        daily_s = sdf.groupby("checkin_date", as_index=False)["duration_min"].sum().sort_values("checkin_date").tail(10)

        fig, ax = plt.subplots(figsize=(6.4, 3.3))
        fig.patch.set_facecolor("#FFFBF4")
        ax.set_facecolor("#FFFDF9")

        labels = [d[5:] for d in daily_s["checkin_date"]]
        vals = daily_s["duration_min"].tolist()
        bars = ax.bar(labels, vals, color="#4C9BE8", alpha=0.85, width=0.52, edgecolor="#2F72B8", linewidth=0.8)
        for bar, v in zip(bars, vals):
            ax.text(bar.get_x() + bar.get_width() / 2, v + max(vals) * 0.03, f"{v}分", ha="center", va="bottom", fontsize=8.5, color="#334E68")
        ax.set_title("每日学习专注时长统计（分钟）", fontsize=11.5, fontweight="bold", color="#462A19", pad=10)
        ax.set_ylabel("分钟", fontsize=9.5, color="#8B6347")
        ax.grid(axis="y", linestyle="--", alpha=0.35, color="#D3A372")
        ax.spines["top"].set_visible(False)
        ax.spines["right"].set_visible(False)
        ax.tick_params(colors="#6A452B", labelsize=9)
        study_chart = _fig_to_base64(fig)
    else:
        study_chart = _empty_chart_base64("每日学习专注时长统计", "完成学习打卡或番茄钟后显示专注时长")

    # 图表 2：跑步距离与配速双轴趋势图（最近 10 次）
    if run_rows:
        rdf = pd.DataFrame(run_rows).sort_values("run_date").tail(10)
        rdf["distance_km"] = rdf["distance_km"].astype(float)
        rdf["duration_min"] = rdf["duration_min"].astype(float)
        rdf["pace_min"] = rdf["duration_min"] / rdf["distance_km"].replace(0, 1)

        fig2, ax1 = plt.subplots(figsize=(6.4, 3.3))
        fig2.patch.set_facecolor("#FFFBF4")
        ax1.set_facecolor("#FFFDF9")

        labels = [d[5:] for d in rdf["run_date"]]
        dists = rdf["distance_km"].tolist()
        paces = rdf["pace_min"].tolist()

        bars = ax1.bar(labels, dists, color="#F08A38", alpha=0.82, width=0.48, label="跑步距离（公里）")
        for bar, d in zip(bars, dists):
            ax1.text(bar.get_x() + bar.get_width() / 2, d + max(dists) * 0.03, f"{d:.1f}k", ha="center", va="bottom", fontsize=8.5, color="#5C361E")
        ax1.set_ylabel("距离（公里）", fontsize=9.5, color="#CC5E1E")
        ax1.tick_params(axis="y", colors="#CC5E1E", labelsize=9)
        ax1.tick_params(axis="x", colors="#6A452B", labelsize=9)
        ax1.grid(axis="y", linestyle="--", alpha=0.32, color="#D3A372")
        ax1.spines["top"].set_visible(False)

        ax2 = ax1.twinx()
        ax2.plot(labels, paces, color="#3AAFA9", marker="s", linewidth=2.0, markersize=5, label="配速（分钟／公里）")
        ax2.set_ylabel("配速（分钟/公里）", fontsize=9.5, color="#267D78")
        ax2.tick_params(axis="y", colors="#267D78", labelsize=9)
        ax2.spines["top"].set_visible(False)

        ax1.set_title("跑步距离与配速趋势", fontsize=11.5, fontweight="bold", color="#462A19", pad=10)
        run_chart = _fig_to_base64(fig2)
    else:
        run_chart = _empty_chart_base64("跑步距离与配速趋势", "添加跑步记录后显示距离和配速")

    return {
        "study": {
            "total_min": study_total_min,
            "total_hours": round(study_total_min / 60.0, 1),
            "today_min": study_today_min,
            "count": len(study_rows),
            "streak_days": study_streak,
            "chart": study_chart,
        },
        "run": {
            "total_km": run_total_km,
            "total_min": run_total_min,
            "today_km": run_today_km,
            "count": len(run_rows),
            "streak_days": run_streak,
            "avg_pace": run_avg_pace,
            "goal_km": goal_km,
            "goal_pct": run_goal_pct,
            "chart": run_chart,
        },
    }


def export_expenses_bytes(
    expenses: List[Dict[str, Any]],
    fmt: str = "xlsx",
    period_label: str = "全部月份",
) -> bytes:
    """
    导出美化版消费账单报表：
    - 默认生成固定水豚暖奶油美化格式的 Excel (.xlsx)，包含两个工作表：
      1)「消费账单明细」：大标题、统计副标题、暖橘色冻结表头、斑马纹、红/绿收支配色、货币格式与公式合计行；
      2)「分类汇总统计」：按消费分类汇总笔数、金额及占比。
    """
    from openpyxl import Workbook
    from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
    from openpyxl.utils import get_column_letter

    columns = ["tx_date", "tx_time", "merchant", "tx_type", "amount", "category", "platform", "note"]
    headers_cn = ["日期", "时间", "商户 / 消费项目", "收支类型", "金额 (元)", "消费分类", "来源平台", "备注"]

    if fmt == "csv":
        df = pd.DataFrame(expenses)[columns] if expenses else pd.DataFrame(columns=columns)
        df.columns = headers_cn
        return df.to_csv(index=False).encode("utf-8-sig")

    wb = Workbook()

    # 统一定义水豚温泉暖奶油 Excel 美化样式
    font_title = Font(name="Microsoft YaHei", size=14, bold=True, color="462A19")
    font_sub = Font(name="Microsoft YaHei", size=10, color="866045")
    font_header = Font(name="Microsoft YaHei", size=11, bold=True, color="FFFFFF")
    font_body = Font(name="Microsoft YaHei", size=10, color="462A19")
    font_spend = Font(name="Microsoft YaHei", size=10, bold=True, color="C93A35")
    font_income = Font(name="Microsoft YaHei", size=10, bold=True, color="2E8B57")
    font_total = Font(name="Microsoft YaHei", size=11, bold=True, color="462A19")

    fill_title = PatternFill("solid", fgColor="FFE8CC")
    fill_sub = PatternFill("solid", fgColor="FFF6EA")
    fill_header = PatternFill("solid", fgColor="E87A35")
    fill_zebra_a = PatternFill("solid", fgColor="FFFFFF")
    fill_zebra_b = PatternFill("solid", fgColor="FFF8EE")
    fill_total = PatternFill("solid", fgColor="FDE4C8")

    thin_side = Side(style="thin", color="E5C39C")
    med_orange = Side(style="medium", color="E87A35")
    border_cell = Border(left=thin_side, right=thin_side, top=thin_side, bottom=thin_side)
    border_total = Border(left=thin_side, right=thin_side, top=med_orange, bottom=med_orange)

    align_center = Alignment(horizontal="center", vertical="center")
    align_left = Alignment(horizontal="left", vertical="center")
    align_right = Alignment(horizontal="right", vertical="center")

    # ==================== Sheet 1：消费账单明细 ====================
    ws = wb.active
    ws.title = "消费账单明细"
    ws.views.sheetView[0].showGridLines = True

    total_spend = sum(float(e["amount"]) for e in expenses if e.get("tx_type") == "支出")
    total_income = sum(float(e["amount"]) for e in expenses if e.get("tx_type") == "收入")
    net_val = total_income - total_spend

    # 第 1 行：合并大标题
    ws.merge_cells("A1:H1")
    ws["A1"] = f"水豚小窝 · 消费账单明细报表（{period_label}）"
    ws["A1"].font = font_title
    ws["A1"].fill = fill_title
    ws["A1"].alignment = align_center
    ws.row_dimensions[1].height = 34

    # 第 2 行：统计副标题
    ws.merge_cells("A2:H2")
    now_str = datetime.now().strftime("%Y-%m-%d %H:%M")
    ws["A2"] = (
        f"导出时间：{now_str}   |   共 {len(expenses)} 条记录   |   "
        f"总支出：¥{total_spend:,.2f}   |   总收入：¥{total_income:,.2f}   |   净结余：¥{net_val:,.2f}"
    )
    ws["A2"].font = font_sub
    ws["A2"].fill = fill_sub
    ws["A2"].alignment = align_center
    ws.row_dimensions[2].height = 24

    # 第 3 行：暖橘色表头
    ws.row_dimensions[3].height = 28
    for col_idx, header_text in enumerate(headers_cn, start=1):
        cell = ws.cell(row=3, column=col_idx, value=header_text)
        cell.font = font_header
        cell.fill = fill_header
        cell.alignment = align_center
        cell.border = border_cell

    # 冻结前 3 行，方便滚动查看
    ws.freeze_panes = "A4"

    # 写入明细数据行
    start_row = 4
    for idx, item in enumerate(expenses):
        row_num = start_row + idx
        ws.row_dimensions[row_num].height = 23
        row_fill = fill_zebra_a if idx % 2 == 0 else fill_zebra_b
        is_income = item.get("tx_type") == "收入"

        values = [
            str(item.get("tx_date", "")),
            str(item.get("tx_time", "")),
            str(item.get("merchant", "")),
            str(item.get("tx_type", "支出")),
            round(float(item.get("amount", 0)), 2),
            str(item.get("category", "其他消费")),
            str(item.get("platform", "手动录入")),
            str(item.get("note", "")),
        ]

        for col_idx, val in enumerate(values, start=1):
            c = ws.cell(row=row_num, column=col_idx, value=val)
            c.fill = row_fill
            c.border = border_cell
            if col_idx == 5:
                c.font = font_income if is_income else font_spend
                c.number_format = '¥#,##0.00'
                c.alignment = align_right
            elif col_idx in (3, 8):
                c.font = font_body
                c.alignment = align_left
            else:
                c.font = font_income if (col_idx == 4 and is_income) else (font_spend if col_idx == 4 else font_body)
                c.alignment = align_center

    # 底部自动合计行（采用 Excel SUMIF 公式）
    last_data_row = start_row + len(expenses) - 1
    sum_row = last_data_row + 1 if expenses else start_row
    ws.row_dimensions[sum_row].height = 28
    for col_idx in range(1, 9):
        c = ws.cell(row=sum_row, column=col_idx)
        c.fill = fill_total
        c.border = border_total
        c.font = font_total
        c.alignment = align_center

    ws.cell(row=sum_row, column=1, value="合计统计")
    ws.cell(row=sum_row, column=3, value=f"支出笔数：{sum(1 for e in expenses if e.get('tx_type') == '支出')} 笔").alignment = align_left
    ws.cell(row=sum_row, column=4, value="总支出")
    amt_cell = ws.cell(row=sum_row, column=5)
    if expenses:
        amt_cell.value = f'=SUMIF(D{start_row}:D{last_data_row},"支出",E{start_row}:E{last_data_row})'
    else:
        amt_cell.value = 0.0
    amt_cell.number_format = '¥#,##0.00'
    amt_cell.alignment = align_right
    amt_cell.font = Font(name="Microsoft YaHei", size=11, bold=True, color="C93A35")
    ws.cell(row=sum_row, column=6, value="总收入")
    inc_cell = ws.cell(row=sum_row, column=7)
    if expenses:
        inc_cell.value = f'=SUMIF(D{start_row}:D{last_data_row},"收入",E{start_row}:E{last_data_row})'
    else:
        inc_cell.value = 0.0
    inc_cell.number_format = '¥#,##0.00'
    inc_cell.alignment = align_right
    inc_cell.font = Font(name="Microsoft YaHei", size=11, bold=True, color="2E8B57")

    # 固定舒适列宽
    col_widths = [14, 9, 32, 11, 14, 14, 12, 24]
    for i, w in enumerate(col_widths, start=1):
        ws.column_dimensions[get_column_letter(i)].width = w

    # ==================== Sheet 2：分类汇总统计 ====================
    ws2 = wb.create_sheet(title="分类汇总统计")
    ws2.merge_cells("A1:D1")
    ws2["A1"] = f"支出分类汇总统计（{period_label}）"
    ws2["A1"].font = font_title
    ws2["A1"].fill = fill_title
    ws2["A1"].alignment = align_center
    ws2.row_dimensions[1].height = 32

    cat_headers = ["消费分类", "支出笔数", "累计支出 (元)", "占比"]
    ws2.row_dimensions[2].height = 26
    for i, h in enumerate(cat_headers, start=1):
        c = ws2.cell(row=2, column=i, value=h)
        c.font = font_header
        c.fill = fill_header
        c.alignment = align_center
        c.border = border_cell
    ws2.freeze_panes = "A3"

    spend_only = [e for e in expenses if e.get("tx_type") == "支出"]
    cat_agg: Dict[str, List[float]] = {}
    for e in spend_only:
        cat = str(e.get("category", "其他消费"))
        cat_agg.setdefault(cat, []).append(float(e["amount"]))
    cat_sorted = sorted(cat_agg.items(), key=lambda kv: sum(kv[1]), reverse=True)

    for idx, (cat, vals) in enumerate(cat_sorted):
        r = 3 + idx
        ws2.row_dimensions[r].height = 23
        fill = fill_zebra_a if idx % 2 == 0 else fill_zebra_b
        cat_sum = round(sum(vals), 2)
        ratio = (cat_sum / total_spend) if total_spend > 0 else 0.0

        row_vals = [cat, len(vals), cat_sum, ratio]
        for ci, v in enumerate(row_vals, start=1):
            c = ws2.cell(row=r, column=ci, value=v)
            c.fill = fill
            c.border = border_cell
            c.font = font_body
            if ci == 3:
                c.number_format = '¥#,##0.00'
                c.alignment = align_right
                c.font = font_spend
            elif ci == 4:
                c.number_format = "0.0%"
                c.alignment = align_right
            else:
                c.alignment = align_center

    sum_r2 = 3 + len(cat_sorted)
    ws2.row_dimensions[sum_r2].height = 26
    for ci in range(1, 5):
        c = ws2.cell(row=sum_r2, column=ci)
        c.fill = fill_total
        c.border = border_total
        c.font = font_total
        c.alignment = align_center
    ws2.cell(row=sum_r2, column=1, value="总计")
    ws2.cell(row=sum_r2, column=2, value=f"=SUM(B3:B{sum_r2 - 1})" if cat_sorted else 0)
    c_sum = ws2.cell(row=sum_r2, column=3, value=f"=SUM(C3:C{sum_r2 - 1})" if cat_sorted else 0.0)
    c_sum.number_format = '¥#,##0.00'
    c_sum.alignment = align_right
    c_pct = ws2.cell(row=sum_r2, column=4, value=1.0 if cat_sorted else 0.0)
    c_pct.number_format = "0.0%"
    c_pct.alignment = align_right

    for i, w in enumerate([18, 14, 18, 14], start=1):
        ws2.column_dimensions[get_column_letter(i)].width = w

    buf = io.BytesIO()
    wb.save(buf)
    return buf.getvalue()
