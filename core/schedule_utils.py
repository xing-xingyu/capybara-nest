# -*- coding: utf-8 -*-
"""
本学期课表计算与作息时间引擎（core/schedule_utils.py）
功能说明：
1. 解析多样化周次表达式（如 "1-18"、"1-17单"、"2-18双"、"10-13,16-18"、"16"）。
2. 自动根据日期判断夏季作息（国庆 10 月 1 日前）与冬季作息（国庆 10 月 1 日及之后）。
3. 计算当前教学周次、生成指定周次的 7×11 二维课表矩阵。
4. 实时计算今日课程列表与“正在上课 / 距离下一节课”倒计时。
"""

import re
from datetime import date, datetime, timedelta
from typing import Any, Dict, List, Optional, Set, Tuple

from core.config import (
    SEMESTER_START_DATE,
    SEMESTER_TOTAL_WEEKS,
    SUMMER_PERIOD_TIMES,
    WINTER_PERIOD_TIMES,
)

WEEKDAY_NAMES = ("周一", "周二", "周三", "周四", "周五", "周六", "周日")


def parse_weeks_spec(spec: str) -> Set[int]:
    """
    将周次字符串解析为整数集合。
    示例：
    - "1-18" -> {1, 2, ..., 18}
    - "1-17单" -> {1, 3, 5, ..., 17}
    - "2-18双" -> {2, 4, 6, ..., 18}
    - "10-13,16-18" -> {10, 11, 12, 13, 16, 17, 18}
    """
    result: Set[int] = set()
    if not spec:
        return result

    normalized = spec.replace("，", ",").replace("周", "").replace(" ", "")
    parts = [p for p in normalized.split(",") if p]

    for part in parts:
        parity = None  # "odd" 表示单周，"even" 表示双周
        if "单" in part:
            parity = "odd"
            part = part.replace("单", "")
        elif "双" in part:
            parity = "even"
            part = part.replace("双", "")

        m_range = re.fullmatch(r"(\d+)-(\d+)", part)
        if m_range:
            start_w = int(m_range.group(1))
            end_w = int(m_range.group(2))
            for w in range(min(start_w, end_w), max(start_w, end_w) + 1):
                if parity == "odd" and w % 2 == 0:
                    continue
                if parity == "even" and w % 2 == 1:
                    continue
                result.add(w)
        elif part.isdigit():
            result.add(int(part))

    return result


def get_season_for_date(target_date: date) -> str:
    """
    根据日期自动判定作息季节（以国庆节 10 月 1 日为分界线）：
    - 5 月 1 日 ~ 9 月 30 日：夏季作息（"summer"）
    - 10 月 1 日 ~ 次年 4 月 30 日：冬季作息（"winter"）
    """
    if 5 <= target_date.month <= 9:
        return "summer"
    return "winter"


def get_period_table(season: str) -> Tuple[Tuple[Any, ...], ...]:
    """返回指定季节对应的节次时间表元组。"""
    return SUMMER_PERIOD_TIMES if season == "summer" else WINTER_PERIOD_TIMES


def get_course_time_range(start_period: int, end_period: int, season: str) -> Tuple[str, str]:
    """根据起止节次与季节返回精确上下课时间，如 ('14:00', '15:40')。"""
    table = get_period_table(season)
    period_dict = {row[0]: (row[1], row[2]) for row in table}
    start_t = period_dict.get(start_period, ("08:20", "09:05"))[0]
    end_t = period_dict.get(end_period, ("10:00", "10:00"))[1]
    return start_t, end_t


def parse_semester_start(start_str: Optional[str] = None) -> date:
    """解析开学第 1 周周一日期。"""
    if start_str:
        try:
            return datetime.strptime(start_str, "%Y-%m-%d").date()
        except ValueError:
            pass
    return SEMESTER_START_DATE


def get_current_week(
    today: Optional[date] = None,
    semester_start: Optional[date] = None,
    total_weeks: int = SEMESTER_TOTAL_WEEKS,
) -> int:
    """计算指定日期处于第几教学周（限制在 1 ~ total_weeks 内用于默认展示）。"""
    today = today or date.today()
    start = semester_start or SEMESTER_START_DATE
    delta_days = (today - start).days
    week_num = (delta_days // 7) + 1
    return max(1, min(total_weeks, week_num))


def get_week_dates(week_num: int, semester_start: Optional[date] = None) -> List[Dict[str, Any]]:
    """生成指定教学周周一至周日的完整日期信息。"""
    start = semester_start or SEMESTER_START_DATE
    monday = start + timedelta(days=(week_num - 1) * 7)
    today = date.today()
    days: List[Dict[str, Any]] = []

    for offset in range(7):
        cur_d = monday + timedelta(days=offset)
        days.append(
            {
                "weekday": offset + 1,
                "label": WEEKDAY_NAMES[offset],
                "date_str": cur_d.strftime("%Y-%m-%d"),
                "short_date": cur_d.strftime("%m/%d"),
                "is_today": cur_d == today,
                "season": get_season_for_date(cur_d),
            }
        )
    return days


def build_week_schedule(
    courses: List[Dict[str, Any]],
    week_num: int,
    semester_start_str: Optional[str] = None,
    season_override: Optional[str] = None,
    total_weeks: int = SEMESTER_TOTAL_WEEKS,
) -> Dict[str, Any]:
    """
    构建指定教学周的完整课表数据结构（含单双周过滤、夏/冬作息时间及二维网格）。
    使用嵌套循环填充 7 天 × 11 节课程映射，直观体现课程要求中的嵌套循环与字典/列表应用。
    """
    semester_start = parse_semester_start(semester_start_str)
    week_days = get_week_dates(week_num, semester_start)

    # 自动依据该周周四所在日期判定该周是夏季作息还是冬季作息（国庆/五一分界）
    mid_date = datetime.strptime(week_days[3]["date_str"], "%Y-%m-%d").date()
    auto_season = get_season_for_date(mid_date)
    active_season = season_override if season_override in ("summer", "winter") else auto_season
    period_table = get_period_table(active_season)

    # 筛选在本周有课的课程，并附带该季节精确上下课时间
    active_courses: List[Dict[str, Any]] = []
    for c in courses:
        weeks_set = parse_weeks_spec(c.get("weeks_spec", ""))
        if week_num in weeks_set:
            start_t, end_t = get_course_time_range(
                int(c["start_period"]), int(c["end_period"]), active_season
            )
            enriched = dict(c)
            enriched["start_time"] = start_t
            enriched["end_time"] = end_t
            enriched["span"] = int(c["end_period"]) - int(c["start_period"]) + 1
            active_courses.append(enriched)

    # 使用嵌套循环构造二维课表网格：grid[period][weekday] = course 或 "occupied" 或 None
    grid: Dict[int, Dict[int, Any]] = {}
    for p in range(1, 12):
        grid[p] = {}
        for wd in range(1, 8):
            grid[p][wd] = None

    for c in active_courses:
        wd = int(c["weekday"])
        sp = int(c["start_period"])
        ep = int(c["end_period"])
        if 1 <= wd <= 7 and 1 <= sp <= 11:
            grid[sp][wd] = c
            for occupied_p in range(sp + 1, min(ep, 11) + 1):
                grid[occupied_p][wd] = "occupied"

    periods_info = [
        {
            "period": row[0],
            "start": row[1],
            "end": row[2],
            "block": row[3],
            "part": row[4],
        }
        for row in period_table
    ]

    return {
        "week_num": week_num,
        "is_odd_week": week_num % 2 == 1,
        "week_parity_label": "单周" if week_num % 2 == 1 else "双周",
        "total_weeks": total_weeks,
        "season": active_season,
        "auto_season": auto_season,
        "season_label": "☀️ 夏季作息（5/1–9/30）" if active_season == "summer" else "❄️ 冬季作息（10/1–4/30）",
        "days": week_days,
        "periods": periods_info,
        "courses": active_courses,
        "grid": grid,
    }


def get_today_schedule_summary(
    courses: List[Dict[str, Any]],
    semester_start_str: Optional[str] = None,
    now_dt: Optional[datetime] = None,
) -> Dict[str, Any]:
    """
    获取今日课程列表与“正在上课 / 下一节课倒计时”状态，用于总览仪表盘。
    使用 while 循环扫描今日课程时间轴，精准定位下一节课。
    """
    now_dt = now_dt or datetime.now()
    today = now_dt.date()
    semester_start = parse_semester_start(semester_start_str)
    current_week = get_current_week(today, semester_start)
    weekday = today.isoweekday()  # 1=周一 ~ 7=周日
    season = get_season_for_date(today)

    today_courses: List[Dict[str, Any]] = []
    for c in courses:
        if int(c["weekday"]) != weekday:
            continue
        if current_week not in parse_weeks_spec(c.get("weeks_spec", "")):
            continue
        start_t, end_t = get_course_time_range(
            int(c["start_period"]), int(c["end_period"]), season
        )
        item = dict(c)
        item["start_time"] = start_t
        item["end_time"] = end_t
        today_courses.append(item)

    today_courses.sort(key=lambda x: int(x["start_period"]))

    # 使用 while 循环定位“正在上的课”或“下一节课”
    current_class = None
    next_class = None
    countdown_text = "今天剩余时段没有课啦，好好放松或自主学习吧 🦫"
    now_minutes = now_dt.hour * 60 + now_dt.minute

    idx = 0
    while idx < len(today_courses):
        cls = today_courses[idx]
        sh, sm = map(int, cls["start_time"].split(":"))
        eh, em = map(int, cls["end_time"].split(":"))
        start_min = sh * 60 + sm
        end_min = eh * 60 + em

        if start_min <= now_minutes <= end_min:
            current_class = cls
            remain = end_min - now_minutes
            countdown_text = f"正在上课：{cls['course_name']}（距离下课还有 {remain} 分钟）"
            if idx + 1 < len(today_courses):
                next_class = today_courses[idx + 1]
            break
        if now_minutes < start_min:
            next_class = cls
            diff = start_min - now_minutes
            hours, mins = divmod(diff, 60)
            time_desc = f"{hours}小时{mins}分钟" if hours > 0 else f"{mins}分钟"
            countdown_text = f"下一节：{cls['course_name']}（{cls['start_time']} · 还有 {time_desc}）"
            break
        idx += 1

    return {
        "today_str": today.strftime("%Y-%m-%d"),
        "weekday_label": WEEKDAY_NAMES[weekday - 1],
        "current_week": current_week,
        "week_parity_label": "单周" if current_week % 2 == 1 else "双周",
        "season": season,
        "season_label": "☀️ 夏季作息" if season == "summer" else "❄️ 冬季作息",
        "today_courses": today_courses,
        "current_class": current_class,
        "next_class": next_class,
        "countdown_text": countdown_text,
    }


# ==============================================================================
# 真实日期学期定位（总览仪表盘 / 噜噜课表联动 / 「回到本周」统一入口）
# 说明：严格以真实自然日比对每个学期的真实教学区间 [start, start + total_weeks*7)，
#       绝不读取会被「浏览历史学期」改写的 is_current 标记，避免跨学期串课。
# ==============================================================================

VACATION_NOTICE = "今天是假期，没有安排课程哦，好好休息吧～"


def parse_semester_start_strict(start_str: Any) -> Optional[date]:
    """
    严格解析学期起始日（YYYY-MM-DD）。
    与 parse_semester_start 不同：解析失败时返回 None，绝不回退到默认学期，防止误判真实学期。
    """
    if isinstance(start_str, datetime):
        return start_str.date()
    if isinstance(start_str, date):
        return start_str
    if not start_str:
        return None
    try:
        return datetime.strptime(str(start_str).strip(), "%Y-%m-%d").date()
    except ValueError:
        return None


def get_semester_window(semester: Dict[str, Any]) -> Optional[Tuple[date, date]]:
    """
    计算某学期的真实教学区间 [start_date, start_date + total_weeks * 7)。
    起始日非法时返回 None（该学期不参与真实日期匹配）。
    """
    start = parse_semester_start_strict(semester.get("start_date"))
    if start is None:
        return None
    try:
        total_weeks = int(semester.get("total_weeks") or SEMESTER_TOTAL_WEEKS)
    except (TypeError, ValueError):
        total_weeks = SEMESTER_TOTAL_WEEKS
    total_weeks = max(1, min(25, total_weeks))
    return start, start + timedelta(days=total_weeks * 7)


def resolve_real_current_semester(
    today: Optional[Any] = None,
    semesters: Optional[List[Dict[str, Any]]] = None,
    db_path: Optional[str] = None,
) -> Dict[str, Any]:
    """
    统一的「真实日期 → 当前学期 / 当前教学周」解析函数（Bug2、Bug3 与总览页共用）。

    - 严格用真实日期 today（默认 date.today()）比对所有学期的真实区间
      [start_date, start_date + timedelta(days=total_weeks * 7))；
    - 命中：{"semester": 学期记录, "real_week": 1..total_weeks, "in_vacation": False, "nearest_semester": 同学期}
    - 未命中（寒暑假 / 非教学周）：
      {"semester": None, "real_week": None, "in_vacation": True, "nearest_semester": 距今天最近的学期}
      （nearest_semester 供课表「停靠浏览」，距离相同时取开学更早的那个学期。）

    semesters 未显式传入时，从数据库读取全部学期（函数内延迟导入 core.database，避免循环依赖）。
    """
    if today is None:
        today = date.today()
    elif isinstance(today, datetime):
        today = today.date()

    if semesters is None:
        from core import database as _database  # 延迟导入：schedule_utils 与 database 互不阻塞

        semesters = _database.list_semesters(db_path) if db_path else _database.list_semesters()

    windows: List[Tuple[Dict[str, Any], date, date]] = []
    for sem in semesters or []:
        window = get_semester_window(sem)
        if window:
            windows.append((sem, window[0], window[1]))

    # 1. 真实今天落在某个学期区间内 → 返回真实当前学期与真实教学周
    for sem, start, end in windows:
        if start <= today < end:
            real_week = ((today - start).days // 7) + 1
            return {
                "semester": sem,
                "real_week": real_week,
                "in_vacation": False,
                "nearest_semester": sem,
            }

    # 2. 假期 / 非教学周 → 找距离今天最近的学期，方便课表停靠浏览
    nearest: Optional[Dict[str, Any]] = None
    best_key: Optional[Tuple[int, date]] = None
    for sem, start, end in windows:
        if today < start:
            gap = (start - today).days
        else:  # today >= end：距离区间最后一天的天数
            gap = (today - (end - timedelta(days=1))).days
        key = (gap, start)
        if best_key is None or key < best_key:
            best_key = key
            nearest = sem

    return {
        "semester": None,
        "real_week": None,
        "in_vacation": True,
        "nearest_semester": nearest,
    }


def format_vacation_notice(nearest_semester: Optional[Dict[str, Any]] = None) -> str:
    """生成假期 / 非教学周的温柔提示语（可附带最近停靠学期名）。"""
    if nearest_semester and nearest_semester.get("name"):
        return (
            f"今天是假期，没有安排课程哦，好好休息吧～"
            f"（课表已停靠到最近学期「{nearest_semester['name']}」）"
        )
    return VACATION_NOTICE


def build_vacation_today_summary(
    today: Optional[Any] = None,
    nearest_semester: Optional[Dict[str, Any]] = None,
) -> Dict[str, Any]:
    """
    构造「假期 / 非教学周」的今日课表摘要：今日无课 + 温柔的假期提示，
    结构与 get_today_schedule_summary 保持一致，供总览仪表盘与 /api/schedule 复用。
    """
    if today is None:
        today = date.today()
    elif isinstance(today, datetime):
        today = today.date()

    weekday = today.isoweekday()
    season = get_season_for_date(today)
    notice = format_vacation_notice(nearest_semester)

    return {
        "today_str": today.strftime("%Y-%m-%d"),
        "weekday_label": WEEKDAY_NAMES[weekday - 1],
        "current_week": None,
        "week_parity_label": "",
        "season": season,
        "season_label": "☀️ 夏季作息" if season == "summer" else "❄️ 冬季作息",
        "today_courses": [],
        "current_class": None,
        "next_class": None,
        "countdown_text": "今天是假期，没有安排课程哦，好好休息吧～ 🌴",
        "in_vacation": True,
        "vacation_notice": notice,
    }
