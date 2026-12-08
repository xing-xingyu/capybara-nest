# -*- coding: utf-8 -*-
"""
多学期课表离线 OCR 识图与美化 Excel 导入导出模块（core/ocr_schedule.py）
功能说明：
1. 纯离线 OpenCV + RapidOCR 识别手机/教务系统周课表截图：
   - 自动识别截图顶部的学年学期与周次；
   - 自动定位周一～周日 7 列水平坐标与第 1～11 节垂直坐标；
   - 结合颜色块/空间聚类合并同一门课的多行文字，拆分课程名与 `@地点`，估算起止节次，
     返回结构化课程预览列表，供用户在网页弹窗微调后一键导入当前学期。
2. 支持将整学期课表导出为水豚暖奶油固定美化格式的 Excel (.xlsx)，也支持从 Excel 批量导入课程。
"""

import io
import re
from datetime import datetime
from typing import Any, Dict, List, Optional, Tuple

import cv2
import numpy as np
import openpyxl
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.utils import get_column_letter

from core.ocr_bill import get_ocr_engine

COURSE_COLORS = (
    "#F08A38",
    "#4C9BE8",
    "#9B72CF",
    "#3AAFA9",
    "#E86F8F",
    "#6BBF59",
    "#E9B44C",
    "#B5838D",
    "#5C9EAD",
    "#E07A5F",
)

WEEKDAY_TEXT_MAP = {
    "周一": 1, "星期一": 1, "一": 1,
    "周二": 2, "星期二": 2, "二": 2,
    "周三": 3, "星期三": 3, "三": 3,
    "周四": 4, "星期四": 4, "四": 4,
    "周五": 5, "星期五": 5, "五": 5,
    "周六": 6, "星期六": 6, "六": 6,
    "周日": 7, "星期日": 7, "星期天": 7, "日": 7,
}


def _read_image_unicode(image_path: str) -> np.ndarray:
    """兼容 Windows 中文路径的 OpenCV 图像读取。"""
    data = np.fromfile(image_path, dtype=np.uint8)
    img = cv2.imdecode(data, cv2.IMREAD_COLOR)
    if img is None:
        raise ValueError(f"无法读取课表图片：{image_path}")
    return img


def parse_schedule_screenshot(
    image_path: str,
    default_weeks: str = "1-18",
) -> Dict[str, Any]:
    """
    离线 OCR 解析手机/教务周课表截图（兼容“我的课表”等常见 7 列彩色网格课表）：
    返回识别到的学期标题、周次提示以及课程候选列表。
    """
    img = _read_image_unicode(image_path)
    h, w = img.shape[:2]
    if w > 1100:
        scale = 960.0 / w
        img = cv2.resize(img, (int(w * scale), int(h * scale)), interpolation=cv2.INTER_AREA)
        h, w = img.shape[:2]

    engine = get_ocr_engine()
    ocr_result, _ = engine(img)
    if not ocr_result:
        return {"semester_hint": "", "week_hint": "", "items": []}

    boxes: List[Dict[str, Any]] = []
    for entry in ocr_result:
        pts, text, score = entry[0], str(entry[1]).strip(), float(entry[2])
        if not text or score < 0.30:
            continue
        xs = [float(p[0]) for p in pts]
        ys = [float(p[1]) for p in pts]
        boxes.append(
            {
                "text": text,
                "score": score,
                "x1": min(xs),
                "x2": max(xs),
                "y1": min(ys),
                "y2": max(ys),
                "xc": (min(xs) + max(xs)) / 2.0,
                "yc": (min(ys) + max(ys)) / 2.0,
            }
        )

    semester_hint = ""
    week_hint = ""
    week_num_hint: Optional[int] = None
    day_headers: Dict[int, Dict[str, Any]] = {}
    period_markers: Dict[int, float] = {}

    # 1. 识别学期名、周次、周一~周日列头坐标、左侧 1~11 节行坐标
    for b in boxes:
        txt = b["text"]
        if b["yc"] < h * 0.25:
            m_sem = re.search(r"(20\d{2}-20\d{2}学年第[一二]学期)", txt)
            if m_sem:
                semester_hint = m_sem.group(1)
            m_wk = re.search(r"第\s*(\d{1,2})\s*周", txt)
            if m_wk:
                week_num_hint = int(m_wk.group(1))
                week_hint = f"第{week_num_hint}周"

        if b["yc"] < h * 0.30:
            for k, wd_num in WEEKDAY_TEXT_MAP.items():
                if txt == k or (len(k) >= 2 and k in txt):
                    if wd_num not in day_headers:
                        day_headers[wd_num] = b
                    break

        if b["xc"] < w * 0.12 and b["yc"] > h * 0.18:
            if re.fullmatch(r"([1-9]|1[0-2])", txt):
                p_num = int(txt)
                if p_num not in period_markers:
                    period_markers[p_num] = b["yc"]

    # 2. 推算 7 列的精确水平边界（即使部分表头未被 OCR 识出也可等分补齐）
    grid_top = max((b["y2"] for b in day_headers.values()), default=h * 0.21) + h * 0.006
    grid_bottom = h * 0.91

    if len(day_headers) >= 3:
        # 线性拟合 7 列中心坐标
        xs_obs = np.array([day_headers[d]["xc"] for d in sorted(day_headers)], dtype=float)
        ds_obs = np.array(sorted(day_headers), dtype=float)
        slope, intercept = np.polyfit(ds_obs, xs_obs, 1)
        col_centers = {d: float(slope * d + intercept) for d in range(1, 8)}
        col_width = float(slope)
    else:
        left_margin = w * 0.09
        col_width = (w - left_margin) / 7.0
        col_centers = {d: left_margin + (d - 0.5) * col_width for d in range(1, 8)}

    # 3. 推算 1~11 节的行高与垂直坐标
    if len(period_markers) >= 3:
        ps_obs = np.array(sorted(period_markers), dtype=float)
        ys_obs = np.array([period_markers[p] for p in sorted(period_markers)], dtype=float)
        row_h, y_intercept = np.polyfit(ps_obs, ys_obs, 1)
        row_h = max(20.0, float(row_h))
        period_y = {p: float(row_h * p + y_intercept) for p in range(1, 13)}
    else:
        row_h = (grid_bottom - grid_top) / 10.0
        period_y = {p: grid_top + (p - 0.5) * row_h for p in range(1, 13)}

    def y_to_period(y_val: float) -> int:
        best_p = min(range(1, 12), key=lambda p: abs(period_y[p] - y_val))
        return max(1, min(11, best_p))

    def x_to_weekday(x_val: float) -> Optional[int]:
        best_d = min(range(1, 8), key=lambda d: abs(col_centers[d] - x_val))
        if abs(col_centers[best_d] - x_val) <= col_width * 0.62:
            return best_d
        return None

    # 4. 利用 OpenCV 检测彩色课程块（非白/非浅灰区域）辅助精确划分起止节次与分组文本
    hsv = cv2.cvtColor(img, cv2.COLOR_BGR2HSV)
    # 彩色卡片饱和度较高（S > 38 且亮度适中），底色网格接近纯白（S < 20）
    sat_mask = (hsv[:, :, 1] > 42).astype(np.uint8) * 255
    # 屏蔽顶部标题栏与底部导航栏
    sat_mask[: int(grid_top), :] = 0
    sat_mask[int(grid_bottom) :, :] = 0
    sat_mask[:, : int(col_centers[1] - col_width * 0.55)] = 0

    kernel = cv2.getStructuringElement(cv2.MORPH_RECT, (5, 5))
    sat_mask = cv2.morphologyEx(sat_mask, cv2.MORPH_OPEN, kernel)
    contours, _ = cv2.findContours(sat_mask, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)

    card_rects: List[Tuple[int, int, int, int, int]] = []  # (weekday, x1, y1, x2, y2)
    for cnt in contours:
        rx, ry, rw, rh = cv2.boundingRect(cnt)
        if rw < col_width * 0.45 or rh < row_h * 0.9:
            continue
        wd = x_to_weekday(rx + rw / 2.0)
        if wd is None:
            continue
        card_rects.append((wd, rx, ry, rx + rw, ry + rh))

    # 5. 将 OCR 文本框分配到每个检测到的彩色课程卡片内（若无彩色块则回退按列纵向聚簇）
    items: List[Dict[str, Any]] = []
    used_colors: Dict[str, str] = {}

    def pick_color(name: str) -> str:
        key = name[:4]
        if key not in used_colors:
            used_colors[key] = COURSE_COLORS[len(used_colors) % len(COURSE_COLORS)]
        return used_colors[key]

    def parse_card_text(raw_text: str) -> Tuple[str, str]:
        cleaned = re.sub(r"\s+", " ", raw_text).strip()
        if "@" in cleaned:
            parts = cleaned.split("@", 1)
            cname = parts[0].strip(" .…-")
            loc = parts[1].strip()
        elif "伊滨校区" in cleaned:
            parts = cleaned.split("伊滨校区", 1)
            cname = parts[0].strip(" .…-")
            loc = "伊滨校区" + parts[1].strip()
        else:
            cname = cleaned
            loc = ""
        loc = loc.replace("伊滨校区伊滨校区", "伊滨校区").strip(" .…·")
        # 常见截断课程名智能补全提示
        if cname.lower().startswith("pytho"):
            cname = "Python程序设计"
        elif cname.startswith("数据库系统"):
            cname = "数据库系统"
        elif cname.startswith("计算机组成"):
            cname = "计算机组成原理"
        elif cname.startswith("大学物理"):
            cname = "大学物理"
        elif cname.startswith("大学英语"):
            cname = "大学英语"
        elif cname.startswith("大学体"):
            cname = "大学体育"
        elif cname.startswith("马克思"):
            cname = "马克思主义基本原理"
        elif cname.startswith("形势与政策"):
            cname = "形势与政策"
        elif cname.startswith("高等数"):
            cname = "高等数学"
        elif cname.startswith("面向对象"):
            cname = "面向对象程序设计"
        elif cname.startswith("中国近现代"):
            cname = "中国近现代史纲要"
        elif cname.startswith("离散数"):
            cname = "离散数学"
        elif cname.upper().startswith("HTML5"):
            cname = "HTML5+CSS+JavaScript"
        return cname, loc

    if card_rects:
        card_rects.sort(key=lambda r: (r[0], r[2]))
        for wd, rx1, ry1, rx2, ry2 in card_rects:
            inner = [
                b for b in boxes
                if (rx1 - 6 <= b["xc"] <= rx2 + 6) and (ry1 - 4 <= b["yc"] <= ry2 + 4)
            ]
            if not inner:
                continue
            inner.sort(key=lambda b: (b["yc"], b["x1"]))
            full_text = "".join(b["text"] for b in inner)
            cname, loc = parse_card_text(full_text)
            if not cname:
                continue

            # 由卡片上沿位置与高度/行高比值精确推算起止节次
            sp = y_to_period(ry1 + row_h * 0.45)
            span_est = max(1, min(4, int(round((ry2 - ry1) / row_h))))
            ep = min(11, sp + span_est - 1)

            # 若截图顶部识别到具体周次（如第1周），默认只写入该周，绝不覆盖整学期其他周！
            item_weeks = str(week_num_hint) if week_num_hint else default_weeks
            items.append(
                {
                    "course_name": cname,
                    "weekday": wd,
                    "start_period": sp,
                    "end_period": ep,
                    "location": loc,
                    "weeks_spec": item_weeks,
                    "color": pick_color(cname),
                    "note": f"截图识别({week_hint})" if week_hint else "截图识别",
                }
            )
    else:
        # 兜底策略：无明显彩色卡片时，按列对文字框按垂直间距聚簇
        col_groups: Dict[int, List[Dict[str, Any]]] = {d: [] for d in range(1, 8)}
        for b in boxes:
            if not (grid_top <= b["yc"] <= grid_bottom):
                continue
            wd = x_to_weekday(b["xc"])
            if wd:
                col_groups[wd].append(b)
        for wd, grp in col_groups.items():
            grp.sort(key=lambda b: b["yc"])
            clusters: List[List[Dict[str, Any]]] = []
            for b in grp:
                if not clusters or (b["y1"] - clusters[-1][-1]["y2"]) > row_h * 0.55:
                    clusters.append([b])
                else:
                    clusters[-1].append(b)
            for cl in clusters:
                full_text = "".join(b["text"] for b in cl)
                cname, loc = parse_card_text(full_text)
                if len(cname) < 2:
                    continue
                sp = y_to_period(cl[0]["yc"])
                ep = min(11, max(sp + 1, y_to_period(cl[-1]["yc"])))
                items.append(
                    {
                        "course_name": cname,
                        "weekday": wd,
                        "start_period": sp,
                        "end_period": ep,
                        "location": loc,
                        "weeks_spec": default_weeks,
                        "color": pick_color(cname),
                        "note": "截图识别",
                    }
                )

    return {
        "semester_hint": semester_hint,
        "week_hint": week_hint,
        "week_num_hint": week_num_hint,
        "items": items,
        "count": len(items),
    }


def export_schedule_to_xlsx_bytes(
    courses: List[Dict[str, Any]],
    semester_name: str,
) -> bytes:
    """将整学期课程清单导出为水豚暖奶油固定美化格式 Excel (.xlsx)。"""
    wb = openpyxl.Workbook()
    ws = wb.active
    ws.title = "学期课程总表"

    font_title = Font(name="Microsoft YaHei", size=14, bold=True, color="462A19")
    font_sub = Font(name="Microsoft YaHei", size=10, color="866045")
    font_header = Font(name="Microsoft YaHei", size=11, bold=True, color="FFFFFF")
    font_body = Font(name="Microsoft YaHei", size=10, color="462A19")

    fill_title = PatternFill("solid", fgColor="FFE8CC")
    fill_sub = PatternFill("solid", fgColor="FFF6EA")
    fill_header = PatternFill("solid", fgColor="E87A35")
    fill_a = PatternFill("solid", fgColor="FFFFFF")
    fill_b = PatternFill("solid", fgColor="FFF8EE")

    thin = Side(style="thin", color="E5C39C")
    border = Border(left=thin, right=thin, top=thin, bottom=thin)
    align_c = Alignment(horizontal="center", vertical="center")
    align_l = Alignment(horizontal="left", vertical="center")

    ws.merge_cells("A1:G1")
    ws["A1"] = f"水豚小窝 · {semester_name} 课程总表"
    ws["A1"].font = font_title
    ws["A1"].fill = fill_title
    ws["A1"].alignment = align_c
    ws.row_dimensions[1].height = 34

    ws.merge_cells("A2:G2")
    ws["A2"] = f"导出时间：{datetime.now().strftime('%Y-%m-%d %H:%M')}   |   共 {len(courses)} 条排课记录（支持直接重新导入系统）"
    ws["A2"].font = font_sub
    ws["A2"].fill = fill_sub
    ws["A2"].alignment = align_c
    ws.row_dimensions[2].height = 24

    headers = ["课程名称", "星期(1-7)", "开始节次", "结束节次", "上课地点", "周次规则", "备注"]
    ws.row_dimensions[3].height = 28
    for ci, h in enumerate(headers, start=1):
        c = ws.cell(row=3, column=ci, value=h)
        c.font = font_header
        c.fill = fill_header
        c.alignment = align_c
        c.border = border
    ws.freeze_panes = "A4"

    for idx, course in enumerate(courses, start=1):
        r = 3 + idx
        ws.row_dimensions[r].height = 23
        fill = fill_a if idx % 2 == 1 else fill_b
        vals = [
            course.get("course_name", ""),
            int(course.get("weekday", 1)),
            int(course.get("start_period", 1)),
            int(course.get("end_period", 2)),
            course.get("location", ""),
            course.get("weeks_spec", "1-18"),
            course.get("note", ""),
        ]
        for ci, v in enumerate(vals, start=1):
            c = ws.cell(row=r, column=ci, value=v)
            c.font = font_body
            c.fill = fill
            c.border = border
            c.alignment = align_l if ci in (1, 5, 7) else align_c

    for ci, width in enumerate([24, 12, 11, 11, 28, 16, 22], start=1):
        ws.column_dimensions[get_column_letter(ci)].width = width

    buf = io.BytesIO()
    wb.save(buf)
    return buf.getvalue()


def import_schedule_from_excel(file_path: str) -> List[Dict[str, Any]]:
    """从导出的或自定义的课程 Excel (.xlsx) 批量解析课程列表。"""
    wb = openpyxl.load_workbook(file_path, data_only=True)
    ws = wb.active
    rows = [[("" if c is None else str(c).strip()) for c in r] for r in ws.iter_rows(values_only=True)]
    wb.close()

    header_idx = -1
    col_map = {"name": 0, "weekday": 1, "start": 2, "end": 3, "loc": 4, "weeks": 5, "note": 6}
    for idx in range(min(6, len(rows))):
        joined = "".join(rows[idx])
        if "课程" in joined and ("星期" in joined or "节" in joined):
            header_idx = idx
            for ci, cell in enumerate(rows[idx]):
                if "课程" in cell:
                    col_map["name"] = ci
                elif "星期" in cell or "周几" in cell:
                    col_map["weekday"] = ci
                elif "开始" in cell:
                    col_map["start"] = ci
                elif "结束" in cell:
                    col_map["end"] = ci
                elif "地点" in cell or "教室" in cell:
                    col_map["loc"] = ci
                elif "周次" in cell:
                    col_map["weeks"] = ci
                elif "备注" in cell:
                    col_map["note"] = ci
            break

    start_r = header_idx + 1 if header_idx >= 0 else 0
    items: List[Dict[str, Any]] = []
    color_map: Dict[str, str] = {}

    for r in rows[start_r:]:
        if not any(r):
            continue
        def getc(k: str) -> str:
            i = col_map.get(k, -1)
            return r[i] if 0 <= i < len(r) else ""

        name = getc("name")
        if not name or "课程名称" in name:
            continue
        wd_raw = getc("weekday")
        wd = WEEKDAY_TEXT_MAP.get(wd_raw, int(wd_raw) if wd_raw.isdigit() else 1)
        sp = int(getc("start")) if getc("start").isdigit() else 1
        ep = int(getc("end")) if getc("end").isdigit() else min(11, sp + 1)
        weeks = getc("weeks") or "1-18"
        loc = getc("loc")
        note = getc("note")
        if name not in color_map:
            color_map[name] = COURSE_COLORS[len(color_map) % len(COURSE_COLORS)]
        items.append(
            {
                "course_name": name,
                "weekday": max(1, min(7, wd)),
                "start_period": max(1, min(11, sp)),
                "end_period": max(sp, min(11, ep)),
                "location": loc,
                "weeks_spec": weeks,
                "color": color_map[name],
                "note": note,
            }
        )
    return items
