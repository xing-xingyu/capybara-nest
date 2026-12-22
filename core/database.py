# -*- coding: utf-8 -*-
"""
SQLite 本地数据库模块（core/database.py）
功能说明：
1. 封装 SQLite 连接与初始化建表逻辑（消费记录、学习打卡、跑步打卡、本学期课表、班级点名册、系统设置）。
2. 提供完整、安全（参数化 SQL 防注入）的增删改查接口。
3. 班级点名册查询严格按照“学号从小到大（ASC）”排序，且不包含宿舍号字段。
"""

import sqlite3
from contextlib import closing
from datetime import datetime
from typing import Any, Dict, List, Optional, Tuple

from core.config import (
    DB_PATH,
    DEFAULT_HOMEWORK_ROOT,
    DEFAULT_QUANT_ROOT,
    SEMESTER_NAME,
    ensure_directories,
)
from core.schedule_utils import resolve_real_current_semester as _resolve_real_current_semester


def get_connection(db_path: str = DB_PATH) -> sqlite3.Connection:
    """获取 SQLite 数据库连接，并启用字典式行访问（sqlite3.Row）。"""
    ensure_directories()
    conn = sqlite3.connect(db_path)
    conn.row_factory = sqlite3.Row
    return conn


def init_db(db_path: str = DB_PATH) -> None:
    """初始化所有业务数据表与默认配置项。"""
    with closing(get_connection(db_path)) as conn:
        cur = conn.cursor()

        # 1. 日常消费账单表
        cur.execute(
            """
            CREATE TABLE IF NOT EXISTS expenses (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                tx_date TEXT NOT NULL,           -- 交易日期 YYYY-MM-DD
                tx_time TEXT DEFAULT '00:00',    -- 交易时间 HH:MM
                merchant TEXT NOT NULL,          -- 商户/交易名称
                amount REAL NOT NULL,            -- 金额（正数表示金额大小）
                tx_type TEXT DEFAULT '支出',     -- 类型：支出 / 收入
                category TEXT DEFAULT '其他消费', -- 消费分类
                platform TEXT DEFAULT '手动录入', -- 来源：微信 / 支付宝 / 手动录入
                note TEXT DEFAULT '',            -- 备注
                created_at TEXT NOT NULL
            )
            """
        )

        # 2. 每日学习打卡表
        cur.execute(
            """
            CREATE TABLE IF NOT EXISTS study_checkins (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                checkin_date TEXT NOT NULL,      -- 打卡日期 YYYY-MM-DD
                subject TEXT NOT NULL,           -- 科目/学习主题
                duration_min INTEGER NOT NULL,   -- 专注时长（分钟）
                content TEXT DEFAULT '',         -- 学习内容/笔记摘要
                mood TEXT DEFAULT '元气满满',     -- 状态标签
                created_at TEXT NOT NULL
            )
            """
        )

        # 3. 每日跑步打卡表
        cur.execute(
            """
            CREATE TABLE IF NOT EXISTS run_checkins (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                run_date TEXT NOT NULL,          -- 跑步日期 YYYY-MM-DD
                distance_km REAL NOT NULL,       -- 跑步距离（公里）
                duration_min REAL NOT NULL,      -- 跑步时长（分钟）
                pace_text TEXT NOT NULL,         -- 自动计算的配速文本，如 5'20"/km
                location TEXT DEFAULT '校园操场', -- 地点
                note TEXT DEFAULT '',            -- 备注
                created_at TEXT NOT NULL
            )
            """
        )

        # 4. 多学期管理表（支持大学四年无限添加与切换学期）
        cur.execute(
            """
            CREATE TABLE IF NOT EXISTS semesters (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT NOT NULL UNIQUE,       -- 如 2026-2027学年第一学期
                start_date TEXT NOT NULL,        -- 第1周周一日期 YYYY-MM-DD
                total_weeks INTEGER DEFAULT 18,  -- 学期总周数
                is_current INTEGER DEFAULT 0     -- 是否当前激活学期（1/0）
            )
            """
        )

        # 5. 课程表（关联 semester_id，支持多学期独立课表）
        cur.execute(
            """
            CREATE TABLE IF NOT EXISTS courses (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                semester_id INTEGER DEFAULT 1,   -- 所属学期 ID
                course_name TEXT NOT NULL,       -- 课程名称
                weekday INTEGER NOT NULL,        -- 星期几：1(周一) ~ 7(周日)
                start_period INTEGER NOT NULL,   -- 开始节次（1~11）
                end_period INTEGER NOT NULL,     -- 结束节次（1~11）
                location TEXT DEFAULT '',        -- 上课地点
                weeks_spec TEXT NOT NULL,        -- 周次表达，如 "1-18"、"1-17单"、"2-18双"、"10-13,16-18"
                teacher TEXT DEFAULT '',         -- 任课教师（选填）
                color TEXT DEFAULT '#F08A38',    -- 卡片颜色
                note TEXT DEFAULT ''             -- 备注（如实验课/线上课）
            )
            """
        )
        # 兼容旧版数据库平滑迁移：若旧 courses 表缺少 semester_id 列则自动补齐
        existing_course_cols = {
            row["name"] for row in cur.execute("PRAGMA table_info(courses)").fetchall()
        }
        if "semester_id" not in existing_course_cols:
            cur.execute("ALTER TABLE courses ADD COLUMN semester_id INTEGER DEFAULT 1")

        # 确保默认第一学期存在
        cur.execute(
            """
            INSERT OR IGNORE INTO semesters (id, name, start_date, total_weeks, is_current)
            VALUES (1, ?, '2026-09-07', 18, 1)
            """,
            (SEMESTER_NAME,),
        )

        # 5. 学习委员班级点名册表（严格不含宿舍号，按学号升序查询）
        cur.execute(
            """
            CREATE TABLE IF NOT EXISTS students (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                seq_no INTEGER DEFAULT 0,        -- 原表格序号
                name TEXT NOT NULL,              -- 姓名
                student_id TEXT NOT NULL UNIQUE, -- 学号（唯一主键，排序依据）
                gender TEXT DEFAULT '未知',       -- 性别（男/女）
                phone TEXT DEFAULT '',           -- 联系方式
                class_name TEXT DEFAULT '软件工程示例班'
            )
            """
        )

        # 6. 系统设置表（键值对存储月度预算、学期跑步目标、界面主题、学期起始日等）
        cur.execute(
            """
            CREATE TABLE IF NOT EXISTS settings (
                key TEXT PRIMARY KEY,
                value TEXT NOT NULL
            )
            """
        )

        # 7. 噜噜秘密基地聊天记录表
        cur.execute(
            """
            CREATE TABLE IF NOT EXISTS chat_messages (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                sender TEXT NOT NULL,            -- user / lulu
                content TEXT NOT NULL,           -- 消息文本
                sticker TEXT DEFAULT '',         -- 可选 3D 噜噜表情图片路径
                tag TEXT DEFAULT '',             -- 标签（如 课表速查 / 运势签 / 夸夸盲盒）
                created_at TEXT NOT NULL
            )
            """
        )

        # 8. 学委作业收缴任务与归档记录表
        cur.execute(
            """
            CREATE TABLE IF NOT EXISTS homework_tasks (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                title TEXT NOT NULL,             -- 作业名称，如 Python大作业
                course_name TEXT DEFAULT '',     -- 所属课程
                deadline TEXT DEFAULT '',        -- 截止日期 YYYY-MM-DD
                folder_path TEXT NOT NULL,       -- 本地归档目录绝对路径
                rename_rule TEXT DEFAULT 'id_name', -- none / id_name / id_space_name
                created_at TEXT NOT NULL
            )
            """
        )
        cur.execute(
            """
            CREATE TABLE IF NOT EXISTS homework_submissions (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                task_id INTEGER NOT NULL,        -- 关联作业任务 ID
                student_id TEXT DEFAULT '',      -- 匹配到的学号（未匹配为空）
                student_name TEXT DEFAULT '',    -- 匹配到的姓名
                original_filename TEXT NOT NULL, -- 原始文件名
                saved_filename TEXT NOT NULL,    -- 归档后文件名
                saved_path TEXT NOT NULL,        -- 本地完整路径
                file_size INTEGER DEFAULT 0,
                matched INTEGER DEFAULT 0,       -- 是否成功匹配到班级点名册
                submitted_at TEXT NOT NULL
            )
            """
        )

        # 9. 文体部部长量化条活动与图片表
        cur.execute(
            """
            CREATE TABLE IF NOT EXISTS quant_records (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                activity_date TEXT NOT NULL,     -- 活动日期 YYYY-MM-DD
                activity_name TEXT NOT NULL,     -- 活动名称，如 搬运仓库
                tag TEXT DEFAULT '其他活动',      -- 活动分类标签
                folder_name TEXT NOT NULL,       -- 文件夹名，如 11月25日搬运仓库
                folder_path TEXT NOT NULL,       -- 本地绝对路径，如 D:\量化\11月25日搬运仓库
                note TEXT DEFAULT '',            -- 量化分值/参与说明
                created_at TEXT NOT NULL
            )
            """
        )
        cur.execute(
            """
            CREATE TABLE IF NOT EXISTS quant_images (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                record_id INTEGER NOT NULL,
                filename TEXT NOT NULL,
                file_path TEXT NOT NULL,
                uploaded_at TEXT NOT NULL
            )
            """
        )

        # 10. 秘密基地心情树洞日记表
        cur.execute(
            """
            CREATE TABLE IF NOT EXISTS mood_diaries (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                diary_date TEXT NOT NULL,
                mood TEXT DEFAULT '平静治愈',
                title TEXT DEFAULT '',
                content TEXT NOT NULL,
                lulu_reply TEXT DEFAULT '',
                sticker TEXT DEFAULT '',
                created_at TEXT NOT NULL
            )
            """
        )

        # 11. 合成大橘子对局记录表（幂等新增，不影响任何老表）
        cur.execute(
            """
            CREATE TABLE IF NOT EXISTS fruit_game_records (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                game_id TEXT UNIQUE,             -- 前端生成的幂等对局 ID（旧库可能为空）
                score INTEGER NOT NULL,
                max_tier INTEGER NOT NULL,
                merge_count INTEGER NOT NULL,
                max_combo INTEGER NOT NULL,
                duration_sec INTEGER NOT NULL,
                coins_awarded INTEGER NOT NULL,
                intimacy_awarded INTEGER NOT NULL,
                is_record INTEGER NOT NULL DEFAULT 0,
                created_at TEXT NOT NULL
            )
            """
        )
        # 兼容旧版/半成品数据库：老表缺少 game_id 列时自动补齐
        fruit_record_cols = {
            row["name"] for row in cur.execute("PRAGMA table_info(fruit_game_records)").fetchall()
        }
        if "game_id" not in fruit_record_cols:
            cur.execute("ALTER TABLE fruit_game_records ADD COLUMN game_id TEXT")
        cur.execute(
            "CREATE INDEX IF NOT EXISTS idx_fruit_records_created "
            "ON fruit_game_records(created_at)"
        )
        try:
            cur.execute(
                "CREATE UNIQUE INDEX IF NOT EXISTS idx_fruit_records_game_id "
                "ON fruit_game_records(game_id)"
            )
        except sqlite3.DatabaseError:
            # 老库若已有重复 game_id，退化为业务层查重，不阻断启动
            pass

        # 12. 合成大橘子全局档案表（单行，id 固定为 1）
        cur.execute(
            """
            CREATE TABLE IF NOT EXISTS fruit_game_profile (
                id INTEGER PRIMARY KEY CHECK (id = 1),
                best_score INTEGER NOT NULL DEFAULT 0,
                best_tier INTEGER NOT NULL DEFAULT 0,
                total_games INTEGER NOT NULL DEFAULT 0,
                total_merges INTEGER NOT NULL DEFAULT 0,
                coins INTEGER NOT NULL DEFAULT 0,
                unlocked_accessories TEXT NOT NULL DEFAULT '',
                equipped_accessory TEXT NOT NULL DEFAULT '',
                updated_at TEXT NOT NULL
            )
            """
        )
        cur.execute(
            "INSERT OR IGNORE INTO fruit_game_profile "
            "(id, best_score, best_tier, total_games, total_merges, coins, "
            "unlocked_accessories, equipped_accessory, updated_at) "
            "VALUES (1, 0, 0, 0, 0, 0, '', '', ?)",
            (datetime.now().isoformat(timespec="seconds"),),
        )

        default_settings = {
            "monthly_budget": "1500.0",
            "semester_run_goal_km": "100.0",
            "semester_start_date": "2026-09-07",
            "theme": "onsen",
            "owner_name": "小宇",
            "class_name": "软件工程示例班",
            "data_mode": "real",
            "lulu_intimacy": "12",
            "lulu_oranges": "3",
            "quant_root_dir": DEFAULT_QUANT_ROOT,
            "homework_root_dir": DEFAULT_HOMEWORK_ROOT,
            "ai_enabled": "0",
            "ai_base_url": "https://generativelanguage.googleapis.com/v1beta/openai",
            "ai_model": "gemini-2.5-flash",
            "ai_api_key": "",
        }
        for key, val in default_settings.items():
            cur.execute(
                "INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)",
                (key, val),
            )

        conn.commit()


# ==============================================================================
# 系统设置读写函数
# ==============================================================================

def get_all_settings(db_path: str = DB_PATH) -> Dict[str, str]:
    """读取全部系统配置为字典。"""
    conn = get_connection(db_path)
    rows = conn.execute("SELECT key, value FROM settings").fetchall()
    conn.close()
    return {row["key"]: row["value"] for row in rows}


def update_settings(updates: Dict[str, Any], db_path: str = DB_PATH) -> Dict[str, str]:
    """批量更新系统配置项。"""
    conn = get_connection(db_path)
    cur = conn.cursor()
    for key, value in updates.items():
        cur.execute(
            "INSERT INTO settings (key, value) VALUES (?, ?) "
            "ON CONFLICT(key) DO UPDATE SET value = excluded.value",
            (str(key), str(value)),
        )
    conn.commit()
    conn.close()
    return get_all_settings(db_path)


# ==============================================================================
# 消费账单 CRUD 函数
# ==============================================================================

def list_expenses(
    month: Optional[str] = None,
    category: Optional[str] = None,
    tx_type: Optional[str] = None,
    keyword: Optional[str] = None,
    db_path: str = DB_PATH,
) -> List[Dict[str, Any]]:
    """按条件查询消费账单，按日期和时间倒序排列。"""
    sql = "SELECT * FROM expenses WHERE 1=1"
    params: List[Any] = []

    if month:
        sql += " AND tx_date LIKE ?"
        params.append(f"{month}%")
    if category and category != "全部":
        sql += " AND category = ?"
        params.append(category)
    if tx_type and tx_type != "全部":
        sql += " AND tx_type = ?"
        params.append(tx_type)
    if keyword:
        sql += " AND (merchant LIKE ? OR note LIKE ? OR category LIKE ?)"
        like_kw = f"%{keyword.strip()}%"
        params.extend([like_kw, like_kw, like_kw])

    sql += " ORDER BY tx_date DESC, tx_time DESC, id DESC"
    conn = get_connection(db_path)
    rows = conn.execute(sql, params).fetchall()
    conn.close()
    return [dict(r) for r in rows]


def expense_exists(
    tx_date: str,
    tx_time: str,
    merchant: str,
    amount: float,
    tx_type: str,
    db_path: str = DB_PATH,
) -> bool:
    """检查相同账单是否已存在（用于截图导入智能去重）。"""
    conn = get_connection(db_path)
    row = conn.execute(
        """
        SELECT id FROM expenses
        WHERE tx_date = ? AND tx_time = ? AND merchant = ?
          AND ABS(amount - ?) < 0.001 AND tx_type = ?
        LIMIT 1
        """,
        (tx_date, tx_time, merchant, float(amount), tx_type),
    ).fetchone()
    conn.close()
    return row is not None


def add_expense(item: Dict[str, Any], db_path: str = DB_PATH) -> int:
    """新增单条消费记录并返回新记录 ID。"""
    now_str = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    conn = get_connection(db_path)
    cur = conn.cursor()
    cur.execute(
        """
        INSERT INTO expenses (tx_date, tx_time, merchant, amount, tx_type, category, platform, note, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        """,
        (
            item["tx_date"],
            item.get("tx_time", "00:00"),
            item["merchant"].strip(),
            round(abs(float(item["amount"])), 2),
            item.get("tx_type", "支出"),
            item.get("category", "其他消费"),
            item.get("platform", "手动录入"),
            item.get("note", "").strip(),
            now_str,
        ),
    )
    new_id = cur.lastrowid
    conn.commit()
    conn.close()
    return int(new_id)


def batch_add_expenses(
    items: List[Dict[str, Any]],
    deduplicate: bool = True,
    db_path: str = DB_PATH,
) -> Tuple[int, int]:
    """
    批量导入消费记录（支持自动去重）。
    返回：(成功导入条数, 自动跳过重复条数)
    """
    added = 0
    skipped = 0
    for item in items:
        tx_date = item.get("tx_date", "")
        tx_time = item.get("tx_time", "00:00")
        merchant = str(item.get("merchant", "")).strip()
        amount = round(abs(float(item.get("amount", 0))), 2)
        tx_type = item.get("tx_type", "支出")
        if not tx_date or not merchant or amount <= 0:
            skipped += 1
            continue
        if deduplicate and expense_exists(tx_date, tx_time, merchant, amount, tx_type, db_path):
            skipped += 1
            continue
        add_expense(item, db_path)
        added += 1
    return added, skipped


def update_expense(expense_id: int, item: Dict[str, Any], db_path: str = DB_PATH) -> bool:
    """更新已有消费记录。"""
    conn = get_connection(db_path)
    cur = conn.cursor()
    cur.execute(
        """
        UPDATE expenses
        SET tx_date = ?, tx_time = ?, merchant = ?, amount = ?,
            tx_type = ?, category = ?, platform = ?, note = ?
        WHERE id = ?
        """,
        (
            item["tx_date"],
            item.get("tx_time", "00:00"),
            item["merchant"].strip(),
            round(abs(float(item["amount"])), 2),
            item.get("tx_type", "支出"),
            item.get("category", "其他消费"),
            item.get("platform", "手动录入"),
            item.get("note", "").strip(),
            expense_id,
        ),
    )
    changed = cur.rowcount > 0
    conn.commit()
    conn.close()
    return changed


def delete_expense(expense_id: int, db_path: str = DB_PATH) -> bool:
    """删除单条消费记录。"""
    conn = get_connection(db_path)
    cur = conn.cursor()
    cur.execute("DELETE FROM expenses WHERE id = ?", (expense_id,))
    changed = cur.rowcount > 0
    conn.commit()
    conn.close()
    return changed


# ==============================================================================
# 学习打卡 CRUD 函数
# ==============================================================================

def list_study_checkins(db_path: str = DB_PATH) -> List[Dict[str, Any]]:
    """查询全部学习打卡记录（最新在前）。"""
    conn = get_connection(db_path)
    rows = conn.execute(
        "SELECT * FROM study_checkins ORDER BY checkin_date DESC, id DESC"
    ).fetchall()
    conn.close()
    return [dict(r) for r in rows]


def add_study_checkin(item: Dict[str, Any], db_path: str = DB_PATH) -> int:
    """新增一条学习打卡记录。"""
    now_str = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    conn = get_connection(db_path)
    cur = conn.cursor()
    cur.execute(
        """
        INSERT INTO study_checkins (checkin_date, subject, duration_min, content, mood, created_at)
        VALUES (?, ?, ?, ?, ?, ?)
        """,
        (
            item["checkin_date"],
            item["subject"].strip(),
            int(item["duration_min"]),
            item.get("content", "").strip(),
            item.get("mood", "元气满满"),
            now_str,
        ),
    )
    new_id = cur.lastrowid
    conn.commit()
    conn.close()
    return int(new_id)


def delete_study_checkin(checkin_id: int, db_path: str = DB_PATH) -> bool:
    """删除学习打卡记录。"""
    conn = get_connection(db_path)
    cur = conn.cursor()
    cur.execute("DELETE FROM study_checkins WHERE id = ?", (checkin_id,))
    changed = cur.rowcount > 0
    conn.commit()
    conn.close()
    return changed


# ==============================================================================
# 跑步打卡 CRUD 函数
# ==============================================================================

def list_run_checkins(db_path: str = DB_PATH) -> List[Dict[str, Any]]:
    """查询全部跑步打卡记录（最新在前）。"""
    conn = get_connection(db_path)
    rows = conn.execute(
        "SELECT * FROM run_checkins ORDER BY run_date DESC, id DESC"
    ).fetchall()
    conn.close()
    return [dict(r) for r in rows]


def add_run_checkin(item: Dict[str, Any], db_path: str = DB_PATH) -> int:
    """新增一条跑步打卡记录。"""
    now_str = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    conn = get_connection(db_path)
    cur = conn.cursor()
    cur.execute(
        """
        INSERT INTO run_checkins (run_date, distance_km, duration_min, pace_text, location, note, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?)
        """,
        (
            item["run_date"],
            round(float(item["distance_km"]), 2),
            round(float(item["duration_min"]), 1),
            item["pace_text"],
            item.get("location", "校园田径场").strip(),
            item.get("note", "").strip(),
            now_str,
        ),
    )
    new_id = cur.lastrowid
    conn.commit()
    conn.close()
    return int(new_id)


def delete_run_checkin(run_id: int, db_path: str = DB_PATH) -> bool:
    """删除跑步打卡记录。"""
    conn = get_connection(db_path)
    cur = conn.cursor()
    cur.execute("DELETE FROM run_checkins WHERE id = ?", (run_id,))
    changed = cur.rowcount > 0
    conn.commit()
    conn.close()
    return changed


# ==============================================================================
# 多学期与课表 CRUD 函数
# ==============================================================================

def list_semesters(db_path: str = DB_PATH) -> List[Dict[str, Any]]:
    """查询全部学期列表（按开学时间倒序，便于查看最新学期）。"""
    conn = get_connection(db_path)
    rows = conn.execute("SELECT * FROM semesters ORDER BY start_date DESC, id DESC").fetchall()
    conn.close()
    return [dict(r) for r in rows]


def get_semester(semester_id: Optional[int] = None, db_path: str = DB_PATH) -> Dict[str, Any]:
    """获取指定学期或当前默认激活学期。"""
    conn = get_connection(db_path)
    if semester_id:
        row = conn.execute("SELECT * FROM semesters WHERE id = ?", (int(semester_id),)).fetchone()
    else:
        row = conn.execute("SELECT * FROM semesters WHERE is_current = 1 ORDER BY id DESC LIMIT 1").fetchone()
    if not row:
        row = conn.execute("SELECT * FROM semesters ORDER BY id ASC LIMIT 1").fetchone()
    conn.close()
    return dict(row) if row else {"id": 1, "name": SEMESTER_NAME, "start_date": "2026-09-07", "total_weeks": 18, "is_current": 1}


def create_semester(
    name: str,
    start_date: str,
    total_weeks: int = 18,
    set_current: bool = True,
    db_path: str = DB_PATH,
) -> int:
    """新建一个学期（如 2026-2027学年第二学期）。"""
    conn = get_connection(db_path)
    cur = conn.cursor()
    if set_current:
        cur.execute("UPDATE semesters SET is_current = 0")
    cur.execute(
        "INSERT INTO semesters (name, start_date, total_weeks, is_current) VALUES (?, ?, ?, ?)",
        (name.strip(), start_date.strip(), max(1, min(25, int(total_weeks))), 1 if set_current else 0),
    )
    new_id = int(cur.lastrowid)
    conn.commit()
    conn.close()
    return new_id


def set_current_semester(semester_id: int, db_path: str = DB_PATH) -> bool:
    """切换当前默认激活学期。"""
    conn = get_connection(db_path)
    cur = conn.cursor()
    row = cur.execute("SELECT id FROM semesters WHERE id = ?", (int(semester_id),)).fetchone()
    if not row:
        conn.close()
        return False
    cur.execute("UPDATE semesters SET is_current = 0")
    cur.execute("UPDATE semesters SET is_current = 1 WHERE id = ?", (int(semester_id),))
    conn.commit()
    conn.close()
    return True


def delete_semester(semester_id: int, db_path: str = DB_PATH) -> bool:
    """删除指定学期及其下的课程（至少保留 1 个学期）。"""
    conn = get_connection(db_path)
    cur = conn.cursor()
    total = cur.execute("SELECT COUNT(*) AS c FROM semesters").fetchone()["c"]
    if total <= 1:
        conn.close()
        return False
    cur.execute("DELETE FROM courses WHERE semester_id = ?", (int(semester_id),))
    cur.execute("DELETE FROM semesters WHERE id = ?", (int(semester_id),))
    changed = cur.rowcount > 0
    # 确保仍有激活学期
    has_cur = cur.execute("SELECT id FROM semesters WHERE is_current = 1 LIMIT 1").fetchone()
    if not has_cur:
        first = cur.execute("SELECT id FROM semesters ORDER BY id ASC LIMIT 1").fetchone()
        if first:
            cur.execute("UPDATE semesters SET is_current = 1 WHERE id = ?", (first["id"],))
    conn.commit()
    conn.close()
    return changed


def resolve_real_current_semester(
    today: Optional[Any] = None,
    db_path: str = DB_PATH,
) -> Dict[str, Any]:
    """
    统一的真实日期学期解析入口（数据库版）：
    读取全部学期，严格按真实自然日区间 [start_date, start_date + total_weeks*7) 匹配，
    不读取会被「浏览历史学期」污染的 is_current 标记。
    命中返回 semester/real_week/in_vacation=False；假期返回 semester=None、in_vacation=True
    与距离今天最近的 nearest_semester（供课表停靠浏览）。
    """
    return _resolve_real_current_semester(today=today, semesters=list_semesters(db_path), db_path=db_path)


def list_courses(semester_id: Optional[int] = None, db_path: str = DB_PATH) -> List[Dict[str, Any]]:
    """查询指定学期的全部课程安排（未指定时默认查当前激活学期）。"""
    sem = get_semester(semester_id, db_path)
    conn = get_connection(db_path)
    rows = conn.execute(
        "SELECT * FROM courses WHERE semester_id = ? ORDER BY weekday ASC, start_period ASC, id ASC",
        (sem["id"],),
    ).fetchall()
    conn.close()
    return [dict(r) for r in rows]


def add_course(item: Dict[str, Any], db_path: str = DB_PATH) -> int:
    """新增一条课程安排。"""
    sem_id = int(item.get("semester_id") or get_semester(None, db_path)["id"])
    conn = get_connection(db_path)
    cur = conn.cursor()
    cur.execute(
        """
        INSERT INTO courses (semester_id, course_name, weekday, start_period, end_period, location, weeks_spec, teacher, color, note)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """,
        (
            sem_id,
            item["course_name"].strip(),
            int(item["weekday"]),
            int(item["start_period"]),
            int(item["end_period"]),
            item.get("location", "").strip(),
            item.get("weeks_spec", "1-18").strip(),
            item.get("teacher", "").strip(),
            item.get("color", "#F08A38"),
            item.get("note", "").strip(),
        ),
    )
    new_id = cur.lastrowid
    conn.commit()
    conn.close()
    return int(new_id)


def update_course(course_id: int, item: Dict[str, Any], db_path: str = DB_PATH) -> bool:
    """修改课程安排。"""
    conn = get_connection(db_path)
    cur = conn.cursor()
    cur.execute(
        """
        UPDATE courses
        SET course_name = ?, weekday = ?, start_period = ?, end_period = ?,
            location = ?, weeks_spec = ?, teacher = ?, color = ?, note = ?
        WHERE id = ?
        """,
        (
            item["course_name"].strip(),
            int(item["weekday"]),
            int(item["start_period"]),
            int(item["end_period"]),
            item.get("location", "").strip(),
            item.get("weeks_spec", "1-18").strip(),
            item.get("teacher", "").strip(),
            item.get("color", "#F08A38"),
            item.get("note", "").strip(),
            course_id,
        ),
    )
    changed = cur.rowcount > 0
    conn.commit()
    conn.close()
    return changed


def delete_course(course_id: int, db_path: str = DB_PATH) -> bool:
    """删除课程安排。"""
    conn = get_connection(db_path)
    cur = conn.cursor()
    cur.execute("DELETE FROM courses WHERE id = ?", (course_id,))
    changed = cur.rowcount > 0
    conn.commit()
    conn.close()
    return changed


def delete_courses_by_ids(course_ids: List[int], db_path: str = DB_PATH) -> int:
    """按课程 ID 列表批量删除（用于“一键撤销上次批量导入”）。"""
    clean_ids = [int(i) for i in course_ids if str(i).isdigit()]
    if not clean_ids:
        return 0
    conn = get_connection(db_path)
    cur = conn.cursor()
    placeholders = ",".join("?" for _ in clean_ids)
    cur.execute(f"DELETE FROM courses WHERE id IN ({placeholders})", clean_ids)
    deleted = cur.rowcount
    conn.commit()
    conn.close()
    return int(deleted)


def clear_semester_courses(semester_id: int, db_path: str = DB_PATH) -> int:
    """清空指定学期的全部课程（不影响其他学期）。"""
    conn = get_connection(db_path)
    cur = conn.cursor()
    cur.execute("DELETE FROM courses WHERE semester_id = ?", (int(semester_id),))
    deleted = cur.rowcount
    conn.commit()
    conn.close()
    return int(deleted)


# ==============================================================================
# 学习委员班级点名册 CRUD 函数（严格按学号从小到大排序，不含宿舍号）
# ==============================================================================

def list_students(
    keyword: Optional[str] = None,
    gender: Optional[str] = None,
    db_path: str = DB_PATH,
) -> List[Dict[str, Any]]:
    """
    查询班级点名册：
    - 支持按姓名、学号、联系方式模糊检索（不包含宿舍号）
    - 支持按性别筛选
    - 始终严格按照学号从小到大（CAST(student_id AS INTEGER) ASC, student_id ASC）排序
    """
    sql = "SELECT id, seq_no, name, student_id, gender, phone, class_name FROM students WHERE 1=1"
    params: List[Any] = []

    if keyword:
        sql += " AND (name LIKE ? OR student_id LIKE ? OR phone LIKE ?)"
        like_kw = f"%{keyword.strip()}%"
        params.extend([like_kw, like_kw, like_kw])
    if gender and gender != "全部":
        sql += " AND gender = ?"
        params.append(gender)

    # 核心需求：点名册查阅时严格按学号从小到大排列
    sql += " ORDER BY CAST(student_id AS INTEGER) ASC, student_id ASC"
    conn = get_connection(db_path)
    rows = conn.execute(sql, params).fetchall()
    conn.close()
    return [dict(r) for r in rows]


def replace_all_students(
    students: List[Dict[str, Any]],
    db_path: str = DB_PATH,
) -> int:
    """批量覆盖导入班级点名册，返回成功写入人数。"""
    conn = get_connection(db_path)
    cur = conn.cursor()
    cur.execute("DELETE FROM students")
    count = 0
    for idx, stu in enumerate(students, start=1):
        sid = str(stu.get("student_id", "")).strip()
        name = str(stu.get("name", "")).strip()
        if not sid or not name:
            continue
        cur.execute(
            """
            INSERT OR REPLACE INTO students (seq_no, name, student_id, gender, phone, class_name)
            VALUES (?, ?, ?, ?, ?, ?)
            """,
            (
                int(stu.get("seq_no") or idx),
                name,
                sid,
                str(stu.get("gender", "未知")).strip(),
                str(stu.get("phone", "")).strip(),
                str(stu.get("class_name", "软件工程示例班")).strip(),
            ),
        )
        count += 1
    conn.commit()
    conn.close()
    return count


def upsert_student(stu: Dict[str, Any], db_path: str = DB_PATH) -> int:
    """新增或按学号更新单个同学信息（不含宿舍号）。"""
    conn = get_connection(db_path)
    cur = conn.cursor()
    cur.execute(
        """
        INSERT INTO students (seq_no, name, student_id, gender, phone, class_name)
        VALUES (?, ?, ?, ?, ?, ?)
        ON CONFLICT(student_id) DO UPDATE SET
            name = excluded.name,
            gender = excluded.gender,
            phone = excluded.phone,
            class_name = excluded.class_name
        """,
        (
            int(stu.get("seq_no") or 0),
            stu["name"].strip(),
            str(stu["student_id"]).strip(),
            stu.get("gender", "未知").strip(),
            str(stu.get("phone", "")).strip(),
            stu.get("class_name", "软件工程示例班").strip(),
        ),
    )
    row_id = cur.lastrowid
    conn.commit()
    conn.close()
    return int(row_id)


def delete_student(student_row_id: int, db_path: str = DB_PATH) -> bool:
    """删除单个同学记录。"""
    conn = get_connection(db_path)
    cur = conn.cursor()
    cur.execute("DELETE FROM students WHERE id = ?", (student_row_id,))
    changed = cur.rowcount > 0
    conn.commit()
    conn.close()
    return changed


# ==============================================================================
# 噜噜秘密基地聊天记录 CRUD 函数
# ==============================================================================

def list_chat_messages(limit: int = 80, db_path: str = DB_PATH) -> List[Dict[str, Any]]:
    """按时间正序返回最近的秘密基地聊天记录。"""
    conn = get_connection(db_path)
    rows = conn.execute(
        "SELECT * FROM (SELECT * FROM chat_messages ORDER BY id DESC LIMIT ?) ORDER BY id ASC",
        (limit,),
    ).fetchall()
    conn.close()
    return [dict(r) for r in rows]


def add_chat_message(
    sender: str,
    content: str,
    sticker: str = "",
    tag: str = "",
    db_path: str = DB_PATH,
) -> int:
    """保存一条秘密基地聊天消息。"""
    now_str = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    conn = get_connection(db_path)
    cur = conn.cursor()
    cur.execute(
        """
        INSERT INTO chat_messages (sender, content, sticker, tag, created_at)
        VALUES (?, ?, ?, ?, ?)
        """,
        (sender, content, sticker, tag, now_str),
    )
    new_id = cur.lastrowid
    conn.commit()
    conn.close()
    return int(new_id)


def clear_chat_messages(db_path: str = DB_PATH) -> None:
    """清空秘密基地历史聊天记录。"""
    conn = get_connection(db_path)
    conn.execute("DELETE FROM chat_messages")
    conn.commit()
    conn.close()


# ==============================================================================
# 心情树洞日记 CRUD 函数
# ==============================================================================

def list_mood_diaries(db_path: str = DB_PATH) -> List[Dict[str, Any]]:
    """查询全部心情树洞日记（最新在前）。"""
    conn = get_connection(db_path)
    rows = conn.execute("SELECT * FROM mood_diaries ORDER BY diary_date DESC, id DESC").fetchall()
    conn.close()
    return [dict(r) for r in rows]


def add_mood_diary(item: Dict[str, Any], db_path: str = DB_PATH) -> int:
    """新增一条心情树洞日记（带噜噜评语与表情）。"""
    now_str = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    conn = get_connection(db_path)
    cur = conn.cursor()
    cur.execute(
        """
        INSERT INTO mood_diaries (diary_date, mood, title, content, lulu_reply, sticker, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?)
        """,
        (
            item["diary_date"],
            item.get("mood", "平静治愈"),
            item.get("title", "").strip(),
            item["content"].strip(),
            item.get("lulu_reply", ""),
            item.get("sticker", ""),
            now_str,
        ),
    )
    new_id = int(cur.lastrowid)
    conn.commit()
    conn.close()
    return new_id


def delete_mood_diary(diary_id: int, db_path: str = DB_PATH) -> bool:
    """删除一条心情树洞日记。"""
    conn = get_connection(db_path)
    cur = conn.cursor()
    cur.execute("DELETE FROM mood_diaries WHERE id = ?", (diary_id,))
    changed = cur.rowcount > 0
    conn.commit()
    conn.close()
    return changed


# ==============================================================================
# 学委作业收缴任务与提交记录 CRUD 函数
# ==============================================================================

def list_homework_tasks(db_path: str = DB_PATH) -> List[Dict[str, Any]]:
    """查询全部作业收缴任务及每个任务的已交文件数。"""
    conn = get_connection(db_path)
    rows = conn.execute(
        """
        SELECT t.*,
               (SELECT COUNT(*) FROM homework_submissions s WHERE s.task_id = t.id) AS file_count,
               (SELECT COUNT(DISTINCT s.student_id) FROM homework_submissions s WHERE s.task_id = t.id AND s.matched = 1) AS matched_count
        FROM homework_tasks t
        ORDER BY t.id DESC
        """
    ).fetchall()
    conn.close()
    return [dict(r) for r in rows]


def get_homework_task(task_id: int, db_path: str = DB_PATH) -> Optional[Dict[str, Any]]:
    """查询单个作业任务详情。"""
    conn = get_connection(db_path)
    row = conn.execute("SELECT * FROM homework_tasks WHERE id = ?", (int(task_id),)).fetchone()
    conn.close()
    return dict(row) if row else None


def create_homework_task(item: Dict[str, Any], db_path: str = DB_PATH) -> int:
    """新建一次作业收缴任务。"""
    now_str = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    conn = get_connection(db_path)
    cur = conn.cursor()
    cur.execute(
        """
        INSERT INTO homework_tasks (title, course_name, deadline, folder_path, rename_rule, created_at)
        VALUES (?, ?, ?, ?, ?, ?)
        """,
        (
            item["title"].strip(),
            item.get("course_name", "").strip(),
            item.get("deadline", "").strip(),
            item["folder_path"],
            item.get("rename_rule", "id_name"),
            now_str,
        ),
    )
    new_id = int(cur.lastrowid)
    conn.commit()
    conn.close()
    return new_id


def delete_homework_task(task_id: int, db_path: str = DB_PATH) -> bool:
    """删除作业任务记录及其提交索引（不删本地硬盘原文件以防误删）。"""
    conn = get_connection(db_path)
    cur = conn.cursor()
    cur.execute("DELETE FROM homework_submissions WHERE task_id = ?", (int(task_id),))
    cur.execute("DELETE FROM homework_tasks WHERE id = ?", (int(task_id),))
    changed = cur.rowcount > 0
    conn.commit()
    conn.close()
    return changed


def list_homework_submissions(task_id: int, db_path: str = DB_PATH) -> List[Dict[str, Any]]:
    """查询指定作业任务的全部已归档文件记录（按学号升序）。"""
    conn = get_connection(db_path)
    rows = conn.execute(
        """
        SELECT * FROM homework_submissions
        WHERE task_id = ?
        ORDER BY CASE WHEN student_id = '' THEN 1 ELSE 0 END,
                 CAST(student_id AS INTEGER) ASC, id DESC
        """,
        (int(task_id),),
    ).fetchall()
    conn.close()
    return [dict(r) for r in rows]


def add_homework_submission(item: Dict[str, Any], db_path: str = DB_PATH) -> int:
    """登记一条已归档的作业提交文件。"""
    now_str = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    conn = get_connection(db_path)
    cur = conn.cursor()
    # 若同一任务中同一学号再次补交，覆盖更新该学号的最新记录
    if item.get("student_id"):
        cur.execute(
            "DELETE FROM homework_submissions WHERE task_id = ? AND student_id = ? AND saved_filename = ?",
            (int(item["task_id"]), item["student_id"], item["saved_filename"]),
        )
    cur.execute(
        """
        INSERT INTO homework_submissions
            (task_id, student_id, student_name, original_filename, saved_filename, saved_path, file_size, matched, submitted_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        """,
        (
            int(item["task_id"]),
            item.get("student_id", ""),
            item.get("student_name", ""),
            item["original_filename"],
            item["saved_filename"],
            item["saved_path"],
            int(item.get("file_size", 0)),
            1 if item.get("matched") else 0,
            now_str,
        ),
    )
    new_id = int(cur.lastrowid)
    conn.commit()
    conn.close()
    return new_id


def get_homework_submission(sub_id: int, db_path: str = DB_PATH) -> Optional[Dict[str, Any]]:
    """按 ID 查询单条作业提交记录。"""
    conn = get_connection(db_path)
    row = conn.execute("SELECT * FROM homework_submissions WHERE id = ?", (int(sub_id),)).fetchone()
    conn.close()
    return dict(row) if row else None


def replace_student_homework_submission(
    item: Dict[str, Any], db_path: str = DB_PATH
) -> tuple[int, List[Dict[str, Any]]]:
    """
    登记作业提交记录；若为同一任务中同一已匹配学号的重交，
    删除该学号此前的全部旧提交记录（含跨扩展名旧文件、纸质/线上标记），
    并返回 (新记录ID, 被覆盖的旧记录列表) 以便同步清理硬盘旧文件。
    """
    now_str = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    conn = get_connection(db_path)
    cur = conn.cursor()
    replaced_rows: List[Dict[str, Any]] = []
    student_id = str(item.get("student_id") or "").strip()
    if student_id and item.get("matched"):
        old_rows = cur.execute(
            "SELECT * FROM homework_submissions WHERE task_id = ? AND student_id = ?",
            (int(item["task_id"]), student_id),
        ).fetchall()
        replaced_rows = [dict(r) for r in old_rows]
        if replaced_rows:
            cur.execute(
                "DELETE FROM homework_submissions WHERE task_id = ? AND student_id = ?",
                (int(item["task_id"]), student_id),
            )
    cur.execute(
        """
        INSERT INTO homework_submissions
            (task_id, student_id, student_name, original_filename, saved_filename, saved_path, file_size, matched, submitted_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        """,
        (
            int(item["task_id"]),
            student_id,
            item.get("student_name", ""),
            item["original_filename"],
            item["saved_filename"],
            item["saved_path"],
            int(item.get("file_size", 0)),
            1 if item.get("matched") else 0,
            now_str,
        ),
    )
    row_id = cur.lastrowid
    conn.commit()
    conn.close()
    return int(row_id), replaced_rows


def delete_homework_submission(sub_id: int, db_path: str = DB_PATH) -> bool:
    """删除单条作业提交索引记录。"""
    conn = get_connection(db_path)
    cur = conn.cursor()
    cur.execute("DELETE FROM homework_submissions WHERE id = ?", (int(sub_id),))
    changed = cur.rowcount > 0
    conn.commit()
    conn.close()
    return changed


# ==============================================================================
# 文体部部长 · 量化条归档记录 CRUD 函数
# ==============================================================================

def list_quant_records(
    keyword: Optional[str] = None,
    tag: Optional[str] = None,
    db_path: str = DB_PATH,
) -> List[Dict[str, Any]]:
    """查询量化条活动记录及每个活动下的图片列表（最新活动在前）。"""
    sql = "SELECT * FROM quant_records WHERE 1=1"
    params: List[Any] = []
    if keyword:
        sql += " AND (activity_name LIKE ? OR note LIKE ? OR activity_date LIKE ? OR folder_name LIKE ?)"
        lk = f"%{keyword.strip()}%"
        params.extend([lk, lk, lk, lk])
    if tag and tag != "全部":
        sql += " AND tag = ?"
        params.append(tag)
    sql += " ORDER BY activity_date DESC, id DESC"

    conn = get_connection(db_path)
    records = [dict(r) for r in conn.execute(sql, params).fetchall()]
    for rec in records:
        imgs = conn.execute(
            "SELECT * FROM quant_images WHERE record_id = ? ORDER BY id ASC",
            (rec["id"],),
        ).fetchall()
        rec["images"] = [dict(im) for im in imgs]
    conn.close()
    return records


def get_quant_record(record_id: int, db_path: str = DB_PATH) -> Optional[Dict[str, Any]]:
    """查询单个量化条活动记录。"""
    conn = get_connection(db_path)
    row = conn.execute("SELECT * FROM quant_records WHERE id = ?", (int(record_id),)).fetchone()
    if not row:
        conn.close()
        return None
    rec = dict(row)
    imgs = conn.execute("SELECT * FROM quant_images WHERE record_id = ? ORDER BY id ASC", (rec["id"],)).fetchall()
    rec["images"] = [dict(im) for im in imgs]
    conn.close()
    return rec


def get_quant_image(image_id: int, db_path: str = DB_PATH) -> Optional[Dict[str, Any]]:
    """按图片 ID 获取本地路径（供网页照片墙预览）。"""
    conn = get_connection(db_path)
    row = conn.execute("SELECT * FROM quant_images WHERE id = ?", (int(image_id),)).fetchone()
    conn.close()
    return dict(row) if row else None


def create_quant_record(item: Dict[str, Any], db_path: str = DB_PATH) -> int:
    """新建一条文体部量化条活动归档记录。"""
    now_str = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    conn = get_connection(db_path)
    cur = conn.cursor()
    cur.execute(
        """
        INSERT INTO quant_records (activity_date, activity_name, tag, folder_name, folder_path, note, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?)
        """,
        (
            item["activity_date"],
            item["activity_name"].strip(),
            item.get("tag", "其他活动"),
            item["folder_name"],
            item["folder_path"],
            item.get("note", "").strip(),
            now_str,
        ),
    )
    new_id = int(cur.lastrowid)
    conn.commit()
    conn.close()
    return new_id


def add_quant_image(record_id: int, filename: str, file_path: str, db_path: str = DB_PATH) -> int:
    """为指定量化条活动登记一张本地保存的图片。"""
    now_str = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    conn = get_connection(db_path)
    cur = conn.cursor()
    cur.execute(
        "INSERT INTO quant_images (record_id, filename, file_path, uploaded_at) VALUES (?, ?, ?, ?)",
        (int(record_id), filename, file_path, now_str),
    )
    new_id = int(cur.lastrowid)
    conn.commit()
    conn.close()
    return new_id


def delete_quant_record(record_id: int, db_path: str = DB_PATH) -> bool:
    """删除量化条活动记录索引（保留硬盘上的原图文件夹防止误删）。"""
    conn = get_connection(db_path)
    cur = conn.cursor()
    cur.execute("DELETE FROM quant_images WHERE record_id = ?", (int(record_id),))
    cur.execute("DELETE FROM quant_records WHERE id = ?", (int(record_id),))
    changed = cur.rowcount > 0
    conn.commit()
    conn.close()
    return changed


def delete_quant_image(image_id: int, db_path: str = DB_PATH) -> bool:
    """删除单张量化条图片的数据库索引，保留本地原图。"""
    with closing(get_connection(db_path)) as conn, conn:
        cursor = conn.execute("DELETE FROM quant_images WHERE id = ?", (int(image_id),))
        return cursor.rowcount > 0


# ==============================================================================
# SQLite 备份与恢复检查
# ==============================================================================

def _list_database_tables(conn: sqlite3.Connection) -> List[str]:
    """取得业务表名，排除 SQLite 自身的系统表。"""
    rows = conn.execute(
        "SELECT name FROM sqlite_schema WHERE type = 'table' "
        "AND name NOT GLOB 'sqlite_*' ORDER BY name"
    )
    return [row[0] for row in rows]


def count_database_rows(conn: sqlite3.Connection) -> Dict[str, int]:
    """统计当前连接包含的各个业务表记录数。"""
    counts = {}
    for name in _list_database_tables(conn):
        # 表名来自数据库本身，双引号转义适用于名称中含特殊字符的表。
        identifier = '"' + name.replace('"', '""') + '"'
        counts[name] = conn.execute(f"SELECT COUNT(*) FROM {identifier}").fetchone()[0]
    return counts


def validate_backup_database(conn: sqlite3.Connection) -> None:
    """检查备份文件完整性和核心业务表，兼容尚未迁移的课程表。"""
    results = [row[0] for row in conn.execute("PRAGMA integrity_check")]
    if results != ["ok"]:
        raise ValueError("备份数据库未通过 SQLite 完整性检查。")

    core_tables = {"expenses", "courses", "students", "settings"}
    missing = core_tables - set(_list_database_tables(conn))
    if missing:
        raise ValueError(f"备份数据库缺少核心表（{'、'.join(sorted(missing))}）。")


def validate_migrated_backup_schema(
    conn: sqlite3.Connection, reference: sqlite3.Connection
) -> None:
    """用当前初始化结构验证迁移后的各业务表。"""
    table_names = set(_list_database_tables(conn))
    for table in _list_database_tables(reference):
        if table not in table_names:
            raise ValueError(f"备份数据库缺少 {table} 业务表。")
        query = "SELECT name FROM pragma_table_info(?)"
        required = {row[0] for row in reference.execute(query, (table,))}
        actual = {row[0] for row in conn.execute(query, (table,))}
        missing = required - actual
        if missing:
            raise ValueError(f"备份数据库的 {table} 表缺少列（{'、'.join(sorted(missing))}）。")
