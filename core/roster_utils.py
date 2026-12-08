# -*- coding: utf-8 -*-
"""
学习委员班级点名册解析模块（core/roster_utils.py）
功能说明：
1. 支持导入 CSV 或 Excel（.xlsx）格式的班级花名册。
2. 智能识别分组提示行（如“下面是女生”“男生”等），自动为同学标注性别。
3. 严格过滤宿舍号等无关字段，仅保留序号、姓名、学号、性别、联系方式。
4. 解析后统一按照学号从小到大排序，确保点名册查阅顺序与学校学号顺序一致。
"""

import csv
import io
import os
import re
from typing import Any, Dict, List, Tuple

import openpyxl


def _clean_cell(value: Any) -> str:
    """将任意单元格值清洗为规范字符串（去掉科学计数法尾缀 .0 和多余空格）。"""
    if value is None:
        return ""
    text = str(value).strip()
    if re.fullmatch(r"\d+\.0", text):
        text = text[:-2]
    return text


def _sort_key_student_id(item: Dict[str, Any]) -> Tuple[int, str]:
    """学号升序排序键：纯数字按数值比较，非纯数字按字典序兜底。"""
    sid = str(item.get("student_id", "")).strip()
    if sid.isdigit():
        return (int(sid), sid)
    return (999999999999, sid)


def parse_roster_rows(
    rows: List[List[str]],
    class_name: str = "软件工程示例班",
) -> List[Dict[str, Any]]:
    """
    核心解析函数：将二维表格行列表解析为规范化同学信息字典列表。
    支持：
    - 标准表头自动识别（序号、姓名、学号、联系方式/手机号、性别）
    - 自动识别“下面是女生”等分组分隔行并切换性别状态
    - 自动忽略宿舍号列与末尾拼接列
    - 返回按学号从小到大排序的结果列表
    """
    students: List[Dict[str, Any]] = []
    if not rows:
        return students

    # 默认列索引映射（适配常见班级表格：序号,姓名,学号,联系方式）
    col_map = {"seq": 0, "name": 1, "student_id": 2, "phone": 3, "gender": -1}
    start_row = 0

    # 检查前 3 行是否包含表头关键字
    for idx in range(min(3, len(rows))):
        cleaned = [_clean_cell(c) for c in rows[idx]]
        joined = "".join(cleaned)
        if "姓名" in joined and "学号" in joined:
            start_row = idx + 1
            col_map = {"seq": -1, "name": -1, "student_id": -1, "phone": -1, "gender": -1}
            for c_idx, header in enumerate(cleaned):
                if "序号" in header:
                    col_map["seq"] = c_idx
                elif "姓名" in header:
                    col_map["name"] = c_idx
                elif "学号" in header:
                    col_map["student_id"] = c_idx
                elif "联系" in header or "电话" in header or "手机" in header:
                    col_map["phone"] = c_idx
                elif "性别" in header:
                    col_map["gender"] = c_idx
            break

    # 若表格中存在“下面是女生”分组提示，先扫描确认默认起始性别为“男”
    has_female_divider = any(
        "女生" in "".join(_clean_cell(c) for c in r) for r in rows[start_row:]
    )
    current_gender = "男" if has_female_divider else "未知"

    for row_idx in range(start_row, len(rows)):
        cleaned = [_clean_cell(c) for c in rows[row_idx]]
        joined = "".join(cleaned)
        if not joined:
            continue

        # 检测分组分隔行（如“下面是女生”“男生名单”）
        if "女生" in joined and not any(re.fullmatch(r"\d{6,}", c) for c in cleaned):
            current_gender = "女"
            continue
        if "男生" in joined and not any(re.fullmatch(r"\d{6,}", c) for c in cleaned):
            current_gender = "男"
            continue

        def pick(key: str) -> str:
            idx_val = col_map.get(key, -1)
            if 0 <= idx_val < len(cleaned):
                return cleaned[idx_val]
            return ""

        name = pick("name")
        student_id = pick("student_id")
        phone = pick("phone")
        seq_raw = pick("seq")
        gender = pick("gender") or current_gender

        # 过滤无效行或表头重复行
        if not name or not student_id or name == "姓名" or student_id == "学号":
            continue

        seq_no = int(seq_raw) if seq_raw.isdigit() else len(students) + 1
        students.append(
            {
                "seq_no": seq_no,
                "name": name,
                "student_id": student_id,
                "gender": gender,
                "phone": phone,
                "class_name": class_name,
            }
        )

    # 严格按学号从小到大排序
    students.sort(key=_sort_key_student_id)
    return students


def load_roster_from_file(
    file_path: str,
    class_name: str = "软件工程示例班",
) -> List[Dict[str, Any]]:
    """从本地 CSV 或 Excel (.xlsx) 文件读取并解析点名册。"""
    ext = os.path.splitext(file_path)[1].lower()
    rows: List[List[str]] = []

    if ext in (".xlsx", ".xlsm"):
        wb = openpyxl.load_workbook(file_path, data_only=True)
        ws = wb.active
        for row in ws.iter_rows(values_only=True):
            rows.append([_clean_cell(c) for c in row])
        wb.close()
    else:
        # 兼容 UTF-8-SIG / UTF-8 / GB18030（常见于 Windows Excel 导出的 CSV）
        raw_bytes = open(file_path, "rb").read()
        text = ""
        for enc in ("utf-8-sig", "utf-8", "gb18030"):
            try:
                text = raw_bytes.decode(enc)
                break
            except UnicodeDecodeError:
                continue
        reader = csv.reader(io.StringIO(text))
        rows = [list(r) for r in reader]

    return parse_roster_rows(rows, class_name=class_name)


def export_students_to_csv_bytes(students: List[Dict[str, Any]]) -> bytes:
    """将当前查询结果导出为带 BOM 的 UTF-8 CSV（Excel 打开无乱码），不含宿舍号。"""
    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow(["学号顺序", "学号", "姓名", "性别", "联系方式", "班级"])
    for idx, stu in enumerate(students, start=1):
        writer.writerow(
            [
                idx,
                stu.get("student_id", ""),
                stu.get("name", ""),
                stu.get("gender", ""),
                stu.get("phone", ""),
                stu.get("class_name", "软件工程示例班"),
            ]
        )
    return output.getvalue().encode("utf-8-sig")


def export_students_to_xlsx_bytes(students: List[Dict[str, Any]]) -> bytes:
    """
    将点名册导出为水豚暖奶油固定美化格式的 Excel (.xlsx)：
    - 严格按学号从小到大排列，不含宿舍号；
    - 学号与联系方式设为纯文本格式（@），防止 Excel 自动转成科学计数法；
    - 暖橘色冻结表头 + 斑马纹 + 性别柔和底色 + 自适应列宽。
    """
    from datetime import datetime
    from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
    from openpyxl.utils import get_column_letter

    wb = openpyxl.Workbook()
    ws = wb.active
    ws.title = "班级点名册"

    font_title = Font(name="Microsoft YaHei", size=14, bold=True, color="462A19")
    font_sub = Font(name="Microsoft YaHei", size=10, color="866045")
    font_header = Font(name="Microsoft YaHei", size=11, bold=True, color="FFFFFF")
    font_body = Font(name="Microsoft YaHei", size=10, color="462A19")
    font_male = Font(name="Microsoft YaHei", size=10, bold=True, color="2F72B8")
    font_female = Font(name="Microsoft YaHei", size=10, bold=True, color="C6496F")

    fill_title = PatternFill("solid", fgColor="FFE8CC")
    fill_sub = PatternFill("solid", fgColor="FFF6EA")
    fill_header = PatternFill("solid", fgColor="E87A35")
    fill_zebra_a = PatternFill("solid", fgColor="FFFFFF")
    fill_zebra_b = PatternFill("solid", fgColor="FFF8EE")

    thin = Side(style="thin", color="E5C39C")
    border_cell = Border(left=thin, right=thin, top=thin, bottom=thin)
    align_center = Alignment(horizontal="center", vertical="center")

    male_cnt = sum(1 for s in students if s.get("gender") == "男")
    female_cnt = sum(1 for s in students if s.get("gender") == "女")

    title_class = str(students[0].get("class_name", "软件工程示例班")).strip() if students else "软件工程示例班"
    ws.merge_cells("A1:F1")
    ws["A1"] = f"{title_class}点名册（按学号从小到大）"
    ws["A1"].font = font_title
    ws["A1"].fill = fill_title
    ws["A1"].alignment = align_center
    ws.row_dimensions[1].height = 34

    ws.merge_cells("A2:F2")
    ws["A2"] = (
        f"导出时间：{datetime.now().strftime('%Y-%m-%d %H:%M')}   |   "
        f"共 {len(students)} 人（男生 {male_cnt} 人 / 女生 {female_cnt} 人）"
    )
    ws["A2"].font = font_sub
    ws["A2"].fill = fill_sub
    ws["A2"].alignment = align_center
    ws.row_dimensions[2].height = 24

    headers = ["顺位", "学号", "姓名", "性别", "联系方式", "班级"]
    ws.row_dimensions[3].height = 28
    for ci, h in enumerate(headers, start=1):
        c = ws.cell(row=3, column=ci, value=h)
        c.font = font_header
        c.fill = fill_header
        c.alignment = align_center
        c.border = border_cell
    ws.freeze_panes = "A4"

    for idx, stu in enumerate(students, start=1):
        r = 3 + idx
        ws.row_dimensions[r].height = 23
        fill = fill_zebra_a if idx % 2 == 1 else fill_zebra_b
        gender = str(stu.get("gender", ""))
        vals = [
            idx,
            str(stu.get("student_id", "")),
            str(stu.get("name", "")),
            gender,
            str(stu.get("phone", "")),
            str(stu.get("class_name", "软件工程示例班")),
        ]
        for ci, v in enumerate(vals, start=1):
            c = ws.cell(row=r, column=ci, value=v)
            c.fill = fill
            c.border = border_cell
            c.alignment = align_center
            if ci in (2, 5):
                c.number_format = "@"
                c.font = font_body
            elif ci == 4:
                c.font = font_male if gender == "男" else (font_female if gender == "女" else font_body)
            else:
                c.font = font_body

    for ci, w in enumerate([9, 16, 14, 10, 18, 22], start=1):
        ws.column_dimensions[get_column_letter(ci)].width = w

    buf = io.BytesIO()
    wb.save(buf)
    return buf.getvalue()
