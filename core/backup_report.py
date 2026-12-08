# -*- coding: utf-8 -*-
"""学期成长战报与本地 SQLite 备份、恢复。"""

import base64
import io
import json
import math
import shutil
import sqlite3
import zlib
from collections import Counter
from contextlib import closing, contextmanager
from datetime import datetime
from pathlib import Path
from tempfile import NamedTemporaryFile
from threading import Lock
from typing import Any, Dict, Iterator, Optional
from zipfile import BadZipFile, ZIP_DEFLATED, ZipFile

from matplotlib.backends.backend_agg import FigureCanvasAgg
from matplotlib.figure import Figure
from matplotlib.font_manager import FontProperties, get_font_names

from core import database
from core.analytics import format_pace
from core.config import APP_NAME, APP_VERSION, DB_PATH
from core.lulu_chat import get_intimacy_level


_DATABASE_ENTRY = "capybara_nest.db"
_PRE_RESTORE_FILENAME = "capybara_nest.pre_restore.bak"
_RESTORE_LOCK = Lock()


def _most_frequent(values: Iterator[str]) -> str:
    """按出现次数选出最常见项，并列时以名称排序。"""
    counts = Counter(value for value in values if value)
    return min(counts, key=lambda name: (-counts[name], name), default="")


def _number_setting(settings, key, convert, default):
    """旧版配置中的空值或无效数字按默认值处理。"""
    try:
        value = convert(settings.get(key, default))
        return value if math.isfinite(value) else default
    except (ValueError, TypeError, OverflowError):
        return default


def _growth_chart(values: list[int]) -> str:
    """以真实记录数呈现五个维度，输出可直接嵌入页面的 PNG。"""
    cream = "#FFFBF4"
    ink = "#462A19"
    figure = Figure(figsize=(8, 4.2), dpi=130, facecolor=cream, layout="constrained")
    canvas = FigureCanvasAgg(figure)
    axes = figure.subplots()
    axes.set_facecolor(cream)
    installed_fonts = set(get_font_names())
    cjk_families = ("Microsoft YaHei", "SimHei", "PingFang SC", "Noto Sans CJK SC", "WenQuanYi Zen Hei")
    family = next((name for name in cjk_families if name in installed_fonts), "sans-serif")
    font = FontProperties(family=family)
    labels = ["消费记账", "学习打卡", "跑步打卡", "作业收缴", "量化照片"]
    axes.barh(labels, values, color=["#D47947", "#648B8C", "#788D5E", "#A5769A", "#C99343"], height=0.53)
    axes.invert_yaxis()
    axes.set_xlim(0, max(max(values), 1) * 1.15)
    axes.set_title("学期五维成长活力图", fontproperties=font, fontsize=17, color=ink, loc="left", pad=16)
    axes.set_xlabel("记录数", fontproperties=font, color=ink)
    axes.tick_params(axis="y", length=0, labelcolor=ink)
    axes.tick_params(axis="x", length=0, labelbottom=False)
    for label in axes.get_yticklabels():
        label.set_fontproperties(font)
    for spine in axes.spines.values():
        spine.set_visible(False)
    for index, value in enumerate(values):
        axes.annotate(str(value), (value, index), xytext=(7, 0), textcoords="offset points", va="center", color=ink)

    with io.BytesIO() as buffer:
        canvas.print_png(buffer)
        return "data:image/png;base64," + base64.b64encode(buffer.getvalue()).decode("ascii")


def build_semester_report(db_path: str = DB_PATH) -> Dict[str, Any]:
    """汇总数据库中的累计记录、成长活力图与噜噜寄语。"""
    settings = database.get_all_settings(db_path)
    expenses = database.list_expenses(tx_type="支出", db_path=db_path)
    study = database.list_study_checkins(db_path)
    runs = database.list_run_checkins(db_path)
    students = database.list_students(db_path=db_path)
    tasks = database.list_homework_tasks(db_path)
    quant_records = database.list_quant_records(db_path=db_path)
    diaries = database.list_mood_diaries(db_path)

    total_spend = round(sum(float(row["amount"]) for row in expenses), 2)
    total_hours = round(sum(row["duration_min"] for row in study) / 60, 2)
    run_distance = sum(row["distance_km"] for row in runs)
    run_minutes = sum(row["duration_min"] for row in runs)
    run_goal = max(1.0, _number_setting(settings, "semester_run_goal_km", float, 100.0))
    run_goal_pct = round(max(0.0, min(100.0, 100 * run_distance / run_goal)), 1)

    # 按每项作业中的当前在册学号去重，补交文件计份数但不会重复计入完成率。
    roster_ids = {student["student_id"] for student in students}
    submitted_count = 0
    for task in tasks:
        matched_ids = {
            row["student_id"]
            for row in database.list_homework_submissions(task["id"], db_path)
            if row["matched"]
        }
        submitted_count += len(matched_ids & roster_ids)
    assignment_slots = len(tasks) * len(students)
    avg_completion = round(100 * submitted_count / assignment_slots, 1) if assignment_slots else 0.0
    homework_files = sum(task["file_count"] for task in tasks)
    quant_photos = sum(len(record["images"]) for record in quant_records)

    intimacy = _number_setting(settings, "lulu_intimacy", int, 12)
    oranges = _number_setting(settings, "lulu_oranges", int, 3)
    level_name, _ = get_intimacy_level(intimacy)

    highlights = [
        f"记下了 {len(expenses)} 笔支出，小小的生活开销也有了清楚的去处。",
        f"累积专注 {total_hours:g} 小时，跑过 {run_distance:.2f} 公里，每一次出发都值得一个小橘子。",
        f"收好 {homework_files} 份作业，留下 {quant_photos} 张活动照片，认真的你把班级的点滴照顾得很好。",
        f"树洞收下了 {len(diaries)} 篇日记。无论这学期过得怎样，噜噜都想陪你泡一会儿温泉。",
    ]
    return {
        "expenses": {"total_amount": total_spend, "count": len(expenses), "top_category": _most_frequent(row["category"] for row in expenses)},
        "study": {"total_hours": total_hours, "count": len(study), "top_subject": _most_frequent(row["subject"] for row in study)},
        "running": {
            "total_km": round(run_distance, 2),
            "goal_km": run_goal,
            "goal_pct": run_goal_pct,
            "avg_pace": format_pace(run_distance, run_minutes),
            "count": len(runs),
        },
        "homework": {"task_count": len(tasks), "submission_count": homework_files, "avg_completion_rate": avg_completion},
        "quant": {"activity_count": len(quant_records), "photo_count": quant_photos},
        "diary": {"count": len(diaries)},
        "lulu": {"intimacy": intimacy, "level_name": level_name, "oranges": oranges},
        "roster": {"student_count": len(students)},
        "report_chart": _growth_chart([len(expenses), len(study), len(runs), homework_files, quant_photos]),
        "highlights": highlights,
    }


@contextmanager
def _temporary_database(directory: Optional[Path] = None) -> Iterator[Path]:
    """先关闭临时文件句柄，便于 Windows 的 SQLite 连接重新打开该文件。"""
    with NamedTemporaryFile(suffix=".db", dir=directory, delete=False) as temporary:
        path = Path(temporary.name)
    try:
        yield path
    finally:
        path.unlink(missing_ok=True)


def _copy_database(source: Path, target: Path) -> None:
    """使用 SQLite 在线备份复制已提交的数据库内容，包括 WAL 中的数据。"""
    if not source.is_file():
        raise FileNotFoundError(f"找不到数据库文件：{source}")
    with closing(database.get_connection(str(source))) as origin:
        with closing(database.get_connection(str(target))) as destination:
            origin.backup(destination)


def export_full_backup_zip(db_path: str = DB_PATH) -> bytes:
    """导出一致的 SQLite 快照和基于该快照统计的备份信息。"""
    with _temporary_database() as snapshot:
        _copy_database(Path(db_path), snapshot)
        with closing(database.get_connection(str(snapshot))) as conn:
            table_counts = database.count_database_rows(conn)
        meta = {
            "app_name": APP_NAME,
            "version": APP_VERSION,
            "exported_at": datetime.now().astimezone().isoformat(timespec="seconds"),
            "table_counts": table_counts,
        }
        buffer = io.BytesIO()
        with ZipFile(buffer, "w", compression=ZIP_DEFLATED) as archive:
            archive.write(snapshot, _DATABASE_ENTRY)
            archive.writestr("backup_meta.json", json.dumps(meta, ensure_ascii=False, indent=2))
        return buffer.getvalue()


def _stage_restore(zip_bytes: bytes, staged: Path) -> None:
    """只读取备份中的数据库条目，并在接触当前库之前完成检查和迁移。"""
    try:
        with ZipFile(io.BytesIO(zip_bytes)) as archive:
            if archive.namelist().count(_DATABASE_ENTRY) != 1:
                raise ValueError("备份 ZIP 中必须恰好包含一个 capybara_nest.db。")
            if archive.testzip() is not None:
                raise ValueError("备份 ZIP 的文件校验失败。")
            with archive.open(_DATABASE_ENTRY) as entry, staged.open("wb") as output:
                shutil.copyfileobj(entry, output)
    except (BadZipFile, EOFError, RuntimeError, NotImplementedError, zlib.error) as error:
        raise ValueError("无法读取备份 ZIP，请检查文件格式和完整性。") from error

    try:
        with closing(database.get_connection(str(staged))) as conn:
            database.validate_backup_database(conn)
        database.init_db(str(staged))
    except sqlite3.DatabaseError as error:
        raise ValueError("备份文件中的 SQLite 数据库或表结构无效。") from error

    # 迁移可补齐旧版新增的表与列。用最新结构检查其余缺失列，避免恢复后业务查询失败。
    with _temporary_database() as reference_path:
        database.init_db(str(reference_path))
        with (
            closing(database.get_connection(str(staged))) as conn,
            closing(database.get_connection(str(reference_path))) as reference,
        ):
            database.validate_migrated_backup_schema(conn, reference)


def restore_full_backup_zip(zip_bytes: bytes, db_path: str = DB_PATH) -> Dict[str, Any]:
    """验证并恢复备份，返回迁移后各业务表的记录数。"""
    target = Path(db_path).resolve()
    previous = target.with_name(_PRE_RESTORE_FILENAME)
    if target == previous:
        raise ValueError("恢复目标不能与恢复前的备份文件同名。")

    with _temporary_database() as staged:
        _stage_restore(zip_bytes, staged)
        with _RESTORE_LOCK:
            target.parent.mkdir(parents=True, exist_ok=True)
            has_previous = target.exists()
            if has_previous:
                # 快照写成后再原子替换上一次的恢复保护副本。
                with _temporary_database(target.parent) as checkpoint:
                    _copy_database(target, checkpoint)
                    checkpoint.replace(previous)
            _copy_database(staged, target)
            try:
                database.init_db(str(target))
                with closing(database.get_connection(str(target))) as conn:
                    return database.count_database_rows(conn)
            except sqlite3.DatabaseError:
                if has_previous:
                    _copy_database(previous, target)
                raise
