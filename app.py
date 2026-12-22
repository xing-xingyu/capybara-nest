# -*- coding: utf-8 -*-
"""
“水豚小窝” Flask 本地 Web 主程序（app.py）
项目名称：《“水豚小窝”：基于 Python 与离线 OCR 的个人生活与学委事务 Web 管理系统》
功能说明：
1. 采用 Flask 应用工厂（create_app）与模块化蓝图结构组织 API 路由与页面渲染。
2. 整合消费记账（含离线 OCR 截图识别与 Excel/CSV 导出）、学习/跑步打卡（含番茄钟与配速计算）、
   本学期 1-18 周智能夏/冬作息课表及学习委员班级点名册（学号升序、不含宿舍号）四大核心模块。
3. 支持源码直接运行与 PyInstaller 独立可执行文件（.exe）运行，启动后自动在本地浏览器打开界面。
"""

import io
import json
import logging
import os
import random
import socket
import sys
import threading
import time
import urllib.request
import webbrowser
from datetime import date, datetime
from typing import Any, Dict

from flask import Blueprint, Flask, jsonify, render_template, request, send_file
from werkzeug.utils import secure_filename

from core.analytics import (
    analyze_checkins,
    analyze_expenses,
    export_expenses_bytes,
    format_pace,
)
from core.backup_report import (
    build_semester_report,
    export_full_backup_zip,
    restore_full_backup_zip,
)
from core.config import (
    APP_NAME,
    APP_VERSION,
    CAPYBARA_QUOTES,
    DEFAULT_HOMEWORK_ROOT,
    DEFAULT_HOST,
    DEFAULT_PORT,
    DEFAULT_QUANT_ROOT,
    EXPENSE_CATEGORIES,
    RESOURCE_DIR,
    SEMESTER_NAME,
    UPLOAD_DIR,
    ensure_directories,
)
from core.database import (
    add_chat_message,
    add_course,
    add_expense,
    add_homework_submission,
    add_mood_diary,
    add_quant_image,
    add_run_checkin,
    add_study_checkin,
    batch_add_expenses,
    clear_chat_messages,
    clear_semester_courses,
    create_homework_task,
    create_quant_record,
    create_semester,
    delete_course,
    delete_courses_by_ids,
    delete_expense,
    delete_homework_submission,
    delete_homework_task,
    delete_mood_diary,
    delete_quant_image,
    delete_quant_record,
    delete_run_checkin,
    delete_semester,
    delete_student,
    delete_study_checkin,
    expense_exists,
    get_all_settings,
    get_homework_submission,
    get_homework_task,
    get_quant_image,
    get_quant_record,
    get_semester,
    init_db,
    list_chat_messages,
    list_courses,
    list_expenses,
    list_homework_submissions,
    list_homework_tasks,
    list_mood_diaries,
    list_quant_records,
    list_run_checkins,
    list_semesters,
    list_students,
    list_study_checkins,
    replace_all_students,
    replace_student_homework_submission,
    resolve_real_current_semester,
    set_current_semester,
    update_course,
    update_expense,
    update_settings,
    upsert_student,
)
from core.homework_utils import (
    archive_homework_bytes,
    build_homework_status,
    build_task_folder_path,
    bundle_task_zip_bytes,
    delete_archived_homework_file,
    extract_and_archive_zip_bytes,
    make_online_submission_item,
    make_paper_submission_item,
    open_local_folder,
)
from core.quant_gallery import (
    QUANT_ACTIVITY_TAGS,
    ensure_quant_folder,
    save_quant_image_bytes,
)
from core.gpa_engine import (
    calculate_annual_zongce,
    calculate_single_semester,
    export_annual_zongce_xlsx,
    export_gpa_beicha_docx,
    export_single_semester_xlsx,
    generate_quant_template_xlsx,
    parse_annual_semester_files,
    parse_single_semester_files,
    simulate_personal_gpa,
)
from core import arcade_hub, fruit_game
from core.lulu_chat import (
    LULU_STICKERS,
    bump_intimacy,
    draw_daily_fortune,
    feed_lulu_orange,
    generate_diary_lulu_reply,
    generate_lulu_reply,
    get_lulu_profile,
    open_praise_box,
)
from core.ocr_bill import parse_bill_screenshot
from core.ocr_schedule import (
    export_schedule_to_xlsx_bytes,
    import_schedule_from_excel,
    parse_schedule_screenshot,
)
from core.roster_utils import (
    export_students_to_csv_bytes,
    export_students_to_xlsx_bytes,
    load_roster_from_file,
)
from core.schedule_utils import (
    build_vacation_today_summary,
    build_week_schedule,
    format_vacation_notice,
    get_current_week,
    get_today_schedule_summary,
    parse_semester_start,
)
from core.seed_data import ensure_seed_data, restore_real_roster, switch_to_demo_mode

# 配置日志格式（遵循 Python 工程规范，替代零散 print）
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(message)s",
)
logging.getLogger("matplotlib").setLevel(logging.WARNING)
logger = logging.getLogger("capybara_nest")

api_bp = Blueprint("api", __name__, url_prefix="/api")


def _safe_float(val: Any, default: float = 0.0) -> float:
    """安全将输入转换为浮点数。"""
    try:
        return float(val)
    except (TypeError, ValueError):
        return default


def _safe_int(val: Any, default: int = 0) -> int:
    """安全将输入转换为整数。"""
    try:
        return int(val)
    except (TypeError, ValueError):
        return default


# ==============================================================================
# 1. 总览仪表盘与系统设置接口
# ==============================================================================

@api_bp.route("/health", methods=["GET"])
def api_health():
    """轻量健康检查与单实例探针接口（防重复双击多开多个后台进程）。"""
    return jsonify({"ok": True, "app": "capybara-nest", "version": APP_VERSION})


@api_bp.route("/system/shutdown", methods=["POST"])
def api_system_shutdown():
    """从网页一键安全退出后台服务进程，彻底释放内存与本地端口。"""
    if request.remote_addr not in ("127.0.0.1", "::1", None):
        return jsonify({"ok": False, "error": "仅允许本机触发安全退出"}), 403

    def _delayed_exit():
        time.sleep(0.45)
        logger.info("👋 收到网页安全退出指令，《水豚小窝》已释放内存并退出。")
        os._exit(0)

    threading.Thread(target=_delayed_exit, daemon=True).start()
    return jsonify({"ok": True, "message": "水豚小窝已安全退出并释放内存，可直接关闭此网页标签。"})


@api_bp.route("/overview", methods=["GET"])
def api_overview():
    """汇总首页水豚总览仪表盘所需全部核心指标。"""
    settings = get_all_settings()
    today = date.today()
    today_str = today.strftime("%Y-%m-%d")
    current_month = today_str[:7]

    # 今日课表与上课倒计时统一按真实日期定位真实当前学期，
    # 不再读取可能被课表页「切换/浏览历史学期」改写的 is_current，避免串学期显示旧课。
    resolved = resolve_real_current_semester(today=today)
    if resolved["in_vacation"]:
        today_schedule = build_vacation_today_summary(today, resolved["nearest_semester"])
    else:
        active_sem = resolved["semester"]
        courses = list_courses(active_sem["id"])
        now_dt = datetime.combine(today, datetime.now().time())
        today_schedule = get_today_schedule_summary(
            courses, semester_start_str=active_sem.get("start_date"), now_dt=now_dt
        )
        today_schedule["in_vacation"] = False
        today_schedule["vacation_notice"] = ""

    expenses = list_expenses()
    budget = _safe_float(settings.get("monthly_budget", 1500.0), 1500.0)
    expense_summary = analyze_expenses(expenses, month=current_month, monthly_budget=budget)
    # 首页轻量返回，不含大体积图表 Base64
    expense_light = {k: v for k, v in expense_summary.items() if not k.endswith("_chart")}

    study_rows = list_study_checkins()
    run_rows = list_run_checkins()
    run_goal = _safe_float(settings.get("semester_run_goal_km", 100.0), 100.0)
    checkin_stats = analyze_checkins(study_rows, run_rows, semester_run_goal_km=run_goal)
    checkin_light = {
        "study": {k: v for k, v in checkin_stats["study"].items() if k != "chart"},
        "run": {k: v for k, v in checkin_stats["run"].items() if k != "chart"},
    }

    students = list_students()
    male_count = sum(1 for s in students if s.get("gender") == "男")
    female_count = sum(1 for s in students if s.get("gender") == "女")

    hw_tasks = list_homework_tasks()
    hw_summary: Dict[str, Any] = {"has_task": False}
    if hw_tasks:
        latest_t = hw_tasks[0]
        latest_st = build_homework_status(latest_t, list_homework_submissions(latest_t["id"]), students)
        hw_summary = {
            "has_task": True,
            "id": latest_t["id"],
            "title": latest_t["title"],
            "deadline": latest_t.get("deadline", ""),
            "submitted_count": latest_st["submitted_count"],
            "missing_count": latest_st["missing_count"],
            "total_students": latest_st["total_students"],
            "completion_rate": latest_st["completion_rate"],
        }

    q_recs = list_quant_records()
    q_summary = {
        "activity_count": len(q_recs),
        "photo_count": sum(len(r.get("images", [])) for r in q_recs),
        "latest_folder": q_recs[0]["folder_name"] if q_recs else "",
        "latest_date": q_recs[0]["activity_date"] if q_recs else "",
    }

    return jsonify(
        {
            "app_name": APP_NAME,
            "version": APP_VERSION,
            "semester_name": SEMESTER_NAME,
            "today": today_str,
            "quote": random.choice(CAPYBARA_QUOTES),
            "settings": settings,
            "schedule": today_schedule,
            "expense": expense_light,
            "checkins": checkin_light,
            "homework_summary": hw_summary,
            "quant_summary": q_summary,
            "roster": {
                "total": len(students),
                "male": male_count,
                "female": female_count,
                "class_name": settings.get("class_name", "软件工程示例班"),
            },
            "categories": list(EXPENSE_CATEGORIES),
        }
    )


@api_bp.route("/settings", methods=["GET", "POST"])
def api_settings():
    """读取或保存系统设置（月度预算、学期跑步目标、界面主题等）。"""
    if request.method == "GET":
        return jsonify(get_all_settings())

    payload: Dict[str, Any] = request.get_json(silent=True) or {}
    allowed_keys = {
        "monthly_budget",
        "semester_run_goal_km",
        "semester_start_date",
        "theme",
        "owner_name",
        "class_name",
    }
    clean_updates = {k: v for k, v in payload.items() if k in allowed_keys}
    updated = update_settings(clean_updates)
    return jsonify({"ok": True, "settings": updated})


@api_bp.route("/mode/<mode_name>", methods=["POST"])
def api_switch_mode(mode_name: str):
    """在真实数据与交作业脱敏演示模式之间一键切换。"""
    if mode_name == "demo":
        res = switch_to_demo_mode()
        return jsonify({"ok": True, **res})
    if mode_name == "real":
        res = restore_real_roster()
        return jsonify({"ok": True, **res})
    return jsonify({"ok": False, "error": "不支持的数据模式"}), 400


# ==============================================================================
# 2. 日常消费账单与离线 OCR 识别接口
# ==============================================================================

@api_bp.route("/expenses", methods=["GET"])
def api_get_expenses():
    """查询消费明细，并返回 pandas + matplotlib 分析结果与图表。"""
    settings = get_all_settings()
    all_expenses = list_expenses()

    # 提取所有有记录的月份列表供前端筛选
    months_set = {str(e["tx_date"])[:7] for e in all_expenses if len(str(e.get("tx_date", ""))) >= 7}
    current_month = date.today().strftime("%Y-%m")
    months_set.add(current_month)
    available_months = sorted(months_set, reverse=True)

    month = request.args.get("month") or current_month
    category = request.args.get("category", "全部")
    tx_type = request.args.get("tx_type", "全部")
    keyword = request.args.get("keyword", "")

    filtered = list_expenses(
        month=month if month != "全部" else None,
        category=category,
        tx_type=tx_type,
        keyword=keyword,
    )
    budget = _safe_float(settings.get("monthly_budget", 1500.0), 1500.0)
    analytics = analyze_expenses(all_expenses, month=month, monthly_budget=budget)

    return jsonify(
        {
            "items": filtered,
            "available_months": available_months,
            "categories": list(EXPENSE_CATEGORIES),
            "analytics": analytics,
        }
    )


@api_bp.route("/expenses", methods=["POST"])
def api_create_expense():
    """手动新增一条消费/收入记录。"""
    payload = request.get_json(silent=True) or {}
    merchant = str(payload.get("merchant", "")).strip()
    amount = _safe_float(payload.get("amount"), -1.0)
    tx_date = str(payload.get("tx_date", "")).strip() or date.today().strftime("%Y-%m-%d")

    if not merchant or amount <= 0:
        return jsonify({"ok": False, "error": "请填写有效的商户名称和大于 0 的金额"}), 400

    payload["tx_date"] = tx_date
    payload["amount"] = amount
    new_id = add_expense(payload)
    return jsonify({"ok": True, "id": new_id}), 201


@api_bp.route("/expenses/<int:expense_id>", methods=["PUT", "DELETE"])
def api_modify_expense(expense_id: int):
    """修改或删除单条消费记录。"""
    if request.method == "DELETE":
        ok = delete_expense(expense_id)
        return (jsonify({"ok": True}), 200) if ok else (jsonify({"ok": False, "error": "记录不存在"}), 404)

    payload = request.get_json(silent=True) or {}
    if not str(payload.get("merchant", "")).strip() or _safe_float(payload.get("amount"), -1) <= 0:
        return jsonify({"ok": False, "error": "商户名称与金额不能为空"}), 400

    ok = update_expense(expense_id, payload)
    return (jsonify({"ok": True}), 200) if ok else (jsonify({"ok": False, "error": "记录不存在"}), 404)


@api_bp.route("/expenses/ocr", methods=["POST"])
def api_ocr_expenses():
    """
    上传 1 张或多张微信/支付宝账单截图，调用纯离线 OpenCV + RapidOCR 解析，
    返回结构化预览列表（附带去重标记与内部流转/退款智能提醒），由用户确认后批量入库。
    """
    ensure_directories()
    files = request.files.getlist("files")
    if not files:
        single = request.files.get("file")
        if single:
            files = [single]
    if not files:
        return jsonify({"ok": False, "error": "请先选择要识别的账单截图"}), 400

    all_items = []
    platforms = []
    summaries = []

    for f in files:
        if not f.filename:
            continue
        ext = os.path.splitext(f.filename)[1].lower() or ".jpg"
        temp_name = f"bill_{int(time.time() * 1000)}_{random.randint(100, 999)}{ext}"
        save_path = os.path.join(UPLOAD_DIR, secure_filename(temp_name))
        f.save(save_path)

        try:
            result = parse_bill_screenshot(save_path)
            platforms.append(result["platform"])
            if result.get("summary_text"):
                summaries.append(f"{result['platform']}({result['header_month']}): {result['summary_text']}")
            for it in result["items"]:
                dup = expense_exists(
                    it["tx_date"],
                    it["tx_time"],
                    it["merchant"],
                    float(it["amount"]),
                    it["tx_type"],
                )
                it["is_duplicate"] = dup
                if dup:
                    it["default_selected"] = False
                    it["skip_reason"] = "账单库已存在相同记录（自动防重）"
                all_items.append(it)
        except Exception as exc:
            logger.exception("OCR 解析失败: %s", exc)
            return jsonify({"ok": False, "error": f"图片识别失败：{exc}"}), 500
        finally:
            if os.path.exists(save_path):
                try:
                    os.remove(save_path)
                except OSError:
                    pass

    return jsonify(
        {
            "ok": True,
            "platforms": list(dict.fromkeys(platforms)),
            "summaries": summaries,
            "items": all_items,
            "count": len(all_items),
        }
    )


@api_bp.route("/expenses/batch", methods=["POST"])
def api_batch_save_expenses():
    """将用户在 OCR 识别预览弹窗中确认勾选的账单批量写入数据库。"""
    payload = request.get_json(silent=True) or {}
    items = payload.get("items", [])
    if not isinstance(items, list) or not items:
        return jsonify({"ok": False, "error": "没有可导入的消费记录"}), 400

    added, skipped = batch_add_expenses(items, deduplicate=True)
    return jsonify({"ok": True, "added": added, "skipped": skipped}), 201


@api_bp.route("/expenses/export", methods=["GET"])
def api_export_expenses():
    """导出指定月份或全部消费账单为固定美化格式的 Excel (.xlsx) 报表。"""
    month = request.args.get("month", "")
    fmt = request.args.get("fmt", "xlsx").lower()
    if fmt not in ("xlsx", "csv"):
        fmt = "xlsx"

    rows = list_expenses(month=month if (month and month != "全部") else None)
    tag = month if (month and month != "全部") else "全部月份"
    data_bytes = export_expenses_bytes(rows, fmt=fmt, period_label=tag)
    filename = f"水豚小窝消费账单_{tag}.{fmt}"
    mime = (
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
        if fmt == "xlsx"
        else "text/csv; charset=utf-8-sig"
    )
    return send_file(
        io.BytesIO(data_bytes),
        mimetype=mime,
        as_attachment=True,
        download_name=filename,
    )


# ==============================================================================
# 3. 学习打卡 & 跑步打卡接口
# ==============================================================================

@api_bp.route("/checkins", methods=["GET"])
def api_get_checkins():
    """获取学习打卡、跑步打卡记录及 matplotlib 统计图表。"""
    settings = get_all_settings()
    study_rows = list_study_checkins()
    run_rows = list_run_checkins()
    goal_km = _safe_float(settings.get("semester_run_goal_km", 100.0), 100.0)
    stats = analyze_checkins(study_rows, run_rows, semester_run_goal_km=goal_km)
    return jsonify(
        {
            "study_items": study_rows,
            "run_items": run_rows,
            "stats": stats,
        }
    )


@api_bp.route("/checkins/study", methods=["POST"])
def api_add_study():
    """新增学习打卡（支持手动填写或番茄钟结束后一键入账）。"""
    payload = request.get_json(silent=True) or {}
    subject = str(payload.get("subject", "")).strip()
    duration = _safe_int(payload.get("duration_min"), 0)
    if not subject or duration <= 0:
        return jsonify({"ok": False, "error": "请填写学习科目和大于 0 的专注分钟数"}), 400

    payload["checkin_date"] = str(payload.get("checkin_date", "")).strip() or date.today().strftime("%Y-%m-%d")
    payload["duration_min"] = duration
    new_id = add_study_checkin(payload)
    return jsonify({"ok": True, "id": new_id}), 201


@api_bp.route("/checkins/study/<int:checkin_id>", methods=["DELETE"])
def api_delete_study(checkin_id: int):
    """删除学习打卡记录。"""
    ok = delete_study_checkin(checkin_id)
    return (jsonify({"ok": True}), 200) if ok else (jsonify({"ok": False, "error": "记录不存在"}), 404)


@api_bp.route("/checkins/run", methods=["POST"])
def api_add_run():
    """新增跑步打卡（后端自动使用 math 模块计算精准配速）。"""
    payload = request.get_json(silent=True) or {}
    dist = _safe_float(payload.get("distance_km"), 0.0)
    dur = _safe_float(payload.get("duration_min"), 0.0)
    if dist <= 0 or dur <= 0:
        return jsonify({"ok": False, "error": "请填写大于 0 的跑步距离（公里）和时长（分钟）"}), 400

    payload["run_date"] = str(payload.get("run_date", "")).strip() or date.today().strftime("%Y-%m-%d")
    payload["distance_km"] = dist
    payload["duration_min"] = dur
    payload["pace_text"] = format_pace(dist, dur)
    new_id = add_run_checkin(payload)
    return jsonify({"ok": True, "id": new_id, "pace_text": payload["pace_text"]}), 201


@api_bp.route("/checkins/run/<int:run_id>", methods=["DELETE"])
def api_delete_run(run_id: int):
    """删除跑步打卡记录。"""
    ok = delete_run_checkin(run_id)
    return (jsonify({"ok": True}), 200) if ok else (jsonify({"ok": False, "error": "记录不存在"}), 404)


# ==============================================================================
# 4. 多学期课表管理、课表截图离线 OCR 与 Excel 导入导出接口
# ==============================================================================

@api_bp.route("/semesters", methods=["GET", "POST"])
def api_semesters():
    """查询全部学期，或新建一个新学期（如 2026-2027学年第二学期）。"""
    if request.method == "GET":
        return jsonify({"semesters": list_semesters(), "current": get_semester()})

    payload = request.get_json(silent=True) or {}
    name = str(payload.get("name", "")).strip()
    start_date = str(payload.get("start_date", "")).strip()
    total_weeks = _safe_int(payload.get("total_weeks"), 18)
    if not name or not start_date:
        return jsonify({"ok": False, "error": "请填写学期名称与第 1 周周一日期"}), 400
    try:
        new_id = create_semester(name, start_date, total_weeks=total_weeks, set_current=True)
        return jsonify({"ok": True, "id": new_id, "semesters": list_semesters()}), 201
    except Exception as exc:
        return jsonify({"ok": False, "error": f"创建学期失败（可能名称重复）：{exc}"}), 400


@api_bp.route("/semesters/<int:semester_id>/activate", methods=["POST"])
def api_activate_semester(semester_id: int):
    """切换当前激活学期。"""
    ok = set_current_semester(semester_id)
    return (jsonify({"ok": True}), 200) if ok else (jsonify({"ok": False, "error": "学期不存在"}), 404)


@api_bp.route("/semesters/<int:semester_id>", methods=["DELETE"])
def api_delete_semester(semester_id: int):
    """删除指定学期（系统至少保留 1 个学期）。"""
    ok = delete_semester(semester_id)
    if not ok:
        return jsonify({"ok": False, "error": "至少保留一个学期，无法删除"}), 400
    return jsonify({"ok": True})


@api_bp.route("/schedule", methods=["GET"])
def api_get_schedule():
    """
    获取指定学期与教学周的 7×11 周课表、今日课程倒计时及自动夏/冬作息时间。
    支持 real_today=1（「回到本周」按钮）：严格调用 resolve_real_current_semester()，
    按真实日期定位真实当前学期与真实当前周，不盲从被浏览历史学期改写过的 is_current；
    若真实今天处于寒暑假 / 非教学周，则停靠到距离今天最近的学期并返回 in_vacation 与 vacation_notice。
    """
    today = date.today()
    now_dt = datetime.combine(today, datetime.now().time())
    real_today = request.args.get("real_today", "").strip().lower() in ("1", "true", "yes")
    season_override = request.args.get("season", "auto")

    # 统一按真实日期解析当前学期（只看真实区间，绝不读取可能被历史浏览污染的 is_current）
    resolved = resolve_real_current_semester(today=today)
    in_vacation = bool(resolved["in_vacation"])
    real_week = resolved["real_week"]
    nearest_sem = resolved["nearest_semester"]
    vacation_notice = format_vacation_notice(nearest_sem) if in_vacation else ""

    if real_today:
        # 回到本周：真实当前学期优先；假期时课表停靠到最近学期
        sem = resolved["semester"] or nearest_sem or get_semester(None)
        start_str = sem.get("start_date", "2026-09-07")
        total_weeks = max(1, min(25, _safe_int(sem.get("total_weeks"), 18)))
        start_date = parse_semester_start(start_str)
        current_week = (
            real_week if not in_vacation else get_current_week(today, start_date, total_weeks=total_weeks)
        )
        week_num = max(1, min(total_weeks, current_week))
    else:
        # 浏览指定学期：沿用被浏览学期自身的开学日与总周数计算展示周次
        sem_id_arg = _safe_int(request.args.get("semester_id"), 0)
        sem = get_semester(sem_id_arg if sem_id_arg > 0 else None)
        start_str = sem.get("start_date", "2026-09-07")
        total_weeks = max(1, min(25, _safe_int(sem.get("total_weeks"), 18)))
        start_date = parse_semester_start(start_str)
        current_week = get_current_week(today, start_date, total_weeks=total_weeks)
        week_num = _safe_int(request.args.get("week"), current_week)
        week_num = max(1, min(total_weeks, week_num))

    courses = list_courses(sem["id"])
    week_data = build_week_schedule(
        courses,
        week_num=week_num,
        semester_start_str=start_str,
        season_override=season_override if season_override in ("summer", "winter") else None,
        total_weeks=total_weeks,
    )
    if in_vacation and real_today:
        today_summary = build_vacation_today_summary(today, nearest_sem)
    else:
        today_summary = get_today_schedule_summary(courses, semester_start_str=start_str, now_dt=now_dt)
        today_summary["in_vacation"] = False
        today_summary["vacation_notice"] = ""

    return jsonify(
        {
            "semester_name": sem["name"],
            "active_semester": sem,
            "semesters": list_semesters(),
            "current_week": current_week,
            "week_data": week_data,
            "today_summary": today_summary,
            "all_courses": courses,
            "real_today": real_today,
            "in_vacation": in_vacation,
            "vacation_notice": vacation_notice,
            "real_week": real_week,
            "nearest_semester": nearest_sem,
        }
    )


@api_bp.route("/schedule/ocr", methods=["POST"])
def api_schedule_ocr():
    """上传手机/教务周课表截图，纯离线 OCR 识别课程列表返回预览微调。"""
    ensure_directories()
    f = request.files.get("file")
    if not f or not f.filename:
        return jsonify({"ok": False, "error": "请选择课表截图文件"}), 400

    default_weeks = request.form.get("default_weeks", "1-18").strip() or "1-18"
    ext = os.path.splitext(f.filename)[1].lower() or ".jpg"
    temp_path = os.path.join(UPLOAD_DIR, f"sch_{int(time.time() * 1000)}{ext}")
    f.save(temp_path)
    try:
        result = parse_schedule_screenshot(temp_path, default_weeks=default_weeks)
        return jsonify({"ok": True, **result})
    except Exception as exc:
        logger.exception("课表截图识别失败: %s", exc)
        return jsonify({"ok": False, "error": f"课表识别失败：{exc}"}), 500
    finally:
        if os.path.exists(temp_path):
            try:
                os.remove(temp_path)
            except OSError:
                pass


@api_bp.route("/schedule/batch", methods=["POST"])
def api_schedule_batch_save():
    """将课表 OCR 确认后的课程批量保存到指定学期，并返回新增 ID 列表供一键撤销。"""
    payload = request.get_json(silent=True) or {}
    sem_id = _safe_int(payload.get("semester_id"), get_semester()["id"])
    items = payload.get("items", [])
    if not isinstance(items, list) or not items:
        return jsonify({"ok": False, "error": "没有可导入的课程"}), 400
    added_ids = []
    for it in items:
        if not str(it.get("course_name", "")).strip():
            continue
        it["semester_id"] = sem_id
        added_ids.append(add_course(it))
    return jsonify({"ok": True, "added": len(added_ids), "added_ids": added_ids}), 201


@api_bp.route("/courses/batch-delete", methods=["POST"])
def api_batch_delete_courses():
    """按 ID 列表批量撤销/删除课程（供“一键撤销上次导入”使用）。"""
    payload = request.get_json(silent=True) or {}
    ids = payload.get("ids", [])
    deleted = delete_courses_by_ids(ids)
    return jsonify({"ok": True, "deleted": deleted})


@api_bp.route("/semesters/<int:semester_id>/courses", methods=["DELETE"])
def api_clear_semester_courses(semester_id: int):
    """一键清空指定学期的全部课程（不影响其他学期）。"""
    deleted = clear_semester_courses(semester_id)
    return jsonify({"ok": True, "deleted": deleted})


@api_bp.route("/schedule/export", methods=["GET"])
def api_schedule_export():
    """将指定学期课表导出为固定美化格式 Excel (.xlsx)。"""
    sem_id_arg = _safe_int(request.args.get("semester_id"), 0)
    sem = get_semester(sem_id_arg if sem_id_arg > 0 else None)
    courses = list_courses(sem["id"])
    data_bytes = export_schedule_to_xlsx_bytes(courses, sem["name"])
    return send_file(
        io.BytesIO(data_bytes),
        mimetype="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        as_attachment=True,
        download_name=f"{sem['name']}_课表.xlsx",
    )


@api_bp.route("/schedule/import", methods=["POST"])
def api_schedule_import():
    """从 Excel (.xlsx) 批量导入课程到指定学期。"""
    ensure_directories()
    f = request.files.get("file")
    sem_id = _safe_int(request.form.get("semester_id"), get_semester()["id"])
    if not f or not f.filename:
        return jsonify({"ok": False, "error": "请选择课程 Excel (.xlsx) 文件"}), 400

    temp_path = os.path.join(UPLOAD_DIR, f"sch_imp_{int(time.time() * 1000)}.xlsx")
    f.save(temp_path)
    try:
        items = import_schedule_from_excel(temp_path)
        if not items:
            return jsonify({"ok": False, "error": "未在 Excel 中识别到有效课程行"}), 400
        added_ids = []
        for it in items:
            it["semester_id"] = sem_id
            added_ids.append(add_course(it))
        return jsonify({"ok": True, "added": len(added_ids), "added_ids": added_ids}), 201
    except Exception as exc:
        return jsonify({"ok": False, "error": f"导入课表失败：{exc}"}), 500
    finally:
        if os.path.exists(temp_path):
            try:
                os.remove(temp_path)
            except OSError:
                pass


# ==============================================================================
# 4.5 洛阳师范学院学分绩点（GPA）与综测智算中心接口（极简三步向导）
# ==============================================================================

@api_bp.route("/gpa/parse-single", methods=["POST"])
def api_gpa_parse_single():
    """【单学期第 1 步】接收教务成绩表（必填）与独立量化表（可选），仅识别课程表头供第 2 步勾选。"""
    ensure_directories()
    grade_f = request.files.get("grade_file")
    quant_f = request.files.get("quant_file")
    if not grade_f or not grade_f.filename:
        return jsonify({"ok": False, "error": "请先上传教务系统导出的成绩表（.xlsx / .csv / 成绩截图）"}), 400

    ts = int(time.time() * 1000)
    g_ext = os.path.splitext(grade_f.filename)[1].lower() or ".xlsx"
    g_path = os.path.join(UPLOAD_DIR, f"gpa_grade_{ts}{g_ext}")
    grade_f.save(g_path)

    q_path = None
    if quant_f and quant_f.filename:
        q_ext = os.path.splitext(quant_f.filename)[1].lower() or ".xlsx"
        q_path = os.path.join(UPLOAD_DIR, f"gpa_quant_{ts}{q_ext}")
        quant_f.save(q_path)

    try:
        parsed = parse_single_semester_files(g_path, q_path)
        return jsonify({"ok": True, **parsed})
    except Exception as exc:
        logger.exception("单学期成绩解析失败: %s", exc)
        return jsonify({"ok": False, "error": f"解析失败：{exc}"}), 400
    finally:
        for tp in (g_path, q_path):
            if tp and os.path.exists(tp):
                try:
                    os.remove(tp)
                except OSError:
                    pass


@api_bp.route("/gpa/calculate-single", methods=["POST"])
def api_gpa_calculate_single():
    """【单学期第 3 步】严格按第 2 步勾选的培养方案课程执行洛师官方公式计算。"""
    payload = request.get_json(silent=True) or {}
    courses = payload.get("courses", [])
    students = payload.get("students", [])
    has_quant = bool(payload.get("has_quant", True))
    quant_months = payload.get("quant_months", [])
    try:
        calc = calculate_single_semester(courses, students, has_quant=has_quant, quant_months=quant_months)
        return jsonify({"ok": True, "result": calc})
    except Exception as exc:
        return jsonify({"ok": False, "error": str(exc)}), 400


@api_bp.route("/gpa/export-single-xlsx", methods=["POST"])
def api_gpa_export_single_xlsx():
    """导出单学期多 Sheet 公式美化 Excel（含隐藏校验标记，供学年综测直接导入）。"""
    payload = request.get_json(silent=True) or {}
    courses = payload.get("courses", [])
    students = payload.get("students", [])
    has_quant = bool(payload.get("has_quant", True))
    quant_months = payload.get("quant_months", [])
    class_name = str(payload.get("class_name", "软件工程示例班")).strip() or "软件工程示例班"
    semester_label = str(payload.get("semester_label", "单学期综测")).strip() or "单学期综测"
    try:
        calc = calculate_single_semester(courses, students, has_quant=has_quant, quant_months=quant_months)
        data = export_single_semester_xlsx(calc, class_name=class_name, semester_label=semester_label)
        return send_file(
            io.BytesIO(data),
            mimetype="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            as_attachment=True,
            download_name=f"{class_name}_{semester_label}_美化综测表.xlsx",
        )
    except Exception as exc:
        logger.exception("导出单学期 Excel 失败: %s", exc)
        return jsonify({"ok": False, "error": f"导出失败：{exc}"}), 400


@api_bp.route("/gpa/quant-template", methods=["GET"])
def api_gpa_quant_template():
    """下载极简纯量化上传模板 (.xlsx)。"""
    data = generate_quant_template_xlsx()
    return send_file(
        io.BytesIO(data),
        mimetype="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        as_attachment=True,
        download_name="洛阳师范学院_纯量化上传标准模板.xlsx",
    )


@api_bp.route("/gpa/parse-annual", methods=["POST"])
def api_gpa_parse_annual():
    """【学年综测第 1~2 步】严格校验两份文件均为单学期步骤导出的美化表，并摘取两学期全部挂科记录。"""
    ensure_directories()
    f1 = request.files.get("file1")
    f2 = request.files.get("file2")
    if not f1 or not f1.filename or not f2 or not f2.filename:
        return jsonify({"ok": False, "error": "请同时上传第一学期与第二学期两份由本系统导出的美化综测表 (.xlsx)"}), 400

    ts = int(time.time() * 1000)
    p1 = os.path.join(UPLOAD_DIR, f"gpa_ann1_{ts}{os.path.splitext(f1.filename)[1].lower() or '.xlsx'}")
    p2 = os.path.join(UPLOAD_DIR, f"gpa_ann2_{ts}{os.path.splitext(f2.filename)[1].lower() or '.xlsx'}")
    f1.save(p1)
    f2.save(p2)
    try:
        parsed = parse_annual_semester_files(p1, p2)
        return jsonify({"ok": True, **parsed})
    except Exception as exc:
        return jsonify({"ok": False, "error": str(exc)}), 400
    finally:
        for tp in (p1, p2):
            if os.path.exists(tp):
                try:
                    os.remove(tp)
                except OSError:
                    pass


@api_bp.route("/gpa/calculate-annual", methods=["POST"])
def api_gpa_calculate_annual():
    """【学年综测第 3 步】合并两学期成绩与量化，应用补考通过(=1绩点)规则计算学年总排名。"""
    payload = request.get_json(silent=True) or {}
    s1 = payload.get("s1")
    s2 = payload.get("s2")
    makeup_passed = payload.get("makeup_passed", [])
    if not s1 or not s2:
        return jsonify({"ok": False, "error": "缺少第一学期或第二学期解析数据，请先上传校验两份美化表格"}), 400
    try:
        calc = calculate_annual_zongce(s1, s2, makeup_passed=makeup_passed)
        return jsonify({"ok": True, "result": calc})
    except Exception as exc:
        return jsonify({"ok": False, "error": str(exc)}), 400


@api_bp.route("/gpa/export-annual-xlsx", methods=["POST"])
def api_gpa_export_annual_xlsx():
    """导出学年综测美化公式 Excel（补考通过单元格写入 1 并标黄色高亮 + 12 列备查表）。"""
    payload = request.get_json(silent=True) or {}
    s1 = payload.get("s1")
    s2 = payload.get("s2")
    makeup_passed = payload.get("makeup_passed", [])
    class_name = str(payload.get("class_name", "软件工程示例班")).strip() or "软件工程示例班"
    if not s1 or not s2:
        return jsonify({"ok": False, "error": "缺少两学期数据"}), 400
    try:
        calc = calculate_annual_zongce(s1, s2, makeup_passed=makeup_passed)
        data = export_annual_zongce_xlsx(calc, class_name=class_name)
        return send_file(
            io.BytesIO(data),
            mimetype="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            as_attachment=True,
            download_name=f"{class_name}_学年综测与备查表.xlsx",
        )
    except Exception as exc:
        logger.exception("导出学年 Excel 失败: %s", exc)
        return jsonify({"ok": False, "error": f"导出失败：{exc}"}), 400


@api_bp.route("/gpa/export-docx", methods=["POST"])
def api_gpa_export_docx():
    """一键生成可直接打印签字的洛师官方 Word《附件 1 学生综合测评成绩备案表 (.docx)》（支持单学期版与学年版）。"""
    payload = request.get_json(silent=True) or {}
    mode = str(payload.get("mode", "semester"))
    college_name = str(payload.get("college_name", "信息技术学院")).strip() or "信息技术学院"
    term_title = str(
        payload.get("term_title", "2025 — 2026 学年" if mode == "annual" else "2025 — 2026 学年第二学期")
    ).strip()
    class_name = str(payload.get("class_name", "软件工程示例班")).strip() or "软件工程示例班"
    monitor_name = str(payload.get("monitor_name", "示例班长")).strip() or "示例班长"
    leader_name = str(payload.get("leader_name", "示例学委")).strip() or "示例学委"

    try:
        if mode == "annual":
            calc = calculate_annual_zongce(
                payload.get("s1"),
                payload.get("s2"),
                makeup_passed=payload.get("makeup_passed", []),
            )
        else:
            calc = calculate_single_semester(
                payload.get("courses", []),
                payload.get("students", []),
                has_quant=bool(payload.get("has_quant", True)),
                quant_months=payload.get("quant_months", []),
            )
        docx_bytes = export_gpa_beicha_docx(
            calc,
            mode=mode,
            college_name=college_name,
            term_title=term_title,
            class_name=class_name,
            monitor_name=monitor_name,
            leader_name=leader_name,
        )
        suffix = "学年综测备查表" if mode == "annual" else "单学期综测备查表"
        return send_file(
            io.BytesIO(docx_bytes),
            mimetype="application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            as_attachment=True,
            download_name=f"{class_name}_{suffix}.docx",
        )
    except Exception as exc:
        logger.exception("导出 Word 备查表失败: %s", exc)
        return jsonify({"ok": False, "error": f"导出 Word 备查表失败：{exc}"}), 400


@api_bp.route("/gpa/simulate", methods=["POST"])
def api_gpa_simulate():
    """个人 GPA 模拟器与目标分数反推。"""
    payload = request.get_json(silent=True) or {}
    items = payload.get("items", [])
    target = payload.get("target_gpa")
    target_val = _safe_float(target, 0.0) if target not in (None, "") else None
    res = simulate_personal_gpa(items, target_gpa=target_val)
    return jsonify({"ok": True, **res})


@api_bp.route("/courses", methods=["POST"])
def api_add_course():
    """手动新增课程。"""
    payload = request.get_json(silent=True) or {}
    if not str(payload.get("course_name", "")).strip():
        return jsonify({"ok": False, "error": "课程名称不能为空"}), 400
    new_id = add_course(payload)
    return jsonify({"ok": True, "id": new_id}), 201


@api_bp.route("/courses/<int:course_id>", methods=["PUT", "DELETE"])
def api_modify_course(course_id: int):
    """修改或删除课程安排。"""
    if request.method == "DELETE":
        ok = delete_course(course_id)
        return (jsonify({"ok": True}), 200) if ok else (jsonify({"ok": False, "error": "课程不存在"}), 404)

    payload = request.get_json(silent=True) or {}
    if not str(payload.get("course_name", "")).strip():
        return jsonify({"ok": False, "error": "课程名称不能为空"}), 400
    ok = update_course(course_id, payload)
    return (jsonify({"ok": True}), 200) if ok else (jsonify({"ok": False, "error": "课程不存在"}), 404)


# ==============================================================================
# 5. 学习委员 · 班级点名册接口（严格学号升序，不含宿舍号）
# ==============================================================================

@api_bp.route("/students", methods=["GET"])
def api_get_students():
    """
    查询班级点名册：
    - 始终按学号从小到大排列
    - 不包含宿舍号
    - 同时返回全班总人数、男生数、女生数
    """
    keyword = request.args.get("keyword", "")
    gender = request.args.get("gender", "全部")

    all_rows = list_students()
    filtered = list_students(keyword=keyword, gender=gender)
    male_count = sum(1 for s in all_rows if s.get("gender") == "男")
    female_count = sum(1 for s in all_rows if s.get("gender") == "女")

    return jsonify(
        {
            "items": filtered,
            "counts": {
                "total": len(all_rows),
                "male": male_count,
                "female": female_count,
                "filtered": len(filtered),
            },
        }
    )


@api_bp.route("/students", methods=["POST"])
def api_upsert_student():
    """新增或按学号更新单名同学信息（不含宿舍号）。"""
    payload = request.get_json(silent=True) or {}
    if not str(payload.get("name", "")).strip() or not str(payload.get("student_id", "")).strip():
        return jsonify({"ok": False, "error": "姓名与学号均为必填项"}), 400
    row_id = upsert_student(payload)
    return jsonify({"ok": True, "id": row_id}), 201


@api_bp.route("/students/<int:student_row_id>", methods=["DELETE"])
def api_delete_student(student_row_id: int):
    """删除单名同学记录。"""
    ok = delete_student(student_row_id)
    return (jsonify({"ok": True}), 200) if ok else (jsonify({"ok": False, "error": "同学记录不存在"}), 404)


@api_bp.route("/students/import", methods=["POST"])
def api_import_students():
    """上传 CSV 或 Excel (.xlsx) 点名册并覆盖导入（自动识别分组行并按学号升序整理）。"""
    ensure_directories()
    f = request.files.get("file")
    if not f or not f.filename:
        return jsonify({"ok": False, "error": "请选择 CSV 或 Excel 文件"}), 400

    ext = os.path.splitext(f.filename)[1].lower()
    if ext not in (".csv", ".xlsx", ".xlsm"):
        return jsonify({"ok": False, "error": "仅支持 .csv 或 .xlsx 格式的点名册文件"}), 400

    temp_path = os.path.join(UPLOAD_DIR, f"roster_{int(time.time() * 1000)}{ext}")
    f.save(temp_path)
    try:
        settings = get_all_settings()
        students = load_roster_from_file(temp_path, class_name=settings.get("class_name", "软件工程示例班"))
        if not students:
            return jsonify({"ok": False, "error": "未在文件中识别到有效的姓名和学号列"}), 400
        count = replace_all_students(students)
        return jsonify({"ok": True, "imported": count})
    except Exception as exc:
        logger.exception("导入点名册失败: %s", exc)
        return jsonify({"ok": False, "error": f"解析文件失败：{exc}"}), 500
    finally:
        if os.path.exists(temp_path):
            try:
                os.remove(temp_path)
            except OSError:
                pass


@api_bp.route("/students/export", methods=["GET"])
def api_export_students():
    """导出当前筛选结果（严格按学号升序、不含宿舍号）为固定美化格式 Excel (.xlsx)。"""
    keyword = request.args.get("keyword", "")
    gender = request.args.get("gender", "全部")
    fmt = request.args.get("fmt", "xlsx").lower()
    rows = list_students(keyword=keyword, gender=gender)
    settings = get_all_settings()
    export_cls = settings.get("class_name", "软件工程示例班")
    if fmt == "csv":
        return send_file(
            io.BytesIO(export_students_to_csv_bytes(rows)),
            mimetype="text/csv; charset=utf-8-sig",
            as_attachment=True,
            download_name=f"{export_cls}点名册_学号升序.csv",
        )
    return send_file(
        io.BytesIO(export_students_to_xlsx_bytes(rows)),
        mimetype="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        as_attachment=True,
        download_name=f"{export_cls}点名册_学号升序.xlsx",
    )


# ==============================================================================
# 6. 噜噜秘密基地互动聊天接口（数据联动 + 运势签 + 夸夸盲盒 + 投喂橘子）
# ==============================================================================

@api_bp.route("/lulu/chat", methods=["GET", "POST", "DELETE"])
def api_lulu_chat():
    """获取、发送或清空噜噜秘密基地聊天记录。"""
    if request.method == "GET":
        msgs = list_chat_messages()
        if not msgs:
            welcome = (
                "欢迎来到只属于你和噜噜的秘密基地呀！♨️🍊\n"
                "在这里你可以随便跟我聊心事、吐槽、抽今日运势签、开夸夸盲盒；也可以直接问我"
                "「今天上什么课」「本月花了多少钱」「我跑了多少公里」「查一下 XXX」，噜噜会自动联动你的真实数据回答你哦～"
            )
            add_chat_message("lulu", welcome, sticker=LULU_STICKERS["dance"], tag="秘密基地欢迎")
            msgs = list_chat_messages()
        return jsonify({"messages": msgs, "profile": get_lulu_profile()})

    if request.method == "DELETE":
        clear_chat_messages()
        return jsonify({"ok": True})

    payload = request.get_json(silent=True) or {}
    text = str(payload.get("message", "")).strip()
    if not text:
        return jsonify({"ok": False, "error": "先写点想和噜噜说的话吧~"}), 400

    add_chat_message("user", text)
    reply = generate_lulu_reply(text)
    add_chat_message("lulu", reply["content"], sticker=reply.get("sticker", ""), tag=reply.get("tag", ""))
    profile = bump_intimacy(delta=2)
    return jsonify({"ok": True, "reply": reply, "messages": list_chat_messages(), "profile": profile}), 201


@api_bp.route("/lulu/action/<action_name>", methods=["POST"])
def api_lulu_action(action_name: str):
    """触发秘密基地专属小玩意儿：每日运势签 / 夸夸盲盒 / 喂小橘子。"""
    if action_name == "fortune":
        add_chat_message("user", "🎋 抽一支今日水豚运势签")
        res = draw_daily_fortune()
        add_chat_message("lulu", res["content"], sticker=res["sticker"], tag=res["tag"])
        profile = bump_intimacy(delta=3)
    elif action_name == "praise":
        add_chat_message("user", "🎁 拆一个噜噜夸夸盲盒")
        res = open_praise_box()
        add_chat_message("lulu", res["content"], sticker=res["sticker"], tag=res["tag"])
        profile = bump_intimacy(delta=2)
    elif action_name == "feed":
        add_chat_message("user", "🍊 喂噜噜一颗甜滋滋的小橘子")
        res = feed_lulu_orange()
        add_chat_message("lulu", res["content"], sticker=res["sticker"], tag=res["tag"])
        profile = get_lulu_profile()
    else:
        return jsonify({"ok": False, "error": "未知的互动动作"}), 400

    return jsonify({"ok": True, "reply": res, "messages": list_chat_messages(), "profile": profile})


# ==============================================================================
# 6.1 合成大橘子：状态 / 结算 / 装扮商店
# ==============================================================================

@api_bp.route("/game/fruit/state", methods=["GET"])
def api_fruit_game_state():
    """读取合成大橘子全局档案、最近 10 局与装扮商店状态。"""
    try:
        return jsonify(fruit_game.get_state())
    except Exception as exc:  # noqa: BLE001 - 统一转为 JSON 错误，避免前端拿到 HTML
        logger.exception("读取合成大橘子状态失败: %s", exc)
        return jsonify({"ok": False, "error": "读取合成大橘子数据失败，请稍后重试"}), 500


@api_bp.route("/game/fruit/finish", methods=["POST"])
def api_fruit_game_finish():
    """结算一局合成大橘子：发橘子币、加噜噜亲密度、刷新最高纪录。"""
    payload = request.get_json(silent=True)
    try:
        return jsonify(fruit_game.finish_game(payload))
    except ValueError as exc:
        return jsonify({"ok": False, "error": str(exc)}), 400
    except Exception as exc:  # noqa: BLE001
        logger.exception("结算合成大橘子失败: %s", exc)
        return jsonify({"ok": False, "error": "结算失败，请稍后重试"}), 500


@api_bp.route("/game/fruit/accessory/buy", methods=["POST"])
def api_fruit_game_accessory_buy():
    """购买并解锁一件噜噜装扮。"""
    payload = request.get_json(silent=True)
    if not isinstance(payload, dict):
        return jsonify({"ok": False, "error": "请求体必须是 JSON 对象"}), 400
    try:
        return jsonify(fruit_game.buy_accessory(payload.get("accessory_id")))
    except ValueError as exc:
        return jsonify({"ok": False, "error": str(exc)}), 400
    except Exception as exc:  # noqa: BLE001
        logger.exception("购买合成大橘子装扮失败: %s", exc)
        return jsonify({"ok": False, "error": "购买失败，请稍后重试"}), 500


@api_bp.route("/game/fruit/accessory/equip", methods=["POST"])
def api_fruit_game_accessory_equip():
    """穿戴或卸下已解锁的噜噜装扮。"""
    payload = request.get_json(silent=True)
    if not isinstance(payload, dict):
        return jsonify({"ok": False, "error": "请求体必须是 JSON 对象"}), 400
    try:
        return jsonify(fruit_game.equip_accessory(payload.get("accessory_id")))
    except ValueError as exc:
        return jsonify({"ok": False, "error": str(exc)}), 400
    except Exception as exc:  # noqa: BLE001
        logger.exception("穿戴合成大橘子装扮失败: %s", exc)
        return jsonify({"ok": False, "error": "穿戴失败，请稍后重试"}), 500


# ==============================================================================
# 6.2 水豚游乐场：多游戏汇总 / 计分与噜噜奖励联动
# ==============================================================================

@api_bp.route("/arcade/summary", methods=["GET"])
def api_arcade_summary():
    """读取水豚游乐场全部小游戏的最高分与游玩次数汇总。"""
    try:
        return jsonify(arcade_hub.get_arcade_summary())
    except Exception as exc:  # noqa: BLE001
        logger.exception("读取水豚游乐场汇总失败: %s", exc)
        return jsonify({"ok": False, "error": "读取游乐场数据失败，请稍后重试"}), 500


@api_bp.route("/arcade/score", methods=["POST"])
def api_arcade_score():
    """记录一局游乐场小游戏得分并发放噜噜亲密度/小橘子奖励。"""
    payload = request.get_json(silent=True)
    if not isinstance(payload, dict):
        return jsonify({"ok": False, "error": "请求体必须是 JSON 对象"}), 400
    try:
        result = arcade_hub.record_arcade_score(
            payload.get("game_id"),
            payload.get("score"),
            meta=payload.get("meta"),
        )
        return jsonify({"ok": True, "data": result})
    except ValueError as exc:
        return jsonify({"ok": False, "error": str(exc)}), 400
    except Exception as exc:  # noqa: BLE001
        logger.exception("记录游乐场得分失败: %s", exc)
        return jsonify({"ok": False, "error": "记录成绩失败，请稍后重试"}), 500


# ==============================================================================
# 7. Phase 2：学委作业收缴归档 / 文体部量化条照片墙 / 树洞日记 / 学期战报 / 备份恢复
# ==============================================================================

@api_bp.route("/homework/tasks", methods=["GET", "POST"])
def api_homework_tasks():
    """查询或新建学委作业收缴任务（自动在归档根目录建任务文件夹）。"""
    settings = get_all_settings()
    root_dir = settings.get("homework_root_dir") or DEFAULT_HOMEWORK_ROOT

    if request.method == "GET":
        return jsonify({"tasks": list_homework_tasks(), "root_dir": root_dir})

    payload = request.get_json(silent=True) or {}
    title = str(payload.get("title", "")).strip()
    if not title:
        return jsonify({"ok": False, "error": "作业名称不能为空"}), 400
    course_name = str(payload.get("course_name", "")).strip()
    deadline = str(payload.get("deadline", "")).strip()
    rename_rule = str(payload.get("rename_rule", "id_name")).strip() or "id_name"

    folder_path = build_task_folder_path(root_dir, title, deadline)
    new_id = create_homework_task(
        {
            "title": title,
            "course_name": course_name,
            "deadline": deadline,
            "folder_path": folder_path,
            "rename_rule": rename_rule,
        }
    )
    return jsonify({"ok": True, "id": new_id, "folder_path": folder_path}), 201


@api_bp.route("/homework/tasks/<int:task_id>", methods=["GET", "DELETE"])
def api_homework_task_detail(task_id: int):
    """查询单个作业任务的已交/未交查漏统计，或删除任务索引。"""
    if request.method == "DELETE":
        ok = delete_homework_task(task_id)
        return (jsonify({"ok": True}), 200) if ok else (jsonify({"ok": False, "error": "任务不存在"}), 404)

    task = get_homework_task(task_id)
    if not task:
        return jsonify({"ok": False, "error": "作业任务不存在"}), 404
    subs = list_homework_submissions(task_id)
    students = list_students()
    status = build_homework_status(task, subs, students)
    return jsonify({"task": task, "status": status})


def _cleanup_replaced_homework_files(
    task_folder: str, replaced_rows: list[Dict[str, Any]], keep_path: str = ""
) -> int:
    """当同一同学重交作业替换旧记录时，安全清理不再指向当前文件的硬盘旧作业。"""
    keep_resolved = None
    if keep_path:
        try:
            keep_resolved = os.path.normcase(os.path.realpath(keep_path))
        except OSError:
            keep_resolved = None
    removed = 0
    seen_paths = set()
    for row in replaced_rows or []:
        old_path = str(row.get("saved_path") or "").strip()
        if not old_path:
            continue
        try:
            norm_old = os.path.normcase(os.path.realpath(old_path))
        except OSError:
            continue
        if norm_old == keep_resolved or norm_old in seen_paths:
            continue
        seen_paths.add(norm_old)
        if delete_archived_homework_file(task_folder, old_path):
            removed += 1
    return removed


@api_bp.route("/homework/tasks/<int:task_id>/upload", methods=["POST"])
def api_homework_upload(task_id: int):
    """批量上传同学作业文件，自动匹配班级点名册并按规则归档（同人重交自动覆盖旧记录与旧文件）。"""
    task = get_homework_task(task_id)
    if not task:
        return jsonify({"ok": False, "error": "作业任务不存在"}), 404

    files = request.files.getlist("files")
    if not files:
        return jsonify({"ok": False, "error": "请选择至少一个要归档的作业文件"}), 400

    rename_rule = str(request.form.get("rename_rule") or task.get("rename_rule") or "id_name")
    students = list_students()
    uploaded = 0
    matched = 0
    unmatched = 0
    replaced_count = 0

    for f in files:
        if not f or not f.filename:
            continue
        raw = f.read()
        info = archive_homework_bytes(
            raw,
            f.filename,
            task["folder_path"],
            students,
            rename_rule=rename_rule,
            overwrite_same_student=(rename_rule == "id_name"),
        )
        info["task_id"] = task_id
        _, replaced_rows = replace_student_homework_submission(info)
        if replaced_rows:
            replaced_count += 1
            _cleanup_replaced_homework_files(task["folder_path"], replaced_rows, keep_path=info.get("saved_path", ""))
        uploaded += 1
        if info["matched"]:
            matched += 1
        else:
            unmatched += 1

    return jsonify({
        "ok": True,
        "uploaded": uploaded,
        "matched": matched,
        "unmatched": unmatched,
        "replaced": replaced_count,
    })


@api_bp.route("/homework/tasks/<int:task_id>/upload-zip", methods=["POST"])
def api_homework_upload_zip(task_id: int):
    """拖入整班作业 .zip 压缩包自动拆包匹配并归档（同人重交自动覆盖旧记录与旧文件）。"""
    task = get_homework_task(task_id)
    if not task:
        return jsonify({"ok": False, "error": "作业任务不存在"}), 404
    f = request.files.get("file")
    if not f or not f.filename:
        return jsonify({"ok": False, "error": "请选择 .zip 压缩包文件"}), 400
    rename_rule = str(request.form.get("rename_rule") or task.get("rename_rule") or "id_name")
    students = list_students()
    try:
        items = extract_and_archive_zip_bytes(
            f.read(),
            task["folder_path"],
            students,
            rename_rule=rename_rule,
            overwrite_same_student=(rename_rule == "id_name"),
        )
    except ValueError as exc:
        return jsonify({"ok": False, "error": str(exc)}), 400

    matched = 0
    unmatched = 0
    replaced_count = 0
    for info in items:
        info["task_id"] = task_id
        _, replaced_rows = replace_student_homework_submission(info)
        if replaced_rows:
            replaced_count += 1
            _cleanup_replaced_homework_files(task["folder_path"], replaced_rows, keep_path=info.get("saved_path", ""))
        if info["matched"]:
            matched += 1
        else:
            unmatched += 1
    return jsonify({
        "ok": True,
        "uploaded": len(items),
        "matched": matched,
        "unmatched": unmatched,
        "replaced": replaced_count,
    })


@api_bp.route("/homework/tasks/<int:task_id>/paper", methods=["POST"])
def api_homework_mark_paper(task_id: int):
    """未交名单一键标记某位同学为「已交纸质版」。"""
    task = get_homework_task(task_id)
    if not task:
        return jsonify({"ok": False, "error": "作业任务不存在"}), 404
    payload = request.get_json(silent=True) or {}
    sid = str(payload.get("student_id", "")).strip()
    sname = str(payload.get("student_name", "")).strip()
    if not sid or not sname:
        return jsonify({"ok": False, "error": "缺少学号或姓名"}), 400
    mode = str(payload.get("mode", "paper")).strip().lower()
    item = (
        make_online_submission_item(task_id, sid, sname)
        if mode == "online"
        else make_paper_submission_item(task_id, sid, sname)
    )
    sub_id, replaced_rows = replace_student_homework_submission(item)
    if replaced_rows:
        _cleanup_replaced_homework_files(task["folder_path"], replaced_rows)
    return jsonify({"ok": True, "id": sub_id}), 201


@api_bp.route("/homework/tasks/<int:task_id>/online", methods=["POST"])
def api_homework_mark_online(task_id: int):
    """未交名单一键标记某位同学为「线上已交」。"""
    task = get_homework_task(task_id)
    if not task:
        return jsonify({"ok": False, "error": "作业任务不存在"}), 404
    payload = request.get_json(silent=True) or {}
    sid = str(payload.get("student_id", "")).strip()
    sname = str(payload.get("student_name", "")).strip()
    if not sid or not sname:
        return jsonify({"ok": False, "error": "缺少学号或姓名"}), 400
    item = make_online_submission_item(task_id, sid, sname)
    sub_id, replaced_rows = replace_student_homework_submission(item)
    if replaced_rows:
        _cleanup_replaced_homework_files(task["folder_path"], replaced_rows)
    return jsonify({"ok": True, "id": sub_id}), 201


@api_bp.route("/homework/submissions/<int:sub_id>", methods=["DELETE"])
def api_homework_delete_submission(sub_id: int):
    """删除单条作业提交记录，并同步安全删除本地归档文件夹中对应的作业文件。"""
    sub = get_homework_submission(sub_id)
    if not sub:
        return jsonify({"ok": False, "error": "记录不存在"}), 404

    task = get_homework_task(int(sub["task_id"]))
    ok = delete_homework_submission(sub_id)
    if not ok:
        return jsonify({"ok": False, "error": "记录不存在"}), 404

    file_deleted = False
    saved_path = str(sub.get("saved_path") or "").strip()
    if saved_path and task and task.get("folder_path"):
        # 若该任务中已无其他记录引用同一路径，则同步删除硬盘里的归档文件
        remaining = list_homework_submissions(int(sub["task_id"]))
        norm_target = os.path.normcase(os.path.realpath(saved_path))
        still_referenced = any(
            str(r.get("saved_path") or "").strip()
            and os.path.normcase(os.path.realpath(str(r.get("saved_path")))) == norm_target
            for r in remaining
        )
        if not still_referenced:
            file_deleted = delete_archived_homework_file(task["folder_path"], saved_path)

    return jsonify({"ok": True, "file_deleted": file_deleted}), 200


@api_bp.route("/homework/tasks/<int:task_id>/zip", methods=["GET"])
def api_homework_zip(task_id: int):
    """一键打包整班已归档作业为 ZIP 发给任课老师。"""
    task = get_homework_task(task_id)
    if not task:
        return jsonify({"ok": False, "error": "作业任务不存在"}), 404
    subs = list_homework_submissions(task_id)
    zip_bytes = bundle_task_zip_bytes(task, subs)
    return send_file(
        io.BytesIO(zip_bytes),
        mimetype="application/zip",
        as_attachment=True,
        download_name=f"25软件二班_{task['title']}_作业打包.zip",
    )


@api_bp.route("/quant/records", methods=["GET", "POST"])
def api_quant_records():
    """查询或新增文体部量化条活动及原图归档（文件夹严格按 <M>月<D>日<活动名>）。"""
    settings = get_all_settings()
    root_dir = settings.get("quant_root_dir") or DEFAULT_QUANT_ROOT

    if request.method == "GET":
        kw = request.args.get("keyword", "")
        tag = request.args.get("tag", "全部")
        return jsonify({"items": list_quant_records(keyword=kw, tag=tag), "root_dir": root_dir, "tags": list(QUANT_ACTIVITY_TAGS)})

    act_date = str(request.form.get("activity_date", "")).strip()
    act_name = str(request.form.get("activity_name", "")).strip()
    tag = str(request.form.get("tag", "其他活动")).strip() or "其他活动"
    note = str(request.form.get("note", "")).strip()
    if not act_date or not act_name:
        return jsonify({"ok": False, "error": "活动日期和活动名称为必填项"}), 400

    try:
        folder_name, folder_path = ensure_quant_folder(root_dir, act_date, act_name)
    except ValueError as exc:
        return jsonify({"ok": False, "error": str(exc)}), 400

    rec_id = create_quant_record(
        {
            "activity_date": act_date,
            "activity_name": act_name,
            "tag": tag,
            "folder_name": folder_name,
            "folder_path": folder_path,
            "note": note,
        }
    )

    saved_images = 0
    for f in request.files.getlist("images"):
        if not f or not f.filename:
            continue
        raw = f.read()
        try:
            fname, fpath = save_quant_image_bytes(folder_path, f.filename, raw)
            add_quant_image(rec_id, fname, fpath)
            saved_images += 1
        except ValueError:
            continue

    return jsonify({"ok": True, "id": rec_id, "folder_name": folder_name, "folder_path": folder_path, "saved_images": saved_images}), 201


@api_bp.route("/quant/records/<int:record_id>/images", methods=["POST"])
def api_quant_append_images(record_id: int):
    """给已有的量化条活动补传原图。"""
    rec = get_quant_record(record_id)
    if not rec:
        return jsonify({"ok": False, "error": "量化活动记录不存在"}), 404
    added = 0
    for f in request.files.getlist("images"):
        if not f or not f.filename:
            continue
        raw = f.read()
        try:
            fname, fpath = save_quant_image_bytes(rec["folder_path"], f.filename, raw)
            add_quant_image(record_id, fname, fpath)
            added += 1
        except ValueError:
            continue
    return jsonify({"ok": True, "added": added})


@api_bp.route("/quant/image/<int:image_id>", methods=["GET", "DELETE"])
def api_quant_serve_image(image_id: int):
    """安全提供照片墙原图预览，或删除单张图片索引（保留硬盘原图）。"""
    if request.method == "DELETE":
        ok = delete_quant_image(image_id)
        return (jsonify({"ok": True}), 200) if ok else (jsonify({"ok": False, "error": "图片记录不存在"}), 404)
    im = get_quant_image(image_id)
    if not im or not os.path.isfile(im["file_path"]):
        return jsonify({"ok": False, "error": "图片文件不存在"}), 404
    return send_file(im["file_path"])


@api_bp.route("/quant/records/<int:record_id>", methods=["DELETE"])
def api_quant_delete_record(record_id: int):
    """删除量化条活动索引（保留磁盘原图文件夹）。"""
    ok = delete_quant_record(record_id)
    return (jsonify({"ok": True}), 200) if ok else (jsonify({"ok": False, "error": "记录不存在"}), 404)


@api_bp.route("/open-folder", methods=["POST"])
def api_open_local_folder():
    """在本地 Windows 资源管理器中打开指定归档目录。"""
    payload = request.get_json(silent=True) or {}
    ok, msg = open_local_folder(str(payload.get("folder_path", "")).strip())
    return (jsonify({"ok": True, "message": msg}), 200) if ok else (jsonify({"ok": False, "error": msg}), 400)


@api_bp.route("/diaries", methods=["GET", "POST"])
def api_mood_diaries():
    """秘密基地心情树洞日记查询与投递（自动附带噜噜暖心回信）。"""
    if request.method == "GET":
        return jsonify({"items": list_mood_diaries()})

    payload = request.get_json(silent=True) or {}
    content = str(payload.get("content", "")).strip()
    if not content:
        return jsonify({"ok": False, "error": "先写点心里话再放进树洞吧~"}), 400
    mood = str(payload.get("mood", "平静治愈")).strip() or "平静治愈"
    title = str(payload.get("title", "")).strip()
    diary_date = str(payload.get("diary_date") or date.today().isoformat()).strip()

    reply_text, sticker = generate_diary_lulu_reply(mood, title, content)
    new_id = add_mood_diary(
        {
            "diary_date": diary_date,
            "mood": mood,
            "title": title,
            "content": content,
            "lulu_reply": reply_text,
            "sticker": sticker,
        }
    )
    profile = bump_intimacy(delta=3)
    return jsonify({"ok": True, "id": new_id, "lulu_reply": reply_text, "sticker": sticker, "profile": profile}), 201


@api_bp.route("/diaries/<int:diary_id>", methods=["DELETE"])
def api_delete_diary(diary_id: int):
    """删除单条心情树洞日记。"""
    ok = delete_mood_diary(diary_id)
    return (jsonify({"ok": True}), 200) if ok else (jsonify({"ok": False, "error": "日记不存在"}), 404)


@api_bp.route("/report/semester", methods=["GET"])
def api_semester_report():
    """实时聚合学期成长与工作战报数据及五维成长活力图。"""
    return jsonify({"ok": True, "report": build_semester_report()})


@api_bp.route("/backup/export", methods=["GET"])
def api_backup_export():
    """一键导出完整本地数据备份快照 (.zip)。"""
    zip_bytes = export_full_backup_zip()
    stamp = datetime.now().strftime("%Y%m%d_%H%M")
    return send_file(
        io.BytesIO(zip_bytes),
        mimetype="application/zip",
        as_attachment=True,
        download_name=f"水豚小窝_数据备份_{stamp}.zip",
    )


@api_bp.route("/backup/restore", methods=["POST"])
def api_backup_restore():
    """校验并安全恢复本地备份快照（自动保留恢复前保护副本）。"""
    f = request.files.get("file")
    if not f or not f.filename:
        return jsonify({"ok": False, "error": "请选择 .zip 格式的备份文件"}), 400
    try:
        counts = restore_full_backup_zip(f.read())
        return jsonify({"ok": True, "counts": counts})
    except ValueError as exc:
        return jsonify({"ok": False, "error": str(exc)}), 400
    except Exception as exc:
        logger.exception("恢复备份失败: %s", exc)
        return jsonify({"ok": False, "error": f"恢复失败：{exc}"}), 500


def create_app() -> Flask:
    """Flask 应用工厂：初始化数据库、预置数据并注册前端模板与 API 蓝图。"""
    ensure_directories()
    init_db()
    ensure_seed_data()

    app = Flask(
        __name__,
        template_folder=os.path.join(RESOURCE_DIR, "templates"),
        static_folder=os.path.join(RESOURCE_DIR, "static"),
    )
    app.config["JSON_AS_ASCII"] = False
    app.config["TEMPLATES_AUTO_RELOAD"] = True
    app.config["SEND_FILE_MAX_AGE_DEFAULT"] = 0
    app.config["MAX_CONTENT_LENGTH"] = 120 * 1024 * 1024  # 单次上传上限 120MB（支持批量作业与原图归档）

    app.register_blueprint(api_bp)

    @app.route("/")
    def index():
        """渲染“水豚小窝”高颜值主界面。"""
        return render_template("index.html", app_name=APP_NAME, app_version=APP_VERSION)

    @app.errorhandler(404)
    def handle_404(_err):
        if request.path.startswith("/api/"):
            return jsonify({"ok": False, "error": "接口不存在"}), 404
        return render_template("index.html", app_name=APP_NAME, app_version=APP_VERSION), 200

    @app.errorhandler(500)
    def handle_500(err):
        logger.exception("服务器内部异常: %s", err)
        if request.path.startswith("/api/"):
            return jsonify({"ok": False, "error": "程序处理出现小状况，请检查输入数据后重试"}), 500
        return "水豚小窝遇到了一点小状况，请刷新页面重试 🦫", 500

    return app


def find_available_port(preferred_port: int = DEFAULT_PORT, host: str = DEFAULT_HOST) -> int:
    """端口冲突自动避让：先探测端口是否已有监听，再独占绑定校验（避免 Windows SO_REUSEADDR 假空闲）。"""
    for candidate in range(preferred_port, preferred_port + 30):
        with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as probe:
            probe.settimeout(0.15)
            if probe.connect_ex((host, candidate)) == 0:
                continue
        with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as sock:
            try:
                sock.bind((host, candidate))
                return candidate
            except OSError:
                continue
    return preferred_port


def find_running_instance_url(
    preferred_port: int = DEFAULT_PORT,
    host: str = DEFAULT_HOST,
    scan_span: int = 5,
) -> str:
    """单实例防多开探测：检查本机是否已有《水豚小窝》实例正在运行，若有则返回其 URL。"""
    for candidate in range(preferred_port, preferred_port + scan_span):
        health_url = f"http://{host}:{candidate}/api/health"
        try:
            with urllib.request.urlopen(health_url, timeout=0.35) as resp:
                if resp.status == 200:
                    payload = json.loads(resp.read().decode("utf-8", errors="ignore"))
                    if payload.get("app") == "capybara-nest":
                        return f"http://{host}:{candidate}"
        except Exception:
            continue
    return ""


def _open_browser_later(url: str) -> None:
    """延迟 1.2 秒后自动唤起系统默认浏览器，方便打包成 exe 后双击即用。"""
    time.sleep(1.2)
    try:
        webbrowser.open(url)
    except Exception:
        pass


if __name__ == "__main__":
    preferred = int(os.environ.get("CAPYBARA_PORT", DEFAULT_PORT))

    # 单实例防多开保护：双击桌面图标时若已有水豚小窝在运行，直接打开网页并退出，不再多开黑框进程
    if os.environ.get("CAPYBARA_ALLOW_MULTI") != "1":
        existing_url = find_running_instance_url(preferred, DEFAULT_HOST)
        if existing_url:
            logger.info("⚡ 检测到《水豚小窝》已在 %s 运行，直接为你唤起浏览器（防重复多开）！", existing_url)
            if os.environ.get("CAPYBARA_NO_BROWSER") != "1":
                try:
                    webbrowser.open(existing_url)
                except Exception:
                    pass
            sys.exit(0)

    flask_app = create_app()
    port = find_available_port(preferred, DEFAULT_HOST)
    url = f"http://{DEFAULT_HOST}:{port}"
    logger.info("==========================================")
    logger.info("🦫 %s v%s 启动成功！", APP_NAME, APP_VERSION)
    if port != preferred:
        logger.info("⚡ 默认端口 %s 已被占用，已自动切换至可用端口：%s", preferred, port)
    logger.info("🍊 本地访问地址：%s", url)
    logger.info("==========================================")

    # 非调试重载模式下自动弹出浏览器
    if os.environ.get("CAPYBARA_NO_BROWSER") != "1":
        threading.Thread(target=_open_browser_later, args=(url,), daemon=True).start()

    flask_app.run(host=DEFAULT_HOST, port=port, debug=False, use_reloader=False)
