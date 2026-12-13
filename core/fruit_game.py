# -*- coding: utf-8 -*-
"""合成大橘子（fruit_game）后端业务逻辑。

职责：
1. 维护 10 级水果链与 6 件噜噜装扮白名单；
2. 对局结算：校验参数、幂等防重放、计算橘子币与亲密度、写入 SQLite；
3. 全局档案：最高分 / 最高等级 / 总对局 / 总合成 / 橘子币 / 已解锁与穿戴装扮；
4. 复用 core.lulu_chat.bump_intimacy 提升噜噜亲密度（绝不修改 lulu_oranges）。

所有响应字段同时兼容前端 fruit_game.js / badge.js 的双命名读取习惯
（best_tier/max_tier、coins_awarded/coins_earned、intimacy_awarded/intimacy_earned、
today_intimacy/daily_intimacy_gained、recent_top10/recent 等）。
"""

import math
import sqlite3
from datetime import datetime
from typing import Any, Dict, List, Tuple

from core import database, lulu_chat
from core.config import DB_PATH

# ==============================================================================
# 常量：水果链、装扮白名单、奖励规则
# ==============================================================================

MAX_TIER = 10

FRUIT_TIERS: Tuple[str, ...] = (
    "小金桔",
    "砂糖橘",
    "蜜橘",
    "甜橙",
    "脐橙",
    "柚子",
    "蜜柚",
    "温泉巨橘",
    "黄金橘王",
    "水豚金橘之神",
)

SCORE_PER_COIN = 80
TIER_BONUS_COINS = 3
RECORD_BONUS_COINS = 15
FRUIT_DAILY_INTIMACY_CAP = 20

# 顺序与 static/js/modules/fruit_game.js 的 DEFAULT_ACCESSORIES 完全一致；
# ID 与 ACCESSORY_WHITELIST 保持一致，价格 / 名称 / 描述 / 摆放位置亦同源。
ACCESSORIES: Tuple[Dict[str, Any], ...] = (
    {
        "id": "towel",
        "name": "温泉毛巾",
        "price": 40,
        "desc": "右下角暖呼呼折叠温泉毛巾贴纸",
        "placement": "右下角贴纸",
    },
    {
        "id": "orange_hat",
        "name": "头顶小橘子",
        "price": 60,
        "desc": "经典水豚头顶多汁小橘子",
        "placement": "头顶居中",
    },
    {
        "id": "sunglasses",
        "name": "酷酷墨镜",
        "price": 100,
        "desc": "温泉度假防晒墨镜，酷感拉满",
        "placement": "眼部居中",
    },
    {
        "id": "sakura_clip",
        "name": "樱花发卡",
        "price": 120,
        "desc": "右上角粉嫩五瓣樱花小发卡",
        "placement": "右上角贴纸",
    },
    {
        "id": "glasses",
        "name": "学霸眼镜",
        "price": 150,
        "desc": "圆框金边学霸眼镜，期末稳过",
        "placement": "眼部居中",
    },
    {
        "id": "crown",
        "name": "金橘小皇冠",
        "price": 240,
        "desc": "嵌满橘色宝石的荣耀小皇冠",
        "placement": "头顶居中",
    },
)

ACCESSORY_IDS: Tuple[str, ...] = tuple(item["id"] for item in ACCESSORIES)
ACCESSORY_MAP: Dict[str, Dict[str, Any]] = {item["id"]: item for item in ACCESSORIES}

# 结算参数合法区间
_SCORE_RANGE = (0, 1_000_000)
_TIER_RANGE = (1, MAX_TIER)
_MERGE_RANGE = (0, 100_000)
_COMBO_RANGE = (0, 10_000)
_DURATION_RANGE = (1, 86_400)
_GAME_ID_MAX_LEN = 64


# ==============================================================================
# 参数校验
# ==============================================================================

def _require_int(payload: Dict[str, Any], key: str, low: int, high: int) -> int:
    """读取严格整数参数：拒绝缺失、布尔值、字符串、非整数浮点与越界值。"""
    if key not in payload or payload[key] is None:
        raise ValueError(f"缺少参数：{key}")
    value = payload[key]
    if isinstance(value, bool) or not isinstance(value, (int, float)):
        raise ValueError(f"参数 {key} 必须是数字")
    if isinstance(value, float):
        if not math.isfinite(value) or not value.is_integer():
            raise ValueError(f"参数 {key} 必须是整数")
        value = int(value)
    if not low <= value <= high:
        raise ValueError(f"参数 {key} 必须在 {low}~{high} 之间")
    return value


def _normalize_game_id(payload: Dict[str, Any]) -> str:
    """规范化幂等对局 ID：空值视为无 ID，非字符串或超长直接拒绝。"""
    raw = payload.get("game_id")
    if raw is None:
        return ""
    if not isinstance(raw, str):
        raise ValueError("参数 game_id 必须是字符串")
    game_id = raw.strip()
    if len(game_id) > _GAME_ID_MAX_LEN:
        raise ValueError(f"参数 game_id 长度不能超过 {_GAME_ID_MAX_LEN} 个字符")
    return game_id


def _validate_finish_payload(payload: Any) -> Dict[str, Any]:
    """校验并归一化一局结算请求。"""
    if not isinstance(payload, dict):
        raise ValueError("请求体必须是 JSON 对象")

    data = {
        "game_id": _normalize_game_id(payload),
        "score": _require_int(payload, "score", *_SCORE_RANGE),
        "max_tier": _require_int(payload, "max_tier", *_TIER_RANGE),
        "merge_count": _require_int(payload, "merge_count", *_MERGE_RANGE),
        "max_combo": _require_int(payload, "max_combo", *_COMBO_RANGE),
        "duration_sec": _require_int(payload, "duration_sec", *_DURATION_RANGE),
    }
    if data["max_tier"] > 1 and data["merge_count"] < 1:
        raise ValueError("最高等级大于 1 时，合成次数至少为 1")
    return data


# ==============================================================================
# 数据库读取与小工具
# ==============================================================================

def _now_text() -> str:
    return datetime.now().isoformat(timespec="seconds")


def _parse_unlocked(raw: Any) -> List[str]:
    """把 CSV 形式的已解锁装扮解析为去重且保持白名单顺序的列表。"""
    owned = set()
    for part in str(raw or "").split(","):
        part = part.strip()
        if part in ACCESSORY_MAP:
            owned.add(part)
    return [item_id for item_id in ACCESSORY_IDS if item_id in owned]


def _today_intimacy(conn: Any) -> int:
    """统计今天已经发放的水果亲密度（用于每日上限）。"""
    today = datetime.now().strftime("%Y-%m-%d")
    row = conn.execute(
        "SELECT COALESCE(SUM(intimacy_awarded), 0) AS total "
        "FROM fruit_game_records WHERE substr(created_at, 1, 10) = ?",
        (today,),
    ).fetchone()
    return int(row["total"] or 0)


def _load_profile(conn: Any) -> Any:
    """读取 id=1 的全局档案；极端情况下缺行时自动补种。"""
    row = conn.execute("SELECT * FROM fruit_game_profile WHERE id = 1").fetchone()
    if row is None:
        conn.execute(
            "INSERT OR IGNORE INTO fruit_game_profile "
            "(id, best_score, best_tier, total_games, total_merges, coins, "
            "unlocked_accessories, equipped_accessory, updated_at) "
            "VALUES (1, 0, 0, 0, 0, 0, '', '', ?)",
            (_now_text(),),
        )
        conn.commit()
        row = conn.execute("SELECT * FROM fruit_game_profile WHERE id = 1").fetchone()
    return row


def _record_payload(row: Any) -> Dict[str, Any]:
    """对局记录的响应字段，双命名兼容前端。"""
    item = dict(row)
    is_record = bool(item.get("is_record"))
    return {
        "id": item["id"],
        "game_id": item.get("game_id") or "",
        "score": int(item["score"]),
        "max_tier": int(item["max_tier"]),
        "best_tier": int(item["max_tier"]),
        "merge_count": int(item["merge_count"]),
        "max_combo": int(item["max_combo"]),
        "duration_sec": int(item["duration_sec"]),
        "coins_awarded": int(item["coins_awarded"]),
        "coins_earned": int(item["coins_awarded"]),
        "intimacy_awarded": int(item["intimacy_awarded"]),
        "intimacy_earned": int(item["intimacy_awarded"]),
        "is_record": is_record,
        "is_new_record": is_record,
        "created_at": item["created_at"],
    }


def _accessory_payload(accessory_id: str, unlocked: List[str], equipped: str) -> Dict[str, Any]:
    """单件装扮的响应字段（含前端可能读取的 id / accessory_id / css_key 等别名）。"""
    definition = ACCESSORY_MAP[accessory_id]
    owned = accessory_id in unlocked
    return {
        "id": accessory_id,
        "accessory_id": accessory_id,
        "css_key": accessory_id,
        "name": definition["name"],
        "price": definition["price"],
        "cost": definition["price"],
        "desc": definition["desc"],
        "description": definition["desc"],
        "placement": definition["placement"],
        "unlocked": owned,
        "owned": owned,
        "equipped": accessory_id == equipped,
    }


def _accessories_payload(unlocked: List[str], equipped: str) -> List[Dict[str, Any]]:
    return [_accessory_payload(item_id, unlocked, equipped) for item_id in ACCESSORY_IDS]


def _build_state(conn: Any, profile: Any) -> Dict[str, Any]:
    """构建 GET /state 与结算响应内嵌的完整前端契约状态。"""
    unlocked = _parse_unlocked(profile["unlocked_accessories"])
    raw_equipped = str(profile["equipped_accessory"] or "").strip()
    equipped = raw_equipped if raw_equipped in unlocked else ""
    accessories = _accessories_payload(unlocked, equipped)

    recent_rows = conn.execute(
        "SELECT * FROM fruit_game_records ORDER BY created_at DESC, id DESC LIMIT 10"
    ).fetchall()
    recent = [_record_payload(row) for row in recent_rows]

    today_intimacy = _today_intimacy(conn)
    best_score = int(profile["best_score"])
    best_tier = int(profile["best_tier"])
    total_games = int(profile["total_games"])
    total_merges = int(profile["total_merges"])
    coins = int(profile["coins"])

    return {
        "ok": True,
        "best_score": best_score,
        "high_score": best_score,
        "best_tier": best_tier,
        "max_tier": best_tier,
        "total_games": total_games,
        "games_played": total_games,
        "total_merges": total_merges,
        "merge_count": total_merges,
        "coins": coins,
        "orange_coins": coins,
        "daily_intimacy_gained": today_intimacy,
        "today_intimacy": today_intimacy,
        "daily_intimacy_cap": FRUIT_DAILY_INTIMACY_CAP,
        "intimacy_daily_cap": FRUIT_DAILY_INTIMACY_CAP,
        "equipped_accessory": equipped,
        "unlocked_accessories": unlocked,
        "owned_accessories": unlocked,
        "accessories": accessories,
        "recent": recent,
        "recent_top10": recent,
        "stats": {
            "best_score": best_score,
            "best_tier": best_tier,
            "total_games": total_games,
            "total_merges": total_merges,
            "coins": coins,
        },
        "wallet": {"coins": coins},
    }


def _finish_payload(
    state: Dict[str, Any],
    record: Dict[str, Any],
    *,
    duplicate: bool,
    is_new_record: bool,
    coins: int,
    intimacy: int,
) -> Dict[str, Any]:
    """结算接口响应，顶层与嵌套 state 同时携带双命名字段。"""
    return {
        "ok": True,
        "duplicate": duplicate,
        "record": record,
        "is_new_record": is_new_record,
        "is_new_best": is_new_record,
        "new_record": is_new_record,
        "coins_awarded": coins,
        "coins_earned": coins,
        "intimacy_awarded": intimacy,
        "intimacy_earned": intimacy,
        "daily_intimacy_gained": state["daily_intimacy_gained"],
        "today_intimacy": state["daily_intimacy_gained"],
        "daily_intimacy_cap": FRUIT_DAILY_INTIMACY_CAP,
        "best_score": state["best_score"],
        "best_tier": state["best_tier"],
        "max_tier": state["best_tier"],
        "coins": state["coins"],
        "profile": state["profile"],
        "state": state,
    }


# ==============================================================================
# 公开业务接口
# ==============================================================================

def get_state(db_path: str = DB_PATH) -> Dict[str, Any]:
    """读取合成大橘子全局状态（GET /api/game/fruit/state）。"""
    conn = database.get_connection(db_path)
    try:
        profile = _load_profile(conn)
        state = _build_state(conn, profile)
    finally:
        conn.close()
    state["profile"] = lulu_chat.get_lulu_profile()
    return state


def finish_game(payload: Any, db_path: str = DB_PATH) -> Dict[str, Any]:
    """结算一局：校验、防重放、发币、发亲密度并更新档案。"""
    data = _validate_finish_payload(payload)
    game_id = data["game_id"]

    awarded = 0
    coins = 0
    is_new_record = False
    duplicate = False

    conn = database.get_connection(db_path)
    try:
        profile = _load_profile(conn)

        existing = None
        if game_id:
            existing = conn.execute(
                "SELECT * FROM fruit_game_records WHERE game_id = ?", (game_id,)
            ).fetchone()

        if existing is not None:
            duplicate = True
            state = _build_state(conn, profile)
            record = _record_payload(existing)
        else:
            best_score = int(profile["best_score"])
            is_new_record = data["score"] > best_score and data["score"] > 0

            if data["score"] > 0:
                coins = (
                    data["score"] // SCORE_PER_COIN
                    + max(0, data["max_tier"] - 5) * TIER_BONUS_COINS
                    + (RECORD_BONUS_COINS if is_new_record else 0)
                )
                intimacy_raw = (
                    1
                    + data["score"] // 200
                    + (2 if is_new_record else 0)
                )
            else:
                intimacy_raw = 0

            today_used = _today_intimacy(conn)
            awarded = max(
                0,
                min(intimacy_raw, FRUIT_DAILY_INTIMACY_CAP - today_used),
            )

            created_at = _now_text()
            try:
                cur = conn.execute(
                    "INSERT INTO fruit_game_records "
                    "(game_id, score, max_tier, merge_count, max_combo, duration_sec, "
                    "coins_awarded, intimacy_awarded, is_record, created_at) "
                    "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
                    (
                        game_id or None,
                        data["score"],
                        data["max_tier"],
                        data["merge_count"],
                        data["max_combo"],
                        data["duration_sec"],
                        coins,
                        awarded,
                        1 if is_new_record else 0,
                        created_at,
                    ),
                )
            except sqlite3.IntegrityError:
                # 并发双击/重试时 game_id 唯一索引兜底：回滚本局奖励，按重放返回。
                conn.rollback()
                existing = conn.execute(
                    "SELECT * FROM fruit_game_records WHERE game_id = ?", (game_id,)
                ).fetchone()
                if existing is None:
                    raise
                duplicate = True
                is_new_record = False
                coins = 0
                awarded = 0
                profile = _load_profile(conn)
                state = _build_state(conn, profile)
                record = _record_payload(existing)
            else:
                record_id = int(cur.lastrowid)

                conn.execute(
                    "UPDATE fruit_game_profile SET "
                    "best_score = MAX(best_score, ?), "
                    "best_tier = MAX(best_tier, ?), "
                    "total_games = total_games + 1, "
                    "total_merges = total_merges + ?, "
                    "coins = coins + ?, "
                    "updated_at = ? "
                    "WHERE id = 1",
                    (
                        data["score"],
                        data["max_tier"],
                        data["merge_count"],
                        coins,
                        created_at,
                    ),
                )
                conn.commit()

                profile = _load_profile(conn)
                state = _build_state(conn, profile)
                record = conn.execute(
                    "SELECT * FROM fruit_game_records WHERE id = ?", (record_id,)
                ).fetchone()
                record = _record_payload(record)
    finally:
        conn.close()

    # 必须在 SQLite 连接关闭后再联动噜噜，避免 database is locked。
    if awarded > 0:
        lulu_profile = lulu_chat.bump_intimacy(awarded, add_orange=0)
    else:
        lulu_profile = lulu_chat.get_lulu_profile()
    state["profile"] = lulu_profile

    return _finish_payload(
        state,
        record,
        duplicate=duplicate,
        is_new_record=is_new_record,
        coins=coins,
        intimacy=awarded,
    )


def buy_accessory(accessory_id: Any, db_path: str = DB_PATH) -> Dict[str, Any]:
    """购买装扮：白名单校验、余额校验、扣币解锁并自动穿戴。"""
    if not isinstance(accessory_id, str):
        raise ValueError("缺少参数：accessory_id")
    item_id = accessory_id.strip()
    if item_id not in ACCESSORY_MAP:
        raise ValueError("未知的装扮，无法购买")

    definition = ACCESSORY_MAP[item_id]
    conn = database.get_connection(db_path)
    try:
        profile = _load_profile(conn)
        unlocked = _parse_unlocked(profile["unlocked_accessories"])
        if item_id in unlocked:
            raise ValueError("这件装扮已经拥有啦，不用重复购买")
        if int(profile["coins"]) < definition["price"]:
            raise ValueError("橘子币不足，再玩几局攒一攒吧")

        updated_at = _now_text()
        conn.execute(
            "UPDATE fruit_game_profile SET coins = coins - ?, "
            "unlocked_accessories = ?, equipped_accessory = ?, updated_at = ? "
            "WHERE id = 1",
            (
                definition["price"],
                ",".join(unlocked + [item_id]),
                item_id,
                updated_at,
            ),
        )
        conn.commit()
        profile = _load_profile(conn)
        state = _build_state(conn, profile)
    finally:
        conn.close()

    state["profile"] = lulu_chat.get_lulu_profile()
    accessory = _accessory_payload(item_id, state["unlocked_accessories"], state["equipped_accessory"])
    return {
        "ok": True,
        "message": f"成功解锁「{definition['name']}」",
        "accessory": accessory,
        "equipped_accessory": state["equipped_accessory"],
        "unlocked_accessories": state["unlocked_accessories"],
        "accessories": state["accessories"],
        "coins": state["coins"],
        "state": state,
    }


def equip_accessory(accessory_id: Any, db_path: str = DB_PATH) -> Dict[str, Any]:
    """穿戴 / 卸下装扮：空字符串或 null 表示卸下。"""
    if accessory_id is None:
        item_id = ""
    elif isinstance(accessory_id, str):
        item_id = accessory_id.strip()
    else:
        raise ValueError("参数 accessory_id 必须是字符串或 null")

    if item_id and item_id not in ACCESSORY_MAP:
        raise ValueError("未知的装扮，无法穿戴")

    conn = database.get_connection(db_path)
    try:
        profile = _load_profile(conn)
        unlocked = _parse_unlocked(profile["unlocked_accessories"])
        if item_id and item_id not in unlocked:
            raise ValueError("这件装扮还没有解锁，先去商店购买吧")

        conn.execute(
            "UPDATE fruit_game_profile SET equipped_accessory = ?, updated_at = ? WHERE id = 1",
            (item_id, _now_text()),
        )
        conn.commit()
        profile = _load_profile(conn)
        state = _build_state(conn, profile)
    finally:
        conn.close()

    state["profile"] = lulu_chat.get_lulu_profile()
    if item_id:
        message = f"已戴上「{ACCESSORY_MAP[item_id]['name']}」"
    else:
        message = "已卸下当前装扮"
    return {
        "ok": True,
        "message": message,
        "equipped_accessory": state["equipped_accessory"],
        "unlocked_accessories": state["unlocked_accessories"],
        "accessories": state["accessories"],
        "state": state,
    }
