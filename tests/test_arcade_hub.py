import json
import sqlite3
import unittest
from contextlib import closing
from pathlib import Path
from uuid import uuid4

from core.arcade_hub import get_arcade_summary, record_arcade_score


class ArcadeHubTests(unittest.TestCase):
    def setUp(self):
        database = Path(__file__).resolve().with_name(f".arcade-test-{uuid4().hex}.sqlite")
        self.addCleanup(database.unlink, missing_ok=True)
        self.db_path = str(database)

    def test_new_games_record_personal_bests_independently(self):
        for game_id in ("fish", "survivor", "bubble", "raiden"):
            with self.subTest(game_id=game_id):
                for score, expected_best, expected_record in (
                    (0, 0, False), (90, 90, True), (30, 90, False),
                    (90, 90, False), (200, 200, True),
                ):
                    result = record_arcade_score(game_id, score, db_path=self.db_path)
                    self.assertEqual(result["best_score"], expected_best)
                    self.assertIs(result["is_new_record"], expected_record)

    def test_summary_includes_unplayed_games_and_aggregates_each_new_game(self):
        record_arcade_score("fruit", 12, db_path=self.db_path)
        initial = get_arcade_summary(self.db_path)["games"]
        self.assertEqual([row["game_id"] for row in initial], [
            "fruit", "jump", "tower", "slither", "miner", "td", "fish", "survivor", "bubble", "raiden",
        ])
        for row in initial[6:]:
            self.assertEqual((row["best_score"], row["play_count"], row["total_score"]), (0, 0, 0))

        fixtures = (
            ("fish", 81, 11, {"mode": "coop", "maxLevel": 3, "fishEaten": 12}),
            ("survivor", 150, 41, {"wave": 2}),
            ("bubble", 315, 51, {"cleared": 6}),
            ("raiden", 545, 35, {"wave": 2, "bossesDefeated": 1, "maxPower": 3}),
        )
        for game_id, best, latest, meta in fixtures:
            record_arcade_score(game_id, best, db_path=self.db_path)
            record_arcade_score(game_id, latest, meta, self.db_path)

        summary = {row["game_id"]: row for row in get_arcade_summary(self.db_path)["games"]}
        self.assertEqual(summary["fruit"]["best_score"], 12)
        for game_id, best, latest, meta in fixtures:
            with self.subTest(game_id=game_id):
                row = summary[game_id]
                self.assertEqual((row["best_score"], row["play_count"], row["total_score"]), (best, 2, best + latest))
                self.assertEqual(json.loads(row["last_meta_json"]), meta)

    def _fish_summary(self):
        return next(row for row in get_arcade_summary(self.db_path)["games"] if row["game_id"] == "fish")

    def test_fish_catalog_persists_up_to_45_distinct_species(self):
        species = [f"species_{i:02}" for i in range(45)]
        self.assertEqual(self._fish_summary().get("meta", {}).get("discovered_species"), [])
        record_arcade_score("fish", 10, {"discovered_species": species[:36]}, self.db_path)
        result = record_arcade_score("fish", 2, {
            "discovered_species": ["", None, "bad id", "x" * 65, " species_00 ", *species[35:], "extra_species"],
            "species_discovered_count": 500,
        }, self.db_path)
        self.assertEqual(result["meta"]["discovered_species"], species)
        self.assertEqual(result["meta"]["species_discovered_count"], 45)
        record_arcade_score("fish", 0, ["legacy payload"], self.db_path)
        summary = self._fish_summary()
        self.assertEqual(summary["meta"], result["meta"])
        self.assertEqual(json.loads(summary["last_meta_json"]), ["legacy payload"])

    def test_fish_keeps_best_size_and_stars_and_accumulates_boss_defeats(self):
        record_arcade_score("fish", 90, {
            "best_size_cm": 82.5, "best_stars": 2, "boss_defeated_count": 1,
        }, self.db_path)
        result = record_arcade_score("fish", 10, {
            "best_size_cm": 70, "best_stars": 5, "boss_defeated_count": 2,
        }, self.db_path)
        self.assertEqual(result.get("meta", {}).get("boss_defeated_count"), 3)
        record_arcade_score("fish", 12, {
            "best_size_cm": -1, "best_stars": True, "boss_defeated_count": "8",
        }, self.db_path)
        stats = self._fish_summary()["meta"]
        self.assertEqual((stats["best_size_cm"], stats["best_stars"], stats["boss_defeated_count"]), (82.5, 5, 3))

    def test_fish_keeps_highest_title_and_prefers_the_latest_on_ties(self):
        for score, title, rank, expected_title in (
            (10, "鱼王", 4, "鱼王"), (20, "小鱼", 1, "鱼王"),
            (1, "海王", 4, "海王"), (3, " ", 8, "海王"),
        ):
            result = record_arcade_score("fish", score, {
                "best_title": title, "best_title_rank": rank,
            }, self.db_path)
            self.assertEqual(result.get("meta", {}).get("best_title"), expected_title)
        self.assertEqual(self._fish_summary()["meta"]["best_title_rank"], 4)

    def test_fish_backfills_the_last_run_from_an_existing_scores_table(self):
        with closing(sqlite3.connect(self.db_path)) as conn, conn:
            conn.execute("""
                CREATE TABLE arcade_scores (
                    game_id TEXT PRIMARY KEY, best_score INTEGER, play_count INTEGER,
                    total_score INTEGER, last_meta_json TEXT, updated_at TEXT DEFAULT CURRENT_TIMESTAMP
                )
            """)
            conn.execute(
                "INSERT INTO arcade_scores VALUES ('fish', 10, 1, 10, ?, CURRENT_TIMESTAMP)",
                ('{"maxRadius": 42, "mode": "coop"}',),
            )

        self.assertEqual(self._fish_summary().get("meta", {}).get("best_size_cm"), 42)
        record_arcade_score("fish", 3, {"maxRadius": 30}, self.db_path)
        summary = self._fish_summary()
        self.assertEqual(summary["meta"]["best_size_cm"], 42)
        self.assertEqual(summary["play_count"], 2)
        self.assertEqual(json.loads(summary["last_meta_json"]), {"maxRadius": 30})
