# -*- coding: utf-8 -*-
"""Phase 2 后端验收，业务文件与 SQLite 数据全部写入临时目录。"""

import base64
import io
import json
import shutil
import sqlite3
import sys
import tempfile
import unittest
import warnings
from contextlib import closing
from datetime import date, datetime
from pathlib import Path
from unittest.mock import patch
from uuid import uuid4
from zipfile import ZIP_DEFLATED, ZIP_STORED, ZipFile, ZipInfo

from PIL import Image

# 兼容从项目根目录直接执行本脚本。
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from core import config, database, lulu_chat


STUDENTS = (
    {"student_id": "100", "name": "林晓雨"},
    {"student_id": "2", "name": "林晓"},
    {"student_id": "10", "name": "陈晨"},
    {"student_id": "20", "name": "王安"},
)
TEST_DATE = "2026-11-25"


class LegacyZipName(ZipInfo):
    """构造未设置 UTF-8 标志的旧版 ZIP 文件名。"""

    def __init__(self, filename, encoding):
        super().__init__(filename)
        self.encoding = encoding

    def _encodeFilenameFlags(self):
        return self.filename.encode(self.encoding), self.flag_bits


def make_homework_zip(entries, compression=ZIP_DEFLATED):
    output = io.BytesIO()
    with ZipFile(output, "w", compression=compression) as archive:
        for name, content in entries:
            archive.writestr(name, content)
    return output.getvalue()


class TempCase(unittest.TestCase):
    def setUp(self):
        parent = Path(__file__).resolve().parent
        self.root = parent / f".phase2-test-{uuid4().hex}"
        self.root.mkdir()

        def cleanup():
            self.assertEqual(self.root.resolve().parent, parent)
            shutil.rmtree(self.root)

        self.addCleanup(cleanup)


class HomeworkTests(TempCase):
    def setUp(self):
        super().setUp()
        from core import homework_utils

        self.homework = homework_utils
        self.students = list(STUDENTS)

    def test_filename_sanitization(self):
        self.assertEqual(self.homework.sanitize_filename('  .报告<>:"/\\|?*.  '), "报告")
        self.assertEqual(self.homework.sanitize_filename("期末 作业.docx"), "期末 作业.docx")

    def test_task_folder_uses_deadline_or_today(self):
        folder = Path(self.homework.build_task_folder_path(str(self.root), ".实验/报告.", TEST_DATE))
        self.assertEqual(folder, self.root / "2026-11-25_实验报告")
        self.assertTrue(folder.is_dir())
        today_folder = Path(self.homework.build_task_folder_path(str(self.root), "第二次作业"))
        self.assertEqual(today_folder, self.root / f"{date.today()}_第二次作业")
        self.assertTrue(today_folder.is_dir())

    def test_task_folder_falls_back_when_root_is_a_file(self):
        blocked_root = self.root / "普通文件"
        blocked_root.touch()
        with patch.object(self.homework, "DATA_DIR", str(self.root / "data")):
            folder = self.homework.build_task_folder_path(str(blocked_root), "实验", TEST_DATE)
        self.assertEqual(Path(folder), self.root / "data" / "homework" / "2026-11-25_实验")
        self.assertTrue(Path(folder).is_dir())

    def test_exact_id_takes_precedence_over_name(self):
        self.assertEqual(self.homework.match_student_from_filename("林晓雨-10_作业.pdf", self.students), STUDENTS[2])
        self.assertEqual(self.homework.match_student_from_filename("林晓雨-１_０_作业.pdf", self.students), STUDENTS[2])
        self.assertIsNone(self.homework.match_student_from_filename("作业-2100.pdf", self.students))
        self.assertIsNone(self.homework.match_student_from_filename("报告_v102.pdf", self.students))

    def test_longer_name_wins_after_normalizing_separators(self):
        match = self.homework.match_student_from_filename("林 晓-雨_第二次作业.zip", self.students)
        self.assertEqual(match, STUDENTS[0])
        self.assertIsNone(self.homework.match_student_from_filename("匿名提交.pdf", self.students))

    def test_archive_match_returns_metadata_and_resolves_duplicates(self):
        first = self.homework.archive_homework_bytes(b"first", "林晓雨-作业.pdf", str(self.root), self.students)
        second = self.homework.archive_homework_bytes(b"second", "100_作业.pdf", str(self.root), self.students)
        third = self.homework.archive_homework_bytes(b"third", "100_作业.pdf", str(self.root), self.students)
        self.assertEqual(first, {
            "student_id": "100", "student_name": "林晓雨", "original_filename": "林晓雨-作业.pdf",
            "saved_filename": "100_林晓雨.pdf", "saved_path": str(self.root / "100_林晓雨.pdf"),
            "file_size": 5, "matched": True,
        })
        self.assertEqual(second["saved_filename"], "100_林晓雨_2.pdf")
        self.assertEqual(third["saved_filename"], "100_林晓雨_3.pdf")
        self.assertEqual(Path(first["saved_path"]).read_bytes(), b"first")
        self.assertEqual(Path(second["saved_path"]).read_bytes(), b"second")

    def test_archive_overwrites_only_when_canonical_rename_is_requested(self):
        archive = self.homework.archive_homework_bytes
        original = archive(b"old", "10.pdf", str(self.root), self.students)
        updated = archive(b"new", "陈晨.pdf", str(self.root), self.students, overwrite_same_student=True)
        preserved = archive(b"raw", "10_陈晨.pdf", str(self.root), self.students, "none", overwrite_same_student=True)
        self.assertEqual(updated["saved_path"], original["saved_path"])
        self.assertEqual(Path(updated["saved_path"]).read_bytes(), b"new")
        self.assertEqual(preserved["saved_filename"], "10_陈晨_2.pdf")

    def test_archive_preserves_clean_name_when_disabled_or_unmatched(self):
        preserve = self.homework.archive_homework_bytes(b"a", '  林晓<稿>.docx  ', str(self.root), self.students, "none")
        anonymous = self.homework.archive_homework_bytes(b"b", "  匿名?.txt  ", str(self.root), self.students)
        self.assertEqual(preserve["saved_filename"], "林晓稿.docx")
        self.assertTrue(preserve["matched"])
        self.assertEqual(anonymous["saved_filename"], "匿名.txt")
        self.assertEqual((anonymous["student_id"], anonymous["student_name"], anonymous["matched"]), ("", "", False))
        self.assertEqual(Path(anonymous["saved_path"]).read_bytes(), b"b")

    def test_extract_zip_matches_unicode_and_legacy_names_and_skips_junk(self):
        payload = make_homework_zip([
            ("整班作业/", b""),
            ("整班作业/林晓雨.pdf", b"unicode"),
            (LegacyZipName("整班作业\\陈晨.docx", "gbk"), b"gbk"),
            (LegacyZipName("王安.txt", "utf-8"), b"unflagged utf8"),
            ("整班作业/__MACOSX/林晓.txt", b"metadata"),
            ("整班作业/.DS_Store", b"metadata"),
            ("整班作业/Thumbs.db", b"metadata"),
            ("整班作业/._林晓.pdf", b"metadata"),
        ])
        results = self.homework.extract_and_archive_zip_bytes(payload, str(self.root), self.students)
        self.assertEqual([row["original_filename"] for row in results], ["林晓雨.pdf", "陈晨.docx", "王安.txt"])
        self.assertEqual([row["student_id"] for row in results], ["100", "10", "20"])
        files = {path.name: path.read_bytes() for path in self.root.iterdir()}
        self.assertEqual(files, {"100_林晓雨.pdf": b"unicode", "10_陈晨.docx": b"gbk", "20_王安.txt": b"unflagged utf8"})

    def test_extract_zip_overwrites_by_default_and_can_keep_both_files(self):
        payload = make_homework_zip([("陈晨.pdf", b"original"), ("补交/陈晨.pdf", b"latest")])
        extract = self.homework.extract_and_archive_zip_bytes
        updated = extract(payload, str(self.root), self.students)
        self.assertEqual([row["saved_filename"] for row in updated], ["10_陈晨.pdf"] * 2)
        self.assertEqual((self.root / "10_陈晨.pdf").read_bytes(), b"latest")
        kept = extract(payload, str(self.root / "保留"), self.students, overwrite_same_student=False)
        self.assertEqual([row["saved_filename"] for row in kept], ["10_陈晨.pdf", "10_陈晨_2.pdf"])
        self.assertEqual([Path(row["saved_path"]).read_bytes() for row in kept], [b"original", b"latest"])

    def test_extract_zip_rejects_bad_zip_before_writing_files(self):
        payload = make_homework_zip(
            [("林晓雨.pdf", b"valid"), ("陈晨.pdf", b"payload-to-corrupt")], compression=ZIP_STORED
        )
        corrupted = payload.replace(b"payload-to-corrupt", b"payload-to-CORRUPT")
        for bad_zip in (b"not a zip", corrupted):
            with self.subTest(payload_size=len(bad_zip)):
                with self.assertRaises(ValueError):
                    self.homework.extract_and_archive_zip_bytes(bad_zip, str(self.root), self.students)
                self.assertEqual(list(self.root.iterdir()), [])

    def test_extract_zip_rejects_unsafe_paths_before_writing_files(self):
        for name in ("../陈晨.pdf", "班级\\..\\陈晨.pdf", "/陈晨.pdf", "C:陈晨.pdf"):
            with self.subTest(name=name):
                payload = make_homework_zip([("林晓雨.pdf", b"valid"), (name, b"unsafe")])
                with self.assertRaises(ValueError):
                    self.homework.extract_and_archive_zip_bytes(payload, str(self.root), self.students)
                self.assertEqual(list(self.root.iterdir()), [])

    def test_extract_zip_rejects_file_count_and_uncompressed_size_limits(self):
        payload = make_homework_zip([("林晓雨.pdf", b"x" * 4096), ("陈晨.pdf", b"y" * 4096)])
        for limits in ({"max_files": 1}, {"max_total_bytes": 8191}):
            with self.subTest(limits=limits):
                with self.assertRaises(ValueError):
                    self.homework.extract_and_archive_zip_bytes(payload, str(self.root), self.students, **limits)
                self.assertEqual(list(self.root.iterdir()), [])
        results = self.homework.extract_and_archive_zip_bytes(
            payload, str(self.root), self.students, max_files=2, max_total_bytes=8192
        )
        self.assertEqual([row["file_size"] for row in results], [4096, 4096])

    def test_homework_status_sorts_ids_and_counts_students_once(self):
        task = {"title": "数据结构实验", "deadline": TEST_DATE}
        submissions = [
            {"student_id": "100", "matched": 1, "id": 1},
            {"student_id": "10", "matched": 1, "id": 2},
            {"student_id": "100", "matched": 1, "id": 3},
            {"student_id": "", "matched": 0, "id": 4},
            {"student_id": "999", "matched": 1, "id": 5},
        ]
        status = self.homework.build_homework_status(task, submissions, self.students)
        self.assertEqual(
            [status[key] for key in ("total_students", "submitted_count", "missing_count", "unmatched_count", "completion_rate")],
            [4, 2, 2, 2, 50.0],
        )
        self.assertEqual([s["student_id"] for s in status["submitted_students"]], ["10", "100"])
        self.assertCountEqual(status["submitted_students"][1]["submissions"], [submissions[0], submissions[2]])
        self.assertEqual([s["student_id"] for s in status["missing_students"]], ["2", "20"])
        self.assertEqual(status["unmatched_submissions"], submissions[3:])
        reminder = status["reminder_text"]
        for value in ("数据结构实验", TEST_DATE, "已交", "未交", "林晓", "王安"):
            self.assertIn(value, reminder)
        self.assertLess(reminder.index("林晓"), reminder.index("王安"))

    def test_homework_status_handles_empty_roster_and_rounds_rate(self):
        empty = self.homework.build_homework_status({"title": "实验"}, [], [])
        self.assertEqual(empty["completion_rate"], 0.0)
        self.assertEqual(empty["missing_students"], [])
        submissions = [{"student_id": "2", "matched": True}]
        partial = self.homework.build_homework_status({"title": "实验"}, submissions, self.students[:3])
        self.assertEqual(partial["completion_rate"], 33.3)

    def test_zip_contains_existing_files_and_skips_missing_ones(self):
        submissions = [
            self.homework.archive_homework_bytes(data, "林晓雨.pdf", str(self.root), self.students)
            for data in (b"first", b"second")
        ]
        submissions.append({"saved_filename": "已移走.pdf", "saved_path": str(self.root / "已移走.pdf")})
        payload = self.homework.bundle_task_zip_bytes({"title": "实验", "folder_path": str(self.root)}, submissions)
        with ZipFile(io.BytesIO(payload)) as archive:
            self.assertCountEqual(archive.namelist(), ["100_林晓雨.pdf", "100_林晓雨_2.pdf"])
            self.assertEqual(archive.read("100_林晓雨.pdf"), b"first")
            self.assertEqual(archive.read("100_林晓雨_2.pdf"), b"second")
            self.assertIsNone(archive.testzip())

    def test_open_folder_creates_directory_before_calling_explorer(self):
        target = self.root / "归档"
        opened = []

        def remember_existing_folder(path):
            self.assertTrue(Path(path).is_dir())
            opened.append(Path(path))

        with patch.object(self.homework.os, "startfile", create=True, side_effect=remember_existing_folder):
            success, message = self.homework.open_local_folder(str(target))
        self.assertTrue(success, message)
        self.assertEqual(opened, [target])
        not_a_folder = self.root / "普通文件"
        not_a_folder.touch()
        success, message = self.homework.open_local_folder(str(not_a_folder))
        self.assertFalse(success)
        self.assertTrue(message.strip())


class QuantGalleryTests(TempCase):
    def setUp(self):
        super().setUp()
        from core import quant_gallery

        self.quant = quant_gallery

    def test_folder_name_formats_dates_and_removes_illegal_characters(self):
        self.assertEqual(self.quant.format_quant_folder_name("2026-11-25", "搬运仓库"), "11月25日搬运仓库")
        self.assertEqual(self.quant.format_quant_folder_name("2026-03-05", "篮球赛/执勤?"), "3月5日篮球赛执勤")
        with self.assertRaises(ValueError):
            self.quant.format_quant_folder_name("2026-02-30", "活动")

    def test_gallery_folder_creation_and_fallback(self):
        live_root = self.root / "归档目录"
        name, folder = self.quant.ensure_quant_folder(str(live_root), TEST_DATE, "搬运仓库")
        self.assertEqual(name, "11月25日搬运仓库")
        self.assertEqual(Path(folder), live_root / name)
        self.assertTrue(Path(folder).is_dir())

        blocked_root = self.root / "普通文件"
        blocked_root.touch()
        with patch.object(self.quant, "DATA_DIR", str(self.root / "data")):
            name, folder = self.quant.ensure_quant_folder(str(blocked_root), TEST_DATE, "搬运仓库")
        self.assertEqual(Path(folder), self.root / "data" / "quant" / name)
        self.assertTrue(Path(folder).is_dir())

    def test_image_extension_and_collision_handling(self):
        png = b"\x89PNG\r\n\x1a\n"
        first, first_path = self.quant.save_quant_image_bytes(str(self.root), "  现场?.PNG  ", png)
        second, second_path = self.quant.save_quant_image_bytes(str(self.root), "现场.PNG", png + b"second")
        inferred, _ = self.quant.save_quant_image_bytes(str(self.root), "合照", b"\xff\xd8\xff\xd9")
        self.assertEqual(first.lower(), "现场.png")
        self.assertEqual(second.lower(), "现场_2.png")
        self.assertEqual(inferred, "合照.jpg")
        self.assertEqual(Path(first_path).read_bytes(), png)
        self.assertEqual(Path(second_path).read_bytes(), png + b"second")
        with self.assertRaises(ValueError):
            self.quant.save_quant_image_bytes(str(self.root), "照片.png.exe", b"invalid")
        self.assertEqual(len(list(self.root.iterdir())), 3)


class DatabaseCase(TempCase):
    def setUp(self):
        super().setUp()
        self.db_path = str(self.root / "capybara_nest.db")
        self.enterContext(patch.multiple(config, DATA_DIR=str(self.root),
                                        UPLOAD_DIR=str(self.root / "uploads"), EXPORT_DIR=str(self.root / "exports")))
        connect = database.get_connection

        def connect_temporary(path=config.DB_PATH):
            # 旧版聊天函数使用默认库路径，测试时统一重定向到临时库。
            if path == config.DB_PATH:
                path = self.db_path
            self.assertTrue(Path(path).resolve().is_relative_to(self.root), path)
            return connect(path)

        self.enterContext(patch.object(database, "get_connection", new=connect_temporary))
        database.init_db(self.db_path)

    def add_task(self, title):
        return database.create_homework_task({
            "title": title, "deadline": TEST_DATE, "folder_path": str(self.root / "作业"),
        }, self.db_path)

    def add_submission(self, task_id, student_id):
        filename = f"{student_id or '匿名'}.pdf"
        return database.add_homework_submission({
            "task_id": task_id, "student_id": student_id, "matched": bool(student_id),
            "original_filename": filename, "saved_filename": filename, "saved_path": str(self.root / filename),
        }, self.db_path)

    def add_quant_record(self, activity_name, activity_date=TEST_DATE, photo_count=0):
        folder = self.root / activity_name
        record_id = database.create_quant_record({
            "activity_name": activity_name, "activity_date": activity_date,
            "folder_name": folder.name, "folder_path": str(folder),
        }, self.db_path)
        for index in range(photo_count):
            filename = f"{index}.png"
            database.add_quant_image(record_id, filename, str(folder / filename), self.db_path)

    def add_diary(self, title, diary_date=TEST_DATE, mood="焦虑", content="最近复习有点累"):
        database.add_mood_diary({
            "diary_date": diary_date, "mood": mood, "title": title, "content": content,
        }, self.db_path)


class SubmissionAndQuantTests(DatabaseCase):
    def test_paper_submission_counts_as_submitted_and_is_skipped_in_zip(self):
        from core import homework_utils

        task_id = self.add_task("数据库实验")
        task = database.get_homework_task(task_id, self.db_path)
        paper = homework_utils.make_paper_submission_item(task_id, "2", "林晓")
        self.assertEqual(paper, {
            "task_id": task_id, "student_id": "2", "student_name": "林晓",
            "saved_filename": "[纸质版已交]", "original_filename": "线下纸质提交",
            "saved_path": "", "file_size": 0, "matched": 1,
        })
        database.add_homework_submission(paper, self.db_path)
        electronic = homework_utils.archive_homework_bytes(
            b"report", "陈晨.pdf", task["folder_path"], list(STUDENTS)
        )
        database.add_homework_submission({**electronic, "task_id": task_id}, self.db_path)
        submissions = database.list_homework_submissions(task_id, self.db_path)
        status = homework_utils.build_homework_status(task, submissions, list(STUDENTS))
        self.assertEqual(status["submitted_count"], 2)
        self.assertEqual([row["student_id"] for row in status["submitted_students"]], ["2", "10"])
        payload = homework_utils.bundle_task_zip_bytes(task, submissions)
        with ZipFile(io.BytesIO(payload)) as archive:
            self.assertEqual(archive.namelist(), ["10_陈晨.pdf"])
            self.assertEqual(archive.read("10_陈晨.pdf"), b"report")

    def test_delete_quant_image_keeps_original_and_other_image_index(self):
        self.add_quant_record("篮球赛执勤")
        record_id = database.list_quant_records(db_path=self.db_path)[0]["id"]
        original = self.root / "现场.png"
        original.write_bytes(b"original")
        image_id = database.add_quant_image(record_id, original.name, str(original), self.db_path)
        other_id = database.add_quant_image(record_id, "合照.png", str(self.root / "合照.png"), self.db_path)

        self.assertTrue(database.delete_quant_image(image_id, self.db_path))
        self.assertFalse(database.delete_quant_image(image_id, self.db_path))
        self.assertIsNone(database.get_quant_image(image_id, self.db_path))
        record = database.get_quant_record(record_id, self.db_path)
        self.assertEqual([row["id"] for row in record["images"]], [other_id])
        self.assertEqual(original.read_bytes(), b"original")


class AnalyticsTests(unittest.TestCase):
    def test_charts_render_without_user_warnings(self):
        from core import analytics

        expenses = [{"tx_date": TEST_DATE, "tx_type": "支出", "amount": 20, "category": "餐饮美食 🍊💳"}]
        study = [{"checkin_date": TEST_DATE, "duration_min": 25}]
        runs = [{"run_date": TEST_DATE, "distance_km": 3, "duration_min": 20}]
        for rows in ([], expenses):
            for month in ("全部", TEST_DATE[:7]):
                with self.subTest(month=month, has_expenses=bool(rows)):
                    with warnings.catch_warnings(record=True) as caught:
                        warnings.simplefilter("always", UserWarning)
                        result = analytics.analyze_expenses(rows, month)
                    self.assert_chart_result(caught, result["trend_chart"], result["category_chart"])
                    if rows:
                        self.assertEqual(result["category_breakdown"][0]["category"], "餐饮美食 🍊💳")
        for study_rows, run_rows in (([], []), (study, runs)):
            with self.subTest(has_checkins=bool(study_rows)):
                with warnings.catch_warnings(record=True) as caught:
                    warnings.simplefilter("always", UserWarning)
                    result = analytics.analyze_checkins(study_rows, run_rows)
                self.assert_chart_result(caught, result["study"]["chart"], result["run"]["chart"])

    def assert_chart_result(self, caught, *charts):
        self.assertEqual([str(w.message) for w in caught if issubclass(w.category, UserWarning)], [])
        for chart in charts:
            prefix, png = chart.split(",", 1)
            self.assertEqual(prefix, "data:image/png;base64")
            with Image.open(io.BytesIO(base64.b64decode(png))) as image:
                self.assertEqual(image.format, "PNG")
                image.verify()


class ReportAndBackupTests(DatabaseCase):
    def setUp(self):
        super().setUp()
        from core import backup_report

        self.report = backup_report
        self.enterContext(patch.object(tempfile, "tempdir", str(self.root)))

    def assert_report_chart(self, report):
        prefix, encoded_png = report["report_chart"].split(",", 1)
        self.assertEqual(prefix, "data:image/png;base64")
        with Image.open(io.BytesIO(base64.b64decode(encoded_png, validate=True))) as chart:
            self.assertEqual(chart.format, "PNG")
            self.assertEqual(chart.convert("RGB").getpixel((0, 0)), (255, 251, 244))
        self.assertTrue(3 <= len(report["highlights"]) <= 5)
        self.assertTrue(all(highlight.strip() for highlight in report["highlights"]))

    def test_empty_report_uses_zero_counts_and_produces_chart(self):
        report = self.report.build_semester_report(self.db_path)
        self.assertEqual(report["running"]["goal_pct"], 0.0)
        self.assertEqual(report["study"]["total_hours"], 0)
        self.assertEqual(report["homework"]["avg_completion_rate"], 0.0)
        self.assertEqual(report["roster"]["student_count"], 0)
        self.assert_report_chart(report)

    def test_report_aggregates_business_tables(self):
        for amount, category, tx_type in ((15, "餐饮美食", "支出"), (25.5, "餐饮美食", "支出"),
                                          (50, "学习教育", "支出"), (100, "其他消费", "收入")):
            database.add_expense({"tx_date": TEST_DATE, "merchant": "测试商户", "amount": amount,
                                  "category": category, "tx_type": tx_type}, self.db_path)
        for subject, duration in (("数据结构", 30), ("数据结构", 30), ("数据库", 120)):
            database.add_study_checkin({"checkin_date": TEST_DATE, "subject": subject, "duration_min": duration}, self.db_path)
        for distance, duration in ((2, 11), (3, 19)):
            database.add_run_checkin({"run_date": TEST_DATE, "distance_km": distance, "duration_min": duration,
                                      "pace_text": "测试配速"}, self.db_path)
        database.update_settings({"semester_run_goal_km": 10, "lulu_intimacy": 65, "lulu_oranges": 7}, self.db_path)
        database.replace_all_students(list(STUDENTS), self.db_path)
        task_id = self.add_task("数据库作业")
        self.add_submission(task_id, "2")
        self.add_submission(task_id, "10")
        self.add_submission(task_id, "")
        self.add_task("数据结构作业")
        self.add_quant_record("跑步执勤", photo_count=2)
        self.add_quant_record("会议签到", photo_count=1)
        self.add_diary("记录一天")

        report = self.report.build_semester_report(self.db_path)
        self.assertEqual(report["expenses"], {"total_amount": 90.5, "count": 3, "top_category": "餐饮美食"})
        self.assertEqual(report["study"], {"total_hours": 3.0, "count": 3, "top_subject": "数据结构"})
        self.assertEqual(report["running"], {"total_km": 5.0, "goal_km": 10.0, "goal_pct": 50.0,
                                             "avg_pace": "6'00\"/km", "count": 2})
        self.assertEqual(report["homework"], {"task_count": 2, "submission_count": 3, "avg_completion_rate": 25.0})
        self.assertEqual(report["quant"], {"activity_count": 2, "photo_count": 3})
        self.assertEqual(report["diary"], {"count": 1})
        self.assertEqual(report["lulu"], {"intimacy": 65, "level_name": "Lv.3 温泉挚友", "oranges": 7})
        self.assertEqual(report["roster"], {"student_count": 4})
        self.assert_report_chart(report)

    def test_backup_includes_wal_commits_and_accurate_metadata(self):
        with closing(sqlite3.connect(self.db_path)) as wal_connection:
            self.assertEqual(wal_connection.execute("PRAGMA journal_mode=WAL").fetchone()[0], "wal")
            self.add_diary("写入 WAL 里的记录")
            payload = self.report.export_full_backup_zip(self.db_path)

        with ZipFile(io.BytesIO(payload)) as archive:
            self.assertCountEqual(archive.namelist(), ["capybara_nest.db", "backup_meta.json"])
            metadata = json.loads(archive.read("backup_meta.json"))
            self.assertEqual(metadata["app_name"], config.APP_NAME)
            self.assertEqual(metadata["version"], config.APP_VERSION)
            self.assertIsInstance(datetime.fromisoformat(metadata["exported_at"]), datetime)
            self.assertEqual(metadata["table_counts"]["mood_diaries"], 1)
            self.assertEqual(metadata["table_counts"]["expenses"], 0)
            snapshot = self.root / "snapshot.db"
            snapshot.write_bytes(archive.read("capybara_nest.db"))

        with closing(sqlite3.connect(snapshot)) as conn:
            self.assertEqual(conn.execute("PRAGMA integrity_check").fetchone(), ("ok",))
            self.assertEqual(conn.execute("SELECT title FROM mood_diaries").fetchone(), ("写入 WAL 里的记录",))

    @staticmethod
    def zip_backup_database(content, member="capybara_nest.db"):
        stream = io.BytesIO()
        with ZipFile(stream, "w") as archive:
            archive.writestr(member, content)
        return stream.getvalue()

    def test_bad_restore_inputs_leave_live_database_and_previous_backup_intact(self):
        self.add_diary("仍应存在")
        before = Path(self.db_path).read_bytes()
        prior_backup = self.root / "capybara_nest.pre_restore.bak"
        prior_backup.write_bytes(b"previous backup")
        incomplete = self.root / "incomplete.db"
        with closing(sqlite3.connect(incomplete)) as conn, conn:
            conn.execute("CREATE TABLE expenses (id INTEGER PRIMARY KEY)")
        incompatible = self.root / "incompatible.db"
        database.init_db(str(incompatible))
        with closing(sqlite3.connect(incompatible)) as conn, conn:
            conn.execute("ALTER TABLE settings RENAME COLUMN value TO incompatible_value")
        fails_migration = self.root / "fails_migration.db"
        database.init_db(str(fails_migration))
        with closing(sqlite3.connect(fails_migration)) as conn, conn:
            conn.execute("ALTER TABLE semesters RENAME COLUMN start_date TO invalid_start_date")
        incomplete_phase2 = self.root / "incomplete_phase2.db"
        database.init_db(str(incomplete_phase2))
        with closing(sqlite3.connect(incomplete_phase2)) as conn, conn:
            conn.execute("ALTER TABLE homework_submissions RENAME COLUMN matched TO invalid_matched")

        cases = {
            "非法 ZIP": b"not zip bytes",
            "数据库成员缺失": self.zip_backup_database(before, "other.db"),
            "同名成员位于上级": self.zip_backup_database(before, "../capybara_nest.db"),
            "数据库内容无效": self.zip_backup_database(b"not a database"),
            "数据库损坏": self.zip_backup_database(before[:500]),
            "核心表缺失": self.zip_backup_database(incomplete.read_bytes()),
            "核心表结构不兼容": self.zip_backup_database(incompatible.read_bytes()),
            "迁移失败": self.zip_backup_database(fails_migration.read_bytes()),
            "已存在的业务表缺列": self.zip_backup_database(incomplete_phase2.read_bytes()),
        }
        for name, payload in cases.items():
            with self.subTest(name=name):
                with self.assertRaises(ValueError):
                    self.report.restore_full_backup_zip(payload, self.db_path)
                self.assertEqual(Path(self.db_path).read_bytes(), before)
                self.assertEqual(prior_backup.read_bytes(), b"previous backup")

    def test_restore_replaces_live_data_and_preserves_pre_restore_snapshot(self):
        self.add_diary("备份里的日记")
        payload = self.report.export_full_backup_zip(self.db_path)
        self.add_diary("恢复前新增的日记")
        pre_restore = self.root / "capybara_nest.pre_restore.bak"
        pre_restore.write_bytes(b"previous backup")
        counts = self.report.restore_full_backup_zip(payload, self.db_path)
        self.assertEqual(counts["mood_diaries"], 1)
        self.assertEqual([row["title"] for row in database.list_mood_diaries(self.db_path)], ["备份里的日记"])
        self.assertTrue(pre_restore.is_file())
        self.assertEqual(len(database.list_mood_diaries(str(pre_restore))), 2)

    def test_restore_migrates_supported_legacy_database(self):
        legacy = self.root / "legacy.db"
        database.init_db(str(legacy))
        with closing(sqlite3.connect(legacy)) as conn, conn:
            conn.execute("ALTER TABLE courses DROP COLUMN semester_id")
            conn.execute("DROP TABLE mood_diaries")
        counts = self.report.restore_full_backup_zip(self.zip_backup_database(legacy.read_bytes()), self.db_path)
        self.assertEqual(counts["mood_diaries"], 0)
        with closing(sqlite3.connect(self.db_path)) as conn:
            self.assertIn("semester_id", [row[1] for row in conn.execute("PRAGMA table_info(courses)")])


class LuluChatTests(DatabaseCase):
    def test_homework_reply_uses_latest_task_and_roster(self):
        database.replace_all_students(list(STUDENTS), self.db_path)
        previous = self.add_task("旧的数据库作业")
        self.add_submission(previous, "2")
        current = self.add_task("计算机网络实验")
        self.add_submission(current, "100")
        self.add_submission(current, "")
        result = lulu_chat.generate_lulu_reply("最近的作业谁没交？")
        self.assert_chat_result(result, "作业联动")
        for value in ("计算机网络实验", "1", "3", "林晓", "陈晨", "王安"):
            self.assertIn(value, result["content"])
        self.assertLess(result["content"].index("林晓"), result["content"].index("陈晨"))

    def test_quant_reply_reports_latest_activity_and_totals(self):
        self.add_quant_record("篮球赛执勤", TEST_DATE, 2)
        self.add_quant_record("搬运仓库", "2026-10-25", 1)
        result = lulu_chat.generate_lulu_reply("文体部照片墙有什么量化条？")
        self.assert_chat_result(result, "量化联动")
        for value in ("篮球赛执勤", "2", "3"):
            self.assertIn(value, result["content"])

    def test_diary_reply_uses_latest_metadata_and_does_not_echo_private_body(self):
        self.add_diary("最近有点累", content="这是私人日记正文")
        self.add_diary("上周的日记", "2026-11-20", "开心")
        result = lulu_chat.generate_lulu_reply("树洞里最近心情怎么样？")
        self.assert_chat_result(result, "树洞联动")
        for value in ("最近有点累", "焦虑"):
            self.assertIn(value, result["content"])
        self.assertNotIn("这是私人日记正文", result["content"])
        self.assertNotIn("上周的日记", result["content"])

    def test_empty_database_returns_a_reply_for_each_new_data_intent(self):
        for message, tag in (("收作业", "作业联动"), ("量化", "量化联动"), ("最近心情", "树洞联动")):
            with self.subTest(message=message):
                result = lulu_chat.generate_lulu_reply(message)
                self.assert_chat_result(result, tag)
                self.assertIn("还", result["content"])

    def test_new_offline_companionship_intents_and_legacy_fortune(self):
        cases = (
            ("期末备考怎么复习？", "备考复习"), ("写代码 debug 卡住了", "调试陪伴"),
            ("最近总在熬夜学习", "晚安贴贴"), ("下雨了，天气好冷", "天气关怀"),
            ("说点水豚冷知识", "水豚冷知识"), ("抽个运势签", "每日运势签"),
        )
        for message, tag in cases:
            with self.subTest(message=message):
                self.assert_chat_result(lulu_chat.generate_lulu_reply(message), tag)

    def test_explicit_legacy_queries_win_over_general_companionship_keywords(self):
        cases = (
            ("水豚，今天有什么课？", "课表联动"),
            ("看看复习打卡", "打卡联动"),
            ("查查写代码花了多少钱", "账单联动"),
            ("点名册", "点名册联动"),
        )
        for message, tag in cases:
            with self.subTest(message=message):
                self.assert_chat_result(lulu_chat.generate_lulu_reply(message), tag)

    def test_diary_reply_adapts_to_mood_and_content(self):
        good, happy_sticker = lulu_chat.generate_diary_lulu_reply("元气满满", "好消息", "考试通过了，好开心")
        worried, worried_sticker = lulu_chat.generate_diary_lulu_reply("焦虑", "睡不着", "备考让我有些紧张")
        tired, tired_sticker = lulu_chat.generate_diary_lulu_reply("平静治愈", "", "最近太累了，总想睡觉")
        neutral, neutral_sticker = lulu_chat.generate_diary_lulu_reply("", "", "")
        self.assertEqual(len({good, worried, tired, neutral}), 4)
        self.assertNotEqual(happy_sticker, worried_sticker)
        for text, sticker in ((good, happy_sticker), (worried, worried_sticker),
                              (tired, tired_sticker), (neutral, neutral_sticker)):
            self.assertTrue(text.strip())
            self.assertIn(sticker, lulu_chat.LULU_STICKERS.values())

    def test_diary_reply_handles_moods_available_in_the_ui(self):
        positive, positive_sticker = lulu_chat.generate_diary_lulu_reply("成就感爆棚", "今日", "完成一件事")
        low, low_sticker = lulu_chat.generate_diary_lulu_reply("轻微emo", "今日", "完成一件事")
        self.assertNotEqual(positive, low)
        self.assertNotEqual(positive_sticker, low_sticker)

    def assert_chat_result(self, result, expected_tag):
        self.assertEqual(set(result), {"content", "sticker", "tag"})
        self.assertEqual(result["tag"], expected_tag)
        self.assertTrue(result["content"].strip())
        self.assertIn(result["sticker"], lulu_chat.LULU_STICKERS.values())


if __name__ == "__main__":
    unittest.main(verbosity=2)
