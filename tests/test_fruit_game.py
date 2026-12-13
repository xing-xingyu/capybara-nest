# -*- coding: utf-8 -*-
"""合成大橘子后端单元测试 + Flask test_client HTTP 契约测试。

沿用 tests/test_phase2_backend.py 的临时库隔离模式：
所有 SQLite 数据、上传/导出目录都落在 tests/.fruit-test-* 临时目录，结束后清理。
"""

import shutil
import sqlite3
import unittest
from contextlib import closing
from datetime import datetime, timedelta
from pathlib import Path
from unittest.mock import patch
from uuid import uuid4

from core import config, database, fruit_game, lulu_chat


class FruitGameCase(unittest.TestCase):
    def setUp(self):
        parent = Path(__file__).resolve().parent
        self.root = parent / f".fruit-test-{uuid4().hex}"
        self.root.mkdir()

        def cleanup():
            self.assertEqual(self.root.resolve().parent, parent)
            shutil.rmtree(self.root)

        self.addCleanup(cleanup)
        self.db_path = str(self.root / "capybara_nest.db")
        self.enterContext(
            patch.multiple(
                config,
                DATA_DIR=str(self.root),
                UPLOAD_DIR=str(self.root / "uploads"),
                EXPORT_DIR=str(self.root / "exports"),
            )
        )
        original_connect = database.get_connection

        def connect_temporary(path=config.DB_PATH):
            # 业务函数默认使用真实库路径，测试时统一重定向到临时库。
            if path == config.DB_PATH:
                path = self.db_path
            self.assertTrue(Path(path).resolve().is_relative_to(self.root), path)
            return original_connect(path)

        self.enterContext(patch.object(database, "get_connection", new=connect_temporary))
        database.init_db(self.db_path)

    # ------------------------------------------------------------------
    # 测试辅助
    # ------------------------------------------------------------------
    @staticmethod
    def valid_payload(**overrides):
        payload = {
            "game_id": f"game-{uuid4().hex}",
            "score": 800,
            "max_tier": 6,
            "merge_count": 3,
            "max_combo": 2,
            "duration_sec": 120,
        }
        payload.update(overrides)
        return payload

    def finish(self, **overrides):
        return fruit_game.finish_game(self.valid_payload(**overrides), self.db_path)

    def make_client(self):
        import app as app_module

        with patch.object(app_module, "init_db", lambda *a, **k: None), patch.object(
            app_module, "ensure_seed_data", lambda *a, **k: None
        ):
            application = app_module.create_app()
        application.config.update(TESTING=True)
        return application.test_client()

    # ------------------------------------------------------------------
    # 建表 / 迁移
    # ------------------------------------------------------------------
    def test_init_db_creates_idempotent_fruit_tables_and_profile(self):
        database.init_db(self.db_path)
        database.init_db(self.db_path)
        with closing(database.get_connection(self.db_path)) as conn:
            tables = {
                row["name"]
                for row in conn.execute("SELECT name FROM sqlite_master WHERE type = 'table'")
            }
            self.assertIn("fruit_game_records", tables)
            self.assertIn("fruit_game_profile", tables)
            profile = conn.execute("SELECT * FROM fruit_game_profile WHERE id = 1").fetchone()
            self.assertEqual(profile["coins"], 0)
            self.assertEqual(profile["best_score"], 0)
            self.assertEqual(profile["unlocked_accessories"], "")
            self.assertEqual(conn.execute("SELECT COUNT(*) AS c FROM fruit_game_profile").fetchone()["c"], 1)
            columns = {
                row["name"] for row in conn.execute("PRAGMA table_info(fruit_game_records)")
            }
            self.assertEqual(
                columns,
                {
                    "id",
                    "game_id",
                    "score",
                    "max_tier",
                    "merge_count",
                    "max_combo",
                    "duration_sec",
                    "coins_awarded",
                    "intimacy_awarded",
                    "is_record",
                    "created_at",
                },
            )
            indexes = {
                row["name"]
                for row in conn.execute(
                    "SELECT name FROM sqlite_master WHERE type = 'index' "
                    "AND tbl_name = 'fruit_game_records'"
                )
            }
            self.assertIn("idx_fruit_records_created", indexes)

    def test_init_db_adds_game_id_to_legacy_table_without_losing_rows(self):
        legacy_path = str(self.root / "legacy.db")
        with closing(sqlite3.connect(legacy_path)) as conn:
            conn.execute(
                "CREATE TABLE fruit_game_records ("
                "id INTEGER PRIMARY KEY AUTOINCREMENT, score INTEGER NOT NULL, "
                "max_tier INTEGER NOT NULL, merge_count INTEGER NOT NULL, "
                "max_combo INTEGER NOT NULL, duration_sec INTEGER NOT NULL, "
                "coins_awarded INTEGER NOT NULL, intimacy_awarded INTEGER NOT NULL, "
                "is_record INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL)"
            )
            conn.execute(
                "INSERT INTO fruit_game_records "
                "(score, max_tier, merge_count, max_combo, duration_sec, "
                "coins_awarded, intimacy_awarded, is_record, created_at) "
                "VALUES (100, 2, 1, 0, 10, 0, 0, 0, '2026-01-01T00:00:00')"
            )
            conn.commit()

        database.init_db(legacy_path)
        with closing(database.get_connection(legacy_path)) as conn:
            columns = {
                row["name"] for row in conn.execute("PRAGMA table_info(fruit_game_records)")
            }
            self.assertIn("game_id", columns)
            self.assertEqual(conn.execute("SELECT COUNT(*) AS c FROM fruit_game_records").fetchone()["c"], 1)
            self.assertEqual(conn.execute("SELECT score FROM fruit_game_records").fetchone()["score"], 100)

    # ------------------------------------------------------------------
    # 结算公式
    # ------------------------------------------------------------------
    def test_first_record_awards_coins_and_intimacy(self):
        before = lulu_chat.get_lulu_profile()
        result = self.finish()

        self.assertFalse(result["duplicate"])
        self.assertTrue(result["is_new_record"])
        self.assertEqual(result["coins_awarded"], 28)  # 10 + 3 + 15
        self.assertEqual(result["coins_earned"], 28)
        self.assertEqual(result["intimacy_awarded"], 7)  # 1 + 4 + 2
        self.assertEqual(result["intimacy_earned"], 7)
        self.assertEqual(result["record"]["score"], 800)
        self.assertTrue(result["record"]["is_record"])

        state = result["state"]
        self.assertEqual(state["coins"], 28)
        self.assertEqual(state["best_score"], 800)
        self.assertEqual(state["best_tier"], 6)
        self.assertEqual(state["max_tier"], 6)
        self.assertEqual(state["total_games"], 1)
        self.assertEqual(state["total_merges"], 3)
        self.assertEqual(state["daily_intimacy_gained"], 7)
        self.assertEqual(state["today_intimacy"], 7)
        self.assertEqual(state["daily_intimacy_cap"], 20)
        self.assertEqual(len(state["recent"]), 1)

        after = lulu_chat.get_lulu_profile()
        self.assertEqual(after["intimacy"], before["intimacy"] + 7)
        self.assertEqual(after["oranges"], before["oranges"])
        self.assertEqual(database.get_all_settings(self.db_path)["lulu_oranges"], "3")

    def test_non_record_game_gets_base_coins_only(self):
        self.finish()
        result = self.finish(score=500, max_tier=5, merge_count=2, max_combo=1, duration_sec=60)

        self.assertFalse(result["is_new_record"])
        self.assertEqual(result["coins_awarded"], 6)  # 500 // 80
        self.assertEqual(result["intimacy_awarded"], 3)  # 1 + 2
        state = result["state"]
        self.assertEqual(state["best_score"], 800)
        self.assertEqual(state["best_tier"], 6)
        self.assertEqual(state["coins"], 34)
        self.assertEqual(state["total_games"], 2)
        self.assertEqual(state["total_merges"], 5)

    def test_zero_score_game_gets_nothing_but_is_recorded(self):
        before = lulu_chat.get_lulu_profile()
        result = self.finish(score=0, max_tier=1, merge_count=0, max_combo=0, duration_sec=5)

        self.assertFalse(result["is_new_record"])
        self.assertEqual(result["coins_awarded"], 0)
        self.assertEqual(result["intimacy_awarded"], 0)
        self.assertEqual(result["state"]["total_games"], 1)
        self.assertEqual(result["state"]["best_score"], 0)
        self.assertEqual(result["state"]["best_tier"], 1)
        self.assertEqual(lulu_chat.get_lulu_profile()["intimacy"], before["intimacy"])

    def test_tier_progress_without_new_record_still_gets_tier_bonus(self):
        self.finish()
        result = self.finish(score=100, max_tier=8, merge_count=1)

        self.assertFalse(result["is_new_record"])
        self.assertEqual(result["coins_awarded"], 10)  # 1 + (8-5)*3
        self.assertEqual(result["intimacy_awarded"], 1)
        self.assertEqual(result["state"]["best_tier"], 8)
        self.assertEqual(result["state"]["best_score"], 800)

    def test_daily_intimacy_cap_is_twenty_and_stops_awards(self):
        awards = []
        for score, tier in ((800, 6), (1000, 7), (1200, 8), (1400, 9)):
            result = self.finish(score=score, max_tier=tier, merge_count=3)
            awards.append(result["intimacy_awarded"])

        self.assertEqual(awards, [7, 8, 5, 0])
        self.assertEqual(sum(awards), 20)
        state = fruit_game.get_state(self.db_path)
        self.assertEqual(state["daily_intimacy_gained"], 20)
        self.assertEqual(lulu_chat.get_lulu_profile()["intimacy"], 32)  # 初始 12 + 20

    def test_daily_intimacy_resets_across_days(self):
        yesterday = (datetime.now() - timedelta(days=1)).isoformat(timespec="seconds")
        with closing(database.get_connection(self.db_path)) as conn:
            conn.execute(
                "INSERT INTO fruit_game_records "
                "(game_id, score, max_tier, merge_count, max_combo, duration_sec, "
                "coins_awarded, intimacy_awarded, is_record, created_at) "
                "VALUES ('yesterday', 900, 7, 3, 2, 90, 0, 20, 1, ?)",
                (yesterday,),
            )
            conn.commit()

        result = self.finish()
        self.assertEqual(result["intimacy_awarded"], 7)
        self.assertEqual(result["state"]["daily_intimacy_gained"], 7)

    def test_duplicate_game_id_is_idempotent(self):
        first = fruit_game.finish_game(self.valid_payload(game_id="same-game"), self.db_path)
        intimacy_after_first = lulu_chat.get_lulu_profile()["intimacy"]
        second = fruit_game.finish_game(self.valid_payload(game_id=" same-game "), self.db_path)

        self.assertFalse(first["duplicate"])
        self.assertTrue(second["duplicate"])
        self.assertEqual(second["coins_awarded"], 0)
        self.assertEqual(second["intimacy_awarded"], 0)
        self.assertEqual(second["record"]["id"], first["record"]["id"])
        self.assertEqual(second["state"]["total_games"], 1)
        self.assertEqual(second["state"]["coins"], 28)
        self.assertEqual(lulu_chat.get_lulu_profile()["intimacy"], intimacy_after_first)

    # ------------------------------------------------------------------
    # 非法参数
    # ------------------------------------------------------------------
    def test_invalid_finish_payloads_are_rejected(self):
        base = self.valid_payload()

        def without(key):
            data = dict(base)
            data.pop(key)
            return data

        cases = [
            (without("score"), "缺少参数"),
            ({**base, "score": True}, "必须是数字"),
            ({**base, "score": "800"}, "必须是数字"),
            ({**base, "score": -1}, "score"),
            ({**base, "score": 1_000_001}, "score"),
            ({**base, "max_tier": 0}, "max_tier"),
            ({**base, "max_tier": 11}, "max_tier"),
            ({**base, "merge_count": -1}, "merge_count"),
            ({**base, "merge_count": 100_001}, "merge_count"),
            ({**base, "max_combo": -1}, "max_combo"),
            ({**base, "max_combo": 10_001}, "max_combo"),
            ({**base, "duration_sec": 0}, "duration_sec"),
            ({**base, "duration_sec": 86_401}, "duration_sec"),
            ({**base, "max_tier": 3, "merge_count": 0}, "合成次数"),
            ({**base, "game_id": "x" * 65}, "game_id"),
            ({**base, "game_id": 123}, "game_id"),
            (["not", "an", "object"], "JSON 对象"),
            (None, "JSON 对象"),
        ]
        for payload, expected in cases:
            with self.subTest(expected=expected, payload=payload):
                with self.assertRaises(ValueError) as ctx:
                    fruit_game.finish_game(payload, self.db_path)
                self.assertIn(expected, str(ctx.exception))

        # 被拒绝的请求不能留下任何对局或奖励
        self.assertEqual(fruit_game.get_state(self.db_path)["total_games"], 0)
        self.assertEqual(lulu_chat.get_lulu_profile()["intimacy"], 12)

    # ------------------------------------------------------------------
    # 装扮
    # ------------------------------------------------------------------
    def test_accessory_purchase_and_equip_rules(self):
        with self.assertRaises(ValueError) as ctx:
            fruit_game.buy_accessory("towel", self.db_path)
        self.assertIn("橘子币不足", str(ctx.exception))

        self.finish(score=8000, max_tier=10, merge_count=50)
        self.assertEqual(fruit_game.get_state(self.db_path)["coins"], 130)  # 100 + 15 + 15

        bought = fruit_game.buy_accessory("towel", self.db_path)
        self.assertEqual(bought["coins"], 90)
        self.assertEqual(bought["equipped_accessory"], "towel")
        self.assertIn("towel", bought["unlocked_accessories"])

        with self.assertRaises(ValueError) as ctx:
            fruit_game.buy_accessory("towel", self.db_path)
        self.assertIn("已经拥有", str(ctx.exception))

        with self.assertRaises(ValueError) as ctx:
            fruit_game.buy_accessory("unknown", self.db_path)
        self.assertIn("未知的装扮", str(ctx.exception))

        with self.assertRaises(ValueError) as ctx:
            fruit_game.buy_accessory("crown", self.db_path)
        self.assertIn("橘子币不足", str(ctx.exception))

        with self.assertRaises(ValueError) as ctx:
            fruit_game.equip_accessory("crown", self.db_path)
        self.assertIn("还没有解锁", str(ctx.exception))

        with self.assertRaises(ValueError) as ctx:
            fruit_game.equip_accessory("unknown", self.db_path)
        self.assertIn("未知的装扮", str(ctx.exception))

        removed = fruit_game.equip_accessory("", self.db_path)
        self.assertEqual(removed["equipped_accessory"], "")
        equipped = fruit_game.equip_accessory("towel", self.db_path)
        self.assertEqual(equipped["equipped_accessory"], "towel")
        self.assertTrue(
            next(a for a in equipped["state"]["accessories"] if a["id"] == "towel")["equipped"]
        )

    def test_state_contract_matches_frontend_reads(self):
        self.finish()
        state = fruit_game.get_state(self.db_path)

        for key in (
            "ok",
            "best_score",
            "best_tier",
            "max_tier",
            "total_games",
            "total_merges",
            "coins",
            "daily_intimacy_gained",
            "today_intimacy",
            "daily_intimacy_cap",
            "equipped_accessory",
            "unlocked_accessories",
            "accessories",
            "recent",
            "recent_top10",
            "profile",
        ):
            self.assertIn(key, state)

        self.assertEqual(state["best_tier"], state["max_tier"])
        self.assertEqual(state["daily_intimacy_gained"], state["today_intimacy"])
        self.assertEqual(state["recent"], state["recent_top10"])
        self.assertEqual(state["profile"]["intimacy"], 19)

        self.assertEqual(
            [item["id"] for item in state["accessories"]],
            ["towel", "orange_hat", "sunglasses", "sakura_clip", "glasses", "crown"],
        )
        self.assertEqual(
            [item["price"] for item in state["accessories"]],
            [40, 60, 100, 120, 150, 240],
        )
        for item in state["accessories"]:
            self.assertEqual(item["css_key"], item["id"])
            self.assertEqual(item["accessory_id"], item["id"])
            self.assertIn("name", item)
            self.assertIn("desc", item)
            self.assertFalse(item["unlocked"])
            self.assertFalse(item["equipped"])

        recent = state["recent"][0]
        self.assertEqual(recent["max_tier"], recent["best_tier"])
        self.assertEqual(recent["coins_awarded"], recent["coins_earned"])
        self.assertEqual(recent["intimacy_awarded"], recent["intimacy_earned"])

    # ------------------------------------------------------------------
    # HTTP 路由 + 前端契约
    # ------------------------------------------------------------------
    def test_http_finish_and_state_contract(self):
        client = self.make_client()
        payload = self.valid_payload(game_id="http-1")

        response = client.post("/api/game/fruit/finish", json=payload)
        self.assertEqual(response.status_code, 200)
        body = response.get_json()
        self.assertTrue(body["ok"])
        self.assertEqual(body["coins_awarded"], 28)
        self.assertEqual(body["coins_earned"], 28)
        self.assertEqual(body["intimacy_awarded"], 7)
        self.assertEqual(body["intimacy_earned"], 7)
        self.assertTrue(body["is_new_record"])
        self.assertTrue(body["is_new_best"])
        self.assertEqual(body["record"]["game_id"], "http-1")
        self.assertEqual(body["state"]["best_tier"], 6)
        self.assertEqual(body["state"]["max_tier"], 6)
        self.assertEqual(body["today_intimacy"], body["daily_intimacy_gained"])
        self.assertEqual(body["profile"]["intimacy"], 19)

        duplicate = client.post("/api/game/fruit/finish", json=payload)
        self.assertEqual(duplicate.status_code, 200)
        duplicate_body = duplicate.get_json()
        self.assertTrue(duplicate_body["duplicate"])
        self.assertEqual(duplicate_body["coins_awarded"], 0)
        self.assertEqual(duplicate_body["state"]["total_games"], 1)

        state_response = client.get("/api/game/fruit/state")
        self.assertEqual(state_response.status_code, 200)
        state = state_response.get_json()
        self.assertTrue(state["ok"])
        self.assertEqual(state["total_games"], 1)
        self.assertEqual(state["best_score"], 800)
        self.assertEqual(state["recent"][0]["score"], 800)
        self.assertEqual(state["daily_intimacy_cap"], 20)

    def test_http_rejects_invalid_finish_payload(self):
        client = self.make_client()
        cases = (
            {},
            {"score": 800, "max_tier": 6, "merge_count": 3, "max_combo": 2},
            {**self.valid_payload(), "score": True},
            {**self.valid_payload(), "score": "800"},
            {**self.valid_payload(), "max_tier": 2, "merge_count": 0},
            {**self.valid_payload(), "game_id": "x" * 65},
        )
        for payload in cases:
            with self.subTest(payload=payload):
                response = client.post("/api/game/fruit/finish", json=payload)
                self.assertEqual(response.status_code, 400)
                body = response.get_json()
                self.assertFalse(body["ok"])
                self.assertTrue(body["error"])

        state = client.get("/api/game/fruit/state").get_json()
        self.assertEqual(state["total_games"], 0)

    def test_http_accessory_buy_and_equip(self):
        client = self.make_client()
        finish = client.post(
            "/api/game/fruit/finish",
            json=self.valid_payload(score=8000, max_tier=10, merge_count=50),
        )
        self.assertEqual(finish.status_code, 200)
        self.assertEqual(finish.get_json()["state"]["coins"], 130)

        bought = client.post("/api/game/fruit/accessory/buy", json={"accessory_id": "towel"})
        self.assertEqual(bought.status_code, 200)
        bought_body = bought.get_json()
        self.assertTrue(bought_body["ok"])
        self.assertEqual(bought_body["coins"], 90)
        self.assertEqual(bought_body["equipped_accessory"], "towel")

        duplicate = client.post("/api/game/fruit/accessory/buy", json={"accessory_id": "towel"})
        self.assertEqual(duplicate.status_code, 400)
        self.assertIn("已经拥有", duplicate.get_json()["error"])

        unknown = client.post("/api/game/fruit/accessory/buy", json={"accessory_id": "nope"})
        self.assertEqual(unknown.status_code, 400)
        self.assertIn("未知的装扮", unknown.get_json()["error"])

        insufficient = client.post("/api/game/fruit/accessory/buy", json={"accessory_id": "crown"})
        self.assertEqual(insufficient.status_code, 400)
        self.assertIn("橘子币不足", insufficient.get_json()["error"])

        locked = client.post("/api/game/fruit/accessory/equip", json={"accessory_id": "crown"})
        self.assertEqual(locked.status_code, 400)
        self.assertIn("还没有解锁", locked.get_json()["error"])

        removed = client.post("/api/game/fruit/accessory/equip", json={"accessory_id": ""})
        self.assertEqual(removed.status_code, 200)
        self.assertEqual(removed.get_json()["equipped_accessory"], "")

        equipped = client.post("/api/game/fruit/accessory/equip", json={"accessory_id": "towel"})
        self.assertEqual(equipped.status_code, 200)
        self.assertEqual(equipped.get_json()["equipped_accessory"], "towel")

        state = client.get("/api/game/fruit/state").get_json()
        self.assertEqual(state["equipped_accessory"], "towel")
        self.assertEqual(state["unlocked_accessories"], ["towel"])
        self.assertTrue(next(a for a in state["accessories"] if a["id"] == "towel")["equipped"])
        self.assertEqual(state["coins"], 90)


if __name__ == "__main__":
    unittest.main(verbosity=2)
