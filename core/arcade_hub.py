"""水豚游乐场的独立计分和噜噜奖励。"""

import json
import re
import sqlite3
from contextlib import closing
from typing import Any, Dict, Iterator, Optional, Union

from core.config import DB_PATH


GAME_IDS = ("fruit", "jump", "tower", "slither", "miner", "td", "fish", "survivor", "bubble", "raiden")
FISH_SPECIES_LIMIT = 45
FISH_SPECIES_ID = re.compile(r"[A-Za-z0-9_-]{1,64}")
MAX_SAFE_JSON_INTEGER = 2**53 - 1


def ensure_arcade_tables(conn: sqlite3.Connection) -> None:
    """在调用方的连接上建表，由调用方管理事务。"""
    conn.execute("""
        CREATE TABLE IF NOT EXISTS arcade_scores (
            game_id TEXT PRIMARY KEY NOT NULL,
            best_score INTEGER NOT NULL DEFAULT 0,
            play_count INTEGER NOT NULL DEFAULT 0,
            total_score INTEGER NOT NULL DEFAULT 0,
            last_meta_json TEXT NOT NULL DEFAULT 'null',
            updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
        )
    """)
    conn.execute("""
        CREATE TABLE IF NOT EXISTS arcade_game_meta (
            game_id TEXT PRIMARY KEY NOT NULL,
            meta_json TEXT NOT NULL
        )
    """)


def _fish_number(value: Any, *, allow_fraction: bool = False) -> Union[int, float]:
    if type(value) is int or (allow_fraction and type(value) is float):
        if 0 <= value <= MAX_SAFE_JSON_INTEGER:
            return value
    return 0


def _fish_ids(values: Any) -> Iterator[str]:
    if isinstance(values, list):
        for value in values:
            if isinstance(value, str) and FISH_SPECIES_ID.fullmatch(species_id := value.strip()):
                yield species_id


def _merge_fish_meta(meta: Any, previous: Optional[Dict[str, Any]] = None) -> Dict[str, Any]:
    if not isinstance(meta, dict):
        meta = {}
    previous = previous or {}
    species = dict.fromkeys(previous.get("discovered_species", []))
    for species_id in _fish_ids(meta.get("discovered_species")):
        if len(species) == FISH_SPECIES_LIMIT:
            break
        species[species_id] = None

    title = previous.get("best_title")
    title_rank = previous.get("best_title_rank", 0)
    candidate = meta.get("best_title")
    candidate_rank = _fish_number(meta.get("best_title_rank"))
    if isinstance(candidate, str) and 0 < len(candidate := candidate.strip()) <= 80:
        if candidate_rank >= title_rank:
            title, title_rank = candidate, candidate_rank

    size = max(
        _fish_number(meta.get("best_size_cm"), allow_fraction=True),
        _fish_number(meta.get("maxRadius"), allow_fraction=True),
    )
    return {
        "best_size_cm": max(previous.get("best_size_cm", 0), size),
        "best_stars": max(previous.get("best_stars", 0), _fish_number(meta.get("best_stars"))),
        "boss_defeated_count": min(
            MAX_SAFE_JSON_INTEGER,
            previous.get("boss_defeated_count", 0) + _fish_number(meta.get("boss_defeated_count")),
        ),
        "species_discovered_count": len(species),
        "discovered_species": list(species),
        "best_title": title,
        "best_title_rank": title_rank,
    }


def _read_fish_meta(saved_json: Optional[str], last_json: str) -> Dict[str, Any]:
    # 升级前只保留了最后一局的元数据，用它初始化汇总。
    try:
        meta = json.loads(saved_json if saved_json is not None else last_json)
    except (ValueError, TypeError, RecursionError):
        meta = None
    return _merge_fish_meta(meta)


def get_arcade_summary(db_path: str = DB_PATH) -> Dict[str, Any]:
    """返回按大厅顺序排列的 games 列表，包括尚未游玩的游戏。"""
    with closing(sqlite3.connect(db_path)) as conn:
        conn.row_factory = sqlite3.Row
        ensure_arcade_tables(conn)
        rows = {row["game_id"]: dict(row) for row in conn.execute("""
            SELECT arcade_scores.*, arcade_game_meta.meta_json AS saved_meta_json
            FROM arcade_scores LEFT JOIN arcade_game_meta USING (game_id)
        """)}
    games = [rows.get(game_id, {
        "game_id": game_id,
        "best_score": 0,
        "play_count": 0,
        "total_score": 0,
        "last_meta_json": "null",
        "updated_at": None,
    }) for game_id in GAME_IDS]
    for row in games:
        saved_json = row.pop("saved_meta_json", None)
        if row["game_id"] == "fish":
            row["meta"] = _read_fish_meta(saved_json, row["last_meta_json"])
    return {"games": games}


def _award_lulu(conn: sqlite3.Connection, score: int) -> str:
    if score == 0:
        return ""

    # 正分至少奖励 1 点，100 分起额外奖励 1 颗小橘子。
    intimacy = min(5, 1 + score // 50)
    oranges = int(score >= 100)
    conn.execute("SAVEPOINT arcade_reward")
    try:
        values = dict(conn.execute(
            "SELECT key, value FROM settings WHERE key IN ('lulu_intimacy', 'lulu_oranges')"
        ).fetchall())
        updates = [("lulu_intimacy", str(int(values.get("lulu_intimacy") or 12) + intimacy))]
        if oranges:
            updates.append(("lulu_oranges", str(int(values.get("lulu_oranges") or 3) + oranges)))
        conn.executemany(
            "INSERT INTO settings (key, value) VALUES (?, ?) "
            "ON CONFLICT(key) DO UPDATE SET value = excluded.value",
            updates,
        )
    except (sqlite3.DatabaseError, TypeError, ValueError):
        conn.execute("ROLLBACK TO arcade_reward")
        reward_text = ""
    else:
        reward_text = f"噜噜亲密度 +{intimacy}"
        if oranges:
            reward_text += f" · 🍊 小橘子 +{oranges}"
    finally:
        conn.execute("RELEASE arcade_reward")
    return reward_text


def record_arcade_score(
    game_id: str, score: int, meta: Any = None, db_path: Optional[str] = None,
) -> Dict[str, Any]:
    """记一局非负整数成绩，返回统计行、新纪录标识和实际发放的奖励。"""
    if game_id not in GAME_IDS:
        raise ValueError("未知的游乐场游戏")
    if isinstance(score, bool) or not isinstance(score, int) or not 0 <= score < 2**63:
        raise ValueError("得分必须是 SQLite 整数范围内的非负整数")
    meta_json = json.dumps(meta, ensure_ascii=False, allow_nan=False)

    with closing(sqlite3.connect(DB_PATH if db_path is None else db_path)) as conn, conn:
        conn.row_factory = sqlite3.Row
        # 在读取旧纪录前取得写锁，避免并发上报重复判定新纪录。
        conn.execute("BEGIN IMMEDIATE")
        ensure_arcade_tables(conn)
        previous = conn.execute(
            "SELECT best_score, total_score, last_meta_json FROM arcade_scores WHERE game_id = ?", (game_id,)
        ).fetchone()
        if previous is not None and previous["total_score"] + score >= 2**63:
            raise ValueError("累计得分超出 SQLite 整数范围")
        conn.execute("""
            INSERT INTO arcade_scores (game_id, best_score, play_count, total_score, last_meta_json)
            VALUES (?, ?, 1, ?, ?)
            ON CONFLICT(game_id) DO UPDATE SET
                best_score = MAX(arcade_scores.best_score, excluded.best_score),
                play_count = arcade_scores.play_count + 1,
                total_score = arcade_scores.total_score + excluded.total_score,
                last_meta_json = excluded.last_meta_json,
                updated_at = CURRENT_TIMESTAMP
        """, (game_id, score, score, meta_json))
        result = dict(conn.execute(
            "SELECT * FROM arcade_scores WHERE game_id = ?", (game_id,)
        ).fetchone())
        if game_id == "fish":
            saved = conn.execute("SELECT meta_json FROM arcade_game_meta WHERE game_id = ?", (game_id,)).fetchone()
            fish_meta = _merge_fish_meta(meta, _read_fish_meta(
                saved["meta_json"] if saved else None,
                previous["last_meta_json"] if previous else "null",
            ))
            conn.execute("""
                INSERT INTO arcade_game_meta (game_id, meta_json) VALUES (?, ?)
                ON CONFLICT(game_id) DO UPDATE SET meta_json = excluded.meta_json
            """, (game_id, json.dumps(fish_meta, ensure_ascii=False, allow_nan=False)))
            result["meta"] = fish_meta
        result["is_new_record"] = score > (previous["best_score"] if previous else 0)
        result["reward_text"] = _award_lulu(conn, score)
    return result
