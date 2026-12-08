# -*- coding: utf-8 -*-
"""
洛阳师范学院学分绩点（GPA）与综合测评智算引擎（core/gpa_engine.py）

核心算法严格对齐洛阳师范学院官方综测标准与学长参考实现（LYNU-ZongCe-Calculator）：
1. 单科成绩学分绩点：
   - 未修/留空 -> 0（不计入挂科）
   - 分数 < 60 -> 0（记录挂科）
   - 分数 >= 60 -> ((分数 - 50) / 10) * 该科学分
2. 量化成绩与量化绩点（固定 3.0 学分/学期）：
   - 最终二课量化 = min(二课量化原始值, 100)
   - 基础管理量化 = 100 - Σ|各月德育扣分|（若源表已给出扣分后「总分/基础管理量化」列则直接沿用）
   - 量化最终值 = (最终二课量化 + 基础管理量化) / 2
   - 量化绩点 = 0（若量化最终值 < 60）或 ((量化最终值 - 50) / 10) * 3
3. 单学期平均学分绩点（分母固定为勾选的全部培养方案参评科目学分之和）：
   - 学习平均学分绩点（不含量化）= Σ(参评科目学分绩点) / Σ(勾选参评科目学分)
   - 综合测评平均学分绩点（含量化）= (Σ(参评科目学分绩点) + 量化绩点) / (Σ(勾选参评科目学分) + 3)
4. 学年综合测评（严格校验：只接受由本系统单学期步骤导出的两份美化综测表）：
   - 自动摘取两学期全部挂科记录（分数为数值且 < 60，空值不计挂科）
   - 勾选「补考通过」后，该生该学期该门课学分绩点直接记为 1（不乘学分），并在导出 Excel 中标黄高亮
   - 学年总学分 = 上学期参评学分 + 下学期参评学分；含量化总学分 = 学年总学分 + 6
   - 学年学习平均绩点 = (上学期学习总绩点 + 下学期学习总绩点) / 学年总学分
   - 学年综测平均绩点 = (上学期学习总绩点 + 下学期学习总绩点 + 上学期量化绩点 + 下学期量化绩点) / 含量化总学分
5. 排名与输出：
   - 降序标准竞争排名（与 Excel RANK(..., 0) 一致）及名次百分比
   - 支持单学期多 Sheet 公式美化 Excel（含系统校验标记）、学年公式美化 Excel（含补考标黄）、
     官方 Word《附件 1 学生综合测评成绩备案表 (.docx)》、纯量化标准模板导出及个人 GPA 模拟器。
"""

import base64
import csv
import io
import json
import os
import re
from datetime import datetime
from typing import Any, Dict, List, Optional, Tuple

import matplotlib
import openpyxl
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.utils import get_column_letter

matplotlib.use("Agg")
import matplotlib.pyplot as plt

plt.rcParams["font.sans-serif"] = ["Microsoft YaHei", "SimHei", "PingFang SC", "DejaVu Sans"]
plt.rcParams["axes.unicode_minus"] = False

# 本系统单学期美化表防伪标记（供学年综测严格校验使用）
META_SHEET_NAME = "_capybara_zongce_meta"
META_SIGNATURE = "CAPYBARA_NEST_ZONGCE_V2"

# 五级制 / 文字成绩映射字典
GRADE_TEXT_SCORE_MAP = {
    "优秀": 95.0, "优": 95.0, "A": 95.0, "A+": 98.0,
    "良好": 85.0, "良": 85.0, "B": 85.0, "B+": 88.0,
    "中等": 75.0, "中": 75.0, "C": 75.0,
    "及格": 65.0, "合格": 65.0, "通过": 65.0, "D": 65.0,
    "不及格": 0.0, "不合格": 0.0, "未通过": 0.0, "缺考": 0.0, "缓考": 0.0, "F": 0.0,
}

# 中文月份映射（用于识别多月量化扣分表头）
_CN_MONTH = {
    "一": 1, "二": 2, "三": 3, "四": 4, "五": 5, "六": 6,
    "七": 7, "八": 8, "九": 9, "十": 10, "十一": 11, "十二": 12,
}

# 教务原表末尾常见汇总/统计列（去空白后完全匹配则跳过）
_SUMMARY_COL_BLACKLIST = {
    "序号", "学号", "姓名", "班级", "专业", "性别", "学院", "备注",
    "总成绩", "平均成绩", "学分绩点", "平均学分绩点", "综合成绩", "排名",
    "名次", "总学分", "实修学分", "获得学分", "加权平均分", "成绩",
    "课程/环节", "类别", "学分", "合计", "总分",
}


# ==============================================================================
# 1. 基础文本清理与洛师核心公式函数
# ==============================================================================

def _clean_text(val: Any) -> str:
    """清理单元格多余空白、换行及浮点尾缀 .0。"""
    if val is None:
        return ""
    s = re.sub(r"\s+", " ", str(val)).strip()
    if re.fullmatch(r"\d+\.0", s):
        s = s[:-2]
    return s


def _compact(val: Any) -> str:
    """去除所有空白字符，用于表头关键词与黑名单比对。"""
    return re.sub(r"\s+", "", _clean_text(val))


def parse_score_value(raw: Any) -> Optional[float]:
    """
    高容错成绩解析：
    - None / 空串 / '-' -> None（代表未修读该课，如英语生看日语列，不计挂科）
    - 数字字符串（如 '87.00' / 54）-> float
    - 五级制文字（优秀/良好/及格/不及格等）-> 标准分值
    """
    s = _clean_text(raw)
    if not s or s in ("-", "--", "无", "None", "nan", "NaN"):
        return None
    if s in GRADE_TEXT_SCORE_MAP:
        return GRADE_TEXT_SCORE_MAP[s]
    m = re.search(r"-?\d+(?:\.\d+)?", s)
    if m:
        return float(m.group(0))
    return None


def calc_grade_point(score: Optional[float], credit: float) -> float:
    """洛阳师范学院单科学分绩点：空值或 < 60 记 0，否则 ((分数 - 50) / 10) * 学分。"""
    if score is None or score < 60.0:
        return 0.0
    return ((score - 50.0) / 10.0) * float(credit)


def calc_second_class_final(raw_value: Optional[float]) -> float:
    """最终二课量化 = min(原始二课量化, 100)，空值记 0。"""
    if raw_value is None:
        return 0.0
    return min(float(raw_value), 100.0)


def calc_base_management(deductions: Dict[str, float]) -> float:
    """基础管理量化 = 100 - Σ|各月扣分|（正负号统一按扣分绝对值处理）。"""
    total_deduct = sum(abs(float(v)) for v in (deductions or {}).values() if v is not None)
    return 100.0 - total_deduct


def calc_quant_final(second_class_raw: Optional[float], base_management: float) -> float:
    """量化最终值 = (最终二课量化 + 基础管理量化) / 2。"""
    sc_final = calc_second_class_final(second_class_raw)
    return (sc_final + float(base_management)) / 2.0


def calc_quant_grade_point(quant_final: Optional[float]) -> float:
    """量化绩点（固定 3.0 学分）：< 60 记 0，否则 ((量化最终值 - 50) / 10) * 3。"""
    if quant_final is None or quant_final < 60.0:
        return 0.0
    return ((float(quant_final) - 50.0) / 10.0) * 3.0


def calc_rank_desc(values: List[float]) -> List[int]:
    """降序标准竞争排名（与 Excel RANK(x, range, 0) 完全一致，同分并列、下一位顺延）。"""
    n = len(values)
    rounded = [round(float(v), 9) for v in values]
    ranks = []
    for i in range(n):
        v = rounded[i]
        higher = sum(1 for x in rounded if x > v)
        ranks.append(higher + 1)
    return ranks


def calc_percentage(rank: int, total: int) -> float:
    """名次百分比（返回 0~100 浮点，保留 2 位小数）。"""
    if total <= 0:
        return 0.0
    return round((rank / total) * 100.0, 2)


def _parse_month_header(val: Any) -> Optional[int]:
    """识别月份表头（支持 '9月'/'10月'/'三月'/'十二月' 等），非月份返回 None。"""
    s = _compact(val)
    if not s:
        return None
    m = re.match(r"^(\d{1,2})月", s)
    if m:
        n = int(m.group(1))
        return n if 1 <= n <= 12 else None
    m = re.match(r"^(十[一二]|[一二三四五六七八九十])月", s)
    if m:
        return _CN_MONTH.get(m.group(1))
    return None


def _school_year_order(month_num: int) -> int:
    """学年排序：9月=1 .. 12月=4, 1月=5 .. 8月=12。"""
    return (month_num - 8) if month_num >= 9 else (month_num + 4)


def _extract_course_meta(header_r1: str, header_r2: str = "") -> Tuple[Optional[str], str, str, float, bool]:
    """
    从单行或双行表头解析课程信息：(课程编号, 干净课程名, 课程类别, 学分, 默认是否预勾)。
    默认预勾规则（按用户确认 A4）：
    - 必修 / 限选 默认勾选 (True)
    - 任选 / 公选 / 选修 默认不勾选 (False)
    """
    r1 = _clean_text(header_r1)
    r2 = _clean_text(header_r2)

    code = None
    clean_name = r1
    m_code = re.match(r"^\[([^\]]+)\]\s*(.+)$", r1)
    if m_code:
        code = m_code.group(1).strip()
        clean_name = m_code.group(2).strip()

    course_type = "必修"
    credit = 2.0

    # 先从第二行解析 [必修4.0] / [限选3.0] / [任选2.0] / 纯数字学分
    m_tc = re.search(r"(必修|限选|任选|公选|选修|实践)?\s*(\d+(?:\.\d+)?)", r2)
    if r2 and m_tc:
        if m_tc.group(1):
            course_type = m_tc.group(1)
        credit = float(m_tc.group(2))
    else:
        # 尝试从第一行括号内解析，如 "高等数学（4.0）" 或 "Python[必修3.0]"
        m_inline = re.search(r"[（(\[]\s*(必修|限选|任选|公选|选修)?\s*(\d+(?:\.\d+)?)\s*学?分?\s*[）)\]]", clean_name)
        if m_inline:
            if m_inline.group(1):
                course_type = m_inline.group(1)
            credit = float(m_inline.group(2))
            clean_name = (clean_name[: m_inline.start()] + clean_name[m_inline.end() :]).strip()

    default_enabled = course_type not in ("任选", "公选", "选修")
    return code, (clean_name or r1), course_type, round(credit, 2), default_enabled


# ==============================================================================
# 2. 量化表高容错解析（支持单独上传纯量化表 & 教务原表内嵌「量化」Sheet）
# ==============================================================================

def _parse_quant_worksheet(ws: openpyxl.worksheet.worksheet.Worksheet) -> Dict[str, Any]:
    """
    高容错解析任意结构的量化工作表，兼容：
    1. 洛师经典多月量化表（二课量化 + 9月/10月/.../三月/四月扣分列 + 可选「总分/基础管理量化」列）
    2. 新版合并扣分区量化表（二课量化 + 合并「扣分/德育」列区）
    3. 本系统极简纯量化模板（序号 | 学号 | 姓名 | 二课量化 | 德育扣分）
    4. 已含「量化最终值/综合量化测评」直出列的自定义表
    """
    sid_col: Optional[int] = None
    name_col: Optional[int] = None
    second_class_col: Optional[int] = None
    base_mgmt_col: Optional[int] = None
    direct_final_col: Optional[int] = None
    month_cols: Dict[int, Tuple[int, str]] = {}

    max_scan_row = min(8, ws.max_row)
    max_col = ws.max_column

    for r in range(1, max_scan_row + 1):
        for c in range(1, max_col + 1):
            raw_v = ws.cell(r, c).value
            if raw_v is None:
                continue
            val = _clean_text(raw_v)
            comp = _compact(raw_v)
            if not comp:
                continue

            if "学号" in comp and sid_col is None:
                sid_col = c
            elif "姓名" in comp and name_col is None:
                name_col = c
            elif "二课" in comp and "最终" not in comp and second_class_col is None:
                second_class_col = c
            elif ("总分" in comp or "基础管理" in comp) and "量化最终" not in comp and "最终值" not in comp:
                if base_mgmt_col is None:
                    base_mgmt_col = c
            elif "量化最终" in comp or "综合量化" in comp or "量化总分" in comp or "量化成绩" in comp or comp == "最终值":
                if direct_final_col is None:
                    direct_final_col = c

            mn = _parse_month_header(val)
            if mn is not None:
                month_cols[c] = (mn, val)

    # 兜底：若没标明学号/姓名列，按洛师常规第 2/3 列
    if sid_col is None:
        sid_col = 2
    if name_col is None:
        name_col = 3

    ordered_months = sorted(month_cols.items(), key=lambda kv: _school_year_order(kv[1][0]))
    months: List[str] = [label for _, (_, label) in ordered_months]
    deduction_cols: Dict[str, int] = {label: col for col, (_, label) in ordered_months}

    # 若无月份列，扫描单个/合并的「扣分/德育」列区
    deduct_start: Optional[int] = None
    deduct_end: Optional[int] = None
    if not month_cols:
        for r in range(1, max_scan_row + 1):
            for c in range(1, max_col + 1):
                comp = _compact(ws.cell(r, c).value)
                if not comp:
                    continue
                if ("扣分" in comp or "德育" in comp) and "二课" not in comp and "最终" not in comp and "总分" not in comp:
                    if deduct_start is None:
                        deduct_start = c
                        deduct_end = c
                        for mr in ws.merged_cells.ranges:
                            if mr.min_row <= r <= mr.max_row and mr.min_col <= c <= mr.max_col:
                                deduct_end = mr.max_col
                                break
        if deduct_start is not None:
            months = ["德育扣分"]
            deduction_cols = {"德育扣分": deduct_start}

    records: Dict[str, Dict[str, Any]] = {}
    for r in range(1, ws.max_row + 1):
        sid_val = _clean_text(ws.cell(r, sid_col).value)
        sname_val = _clean_text(ws.cell(r, name_col).value) if name_col else ""
        # 严格识别学生行：学号至少 5 位数字（跳过表头/说明行）
        if not re.search(r"\d{5,}", sid_val):
            continue

        sc_raw_val = parse_score_value(ws.cell(r, second_class_col).value) if second_class_col else None
        sc_raw = sc_raw_val if sc_raw_val is not None else 0.0

        deductions: Dict[str, float] = {}
        if deduct_start is not None and not month_cols:
            tot_ded = 0.0
            for c in range(deduct_start, (deduct_end or deduct_start) + 1):
                v = parse_score_value(ws.cell(r, c).value)
                if v is not None:
                    tot_ded += abs(v)
            deductions["德育扣分"] = -tot_ded if tot_ded > 0 else 0.0
        else:
            for m_label, col_idx in deduction_cols.items():
                v = parse_score_value(ws.cell(r, col_idx).value)
                deductions[m_label] = float(v) if v is not None else 0.0

        base_mgmt_src: Optional[float] = None
        if base_mgmt_col is not None:
            v = parse_score_value(ws.cell(r, base_mgmt_col).value)
            if v is not None:
                base_mgmt_src = float(v)

        direct_final: Optional[float] = None
        if direct_final_col is not None:
            v = parse_score_value(ws.cell(r, direct_final_col).value)
            if v is not None:
                direct_final = float(v)

        # 计算基础管理量化与最终量化分
        if base_mgmt_src is not None:
            base_mgmt = base_mgmt_src
        else:
            base_mgmt = calc_base_management(deductions)

        if second_class_col is None and direct_final is not None:
            # 仅提供了最终量化分列的简化表
            q_final = direct_final
        else:
            q_final = calc_quant_final(sc_raw, base_mgmt)

        item = {
            "student_id": sid_val,
            "name": sname_val,
            "second_class_raw": round(sc_raw, 2),
            "deductions": deductions,
            "base_mgmt_source": base_mgmt_src,
            "base_management": round(base_mgmt, 2),
            "quant_final": round(q_final, 4),
        }
        records[sid_val] = item
        if sname_val:
            records[f"NAME::{sname_val}"] = item

    return {
        "months": months,
        "records": records,
        "has_quant": len(records) > 0,
    }


def parse_standalone_quant_file(file_path: str) -> Dict[str, Any]:
    """解析用户单独上传的纯量化表（支持 .xlsx/.xlsm/.csv）。"""
    ext = os.path.splitext(file_path)[1].lower()
    if ext in (".xlsx", ".xlsm"):
        wb = openpyxl.load_workbook(file_path, data_only=True)
        ws = None
        for name in wb.sheetnames:
            if "量化" in name:
                ws = wb[name]
                break
        if ws is None:
            ws = wb[wb.sheetnames[0]]
        res = _parse_quant_worksheet(ws)
        wb.close()
        return res

    # CSV 容错解析：转成临时内存工作簿复用统一逻辑
    raw_bytes = open(file_path, "rb").read()
    text = ""
    for enc in ("utf-8-sig", "utf-8", "gb18030"):
        try:
            text = raw_bytes.decode(enc)
            break
        except UnicodeDecodeError:
            continue
    wb = openpyxl.Workbook()
    ws = wb.active
    for row in csv.reader(io.StringIO(text)):
        ws.append(row)
    res = _parse_quant_worksheet(ws)
    wb.close()
    return res


# ==============================================================================
# 3. 单学期第 1 步：解析教务成绩表 + 可选独立量化表（仅识别表头，等待用户勾选课程）
# ==============================================================================

def _parse_grade_screenshot(image_path: str) -> Dict[str, Any]:
    """利用离线 RapidOCR 解析成绩单截图（适合个人成绩单或简单截图）。"""
    from rapidocr_onnxruntime import RapidOCR

    engine = RapidOCR()
    ocr_res, _ = engine(image_path)
    if not ocr_res:
        raise ValueError("未能从成绩截图中识别出文字，请确认图片清晰完整")

    tokens = []
    for box, text, _ in ocr_res:
        t = _clean_text(text)
        if not t:
            continue
        xs = [p[0] for p in box]
        ys = [p[1] for p in box]
        tokens.append({"text": t, "x": sum(xs) / 4.0, "y": sum(ys) / 4.0})

    tokens.sort(key=lambda item: (item["y"], item["x"]))
    lines: List[List[Dict[str, Any]]] = []
    for tk in tokens:
        if not lines or abs(tk["y"] - lines[-1][0]["y"]) > 18:
            lines.append([tk])
        else:
            lines[-1].append(tk)

    courses = []
    scores = {}
    for line in lines:
        line.sort(key=lambda item: item["x"])
        joined = " ".join(x["text"] for x in line)
        if any(skip in joined for skip in ("课程名称", "成绩查询", "教务系统", "平均学分绩点", "总学分")):
            continue
        nums = re.findall(r"\b\d+(?:\.\d+)?\b", joined)
        if not nums:
            continue
        score_val: Optional[float] = None
        credit_val = 2.0
        for num_str in reversed(nums):
            val = float(num_str)
            if 0 <= val <= 100 and score_val is None and (val >= 30 or len(nums) == 1):
                score_val = val
            elif 0.5 <= val <= 10 and credit_val == 2.0:
                credit_val = val
        if score_val is None:
            for k, v in GRADE_TEXT_SCORE_MAP.items():
                if k in joined:
                    score_val = v
                    break
        if score_val is None:
            continue

        cname = ""
        for item in line:
            if re.search(r"[\u4e00-\u9fff]{2,}", item["text"]) and item["text"] not in GRADE_TEXT_SCORE_MAP:
                if not any(tag in item["text"] for tag in ("必修", "限选", "任选", "正常考试")):
                    cname = item["text"]
                    break
        if not cname:
            continue

        ctype = "任选" if "任选" in joined else ("限选" if "限选" in joined else "必修")
        cid = f"c_{len(courses) + 1}"
        courses.append({
            "key": cid,
            "code": None,
            "name": cname,
            "course_type": ctype,
            "credit": round(credit_val, 2),
            "enabled": ctype not in ("任选", "公选", "选修"),
        })
        scores[cid] = score_val

    if not courses:
        raise ValueError("未能从截图中提取到有效课程与分数，建议直接上传教务系统导出的 Excel 成绩单")

    return {
        "format_detected": "成绩单截图（离线 RapidOCR 识别）",
        "source_title": "成绩截图导入",
        "courses": courses,
        "students": [{
            "student_id": "个人成绩",
            "name": "截图识别结果",
            "scores": scores,
            "second_class_raw": 0.0,
            "deductions": {},
            "base_mgmt_source": None,
            "base_management": 100.0,
            "quant_final": None,
        }],
        "has_quant": False,
        "quant_months": [],
    }


def _parse_long_grade_rows(rows: List[List[str]]) -> Tuple[List[Dict[str, Any]], List[Dict[str, Any]]]:
    """解析长表/明细表格式（学号 | 姓名 | 课程名 | 学分 | 成绩）。"""
    hdr = rows[0]
    idx = {"sid": -1, "name": -1, "course": -1, "credit": -1, "score": -1, "type": -1}
    for ci, h in enumerate(hdr):
        ch = _compact(h)
        if "学号" in ch:
            idx["sid"] = ci
        elif "姓名" in ch:
            idx["name"] = ci
        elif "课程" in ch or "科目" in ch:
            idx["course"] = ci
        elif "学分" in ch:
            idx["credit"] = ci
        elif "成绩" in ch or "分数" in ch:
            idx["score"] = ci
        elif "类别" in ch or "性质" in ch:
            idx["type"] = ci

    if idx["course"] < 0 or idx["score"] < 0:
        raise ValueError("明细成绩表缺少「课程」或「成绩」列")

    courses_dict: Dict[str, Dict[str, Any]] = {}
    stu_dict: Dict[str, Dict[str, Any]] = {}

    for r in rows[1:]:
        cname = r[idx["course"]] if idx["course"] < len(r) else ""
        if not cname:
            continue
        sid = r[idx["sid"]] if 0 <= idx["sid"] < len(r) else "个人试算"
        sname = r[idx["name"]] if 0 <= idx["name"] < len(r) else "本人"
        credit_val = parse_score_value(r[idx["credit"]]) if 0 <= idx["credit"] < len(r) else 2.0
        ctype = r[idx["type"]] if 0 <= idx["type"] < len(r) and r[idx["type"]] else "必修"
        score_val = parse_score_value(r[idx["score"]]) if idx["score"] < len(r) else None

        if cname not in courses_dict:
            cid = f"c_{len(courses_dict) + 1}"
            courses_dict[cname] = {
                "key": cid,
                "code": None,
                "name": cname,
                "course_type": ctype,
                "credit": round(credit_val or 2.0, 2),
                "enabled": ctype not in ("任选", "公选", "选修"),
            }

        s_key = sid or sname
        if s_key not in stu_dict:
            stu_dict[s_key] = {"student_id": sid, "name": sname, "scores": {}}
        stu_dict[s_key]["scores"][courses_dict[cname]["key"]] = score_val

    students = sorted(
        stu_dict.values(),
        key=lambda x: (int(x["student_id"]) if x["student_id"].isdigit() else 999999999, x["student_id"]),
    )
    return list(courses_dict.values()), students


def _parse_wide_grade_rows(rows: List[List[str]]) -> Tuple[str, List[Dict[str, Any]], List[Dict[str, Any]]]:
    """
    高容错解析教务原表 / 任意宽表：
    自动兼容：
    - 第 1 行是班级标题、第 2 行是 `[课程号]课程名`、第 3 行是 `[必修4.0]`、第 4 行起学生数据
    - 第 1 行直接是 `学号 | 姓名 | [课程号]课程名`、第 2 行是 `[必修4.0]`、第 3 行起学生数据
    - 单行表头 `学号 | 姓名 | 课程(4.0)`、第 2 行起学生数据
    """
    title_text = ""
    if rows and rows[0]:
        first_cell = _clean_text(rows[0][0])
        if first_cell and _compact(first_cell) not in _SUMMARY_COL_BLACKLIST and not first_cell.startswith("["):
            non_empty_r0 = sum(1 for c in rows[0] if c)
            if non_empty_r0 <= 2:
                title_text = first_cell

    # 1. 找到第一个学生数据行（包含 >=5 位数字的学号）
    first_data_row = -1
    sid_col = -1
    name_col = -1

    for ri, r in enumerate(rows[:15]):
        for ci, cell in enumerate(r[:6]):
            if re.fullmatch(r"\d{5,}", _compact(cell)):
                first_data_row = ri
                sid_col = ci
                break
        if first_data_row >= 0:
            break

    # 同时扫描表头找明确的「学号」「姓名」列
    scan_limit = first_data_row if first_data_row > 0 else min(6, len(rows))
    for ri in range(scan_limit):
        for ci, cell in enumerate(rows[ri][:8]):
            comp = _compact(cell)
            if "学号" in comp:
                sid_col = ci
            elif "姓名" in comp:
                name_col = ci

    if first_data_row < 0:
        first_data_row = 2 if len(rows) > 2 else 1
    if sid_col < 0:
        sid_col = 1 if len(rows[0]) > 2 else 0
    if name_col < 0:
        name_col = sid_col + 1 if sid_col + 1 < len(rows[0]) else sid_col

    # 2. 判定课程名行（header_row）与学分行（credit_row）
    header_row = 0
    credit_row = -1
    course_start_col = max(sid_col, name_col) + 1

    # 向上寻找含学分标签的行（如 [必修4.0] 或纯数字学分）
    if first_data_row >= 2:
        cand = rows[first_data_row - 1]
        credit_hits = 0
        for ci in range(course_start_col, len(cand)):
            cval = cand[ci]
            if re.search(r"\[(必修|限选|任选|公选|选修)?\s*\d+(?:\.\d+)?\]", cval) or re.fullmatch(r"\d+(?:\.\d+)?", cval):
                credit_hits += 1
        if credit_hits >= 2:
            credit_row = first_data_row - 1
            header_row = first_data_row - 2
        else:
            header_row = first_data_row - 1
    else:
        header_row = max(0, first_data_row - 1)

    # 若 header_row 的课程列全空，往上找最近有课程名的行
    while header_row > 0:
        has_course_name = any(
            rows[header_row][ci] and _compact(rows[header_row][ci]) not in _SUMMARY_COL_BLACKLIST
            for ci in range(course_start_col, len(rows[header_row]))
        )
        if has_course_name:
            break
        header_row -= 1

    max_cols = max(len(r) for r in rows[header_row : first_data_row + 5]) if rows else 0
    courses: List[Dict[str, Any]] = []
    col_to_key: Dict[int, str] = {}

    for ci in range(course_start_col, max_cols):
        h1 = rows[header_row][ci] if ci < len(rows[header_row]) else ""
        h2 = rows[credit_row][ci] if (credit_row >= 0 and ci < len(rows[credit_row])) else ""
        if not h1:
            continue
        comp_h1 = _compact(h1)
        # 跳过教务表末尾的汇总统计列（总成绩/平均成绩/学分绩点/平均学分绩点等）
        if comp_h1 in _SUMMARY_COL_BLACKLIST:
            continue
        code, cname, ctype, credit, default_enabled = _extract_course_meta(h1, h2)
        if _compact(cname) in _SUMMARY_COL_BLACKLIST:
            continue

        cid = f"c_{len(courses) + 1}"
        courses.append({
            "key": cid,
            "code": code,
            "name": cname,
            "course_type": ctype,
            "credit": credit,
            "enabled": default_enabled,
        })
        col_to_key[ci] = cid

    if not courses:
        raise ValueError("未在表格中识别到课程列，请确认上传的是教务系统导出的成绩单")

    students: List[Dict[str, Any]] = []
    for r in rows[first_data_row:]:
        if not any(r):
            continue
        sid = r[sid_col] if sid_col < len(r) else ""
        sname = r[name_col] if name_col < len(r) else ""
        if not sid and not sname:
            continue
        # 跳过表尾统计行（如 "平均分"、"合计"）
        if _compact(sid) in ("平均", "平均分", "合计", "总计", "备注") or _compact(sname) in ("平均", "平均分", "合计", "总计"):
            continue
        if not re.search(r"\d{4,}", sid) and not sname:
            continue

        scores: Dict[str, Optional[float]] = {}
        for ci, cid in col_to_key.items():
            raw_cell = r[ci] if ci < len(r) else ""
            scores[cid] = parse_score_value(raw_cell)

        students.append({
            "student_id": sid,
            "name": sname,
            "scores": scores,
        })

    if not students:
        raise ValueError("未在表格中识别到有效学生成绩行，请检查学号与姓名列")

    return title_text, courses, students


def parse_single_semester_files(
    grade_file_path: str,
    quant_file_path: Optional[str] = None,
) -> Dict[str, Any]:
    """
    【单学期综测 · 第 1 步】解析教务成绩表（必填）与量化表（选填）：
    - 仅识别课程表头、学分、类别（默认预勾 必修/限选，任选不勾）与学生成绩/量化数据；
    - 尚不执行最终排名计算，返回前端供用户在第 2 步「请勾选培养方案中的课程」确认！
    """
    ext = os.path.splitext(grade_file_path)[1].lower()

    if ext in (".jpg", ".jpeg", ".png", ".webp", ".bmp"):
        parsed = _parse_grade_screenshot(grade_file_path)
        if quant_file_path:
            q_data = parse_standalone_quant_file(quant_file_path)
            _attach_quant_to_students(parsed["students"], q_data)
            parsed["has_quant"] = q_data["has_quant"]
            parsed["quant_months"] = q_data["months"]
        return parsed

    embedded_quant: Dict[str, Any] = {"months": [], "records": {}, "has_quant": False}
    source_title = ""

    if ext in (".xlsx", ".xlsm"):
        wb = openpyxl.load_workbook(grade_file_path, data_only=True)
        # 若成绩表内嵌了「量化」Sheet，先自动读取作为默认量化源
        for sname in wb.sheetnames:
            if "量化" in sname:
                embedded_quant = _parse_quant_worksheet(wb[sname])
                break

        # 优先选择包含「原始」的 Sheet，其次「成绩」，再其次第一个非量化 Sheet
        grade_ws = None
        for sname in wb.sheetnames:
            if "原始" in sname:
                grade_ws = wb[sname]
                break
        if grade_ws is None:
            for sname in wb.sheetnames:
                if "成绩" in sname and "量化" not in sname:
                    grade_ws = wb[sname]
                    break
        if grade_ws is None:
            for sname in wb.sheetnames:
                if "量化" not in sname and sname != META_SHEET_NAME:
                    grade_ws = wb[sname]
                    break
        if grade_ws is None:
            grade_ws = wb[wb.sheetnames[0]]

        rows = [[_clean_text(c) for c in r] for r in grade_ws.iter_rows(values_only=True)]
        wb.close()
    else:
        raw_bytes = open(grade_file_path, "rb").read()
        text = ""
        for enc in ("utf-8-sig", "utf-8", "gb18030"):
            try:
                text = raw_bytes.decode(enc)
                break
            except UnicodeDecodeError:
                continue
        rows = [[_clean_text(c) for c in r] for r in csv.reader(io.StringIO(text))]

    rows = [r for r in rows if any(r)]
    if len(rows) < 2:
        raise ValueError("成绩表有效数据不足，请检查上传文件")

    header_probe = "".join(rows[0])
    is_long = (
        ("课程" in header_probe and "成绩" in header_probe and ("学分" in header_probe or "分数" in header_probe))
        and not any(re.search(r"\[[^\]]+\]", c) for c in rows[0][2:])
    )

    if is_long:
        courses, students = _parse_long_grade_rows(rows)
        fmt_desc = "明细长表"
    else:
        source_title, courses, students = _parse_wide_grade_rows(rows)
        fmt_desc = "教务原表 / 标准宽表"

    # 若用户单独上传了量化表，优先使用独立量化表，否则使用内嵌量化 Sheet
    quant_source = "未上传量化"
    final_quant = embedded_quant
    if quant_file_path:
        final_quant = parse_standalone_quant_file(quant_file_path)
        quant_source = "独立量化表" if final_quant["has_quant"] else "未识别到量化记录"
    elif embedded_quant["has_quant"]:
        quant_source = "内嵌「量化」工作表"

    _attach_quant_to_students(students, final_quant)

    return {
        "format_detected": f"{fmt_desc}（量化：{quant_source}）",
        "source_title": source_title,
        "courses": courses,
        "students": students,
        "has_quant": final_quant["has_quant"],
        "quant_months": final_quant["months"],
    }


def _attach_quant_to_students(students: List[Dict[str, Any]], quant_data: Dict[str, Any]) -> None:
    """将量化解析结果按学号（回退姓名）挂载到学生列表中。"""
    q_records = quant_data.get("records", {})
    months = quant_data.get("months", [])
    has_q = bool(quant_data.get("has_quant"))
    for st in students:
        sid = str(st.get("student_id", ""))
        sname = str(st.get("name", ""))
        q = q_records.get(sid) or q_records.get(f"NAME::{sname}")
        if q:
            st["second_class_raw"] = q["second_class_raw"]
            st["deductions"] = dict(q["deductions"])
            st["base_mgmt_source"] = q["base_mgmt_source"]
            st["base_management"] = q["base_management"]
            st["quant_final"] = q["quant_final"]
        else:
            st["second_class_raw"] = 0.0
            st["deductions"] = {m: 0.0 for m in months}
            st["base_mgmt_source"] = None
            st["base_management"] = 100.0
            st["quant_final"] = 50.0 if has_q else None


# ==============================================================================
# 4. 单学期第 3 步：严格按勾选培养方案课程计算 + 图表生成
# ==============================================================================

def _render_gpa_charts(
    comp_gpas: List[float],
    course_avgs: List[Tuple[str, float]],
    left_title: str = "班级综合绩点分布",
    right_title: str = "各参评科目平均分",
) -> Tuple[str, str]:
    """用 matplotlib 绘制暖奶油配色双图，返回 base64 PNG Data URI。"""
    # 图 1：绩点分布直方图
    fig1, ax1 = plt.subplots(figsize=(5.6, 3.2), dpi=130)
    fig1.patch.set_facecolor("#FFFBF4")
    ax1.set_facecolor("#FFFBF4")
    if comp_gpas:
        bins = min(12, max(5, len(set(round(x, 2) for x in comp_gpas))))
        ax1.hist(comp_gpas, bins=bins, color="#E8843C", edgecolor="#FFF6EA", alpha=0.9)
        avg_v = sum(comp_gpas) / len(comp_gpas)
        ax1.axvline(avg_v, color="#3A7CA5", linestyle="--", linewidth=1.8, label=f"均绩 {avg_v:.3f}")
        ax1.legend(frameon=False, fontsize=9)
    ax1.set_title(left_title, fontsize=11, fontweight="bold", color="#462A19", pad=10)
    ax1.set_xlabel("平均学分绩点（5.0 制）", fontsize=9, color="#6B4A35")
    ax1.set_ylabel("人数", fontsize=9, color="#6B4A35")
    ax1.grid(axis="y", linestyle=":", alpha=0.45, color="#C9A882")
    for sp in ("top", "right"):
        ax1.spines[sp].set_visible(False)
    buf1 = io.BytesIO()
    fig1.tight_layout()
    fig1.savefig(buf1, format="png")
    plt.close(fig1)
    chart1 = "data:image/png;base64," + base64.b64encode(buf1.getvalue()).decode("ascii")

    # 图 2：各参评科目班级平均分条形图
    fig2, ax2 = plt.subplots(figsize=(5.6, 3.2), dpi=130)
    fig2.patch.set_facecolor("#FFFBF4")
    ax2.set_facecolor("#FFFBF4")
    if course_avgs:
        top_items = course_avgs[:14]
        labels = [name[:8] + ("…" if len(name) > 8 else "") for name, _ in top_items]
        vals = [val for _, val in top_items]
        y_pos = list(range(len(labels)))
        bars = ax2.barh(y_pos, vals, color="#5FA38B", height=0.65, alpha=0.9)
        ax2.set_yticks(y_pos)
        ax2.set_yticklabels(labels, fontsize=8.5, color="#462A19")
        ax2.invert_yaxis()
        ax2.set_xlim(0, 108)
        for bar, v in zip(bars, vals):
            ax2.text(v + 1.2, bar.get_y() + bar.get_height() / 2, f"{v:.1f}", va="center", fontsize=8, color="#462A19")
    ax2.set_title(right_title, fontsize=11, fontweight="bold", color="#462A19", pad=10)
    ax2.set_xlabel("班级平均分", fontsize=9, color="#6B4A35")
    ax2.grid(axis="x", linestyle=":", alpha=0.45, color="#C9A882")
    for sp in ("top", "right"):
        ax2.spines[sp].set_visible(False)
    buf2 = io.BytesIO()
    fig2.tight_layout()
    fig2.savefig(buf2, format="png")
    plt.close(fig2)
    chart2 = "data:image/png;base64," + base64.b64encode(buf2.getvalue()).decode("ascii")

    return chart1, chart2


def calculate_single_semester(
    courses: List[Dict[str, Any]],
    students: List[Dict[str, Any]],
    has_quant: bool = True,
    quant_months: Optional[List[str]] = None,
) -> Dict[str, Any]:
    """
    【单学期综测 · 第 3 步】严格按学长/洛师官方公式执行计算：
    - 仅计算 `enabled=True` 的勾选培养方案课程，其余全部忽略；
    - 分母固定为所有勾选课程学分之和（`total_credits`）；含量化分母固定为 `total_credits + 3`；
    - 单学期不改变挂科绩点（挂科记 0 并在结果中标红提示挂科科数，补考核对在学年综测第 2 步完成）。
    """
    selected_courses = [c for c in courses if c.get("enabled", False)]
    if not selected_courses:
        raise ValueError("请至少勾选 1 门培养方案中的参评课程后再计算！")

    total_credits = round(sum(float(c.get("credit") or 0.0) for c in selected_courses), 4)
    if total_credits <= 0:
        raise ValueError("所选参评课程总学分不能为 0")

    use_quant = bool(has_quant) and any(s.get("quant_final") is not None for s in students)
    total_credits_with_quant = round(total_credits + 3.0, 4) if use_quant else total_credits
    months = list(quant_months or [])

    rows: List[Dict[str, Any]] = []
    for st in students:
        sid = str(st.get("student_id", ""))
        sname = str(st.get("name", ""))
        raw_scores = st.get("scores", {})

        subj_scores: Dict[str, Optional[float]] = {}
        subj_points: Dict[str, float] = {}
        failed_list: List[Dict[str, Any]] = []

        for c in selected_courses:
            ckey = c["key"]
            cname = c["name"]
            cred = float(c.get("credit") or 0.0)
            sc = raw_scores.get(ckey)
            if sc is None and cname in raw_scores:
                sc = raw_scores.get(cname)
            sc_num = parse_score_value(sc) if not isinstance(sc, (int, float)) else float(sc)

            subj_scores[cname] = sc_num
            gp = calc_grade_point(sc_num, cred)
            subj_points[cname] = round(gp, 6)

            if sc_num is not None and sc_num < 60.0:
                failed_list.append({
                    "course_name": cname,
                    "credit": cred,
                    "score": sc_num,
                })

        total_study_pt = sum(subj_points.values())
        study_gpa = total_study_pt / total_credits

        # 量化处理
        sc_raw = float(st.get("second_class_raw") or 0.0)
        sc_final = calc_second_class_final(sc_raw)
        deductions = dict(st.get("deductions") or {})
        base_mgmt_src = st.get("base_mgmt_source")
        if base_mgmt_src is not None:
            base_mgmt = float(base_mgmt_src)
        else:
            base_mgmt = calc_base_management(deductions)

        if use_quant:
            # 若已有直出 quant_final 且既无二课也无扣分来源，保留原 quant_final
            if st.get("quant_final") is not None and sc_raw == 0.0 and not deductions and base_mgmt_src is None:
                quant_final = float(st["quant_final"])
            else:
                quant_final = calc_quant_final(sc_raw, base_mgmt)
            quant_pt = calc_quant_grade_point(quant_final)
            comp_gpa = (total_study_pt + quant_pt) / total_credits_with_quant
        else:
            quant_final = None
            quant_pt = 0.0
            comp_gpa = study_gpa

        rows.append({
            "student_id": sid,
            "name": sname,
            "subject_scores": subj_scores,
            "subject_points": subj_points,
            "total_study_point": round(total_study_pt, 6),
            "study_gpa": round(study_gpa, 6),
            "second_class_raw": round(sc_raw, 2),
            "second_class_final": round(sc_final, 2),
            "deductions": deductions,
            "base_management": round(base_mgmt, 2),
            "quant_score": round(quant_final, 4) if quant_final is not None else None,
            "quant_point": round(quant_pt, 6),
            "comp_gpa": round(comp_gpa, 6),
            "failed_courses": failed_list,
            "failed_count": len(failed_list),
        })

    n = len(rows)
    study_ranks = calc_rank_desc([r["study_gpa"] for r in rows])
    comp_ranks = calc_rank_desc([r["comp_gpa"] for r in rows])
    quant_ranks = calc_rank_desc([r["quant_score"] or 0.0 for r in rows]) if use_quant else [None] * n

    for i, r in enumerate(rows):
        r["study_rank"] = study_ranks[i]
        r["study_pct"] = calc_percentage(study_ranks[i], n)
        r["comp_rank"] = comp_ranks[i]
        r["comp_pct"] = calc_percentage(comp_ranks[i], n)
        if use_quant:
            r["quant_rank"] = quant_ranks[i]
            r["quant_pct"] = calc_percentage(quant_ranks[i], n)
        else:
            r["quant_rank"] = None
            r["quant_pct"] = None

    # 备查表与界面排名表按综测排名升序（同分按学号升序）
    ranked_rows = sorted(
        rows,
        key=lambda x: (x["comp_rank"], int(x["student_id"]) if x["student_id"].isdigit() else 999999999, x["student_id"]),
    )

    # 统计各参评科目班级平均分（仅统计有分数的学生）
    course_avgs: List[Tuple[str, float]] = []
    for c in selected_courses:
        vals = [r["subject_scores"][c["name"]] for r in rows if r["subject_scores"][c["name"]] is not None]
        if vals:
            course_avgs.append((c["name"], round(sum(vals) / len(vals), 2)))

    comp_list = [r["comp_gpa"] for r in rows]
    dist_chart, avg_chart = _render_gpa_charts(
        comp_list,
        course_avgs,
        left_title="单学期综合绩点分布" if use_quant else "单学期学习绩点分布",
        right_title="各参评科目班级平均分",
    )

    failed_stu_count = sum(1 for r in rows if r["failed_count"] > 0)
    failed_total_items = sum(r["failed_count"] for r in rows)

    return {
        "mode": "semester",
        "use_quant": use_quant,
        "quant_months": months,
        "selected_courses": [
            {
                "key": c["key"],
                "name": c["name"],
                "course_type": c.get("course_type", "必修"),
                "credit": float(c.get("credit") or 0.0),
            }
            for c in selected_courses
        ],
        "total_credits": total_credits,
        "total_credits_with_quant": total_credits_with_quant,
        "total_students": n,
        "pass_all_count": n - failed_stu_count,
        "failed_student_count": failed_stu_count,
        "failed_total_items": failed_total_items,
        "class_avg_gpa": round(sum(comp_list) / n, 4) if n else 0.0,
        "max_gpa": round(max(comp_list), 4) if comp_list else 0.0,
        "min_gpa": round(min(comp_list), 4) if comp_list else 0.0,
        "raw_order_rows": rows,
        "ranked_rows": ranked_rows,
        "gpa_dist_chart": dist_chart,
        "course_avg_chart": avg_chart,
    }


# ==============================================================================
# 5. 单学期多 Sheet 美化公式 Excel 导出（含系统防伪标记 Sheet，供学年综测检验）
# ==============================================================================

def export_single_semester_xlsx(
    calc_result: Dict[str, Any],
    class_name: str = "软件工程示例班",
    semester_label: str = "单学期综测",
) -> bytes:
    """
    导出对齐洛阳师范学院标准的美化多 Sheet 综测表（内置真实 Excel 公式 + 隐藏防伪标记 Sheet）：
      1. 参评科目（勾选的培养方案课程与学生原始分数）
      2. 量化（二课封顶 MIN、基础管理扣分 SUMPRODUCT、量化最终值、RANK 排名）
      3. 成绩学分绩点处理（IF 单科绩点、量化绩点、SUM 平均学分绩点、RANK 三项排名）
      4. 排名百分比（三项排名与百分比）
      5. 备查表（12 列按综测名次排序，3 位小数学习/综测成绩）
      6. _capybara_zongce_meta（veryHidden，确保学年综测只能导入本步骤导出的美化表）
    """
    wb = openpyxl.Workbook()
    wb.remove(wb.active)

    rows = calc_result["raw_order_rows"]
    ranked_rows = calc_result["ranked_rows"]
    subjects = calc_result["selected_courses"]
    months = calc_result.get("quant_months", [])
    use_quant = bool(calc_result.get("use_quant"))
    total_credits = calc_result["total_credits"]
    total_credits_with_quant = calc_result["total_credits_with_quant"]
    n = len(rows)
    nsubj = len(subjects)

    # 水豚暖奶油 + 专业蓝灰混合配色（打印清晰、观感高级）
    font_name = "Microsoft YaHei"
    title_font = Font(name=font_name, size=15, bold=True, color="462A19")
    title_fill = PatternFill("solid", fgColor="FFE8CC")
    header_font = Font(name=font_name, size=10.5, bold=True, color="FFFFFF")
    header_fill = PatternFill("solid", fgColor="E27A30")
    sub_hdr_font = Font(name=font_name, size=10, bold=True, color="462A19")
    sub_hdr_fill = PatternFill("solid", fgColor="FFF1DF")
    data_font = Font(name=font_name, size=10.5, color="2F1D12")
    zebra_fill = PatternFill("solid", fgColor="FFF9F1")
    white_fill = PatternFill("solid", fgColor="FFFFFF")
    thin = Side(style="thin", color="DFC1A0")
    border = Border(left=thin, right=thin, top=thin, bottom=thin)
    align_c = Alignment(horizontal="center", vertical="center", wrap_text=True)

    def style_title(ws, last_col: int, text: str):
        ws.cell(1, 1, text)
        ws.merge_cells(start_row=1, start_column=1, end_row=1, end_column=last_col)
        for c in range(1, last_col + 1):
            cell = ws.cell(1, c)
            cell.font = title_font
            cell.fill = title_fill
            cell.alignment = align_c
            cell.border = border
        ws.row_dimensions[1].height = 30

    def style_hdr(cell):
        cell.font = header_font
        cell.fill = header_fill
        cell.alignment = align_c
        cell.border = border

    def style_data(cell, fmt: Optional[str] = None, zebra: bool = False):
        cell.font = data_font
        cell.fill = zebra_fill if zebra else white_fill
        cell.alignment = align_c
        cell.border = border
        if fmt:
            cell.number_format = fmt

    # -------------------- Sheet 1: 参评科目 --------------------
    ws_eval = wb.create_sheet("参评科目")
    last_eval = 3 + nsubj
    style_title(ws_eval, last_eval, f"{class_name} {semester_label} · 参评科目表")

    for c, h in enumerate(["序号", "学号", "姓名"] + [s["name"] for s in subjects], start=1):
        style_hdr(ws_eval.cell(2, c, h))
    ws_eval.row_dimensions[2].height = 24

    for c, lab in enumerate(["", "", "学分"] + [s["credit"] for s in subjects], start=1):
        cc = ws_eval.cell(3, c, lab)
        cc.font = sub_hdr_font
        cc.fill = sub_hdr_fill
        cc.alignment = align_c
        cc.border = border
        if c >= 4:
            cc.number_format = "0.00"
    ws_eval.row_dimensions[3].height = 22

    for i, st in enumerate(rows):
        r = i + 4
        zebra = (i % 2 == 1)
        ws_eval.row_dimensions[r].height = 20
        ws_eval.cell(r, 1, i + 1)
        ws_eval.cell(r, 2, st["student_id"])
        ws_eval.cell(r, 3, st["name"])
        for c in range(1, 4):
            style_data(ws_eval.cell(r, c), "0" if c == 1 else ("@" if c == 2 else None), zebra)
        for j, subj in enumerate(subjects):
            val = st["subject_scores"].get(subj["name"])
            cc = ws_eval.cell(r, 4 + j, val if val is not None else None)
            style_data(cc, "0.##", zebra)

    ws_eval.column_dimensions["A"].width = 7
    ws_eval.column_dimensions["B"].width = 14
    ws_eval.column_dimensions["C"].width = 11
    for j in range(nsubj):
        ws_eval.column_dimensions[get_column_letter(4 + j)].width = 13
    ws_eval.freeze_panes = "D4"

    # -------------------- Sheet 2: 量化 --------------------
    ws_q = wb.create_sheet("量化")
    n_months = len(months)
    base_col = 7 + n_months
    final_col = 8 + n_months
    final_letter = get_column_letter(final_col)
    style_title(ws_q, final_col, f"{class_name} {semester_label} · 量化处理表")

    q_headers = ["排名", "学号", "姓名", "二课量化", "最终二课量化", "基础分"] + months + ["基础管理量化", "量化最终值"]
    for c, h in enumerate(q_headers, start=1):
        style_hdr(ws_q.cell(2, c, h))
    ws_q.row_dimensions[2].height = 24

    for i, st in enumerate(rows):
        r = i + 3
        zebra = (i % 2 == 1)
        ws_q.row_dimensions[r].height = 20
        ws_q.cell(r, 1, f"=RANK({final_letter}{r},${final_letter}$3:${final_letter}${n + 2},0)")
        ws_q.cell(r, 2, st["student_id"])
        ws_q.cell(r, 3, st["name"])
        ws_q.cell(r, 4, st["second_class_raw"])
        ws_q.cell(r, 5, f"=MIN(D{r},100)")
        ws_q.cell(r, 6, 100)
        for j, m in enumerate(months):
            ws_q.cell(r, 7 + j, st["deductions"].get(m, 0))
        if months:
            first_m = get_column_letter(7)
            last_m = get_column_letter(base_col - 1)
            computed_base = calc_base_management(st["deductions"])
            if abs(computed_base - st["base_management"]) < 0.01:
                ws_q.cell(r, base_col, f"=100-SUMPRODUCT(ABS({first_m}{r}:{last_m}{r}))")
            else:
                ws_q.cell(r, base_col, st["base_management"])
        else:
            ws_q.cell(r, base_col, st["base_management"])
        if use_quant and st["quant_score"] is not None:
            ws_q.cell(r, final_col, f"=(E{r}+{get_column_letter(base_col)}{r})/2")
        else:
            ws_q.cell(r, final_col, 0)

        for c in range(1, final_col + 1):
            fmt = "0" if c == 1 else ("@" if c == 2 else ("General" if c in (4, 5, base_col, final_col) else None))
            style_data(ws_q.cell(r, c), fmt, zebra)

    ws_q.column_dimensions["A"].width = 7
    ws_q.column_dimensions["B"].width = 14
    ws_q.column_dimensions["C"].width = 11
    ws_q.column_dimensions["D"].width = 12
    ws_q.column_dimensions["E"].width = 14
    ws_q.column_dimensions["F"].width = 9
    for j in range(n_months):
        ws_q.column_dimensions[get_column_letter(7 + j)].width = 9
    ws_q.column_dimensions[get_column_letter(base_col)].width = 14
    ws_q.column_dimensions[get_column_letter(final_col)].width = 13
    ws_q.freeze_panes = "D3"

    # -------------------- Sheet 3: 成绩学分绩点处理 --------------------
    ws_gp = wb.create_sheet("成绩学分绩点处理")
    score_start = 7
    quant_score_col = 7 + nsubj
    subj_pt_start = 8 + nsubj
    subj_pt_end = 7 + 2 * nsubj
    quant_pt_col = 8 + 2 * nsubj
    avg_no_q_col = 9 + 2 * nsubj
    avg_with_q_col = 10 + 2 * nsubj
    last_gp = avg_with_q_col

    style_title(ws_gp, last_gp, f"{class_name} {semester_label} · 成绩学分绩点处理表")

    for c1, c2, lbl in [
        (1, 3, "学生信息"),
        (4, 6, "排名部分"),
        (7, quant_score_col, "成绩部分"),
        (subj_pt_start, quant_pt_col, "学分绩点部分"),
        (avg_no_q_col, avg_with_q_col, "平均学分绩点部分"),
    ]:
        ws_gp.cell(2, c1, lbl)
        if c2 > c1:
            ws_gp.merge_cells(start_row=2, start_column=c1, end_row=2, end_column=c2)
        for c in range(c1, c2 + 1):
            style_hdr(ws_gp.cell(2, c))
    ws_gp.row_dimensions[2].height = 24

    col_names = (
        ["序号", "学号", "姓名", "综合排名", "量化排名", "成绩排名"]
        + [s["name"] for s in subjects]
        + ["综合量化测评"]
        + [s["name"] for s in subjects]
        + ["综合量化测评", "平均学分绩点\n不含量化", "平均学分绩点\n含量化"]
    )
    for c, name in enumerate(col_names, start=1):
        style_hdr(ws_gp.cell(3, c, name))
    ws_gp.row_dimensions[3].height = 30

    labels4 = (
        ["", "", "", "[量化+学习]", "[量化]", "[学习]"]
        + [f"[{s.get('course_type', '必修')}{s['credit']}]" for s in subjects]
        + ["[3.0]"]
        + [f"[{s.get('course_type', '必修')}{s['credit']}]" for s in subjects]
        + ["[3.0]", f"[{total_credits}]", f"[{total_credits_with_quant}]"]
    )
    for c, lab in enumerate(labels4, start=1):
        cc = ws_gp.cell(4, c, lab)
        cc.font = sub_hdr_font
        cc.fill = sub_hdr_fill
        cc.alignment = align_c
        cc.border = border
    ws_gp.row_dimensions[4].height = 22

    q_score_let = get_column_letter(quant_score_col)
    avg_no_let = get_column_letter(avg_no_q_col)
    avg_with_let = get_column_letter(avg_with_q_col)
    sps = get_column_letter(subj_pt_start)
    spe = get_column_letter(subj_pt_end)
    qpt_let = get_column_letter(quant_pt_col)

    for i, st in enumerate(rows):
        r = i + 5
        zebra = (i % 2 == 1)
        ws_gp.row_dimensions[r].height = 20
        ws_gp.cell(r, 1, i + 1)
        ws_gp.cell(r, 2, st["student_id"])
        ws_gp.cell(r, 3, st["name"])
        ws_gp.cell(r, 4, f"=RANK({avg_with_let}{r},${avg_with_let}$5:${avg_with_let}${n + 4},0)")
        ws_gp.cell(r, 5, f"=RANK({q_score_let}{r},${q_score_let}$5:${q_score_let}${n + 4},0)")
        ws_gp.cell(r, 6, f"=RANK({avg_no_let}{r},${avg_no_let}$5:${avg_no_let}${n + 4},0)")
        for j, subj in enumerate(subjects):
            val = st["subject_scores"].get(subj["name"])
            ws_gp.cell(r, score_start + j, val if val is not None else None)
        ws_gp.cell(r, quant_score_col, f"=量化!{final_letter}{r - 2}")
        for j, subj in enumerate(subjects):
            sc_ref = f"{get_column_letter(score_start + j)}{r}"
            ws_gp.cell(r, subj_pt_start + j, f"=IF({sc_ref}<60,0,({sc_ref}-50)/10*{subj['credit']})")
        ws_gp.cell(r, quant_pt_col, f"=IF({q_score_let}{r}<60,0,({q_score_let}{r}-50)/10*3)")
        ws_gp.cell(r, avg_no_q_col, f"=SUM({sps}{r}:{spe}{r})/{total_credits}")
        if use_quant:
            ws_gp.cell(r, avg_with_q_col, f"=SUM({sps}{r}:{qpt_let}{r})/{total_credits_with_quant}")
        else:
            ws_gp.cell(r, avg_with_q_col, f"={avg_no_let}{r}")

        for c in range(1, last_gp + 1):
            if c in (1, 4, 5, 6):
                fmt = "0"
            elif c == 2:
                fmt = "@"
            elif c == quant_score_col:
                fmt = "General"
            elif c in (avg_no_q_col, avg_with_q_col):
                fmt = "0.000"
            else:
                fmt = "0.00"
            style_data(ws_gp.cell(r, c), fmt, zebra)

    for c, w in [(1, 6), (2, 14), (3, 11), (4, 10), (5, 10), (6, 10)]:
        ws_gp.column_dimensions[get_column_letter(c)].width = w
    for c in range(score_start, last_gp + 1):
        ws_gp.column_dimensions[get_column_letter(c)].width = 13 if c in (avg_no_q_col, avg_with_q_col) else 11
    ws_gp.freeze_panes = "D5"

    # -------------------- Sheet 4: 排名百分比 --------------------
    ws_pct = wb.create_sheet("排名百分比")
    style_title(ws_pct, 11, f"{class_name} {semester_label} · 排名百分比表")
    for c1, c2, lbl in [(1, 3, "学生信息"), (4, 5, "平均学分绩点"), (6, 8, "排名部分"), (9, 11, "百分比部分")]:
        ws_pct.cell(2, c1, lbl)
        if c2 > c1:
            ws_pct.merge_cells(start_row=2, start_column=c1, end_row=2, end_column=c2)
        for c in range(c1, c2 + 1):
            style_hdr(ws_pct.cell(2, c))
    ws_pct.row_dimensions[2].height = 24

    pct_names = [
        "序号", "学号", "姓名", "学习成绩", "综测成绩",
        "综合排名", "量化排名", "学习排名",
        "综合百分比", "量化百分比", "学习百分比",
    ]
    for c, nm in enumerate(pct_names, start=1):
        style_hdr(ws_pct.cell(3, c, nm))
    ws_pct.row_dimensions[3].height = 24

    for i, st in enumerate(rows):
        r = i + 4
        gp_r = i + 5
        zebra = (i % 2 == 1)
        ws_pct.row_dimensions[r].height = 20
        ws_pct.cell(r, 1, i + 1)
        ws_pct.cell(r, 2, st["student_id"])
        ws_pct.cell(r, 3, st["name"])
        ws_pct.cell(r, 4, f"=成绩学分绩点处理!{avg_no_let}{gp_r}")
        ws_pct.cell(r, 5, f"=成绩学分绩点处理!{avg_with_let}{gp_r}")
        ws_pct.cell(r, 6, f"=成绩学分绩点处理!D{gp_r}")
        ws_pct.cell(r, 7, f"=成绩学分绩点处理!E{gp_r}")
        ws_pct.cell(r, 8, f"=成绩学分绩点处理!F{gp_r}")
        ws_pct.cell(r, 9, f"=F{r}/{n}")
        ws_pct.cell(r, 10, f"=G{r}/{n}")
        ws_pct.cell(r, 11, f"=H{r}/{n}")
        for c in range(1, 12):
            fmt = "0" if c in (1, 6, 7, 8) else ("@" if c == 2 else ("0.000" if c in (4, 5) else "0.00%"))
            style_data(ws_pct.cell(r, c), fmt, zebra)

    for c, w in enumerate([7, 14, 11, 13, 13, 11, 11, 11, 13, 13, 13], start=1):
        ws_pct.column_dimensions[get_column_letter(c)].width = w
    ws_pct.freeze_panes = "D4"

    # -------------------- Sheet 5: 备查表（12 列，按综测排名升序） --------------------
    ws_bc = wb.create_sheet("备查表")
    style_title(ws_bc, 12, f"{class_name} {semester_label} · 综测成绩备查表")
    for c1, c2, lbl in [(1, 3, "学生信息"), (4, 6, "学习成绩"), (7, 9, "量化成绩"), (10, 12, "综测成绩")]:
        ws_bc.cell(2, c1, lbl)
        if c2 > c1:
            ws_bc.merge_cells(start_row=2, start_column=c1, end_row=2, end_column=c2)
        for c in range(c1, c2 + 1):
            style_hdr(ws_bc.cell(2, c))
    ws_bc.row_dimensions[2].height = 24

    bc_names = ["排名", "学号", "姓名", "学习成绩", "学习名次", "百分比", "量化成绩", "量化名次", "百分比", "综测成绩", "综测名次", "百分比"]
    for c, nm in enumerate(bc_names, start=1):
        style_hdr(ws_bc.cell(3, c, nm))
    ws_bc.row_dimensions[3].height = 24

    pct_row_map = {st["student_id"]: i + 4 for i, st in enumerate(rows)}
    gp_row_map = {st["student_id"]: i + 5 for i, st in enumerate(rows)}

    for idx, st in enumerate(ranked_rows):
        r = idx + 4
        pr = pct_row_map[st["student_id"]]
        gr = gp_row_map[st["student_id"]]
        zebra = (idx % 2 == 1)
        ws_bc.row_dimensions[r].height = 20
        ws_bc.cell(r, 1, idx + 1)
        ws_bc.cell(r, 2, st["student_id"])
        ws_bc.cell(r, 3, st["name"])
        ws_bc.cell(r, 4, f"=排名百分比!D{pr}")
        ws_bc.cell(r, 5, f"=排名百分比!H{pr}")
        ws_bc.cell(r, 6, f"=排名百分比!K{pr}")
        ws_bc.cell(r, 7, f"=成绩学分绩点处理!{q_score_let}{gr}" if use_quant else "")
        ws_bc.cell(r, 8, f"=排名百分比!G{pr}" if use_quant else "")
        ws_bc.cell(r, 9, f"=排名百分比!J{pr}" if use_quant else "")
        ws_bc.cell(r, 10, f"=排名百分比!E{pr}")
        ws_bc.cell(r, 11, f"=排名百分比!F{pr}")
        ws_bc.cell(r, 12, f"=排名百分比!I{pr}")
        for c in range(1, 13):
            if c in (1, 5, 8, 11):
                fmt = "0"
            elif c == 2:
                fmt = "@"
            elif c in (4, 10):
                fmt = "0.000"
            elif c == 7:
                fmt = "General"
            else:
                fmt = "0.00%"
            style_data(ws_bc.cell(r, c), fmt, zebra)

    for c, w in enumerate([7, 14, 11, 12, 10, 11, 12, 10, 11, 12, 10, 11], start=1):
        ws_bc.column_dimensions[get_column_letter(c)].width = w
    ws_bc.freeze_panes = "D4"

    # -------------------- Sheet 6: 系统校验隐藏元数据 Sheet --------------------
    ws_meta = wb.create_sheet(META_SHEET_NAME)
    ws_meta.sheet_state = "veryHidden"
    meta_payload = {
        "signature": META_SIGNATURE,
        "generated_at": datetime.now().strftime("%Y-%m-%d %H:%M:%S"),
        "class_name": class_name,
        "semester_label": semester_label,
        "use_quant": use_quant,
        "quant_months": months,
        "total_credits": total_credits,
        "total_credits_with_quant": total_credits_with_quant,
        "subjects": subjects,
        "students": [
            {
                "student_id": st["student_id"],
                "name": st["name"],
                "scores": st["subject_scores"],
                "second_class_raw": st["second_class_raw"],
                "deductions": st["deductions"],
                "base_management": st["base_management"],
                "quant_score": st["quant_score"],
            }
            for st in rows
        ],
    }
    ws_meta.cell(1, 1, META_SIGNATURE)
    # 分块写入防止单个单元格超 32767 字符限制
    raw_json = json.dumps(meta_payload, ensure_ascii=False)
    chunk_size = 28000
    for idx_c, pos in enumerate(range(0, len(raw_json), chunk_size), start=2):
        ws_meta.cell(idx_c, 1, raw_json[pos : pos + chunk_size])

    buf = io.BytesIO()
    wb.save(buf)
    return buf.getvalue()


# ==============================================================================
# 6. 纯量化标准模板导出（只包含量化格式，让同学/干事填写不踩坑）
# ==============================================================================

def generate_quant_template_xlsx() -> bytes:
    """生成极简清晰的「纯量化上传模板 (.xlsx)」，仅含量化列与简明说明。"""
    wb = openpyxl.Workbook()
    font_h = Font(name="Microsoft YaHei", size=10.5, bold=True, color="FFFFFF")
    font_b = Font(name="Microsoft YaHei", size=10.5, color="462A19")
    fill_h = PatternFill("solid", fgColor="E27A30")
    fill_z = PatternFill("solid", fgColor="FFF8EE")
    thin = Side(style="thin", color="E5C39C")
    border = Border(left=thin, right=thin, top=thin, bottom=thin)
    align_c = Alignment(horizontal="center", vertical="center")

    ws = wb.active
    ws.title = "量化"
    headers = ["序号", "学号", "姓名", "二课量化", "德育扣分"]
    ws.row_dimensions[1].height = 28
    for ci, h in enumerate(headers, start=1):
        c = ws.cell(1, ci, h)
        c.font = font_h
        c.fill = fill_h
        c.alignment = align_c
        c.border = border

    samples = [
        [1, "202500001", "示例同学甲", 85, 0],
        [2, "202500002", "示例同学乙", 112, -2],
        [3, "202500003", "示例同学丙", 68, -4],
    ]
    for ri, row in enumerate(samples, start=2):
        ws.row_dimensions[ri].height = 22
        for ci, v in enumerate(row, start=1):
            c = ws.cell(ri, ci, v)
            c.font = font_b
            c.alignment = align_c
            c.border = border
            if ri % 2 == 1:
                c.fill = fill_z
            if ci == 2:
                c.number_format = "@"

    for ci, w in enumerate([8, 15, 13, 14, 14], start=1):
        ws.column_dimensions[get_column_letter(ci)].width = w

    ws2 = wb.create_sheet("填写说明")
    tips = [
        "水豚小窝 · 纯量化表格填写规范",
        "1. 仅需填写「学号」「姓名」「二课量化」「德育扣分」四列；学号需与教务成绩表一致。",
        "2. 「二课量化」填本学期二课总分，系统自动执行封顶公式：最终二课量化 = min(二课量化, 100)。",
        "3. 「德育扣分」填本学期累计扣分（写 -2 或 2 均可，无扣分填 0），基础管理量化 = 100 - |扣分|。",
        "4. 若有多个月份扣分（如 9月、10月、11月、12月），也可直接把各月扣分列放在「二课量化」右侧，系统全自动汇总！",
        "5. 最终量化分 = (最终二课量化 + 基础管理量化) / 2，量化绩点按固定 3.0 学分计入单学期综测。",
    ]
    for ri, t in enumerate(tips, start=1):
        cell = ws2.cell(ri, 1, t)
        cell.font = Font(name="Microsoft YaHei", size=11 if ri == 1 else 10, bold=(ri == 1), color="462A19")
        ws2.row_dimensions[ri].height = 24
    ws2.column_dimensions["A"].width = 96

    buf = io.BytesIO()
    wb.save(buf)
    return buf.getvalue()


# ==============================================================================
# 7. 学年综测严格校验、挂科摘取与补考 1 绩点合并引擎
# ==============================================================================

def _read_verified_step1_workbook(file_path: str, label: str) -> Dict[str, Any]:
    """
    严格校验并读取单学期步骤导出的美化综测 Excel：
    - 必须包含 `_capybara_zongce_meta` 隐藏工作表且签名匹配 `CAPYBARA_NEST_ZONGCE_V2`；
    - 同时读取 `参评科目` 与 `量化` 的最新可见值（如果用户在 Excel 中手工修订了成绩或量化分，优先采用修订后的值！）。
    """
    ext = os.path.splitext(file_path)[1].lower()
    if ext not in (".xlsx", ".xlsm"):
        raise ValueError(
            f"「{label}」格式不符！学年综测只接受由【单学期综测】导出的美化 .xlsx 表格，请先完成单学期计算并导出后再上传。"
        )

    wb = openpyxl.load_workbook(file_path, data_only=True)
    try:
        if META_SHEET_NAME not in wb.sheetnames:
            raise ValueError(
                f"检测到「{label}」不是本系统【单学期综测】导出的美化表格！请先前往「🏫 单学期综测」勾选培养方案课程、计算并导出两学期的美化 Excel 后，再上传到这里合并学年综测。"
            )
        ws_meta = wb[META_SHEET_NAME]
        sig = _clean_text(ws_meta.cell(1, 1).value)
        if sig != META_SIGNATURE:
            raise ValueError(
                f"「{label}」的系统校验标记无效，请使用本系统【单学期综测】最新导出的美化 Excel 表格。"
            )

        json_chunks = []
        for r in range(2, ws_meta.max_row + 1):
            v = ws_meta.cell(r, 1).value
            if v:
                json_chunks.append(str(v))
        meta = json.loads("".join(json_chunks))

        # 尝试从可见「参评科目」与「量化」Sheet 覆盖读回，兼容用户在 Excel 里的手工微调
        subjects = meta.get("subjects", [])
        use_quant = bool(meta.get("use_quant", False))
        students_meta = meta.get("students", [])

        eval_scores_override: Dict[str, Dict[str, Optional[float]]] = {}
        if "参评科目" in wb.sheetnames:
            ws_eval = wb["参评科目"]
            col_names = []
            for c in range(4, ws_eval.max_column + 1):
                nm = _clean_text(ws_eval.cell(2, c).value)
                if nm:
                    col_names.append((c, nm))
            for r in range(4, ws_eval.max_row + 1):
                sid = _clean_text(ws_eval.cell(r, 2).value)
                if not sid:
                    continue
                sc_map: Dict[str, Optional[float]] = {}
                for c, nm in col_names:
                    sc_map[nm] = parse_score_value(ws_eval.cell(r, c).value)
                eval_scores_override[sid] = sc_map

        quant_override: Dict[str, Dict[str, Any]] = {}
        if use_quant and "量化" in wb.sheetnames:
            q_live = _parse_quant_worksheet(wb["量化"])
            quant_override = q_live.get("records", {})

        students_out = []
        for sm in students_meta:
            sid = str(sm["student_id"])
            sname = str(sm["name"])
            scores = eval_scores_override.get(sid, sm.get("scores", {}))

            q_final = sm.get("quant_score")
            if use_quant and sid in quant_override:
                q_final = quant_override[sid]["quant_final"]

            subject_points = {}
            for subj in subjects:
                sc = scores.get(subj["name"])
                subject_points[subj["name"]] = round(calc_grade_point(sc, float(subj["credit"])), 6)

            qp = calc_quant_grade_point(q_final) if (use_quant and q_final is not None) else 0.0
            students_out.append({
                "student_id": sid,
                "name": sname,
                "scores": scores,
                "subject_points": subject_points,
                "quant_final": q_final,
                "quant_point": round(qp, 6),
            })

        total_credits = round(sum(float(s["credit"]) for s in subjects), 4)
        total_credits_with_quant = round(total_credits + (3.0 if use_quant else 0.0), 4)

        return {
            "semester_label": meta.get("semester_label", label),
            "class_name": meta.get("class_name", "软件工程示例班"),
            "use_quant": use_quant,
            "subjects": subjects,
            "students": students_out,
            "total_credits": total_credits,
            "total_credits_with_quant": total_credits_with_quant,
        }
    finally:
        wb.close()


def parse_annual_semester_files(file1_path: str, file2_path: str) -> Dict[str, Any]:
    """
    【学年综测 · 第 1 步校验 & 第 2 步挂科摘取】：
    1. 严格校验两份文件均由本系统【单学期综测】导出；
    2. 自动摘取两学期全部挂科记录（分数为数值且 < 60，空值不计挂科）；
    3. 使用 `sem||student_id||course` 唯一键防止跨学期同名课程冲突。
    """
    s1 = _read_verified_step1_workbook(file1_path, "第一学期表格")
    s2 = _read_verified_step1_workbook(file2_path, "第二学期表格")

    failed_items: List[Dict[str, Any]] = []
    for sem_code, sem_label, sdata in [("s1", "第一学期", s1), ("s2", "第二学期", s2)]:
        for st in sdata["students"]:
            for subj in sdata["subjects"]:
                sc = st["scores"].get(subj["name"])
                if sc is None:
                    continue
                if isinstance(sc, (int, float)) and sc < 60.0:
                    failed_items.append({
                        "key": f"{sem_code}||{st['student_id']}||{subj['name']}",
                        "sem_code": sem_code,
                        "sem_label": sem_label,
                        "student_id": st["student_id"],
                        "student_name": st["name"],
                        "course": subj["name"],
                        "credit": float(subj["credit"]),
                        "score": sc,
                    })

    failed_items.sort(
        key=lambda x: (
            x["sem_code"],
            int(x["student_id"]) if x["student_id"].isdigit() else 999999999,
            x["student_id"],
            x["course"],
        )
    )

    s1_ids = {s["student_id"] for s in s1["students"]}
    s2_ids = {s["student_id"] for s in s2["students"]}
    common_count = len(s1_ids & s2_ids)
    if common_count == 0:
        raise ValueError("两份单学期表格中没有学号匹配的共同学生，请检查是否上传了不同班级的表格！")

    return {
        "s1": s1,
        "s2": s2,
        "common_student_count": common_count,
        "failed_items": failed_items,
        "failed_student_count": len({f["student_id"] for f in failed_items}),
    }


def calculate_annual_zongce(
    s1_data: Dict[str, Any],
    s2_data: Dict[str, Any],
    makeup_passed: Optional[List[str]] = None,
) -> Dict[str, Any]:
    """
    【学年综测 · 第 3 步】合并两学期成绩与量化，应用补考通过规则（A1：该科学分绩点直接记为 1）：
    """
    passed_set = set(makeup_passed or [])

    s1_subjects = s1_data["subjects"]
    s2_subjects = s2_data["subjects"]
    s1_total_credits = float(s1_data["total_credits"])
    s2_total_credits = float(s2_data["total_credits"])
    s1_use_q = bool(s1_data.get("use_quant", False))
    s2_use_q = bool(s2_data.get("use_quant", False))
    use_quant = s1_use_q or s2_use_q

    s1_total_credits_with_q = s1_total_credits + (3.0 if s1_use_q else 0.0)
    s2_total_credits_with_q = s2_total_credits + (3.0 if s2_use_q else 0.0)

    yearly_total_credits = round(s1_total_credits + s2_total_credits, 4)
    yearly_total_credits_with_quant = round(s1_total_credits_with_q + s2_total_credits_with_q, 4)

    s1_map = {s["student_id"]: s for s in s1_data["students"]}
    s2_map = {s["student_id"]: s for s in s2_data["students"]}
    common_ids = sorted(
        set(s1_map.keys()) & set(s2_map.keys()),
        key=lambda sid: (int(sid) if sid.isdigit() else 999999999, sid),
    )

    rows: List[Dict[str, Any]] = []
    for sid in common_ids:
        st1 = s1_map[sid]
        st2 = s2_map[sid]

        s1_pts = dict(st1["subject_points"])
        s2_pts = dict(st2["subject_points"])
        passed_courses_desc: List[str] = []
        still_failed_desc: List[str] = []

        for subj in s1_subjects:
            cname = subj["name"]
            sc = st1["scores"].get(cname)
            mk_key = f"s1||{sid}||{cname}"
            if mk_key in passed_set or f"{sid}||{cname}" in passed_set:
                if sc is not None and sc < 60.0:
                    # 严格按用户确认 A1 & 学长原代码：补考通过 -> 该科学分绩点直接记为 1
                    s1_pts[cname] = 1.0
                    passed_courses_desc.append(f"[上]{cname}")
            elif sc is not None and sc < 60.0:
                still_failed_desc.append(f"[上]{cname}({sc:g})")

        for subj in s2_subjects:
            cname = subj["name"]
            sc = st2["scores"].get(cname)
            mk_key = f"s2||{sid}||{cname}"
            if mk_key in passed_set or f"{sid}||{cname}" in passed_set:
                if sc is not None and sc < 60.0:
                    s2_pts[cname] = 1.0
                    passed_courses_desc.append(f"[下]{cname}")
            elif sc is not None and sc < 60.0:
                still_failed_desc.append(f"[下]{cname}({sc:g})")

        s1_study_pt = sum(s1_pts.values())
        s2_study_pt = sum(s2_pts.values())
        s1_qp = float(st1.get("quant_point") or 0.0) if s1_use_q else 0.0
        s2_qp = float(st2.get("quant_point") or 0.0) if s2_use_q else 0.0

        yearly_study_pt = s1_study_pt + s2_study_pt
        yearly_comp_pt = yearly_study_pt + s1_qp + s2_qp

        study_gpa = yearly_study_pt / yearly_total_credits if yearly_total_credits > 0 else 0.0
        comp_gpa = (
            yearly_comp_pt / yearly_total_credits_with_quant
            if yearly_total_credits_with_quant > 0
            else 0.0
        )

        q1 = st1.get("quant_final")
        q2 = st2.get("quant_final")
        q_vals = [x for x in (q1, q2) if x is not None]
        yearly_q = round(sum(q_vals) / len(q_vals), 2) if q_vals else None

        rows.append({
            "student_id": sid,
            "name": st1["name"],
            "s1_scores": st1["scores"],
            "s2_scores": st2["scores"],
            "s1_subject_points": s1_pts,
            "s2_subject_points": s2_pts,
            "s1_quant_final": q1,
            "s2_quant_final": q2,
            "s1_quant_point": round(s1_qp, 6),
            "s2_quant_point": round(s2_qp, 6),
            "quant_score": yearly_q,
            "study_gpa": round(study_gpa, 6),
            "comp_gpa": round(comp_gpa, 6),
            "passed_makeup": passed_courses_desc,
            "still_failed": still_failed_desc,
            "failed_count": len(still_failed_desc),
        })

    n = len(rows)
    comp_ranks = calc_rank_desc([r["comp_gpa"] for r in rows])
    study_ranks = calc_rank_desc([r["study_gpa"] for r in rows])

    for i, r in enumerate(rows):
        r["comp_rank"] = comp_ranks[i]
        r["comp_pct"] = calc_percentage(comp_ranks[i], n)
        r["study_rank"] = study_ranks[i]
        r["study_pct"] = calc_percentage(study_ranks[i], n)
        r["quant_rank"] = None
        r["quant_pct"] = None

    ranked_rows = sorted(
        rows,
        key=lambda x: (x["comp_rank"], int(x["student_id"]) if x["student_id"].isdigit() else 999999999, x["student_id"]),
    )

    # 绘制学年双图：学年综测绩点分布 + 两学期主要课程平均分对比
    course_avgs: List[Tuple[str, float]] = []
    for prefix, subjs, field in [("[上]", s1_subjects, "s1_scores"), ("[下]", s2_subjects, "s2_scores")]:
        for c in subjs:
            vals = [r[field].get(c["name"]) for r in rows if r[field].get(c["name"]) is not None]
            if vals:
                course_avgs.append((f"{prefix}{c['name']}", round(sum(vals) / len(vals), 2)))

    comp_list = [r["comp_gpa"] for r in rows]
    dist_chart, avg_chart = _render_gpa_charts(
        comp_list,
        course_avgs,
        left_title="学年综合绩点分布",
        right_title="两学期参评科目平均分（前14门）",
    )

    return {
        "mode": "annual",
        "use_quant": use_quant,
        "s1_subjects": s1_subjects,
        "s2_subjects": s2_subjects,
        "s1_total_credits": s1_total_credits,
        "s2_total_credits": s2_total_credits,
        "s1_total_credits_with_quant": s1_total_credits_with_q,
        "s2_total_credits_with_quant": s2_total_credits_with_q,
        "yearly_total_credits": yearly_total_credits,
        "yearly_total_credits_with_quant": yearly_total_credits_with_quant,
        "makeup_passed": list(passed_set),
        "makeup_passed_count": len(passed_set),
        "total_students": n,
        "pass_all_count": sum(1 for r in rows if r["failed_count"] == 0),
        "failed_student_count": sum(1 for r in rows if r["failed_count"] > 0),
        "class_avg_gpa": round(sum(comp_list) / n, 4) if n else 0.0,
        "max_gpa": round(max(comp_list), 4) if comp_list else 0.0,
        "min_gpa": round(min(comp_list), 4) if comp_list else 0.0,
        "raw_order_rows": rows,
        "ranked_rows": ranked_rows,
        "gpa_dist_chart": dist_chart,
        "course_avg_chart": avg_chart,
    }


def export_annual_zongce_xlsx(
    annual_result: Dict[str, Any],
    class_name: str = "软件工程示例班",
) -> bytes:
    """
    导出对齐洛阳师范学院标准的学年综测 Excel（2 Sheet）：
      1. 学年综测：分区标题 + 两学期成绩/绩点/量化绩点 + 补考通过单元格写入 1 并标黄色(#FFFF00) + 学年综测/学习公式与 RANK
      2. 备查表：12 列（量化 3 列按学院学年规范留空），按学年综测排名升序，3 位小数
    """
    wb = openpyxl.Workbook()
    ws = wb.active
    ws.title = "学年综测"

    rows = annual_result["raw_order_rows"]
    ranked_rows = annual_result["ranked_rows"]
    n = len(rows)
    s1_subjs = annual_result["s1_subjects"]
    s2_subjs = annual_result["s2_subjects"]
    s1_tc_q = annual_result["s1_total_credits_with_quant"]
    s2_tc_q = annual_result["s2_total_credits_with_quant"]
    y_tc = annual_result["yearly_total_credits"]
    y_tc_q = annual_result["yearly_total_credits_with_quant"]
    passed_set = set(annual_result.get("makeup_passed", []))

    font_name = "Microsoft YaHei"
    sec_font = Font(name=font_name, size=10.5, bold=True, color="FFFFFF")
    hdr_font = Font(name=font_name, size=10, bold=True, color="462A19")
    data_font = Font(name=font_name, size=10, color="2F1D12")
    sec_fill = PatternFill("solid", fgColor="E27A30")
    score_hdr_fill = PatternFill("solid", fgColor="FFF1DF")
    pt_hdr_fill = PatternFill("solid", fgColor="E8F5EE")
    sum_hdr_fill = PatternFill("solid", fgColor="FFE1C2")
    zebra_fill = PatternFill("solid", fgColor="FFF9F1")
    white_fill = PatternFill("solid", fgColor="FFFFFF")
    yellow_fill = PatternFill("solid", fgColor="FFFF00")  # 补考通过黄色高亮标记
    thin = Side(style="thin", color="DFC1A0")
    border = Border(left=thin, right=thin, top=thin, bottom=thin)
    align_c = Alignment(horizontal="center", vertical="center", wrap_text=True)

    col_id = 1
    col_name = 2
    col_s1_sc = 3
    col_s1_qs = col_s1_sc + len(s1_subjs)
    col_s1_pt = col_s1_qs + 1
    col_s1_qp = col_s1_pt + len(s1_subjs)
    col_s2_sc = col_s1_qp + 1
    col_s2_qs = col_s2_sc + len(s2_subjs)
    col_s2_pt = col_s2_qs + 1
    col_s2_qp = col_s2_pt + len(s2_subjs)
    col_comp = col_s2_qp + 1
    col_comp_rank = col_comp + 1
    col_study = col_comp_rank + 1
    col_study_rank = col_study + 1
    col_end_id = col_study_rank + 1
    col_end_name = col_study_rank + 2

    def merge_section(c1: int, c2: int, title: str):
        if c2 < c1:
            return
        ws.cell(1, c1, title)
        if c2 > c1:
            ws.merge_cells(start_row=1, start_column=c1, end_row=1, end_column=c2)
        for c in range(c1, c2 + 1):
            cc = ws.cell(1, c)
            cc.font = sec_font
            cc.fill = sec_fill
            cc.alignment = align_c
            cc.border = border

    merge_section(col_id, col_name, f"{class_name} 学年综测")
    merge_section(col_s1_sc, col_s1_qs, f"第一学期成绩部分[{s1_tc_q}]")
    merge_section(col_s1_pt, col_s1_qp, f"第一学期学分绩点部分[{s1_tc_q}]")
    merge_section(col_s2_sc, col_s2_qs, f"第二学期成绩部分[{s2_tc_q}]")
    merge_section(col_s2_pt, col_s2_qp, f"第二学期学分绩点部分[{s2_tc_q}]")
    merge_section(col_comp, col_comp_rank, f"量化+学习[{y_tc_q}]")
    merge_section(col_study, col_study_rank, f"学习[{y_tc}]")
    merge_section(col_end_id, col_end_name, "核对信息")
    ws.row_dimensions[1].height = 26

    # 第 2 行列名 & 第 3 行学分标签
    def set_hdr23(col: int, top_lbl: str, bot_lbl: str, fill):
        c2 = ws.cell(2, col, top_lbl)
        c3 = ws.cell(3, col, bot_lbl)
        for cc in (c2, c3):
            cc.font = hdr_font
            cc.fill = fill
            cc.alignment = align_c
            cc.border = border

    set_hdr23(col_id, "学号", "", score_hdr_fill)
    set_hdr23(col_name, "姓名", "", score_hdr_fill)
    for j, s in enumerate(s1_subjs):
        tag = f"[{s.get('course_type', '必修')}{s['credit']}]"
        set_hdr23(col_s1_sc + j, s["name"], tag, score_hdr_fill)
        set_hdr23(col_s1_pt + j, s["name"], tag, pt_hdr_fill)
    set_hdr23(col_s1_qs, "综合量化测评", "[3.0]", score_hdr_fill)
    set_hdr23(col_s1_qp, "综合量化测评", "[3.0]", pt_hdr_fill)

    for j, s in enumerate(s2_subjs):
        tag = f"[{s.get('course_type', '必修')}{s['credit']}]"
        set_hdr23(col_s2_sc + j, s["name"], tag, score_hdr_fill)
        set_hdr23(col_s2_pt + j, s["name"], tag, pt_hdr_fill)
    set_hdr23(col_s2_qs, "综合量化测评", "[3.0]", score_hdr_fill)
    set_hdr23(col_s2_qp, "综合量化测评", "[3.0]", pt_hdr_fill)

    set_hdr23(col_comp, "学年综测\n平均学分绩点", f"[{y_tc_q}]", sum_hdr_fill)
    set_hdr23(col_comp_rank, "综测排名", "", sum_hdr_fill)
    set_hdr23(col_study, "学年学习\n平均学分绩点", f"[{y_tc}]", sum_hdr_fill)
    set_hdr23(col_study_rank, "学习排名", "", sum_hdr_fill)
    set_hdr23(col_end_id, "学号", "", sum_hdr_fill)
    set_hdr23(col_end_name, "姓名", "", sum_hdr_fill)
    ws.row_dimensions[2].height = 32
    ws.row_dimensions[3].height = 22

    s1_pt_s = get_column_letter(col_s1_pt)
    s1_pt_e = get_column_letter(col_s1_qp - 1)
    s1_qp_l = get_column_letter(col_s1_qp)
    s2_pt_s = get_column_letter(col_s2_pt)
    s2_pt_e = get_column_letter(col_s2_qp - 1)
    s2_qp_l = get_column_letter(col_s2_qp)
    comp_l = get_column_letter(col_comp)
    study_l = get_column_letter(col_study)

    for i, st in enumerate(rows):
        r = i + 4
        zebra = (i % 2 == 1)
        ws.row_dimensions[r].height = 20
        sid = st["student_id"]

        ws.cell(r, col_id, sid)
        ws.cell(r, col_name, st["name"])
        ws.cell(r, col_end_id, sid)
        ws.cell(r, col_end_name, st["name"])

        # 第一学期成绩与绩点
        for j, s in enumerate(s1_subjs):
            cname = s["name"]
            sc = st["s1_scores"].get(cname)
            ws.cell(r, col_s1_sc + j, sc if sc is not None else None)
            sc_ref = f"{get_column_letter(col_s1_sc + j)}{r}"
            is_mk = (f"s1||{sid}||{cname}" in passed_set) and (sc is not None and sc < 60.0)
            pt_cell = ws.cell(r, col_s1_pt + j, 1 if is_mk else f"=IF({sc_ref}<60,0,({sc_ref}-50)/10*{s['credit']})")
            if is_mk:
                pt_cell.fill = yellow_fill

        ws.cell(r, col_s1_qs, st["s1_quant_final"] if st["s1_quant_final"] is not None else 0)
        s1_qs_ref = f"{get_column_letter(col_s1_qs)}{r}"
        ws.cell(r, col_s1_qp, f"=IF({s1_qs_ref}<60,0,({s1_qs_ref}-50)/10*3)")

        # 第二学期成绩与绩点
        for j, s in enumerate(s2_subjs):
            cname = s["name"]
            sc = st["s2_scores"].get(cname)
            ws.cell(r, col_s2_sc + j, sc if sc is not None else None)
            sc_ref = f"{get_column_letter(col_s2_sc + j)}{r}"
            is_mk = (f"s2||{sid}||{cname}" in passed_set) and (sc is not None and sc < 60.0)
            pt_cell = ws.cell(r, col_s2_pt + j, 1 if is_mk else f"=IF({sc_ref}<60,0,({sc_ref}-50)/10*{s['credit']})")
            if is_mk:
                pt_cell.fill = yellow_fill

        ws.cell(r, col_s2_qs, st["s2_quant_final"] if st["s2_quant_final"] is not None else 0)
        s2_qs_ref = f"{get_column_letter(col_s2_qs)}{r}"
        ws.cell(r, col_s2_qp, f"=IF({s2_qs_ref}<60,0,({s2_qs_ref}-50)/10*3)")

        # 学年综测/学习公式与 RANK
        ws.cell(r, col_comp, f"=(SUM({s1_pt_s}{r}:{s1_qp_l}{r})+SUM({s2_pt_s}{r}:{s2_qp_l}{r}))/{y_tc_q}")
        ws.cell(r, col_comp_rank, f"=RANK({comp_l}{r},${comp_l}$4:${comp_l}${n + 3},0)")
        ws.cell(r, col_study, f"=(SUM({s1_pt_s}{r}:{s1_pt_e}{r})+SUM({s2_pt_s}{r}:{s2_pt_e}{r}))/{y_tc}")
        ws.cell(r, col_study_rank, f"=RANK({study_l}{r},${study_l}$4:${study_l}${n + 3},0)")

        for c in range(1, col_end_name + 1):
            cc = ws.cell(r, c)
            cc.font = data_font
            cc.alignment = align_c
            cc.border = border
            # 保留已标黄的补考单元格
            if cc.fill.fill_type != "solid" or cc.fill.start_color.rgb not in ("00FFFF00", "FFFFFF00"):
                cc.fill = zebra_fill if zebra else white_fill
            if c in (col_id, col_end_id):
                cc.number_format = "@"
            elif c in (col_comp_rank, col_study_rank):
                cc.number_format = "0"
            elif c in (col_comp, col_study):
                cc.number_format = "0.000"
            elif c in (col_s1_qs, col_s2_qs):
                cc.number_format = "General"
            elif c not in (col_name, col_end_name):
                cc.number_format = "0.00"

    for c in range(1, col_end_name + 1):
        w = 14 if c in (col_id, col_end_id, col_comp, col_study) else 11
        ws.column_dimensions[get_column_letter(c)].width = w
    ws.freeze_panes = "C4"

    # -------------------- Sheet 2: 备查表（12 列，量化 3 列留空） --------------------
    ws_bc = wb.create_sheet("备查表")
    ws_bc.cell(1, 1, f"{class_name} 学年综合测评成绩备查表")
    ws_bc.merge_cells("A1:L1")
    for c in range(1, 13):
        cc = ws_bc.cell(1, c)
        cc.font = Font(name=font_name, size=14, bold=True, color="462A19")
        cc.fill = PatternFill("solid", fgColor="FFE8CC")
        cc.alignment = align_c
        cc.border = border
    ws_bc.row_dimensions[1].height = 28

    bc_headers = ["序号", "学号", "姓名", "学习成绩", "学习名次", "百分比", "量化成绩", "量化名次", "百分比", "综测成绩", "综测名次", "百分比"]
    for c, h in enumerate(bc_headers, start=1):
        cc = ws_bc.cell(2, c, h)
        cc.font = sec_font
        cc.fill = sec_fill
        cc.alignment = align_c
        cc.border = border
    ws_bc.row_dimensions[2].height = 24

    row_map = {st["student_id"]: i + 4 for i, st in enumerate(rows)}
    for idx, st in enumerate(ranked_rows):
        r = idx + 3
        mr = row_map[st["student_id"]]
        zebra = (idx % 2 == 1)
        ws_bc.row_dimensions[r].height = 20
        ws_bc.cell(r, 1, idx + 1)
        ws_bc.cell(r, 2, st["student_id"])
        ws_bc.cell(r, 3, st["name"])
        ws_bc.cell(r, 4, f"=学年综测!{study_l}{mr}")
        ws_bc.cell(r, 5, f"=学年综测!{get_column_letter(col_study_rank)}{mr}")
        ws_bc.cell(r, 6, f"=E{r}/{n}")
        ws_bc.cell(r, 7, "")
        ws_bc.cell(r, 8, "")
        ws_bc.cell(r, 9, "")
        ws_bc.cell(r, 10, f"=学年综测!{comp_l}{mr}")
        ws_bc.cell(r, 11, f"=学年综测!{get_column_letter(col_comp_rank)}{mr}")
        ws_bc.cell(r, 12, f"=K{r}/{n}")
        for c in range(1, 13):
            cc = ws_bc.cell(r, c)
            cc.font = data_font
            cc.fill = zebra_fill if zebra else white_fill
            cc.alignment = align_c
            cc.border = border
            if c in (1, 5, 11):
                cc.number_format = "0"
            elif c == 2:
                cc.number_format = "@"
            elif c in (4, 10):
                cc.number_format = "0.000"
            elif c in (6, 12):
                cc.number_format = "0.00%"

    for c, w in enumerate([7, 14, 11, 12, 10, 11, 10, 10, 10, 12, 10, 11], start=1):
        ws_bc.column_dimensions[get_column_letter(c)].width = w
    ws_bc.freeze_panes = "D3"

    buf = io.BytesIO()
    wb.save(buf)
    return buf.getvalue()


# ==============================================================================
# 8. 官方 Word《附件 1 学生综合测评成绩备案表 (.docx)》导出
# ==============================================================================

def export_gpa_beicha_docx(
    calc_result: Dict[str, Any],
    mode: str = "semester",
    college_name: str = "信息技术学院",
    term_title: str = "2025 — 2026 学年第二学期",
    class_name: str = "软件工程示例班",
    monitor_name: str = "示例班长",
    leader_name: str = "示例学委",
) -> bytes:
    """
    一键生成 100% 对齐洛阳师范学院官方打印格式的 Word《附件 1 学生综合测评成绩备案表 (.docx)》：
    - 单学期模式（mode='semester'）：12 列全部填满（学习/量化/综测各含成绩、名次、百分比，GPA 3 位小数）
    - 学年模式（mode='annual'）：中间 3 列量化成绩/名次/百分比严格留空，GPA 3 位小数
    """
    from docx import Document
    from docx.enum.table import WD_ALIGN_VERTICAL, WD_TABLE_ALIGNMENT
    from docx.enum.text import WD_ALIGN_PARAGRAPH
    from docx.oxml import OxmlElement
    from docx.oxml.ns import qn
    from docx.shared import Cm, Pt

    doc = Document()
    for sec in doc.sections:
        sec.top_margin = Cm(1.8)
        sec.bottom_margin = Cm(1.8)
        sec.left_margin = Cm(1.5)
        sec.right_margin = Cm(1.5)

    def set_run_font(run, size_pt: float, bold: bool = False, font_cn: str = "宋体"):
        run.font.name = "Times New Roman"
        run.font.size = Pt(size_pt)
        run.bold = bold
        rpr = run._element.get_or_add_rPr()
        rfonts = rpr.find(qn("w:rFonts"))
        if rfonts is None:
            rfonts = OxmlElement("w:rFonts")
            rpr.append(rfonts)
        rfonts.set(qn("w:eastAsia"), font_cn)

    p_att = doc.add_paragraph()
    p_att.paragraph_format.space_after = Pt(2)
    set_run_font(p_att.add_run("附件 1"), 11, bold=True, font_cn="黑体")

    p_title = doc.add_paragraph()
    p_title.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p_title.paragraph_format.space_after = Pt(2)
    set_run_font(p_title.add_run(f"{college_name}学生综合测评成绩备案表"), 15, bold=True, font_cn="宋体")

    p_term = doc.add_paragraph()
    p_term.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p_term.paragraph_format.space_after = Pt(6)
    set_run_font(p_term.add_run(f"（ {term_title} ）"), 12, bold=False, font_cn="宋体")

    ranked = calc_result["ranked_rows"]
    total_cnt = len(ranked)

    p_meta = doc.add_paragraph()
    p_meta.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p_meta.paragraph_format.space_after = Pt(6)
    set_run_font(
        p_meta.add_run(f"班级名称：{class_name}          班级总人数：{total_cnt} 人          班长：{monitor_name}"),
        10.5,
        bold=False,
        font_cn="宋体",
    )

    headers = [
        "序号", "学号", "姓名",
        "学习成绩", "学习名次", "百分比",
        "量化成绩", "量化名次", "百分比",
        "学生综合测评成绩", "学生综合测评成绩名次", "百分比",
    ]
    table = doc.add_table(rows=1 + len(ranked), cols=12)
    table.alignment = WD_TABLE_ALIGNMENT.CENTER
    table.style = "Table Grid"

    tr_pr = table.rows[0]._tr.get_or_add_trPr()
    tr_pr.append(OxmlElement("w:tblHeader"))

    for ci, h_text in enumerate(headers):
        cell = table.rows[0].cells[ci]
        cell.vertical_alignment = WD_ALIGN_VERTICAL.CENTER
        p = cell.paragraphs[0]
        p.alignment = WD_ALIGN_PARAGRAPH.CENTER
        p.paragraph_format.space_before = Pt(2)
        p.paragraph_format.space_after = Pt(2)
        set_run_font(p.add_run(h_text), 9, bold=True, font_cn="宋体")

    is_annual = (mode == "annual")
    use_quant = bool(calc_result.get("use_quant", False))

    for idx, row in enumerate(ranked, start=1):
        tr = table.rows[idx]
        if is_annual or not use_quant:
            q_score_str, q_rank_str, q_pct_str = "", "", ""
        else:
            q_raw = row.get("quant_score")
            q_score_str = f"{q_raw:g}" if q_raw is not None else ""
            q_rank_str = str(row["quant_rank"]) if row.get("quant_rank") is not None else ""
            q_pct_str = f"{row['quant_pct']:.2f}%" if row.get("quant_pct") is not None else ""

        vals = [
            str(idx),
            str(row["student_id"]),
            str(row["name"]),
            f"{row['study_gpa']:.3f}",
            str(row["study_rank"]),
            f"{row['study_pct']:.2f}%",
            q_score_str,
            q_rank_str,
            q_pct_str,
            f"{row['comp_gpa']:.3f}",
            str(row["comp_rank"]),
            f"{row['comp_pct']:.2f}%",
        ]
        for ci, val in enumerate(vals):
            cell = tr.cells[ci]
            cell.vertical_alignment = WD_ALIGN_VERTICAL.CENTER
            p = cell.paragraphs[0]
            p.alignment = WD_ALIGN_PARAGRAPH.CENTER
            p.paragraph_format.space_before = Pt(1.5)
            p.paragraph_format.space_after = Pt(1.5)
            set_run_font(p.add_run(val), 9, bold=False, font_cn="宋体")

    p_note = doc.add_paragraph()
    p_note.paragraph_format.space_before = Pt(8)
    p_note.paragraph_format.space_after = Pt(6)
    set_run_font(
        p_note.add_run("（说明：将本备案表纸质稿签字后交至学生处备案，不改变格式，综合名次序号依据页码向后顺延。）"),
        9.5,
        bold=False,
        font_cn="宋体",
    )

    p_sign = doc.add_paragraph()
    p_sign.paragraph_format.space_after = Pt(4)
    set_run_font(
        p_sign.add_run(f"班主任审核签字：________________    ，学生综合测评实施工作组负责人签字：   {leader_name}   "),
        10.5,
        bold=False,
        font_cn="宋体",
    )

    weekdays_cn = ("星期一", "星期二", "星期三", "星期四", "星期五", "星期六", "星期日")
    now_d = datetime.now()
    p_date = doc.add_paragraph()
    p_date.alignment = WD_ALIGN_PARAGRAPH.RIGHT
    set_run_font(
        p_date.add_run(f"{now_d.year}年{now_d.month}月{now_d.day}日 {weekdays_cn[now_d.weekday()]}"),
        10.5,
        bold=False,
        font_cn="宋体",
    )

    buf = io.BytesIO()
    doc.save(buf)
    return buf.getvalue()


# ==============================================================================
# 9. 个人 GPA 模拟器与目标分数反推
# ==============================================================================

def simulate_personal_gpa(items: List[Dict[str, Any]], target_gpa: Optional[float] = None) -> Dict[str, Any]:
    """
    个人 GPA 模拟器：
    - 已出分科目：实时计算单科绩点与当前加权平均学分绩点；
    - 未出分科目（score 为空）：当输入目标 GPA 时，反推待考科目平均需要考多少分才能达标。
    """
    done_credits = 0.0
    done_points = 0.0
    pending_credits = 0.0
    detailed = []

    for it in items:
        name = _clean_text(it.get("name")) or "未命名课程"
        credit = max(0.0, float(it.get("credit") or 0.0))
        score = parse_score_value(it.get("score"))
        if score is not None:
            gp = 0.0 if score < 60.0 else round((score - 50.0) / 10.0, 2)
            done_credits += credit
            done_points += gp * credit
            detailed.append({"name": name, "credit": credit, "score": score, "gpa": gp, "status": "已出分"})
        else:
            pending_credits += credit
            detailed.append({"name": name, "credit": credit, "score": None, "gpa": None, "status": "待考/预估"})

    current_gpa = round(done_points / done_credits, 4) if done_credits > 0 else 0.0
    total_credits = round(done_credits + pending_credits, 2)

    target_tip = "填写右侧目标 GPA 并保留至少 1 门待考科目（分数留空），即可反推所需平均分。"
    required_avg_score = None
    if target_gpa is not None and target_gpa > 0:
        if pending_credits <= 0:
            if current_gpa >= target_gpa:
                target_tip = f"恭喜！当前已出分 GPA ({current_gpa:.3f}) 已达到目标 {target_gpa:.2f} 🎉"
            else:
                target_tip = f"当前已出分 GPA 为 {current_gpa:.3f}，尚无待考科目可拉分（目标 {target_gpa:.2f}）。"
        else:
            need_points = target_gpa * (done_credits + pending_credits) - done_points
            need_gpa = need_points / pending_credits
            req_score = need_gpa * 10.0 + 50.0
            required_avg_score = round(req_score, 1)
            if req_score > 100:
                target_tip = f"目标 {target_gpa:.2f} 偏高，待考科目需均分 {req_score:.1f}（超过 100 分），建议适当调低目标。"
            elif req_score <= 60:
                target_tip = f"稳啦！剩余 {pending_credits:g} 学分只要全部及格（≥ 60 分）即可稳超目标 {target_gpa:.2f} ✨"
            else:
                target_tip = f"剩余 {pending_credits:g} 学分待考科目，平均需考到 {req_score:.1f} 分即可达成 {target_gpa:.2f} 目标 💪"

    return {
        "current_gpa": current_gpa,
        "done_credits": round(done_credits, 2),
        "pending_credits": round(pending_credits, 2),
        "total_credits": total_credits,
        "required_avg_score": required_avg_score,
        "target_tip": target_tip,
        "items": detailed,
    }
