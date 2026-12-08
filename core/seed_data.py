# -*- coding: utf-8 -*-
"""
初始数据与脱敏演示数据管理模块（core/seed_data.py）
功能说明：
1. 预置 2026-2027 学年第一学期（1-18 周）完整真实课表（含单双周换教室及阶段实验课）。
2. 自动导入预置的班级点名册（本地私有 CSV 优先，开源仓库默认使用脱敏示例名单，按学号从小到大排序，不含宿舍号）。
3. 提供一键切换“脱敏演示模式”的功能，便于最终提交大作业时保护个人账单与同学手机号隐私。
"""

import os
from typing import Any, Dict, List

from core.config import BUNDLED_ROSTER_CSV, DB_PATH, DEMO_ROSTER_CSV
from core.database import (
    add_course,
    add_expense,
    add_run_checkin,
    add_study_checkin,
    get_connection,
    list_courses,
    list_expenses,
    list_run_checkins,
    list_students,
    list_study_checkins,
    replace_all_students,
    update_settings,
)
from core.roster_utils import load_roster_from_file

# 2026-2027 学年第一学期 1-18 周完整课程配置（由 18 周真实课表精确核对提取）
REAL_SEMESTER_COURSES: List[Dict[str, Any]] = [
    # Python程序设计（1-18周）
    {
        "course_name": "Python程序设计",
        "weekday": 1,
        "start_period": 1,
        "end_period": 2,
        "location": "主教学区 G5-410",
        "weeks_spec": "1-18",
        "color": "#F08A38",
        "note": "专业核心课",
    },
    {
        "course_name": "Python程序设计",
        "weekday": 2,
        "start_period": 3,
        "end_period": 4,
        "location": "主教学区 G5-410",
        "weeks_spec": "1-18",
        "color": "#F08A38",
        "note": "专业核心课",
    },
    # 数据库系统（周二1-2全周；周四1-2单双周换教室）
    {
        "course_name": "数据库系统",
        "weekday": 2,
        "start_period": 1,
        "end_period": 2,
        "location": "主教学区 G2-308",
        "weeks_spec": "1-18",
        "color": "#4C9BE8",
        "note": "专业核心课",
    },
    {
        "course_name": "数据库系统",
        "weekday": 4,
        "start_period": 1,
        "end_period": 2,
        "location": "主教学区 G5-408",
        "weeks_spec": "1-17单",
        "color": "#4C9BE8",
        "note": "单周教室 G5-408",
    },
    {
        "course_name": "数据库系统",
        "weekday": 4,
        "start_period": 1,
        "end_period": 2,
        "location": "主教学区 G2-405",
        "weeks_spec": "2-18双",
        "color": "#4C9BE8",
        "note": "双周教室 G2-405",
    },
    # 数据结构（周三1-2单双周换教室；周五1-2全周）
    {
        "course_name": "数据结构",
        "weekday": 3,
        "start_period": 1,
        "end_period": 2,
        "location": "主教学区 G4-307",
        "weeks_spec": "1-17单",
        "color": "#9B72CF",
        "note": "单周教室 G4-307",
    },
    {
        "course_name": "数据结构",
        "weekday": 3,
        "start_period": 1,
        "end_period": 2,
        "location": "主教学区 G5-204",
        "weeks_spec": "2-18双",
        "color": "#9B72CF",
        "note": "双周教室 G5-204",
    },
    {
        "course_name": "数据结构",
        "weekday": 5,
        "start_period": 1,
        "end_period": 2,
        "location": "主教学区 G4-307",
        "weeks_spec": "1-18",
        "color": "#9B72CF",
        "note": "专业核心课",
    },
    # 计算机组成原理（周一3-4全周；周三3-4为1-9周；实验课10-13、16-18周及16周周六）
    {
        "course_name": "计算机组成原理",
        "weekday": 1,
        "start_period": 3,
        "end_period": 4,
        "location": "主教学区 G4-204",
        "weeks_spec": "1-18",
        "color": "#3AAFA9",
        "note": "理论课",
    },
    {
        "course_name": "计算机组成原理",
        "weekday": 3,
        "start_period": 3,
        "end_period": 4,
        "location": "主教学区 G4-204",
        "weeks_spec": "1-9",
        "color": "#3AAFA9",
        "note": "前半学期理论课",
    },
    {
        "course_name": "计算机组成原理（实验）",
        "weekday": 1,
        "start_period": 5,
        "end_period": 6,
        "location": "主教学区信息技术学院 0413",
        "weeks_spec": "10-13,16-18",
        "color": "#2B938D",
        "note": "上机实验课",
    },
    {
        "course_name": "计算机组成原理（实验）",
        "weekday": 6,
        "start_period": 3,
        "end_period": 4,
        "location": "主教学区信息技术学院 0413",
        "weeks_spec": "16",
        "color": "#2B938D",
        "note": "第16周周六补课/实验",
    },
    # 大学物理（理论全周；力学实验3-7周周六5-7节；线上实验3-5周周二9-11节）
    {
        "course_name": "大学物理",
        "weekday": 4,
        "start_period": 3,
        "end_period": 4,
        "location": "主教学区 G1-204",
        "weeks_spec": "1-18",
        "color": "#E86F8F",
        "note": "公共基础课",
    },
    {
        "course_name": "大学物理（力学实验）",
        "weekday": 6,
        "start_period": 5,
        "end_period": 7,
        "location": "主教学区力学实验室(1) A11-302",
        "weeks_spec": "3-7",
        "color": "#D95D7E",
        "note": "3节连上实验课",
    },
    {
        "course_name": "大学物理（线上实验）",
        "weekday": 2,
        "start_period": 9,
        "end_period": 11,
        "location": "主教学区虚拟实验平台（线上）",
        "weeks_spec": "3-5",
        "color": "#D95D7E",
        "note": "线上虚拟实验",
    },
    # 大学英语（1-18周）
    {
        "course_name": "大学英语",
        "weekday": 5,
        "start_period": 3,
        "end_period": 4,
        "location": "主教学区 G2-107",
        "weeks_spec": "1-18",
        "color": "#6BBF59",
        "note": "公共必修课",
    },
    # 大学语文（1-9周）
    {
        "course_name": "大学语文",
        "weekday": 2,
        "start_period": 5,
        "end_period": 6,
        "location": "主教学区 G4-207",
        "weeks_spec": "1-9",
        "color": "#F28482",
        "note": "前半学期结课",
    },
    # 大学体育（1-18周）
    {
        "course_name": "大学体育",
        "weekday": 1,
        "start_period": 7,
        "end_period": 8,
        "location": "校园田径场1号",
        "weeks_spec": "1-18",
        "color": "#E9B44C",
        "note": "户外体育课",
    },
    # 河洛文化概论（2-18双周）
    {
        "course_name": "河洛文化概论",
        "weekday": 2,
        "start_period": 7,
        "end_period": 8,
        "location": "主教学区 G4-208",
        "weeks_spec": "2-18双",
        "color": "#B5838D",
        "note": "双周特色选修",
    },
    # 马克思主义基本原理（周三7-8全周；周日9-10单周）
    {
        "course_name": "马克思主义基本原理",
        "weekday": 3,
        "start_period": 7,
        "end_period": 8,
        "location": "主教学区 G1-210",
        "weeks_spec": "1-18",
        "color": "#E07A5F",
        "note": "思政必修课",
    },
    {
        "course_name": "马克思主义基本原理",
        "weekday": 7,
        "start_period": 9,
        "end_period": 10,
        "location": "线上课程",
        "weeks_spec": "1-17单",
        "color": "#E07A5F",
        "note": "单周周日晚上",
    },
    # 形势与政策（8-9周周一5-6节；10-11周周六7-8节）
    {
        "course_name": "形势与政策",
        "weekday": 1,
        "start_period": 5,
        "end_period": 6,
        "location": "主教学区 G1-210",
        "weeks_spec": "8-9",
        "color": "#5C9EAD",
        "note": "专题讲座",
    },
    {
        "course_name": "形势与政策",
        "weekday": 6,
        "start_period": 7,
        "end_period": 8,
        "location": "线上课程",
        "weeks_spec": "10-11",
        "color": "#5C9EAD",
        "note": "专题课程",
    },
]

# 首次启动时的示例账单/学习/跑步数据（让图表和仪表盘开箱即可直观预览）
SAMPLE_EXPENSES: List[Dict[str, Any]] = [
    {"tx_date": "2026-12-01", "tx_time": "12:15", "merchant": "校园一食堂", "amount": 13.50, "tx_type": "支出", "category": "餐饮美食", "platform": "支付宝", "note": "午饭套餐"},
    {"tx_date": "2026-12-02", "tx_time": "18:05", "merchant": "校园一食堂", "amount": 15.00, "tx_type": "支出", "category": "餐饮美食", "platform": "支付宝", "note": "晚餐"},
    {"tx_date": "2026-12-03", "tx_time": "15:20", "merchant": "校园文具打印店", "amount": 12.80, "tx_type": "支出", "category": "学习教育", "platform": "微信", "note": "打印实验报告"},
    {"tx_date": "2026-12-04", "tx_time": "17:12", "merchant": "校园二食堂", "amount": 10.00, "tx_type": "支出", "category": "餐饮美食", "platform": "支付宝", "note": "晚餐"},
    {"tx_date": "2026-12-04", "tx_time": "22:30", "merchant": "校园零食便利店", "amount": 18.69, "tx_type": "支出", "category": "餐饮美食", "platform": "支付宝", "note": "宿舍零食"},
    {"tx_date": "2026-12-05", "tx_time": "17:40", "merchant": "校园一食堂", "amount": 14.00, "tx_type": "支出", "category": "餐饮美食", "platform": "支付宝", "note": "晚餐"},
    {"tx_date": "2026-12-05", "tx_time": "18:07", "merchant": "校园生活超市", "amount": 8.50, "tx_type": "支出", "category": "日用百货", "platform": "支付宝", "note": "日用品"},
    {"tx_date": "2026-12-06", "tx_time": "18:16", "merchant": "中国联通", "amount": 100.00, "tx_type": "支出", "category": "话费通讯", "platform": "微信", "note": "月度话费充值"},
    {"tx_date": "2026-12-07", "tx_time": "12:20", "merchant": "校园一食堂", "amount": 18.00, "tx_type": "支出", "category": "餐饮美食", "platform": "支付宝", "note": "午餐"},
    {"tx_date": "2026-12-07", "tx_time": "12:37", "merchant": "校园水果店", "amount": 9.90, "tx_type": "支出", "category": "餐饮美食", "platform": "支付宝", "note": "水果杯"},
    {"tx_date": "2026-12-07", "tx_time": "15:00", "merchant": "高德打车订单", "amount": 22.79, "tx_type": "支出", "category": "交通出行", "platform": "支付宝", "note": "外出打车"},
    {"tx_date": "2026-11-28", "tx_time": "20:57", "merchant": "校外聚餐馆", "amount": 167.97, "tx_type": "支出", "category": "餐饮美食", "platform": "微信", "note": "周末聚餐"},
    {"tx_date": "2026-11-29", "tx_time": "14:21", "merchant": "生活中心", "amount": 8.00, "tx_type": "支出", "category": "日用百货", "platform": "微信", "note": "校园生活消费"},
    {"tx_date": "2026-11-30", "tx_time": "16:00", "merchant": "可口可乐", "amount": 2.00, "tx_type": "支出", "category": "餐饮美食", "platform": "微信", "note": "自动售货机"},
]

SAMPLE_STUDY: List[Dict[str, Any]] = [
    {"checkin_date": "2026-12-03", "subject": "数据结构", "duration_min": 65, "content": "复习二叉树遍历与堆排序代码实现", "mood": "专注高效"},
    {"checkin_date": "2026-12-04", "subject": "数据库系统", "duration_min": 50, "content": "整理 SQL 多表连接与索引优化笔记", "mood": "稳步推进"},
    {"checkin_date": "2026-12-05", "subject": "计算机组成原理", "duration_min": 80, "content": "完成 Cache 地址映射习题与实验预习", "mood": "干劲满满"},
    {"checkin_date": "2026-12-06", "subject": "大学物理", "duration_min": 45, "content": "电磁学公式梳理与课后题订正", "mood": "元气满满"},
    {"checkin_date": "2026-12-07", "subject": "Python程序设计", "duration_min": 95, "content": "设计与开发《水豚小窝》离线 OCR 与 Web 系统", "mood": "灵感爆发"},
]

SAMPLE_RUNS: List[Dict[str, Any]] = [
    {"run_date": "2026-11-26", "distance_km": 3.20, "duration_min": 18.5, "pace_text": "5'47\"/km", "location": "校园田径场", "note": "晚间轻松跑"},
    {"run_date": "2026-11-29", "distance_km": 4.00, "duration_min": 22.0, "pace_text": "5'30\"/km", "location": "校园田径场", "note": "状态不错"},
    {"run_date": "2026-12-02", "distance_km": 3.50, "duration_min": 19.0, "pace_text": "5'26\"/km", "location": "校园田径场", "note": "节奏跑"},
    {"run_date": "2026-12-05", "distance_km": 5.00, "duration_min": 26.8, "pace_text": "5'22\"/km", "location": "校园田径场", "note": "突破 5 公里"},
    {"run_date": "2026-12-07", "distance_km": 3.60, "duration_min": 19.2, "pace_text": "5'20\"/km", "location": "校园田径场", "note": "体育课后加练"},
]


def _resolve_initial_roster_csv() -> str:
    """优先使用本地未入库的真实班级 CSV；开源仓库默认回退至脱敏演示名单。"""
    if os.path.exists(BUNDLED_ROSTER_CSV):
        return BUNDLED_ROSTER_CSV
    if os.path.exists(DEMO_ROSTER_CSV):
        return DEMO_ROSTER_CSV
    return ""


def ensure_seed_data(db_path: str = DB_PATH) -> None:
    """
    若数据库首次启动为空，则自动填充：
    - 1-18 周示例课表
    - 班级花名册（学号升序，不含宿舍号；开源版本默认加载脱敏示例名单）
    - 少量初始消费/学习/跑步演示数据（方便开箱查看图表效果）
    """
    if not list_courses(db_path=db_path):
        for c in REAL_SEMESTER_COURSES:
            add_course(c, db_path)

    roster_csv = _resolve_initial_roster_csv()
    if not list_students(db_path=db_path) and roster_csv:
        students = load_roster_from_file(roster_csv, class_name="软件工程示例班")
        replace_all_students(students, db_path)

    if not list_expenses(db_path=db_path):
        for item in SAMPLE_EXPENSES:
            add_expense(item, db_path)

    if not list_study_checkins(db_path=db_path):
        for item in SAMPLE_STUDY:
            add_study_checkin(item, db_path)

    if not list_run_checkins(db_path=db_path):
        for item in SAMPLE_RUNS:
            add_run_checkin(item, db_path)


def switch_to_demo_mode(db_path: str = DB_PATH) -> Dict[str, Any]:
    """
    一键切换为“交作业脱敏演示模式”：
    - 保留课表结构与功能完整性
    - 将班级同学手机号自动脱敏为 138****XXXX，姓名脱敏为匿名测试姓名，防止隐私泄露
    """
    conn = get_connection(db_path)
    rows = conn.execute(
        "SELECT id, seq_no, name, student_id, gender, phone, class_name "
        "FROM students ORDER BY CAST(student_id AS INTEGER) ASC"
    ).fetchall()
    surnames = "赵钱孙李周吴郑王冯陈褚卫蒋沈韩杨朱秦尤许何吕施张孔曹严华"
    given_m = ("宇轩", "浩然", "子墨", "泽洋", "晨曦", "明哲", "文博", "嘉豪")
    given_f = ("诗涵", "雨桐", "欣怡", "梓萱", "若曦", "语嫣", "清雅", "思琪")

    cur = conn.cursor()
    for idx, r in enumerate(rows):
        surname = surnames[idx % len(surnames)]
        g_name = given_m[idx % len(given_m)] if r["gender"] == "男" else given_f[idx % len(given_f)]
        masked_phone = f"138****{str(1000 + idx)[-4:]}"
        cur.execute(
            "UPDATE students SET name = ?, phone = ? WHERE id = ?",
            (f"{surname}{g_name}", masked_phone, r["id"]),
        )
    conn.commit()
    conn.close()
    update_settings({"data_mode": "demo"}, db_path)
    return {"mode": "demo", "masked_count": len(rows)}


def restore_real_roster(db_path: str = DB_PATH) -> Dict[str, Any]:
    """一键从预置 CSV 恢复班级点名册（无本地私有 CSV 时自动回退至示例名单）。"""
    roster_csv = _resolve_initial_roster_csv()
    if not roster_csv:
        return {"mode": "real", "restored_count": 0}
    students = load_roster_from_file(roster_csv, class_name="软件工程示例班")
    count = replace_all_students(students, db_path)
    update_settings({"data_mode": "real"}, db_path)
    return {"mode": "real", "restored_count": count}
