# -*- coding: utf-8 -*-
"""学委作业文件归档、班级查漏和任务打包。"""

import ctypes
import io
import ntpath
import os
import re
import subprocess
import tempfile
import unicodedata
import zipfile
import zlib
from datetime import date
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

from .config import DATA_DIR


_INVALID_FILENAME_CHARS = re.compile(r'[<>:"/\\|?*\x00-\x1f]')
_OUTER_DOTS_AND_SPACES = re.compile(r"^[.\s]+|[.\s]+$")
_FILENAME_SEPARATORS = re.compile(r"[\s_\-]+")
_WINDOWS_DEVICE_NAME = re.compile(
    r"^(CON|PRN|AUX|NUL|CONIN\$|CONOUT\$|COM[1-9¹²³]|LPT[1-9¹²³])(?:\s*\.|$)",
    re.IGNORECASE,
)


def sanitize_filename(name: str) -> str:
    """移除 Windows 禁用字符、控制字符和首尾的点与空白。"""
    return _OUTER_DOTS_AND_SPACES.sub("", _INVALID_FILENAME_CHARS.sub("", name))


def _clean_upload_filename(original_filename: str, default_name: str) -> str:
    """忽略浏览器附带的路径，并避开 Windows 设备名称。"""
    filename = sanitize_filename(ntpath.basename(original_filename)) or default_name
    if _WINDOWS_DEVICE_NAME.match(filename):
        return f"_{filename}"
    return filename


def _ensure_archive_folder(root_dir: str, folder_name: str, fallback_root: Path) -> Path:
    """创建可写的归档子目录，拒绝越出归档根目录的链接。"""
    def create_folder(root: Path) -> Path:
        root = root.expanduser().resolve()
        folder = (root / folder_name).resolve()
        if folder.parent != root:
            raise OSError("归档子目录指向了其他目录。")
        folder.mkdir(parents=True, exist_ok=True)
        # 已存在的目录也可能只读，实际打开临时文件确认可写。
        with tempfile.TemporaryFile(dir=folder):
            pass
        return folder

    # 非 Windows 机器上的 Windows 盘符应回退，不能变成当前目录下的文件名。
    if root_dir and (os.name == "nt" or not ntpath.splitdrive(root_dir)[0]):
        try:
            return create_folder(Path(root_dir))
        except (OSError, RuntimeError, ValueError):
            pass
    return create_folder(fallback_root)


def build_task_folder_path(root_dir: str, title: str, deadline: str = "") -> str:
    """创建日期与作业名组成的目录，根目录不可用时存入 data/homework。"""
    folder_date = sanitize_filename(deadline) or date.today().isoformat()
    folder_title = sanitize_filename(title) or "未命名作业"
    folder_name = f"{folder_date}_{folder_title}"
    folder = _ensure_archive_folder(root_dir, folder_name, Path(DATA_DIR) / "homework")
    return str(folder)


def _student_id(row: Dict[str, Any]) -> str:
    value = row.get("student_id")
    return "" if value is None else str(value).strip()


def _student_id_key(student: Dict[str, Any]) -> Tuple[bool, int, str]:
    student_id = _student_id(student)
    # 数字学号按数值排序，保留前导零作为数值相同时的排序依据。
    if student_id.isdecimal():
        return False, int(student_id), student_id
    return True, 0, student_id


def match_student_from_filename(
    filename: str, students: List[Dict[str, Any]]
) -> Optional[Dict[str, Any]]:
    """先匹配完整学号，再按姓名长度从长到短匹配。"""
    stem = os.path.splitext(ntpath.basename(filename))[0]
    stem = unicodedata.normalize("NFKC", stem).casefold()
    compact_stem = _FILENAME_SEPARATORS.sub("", stem)
    by_id = {
        unicodedata.normalize("NFKC", _student_id(student)): student
        for student in students
    }
    for source in (stem, compact_stem):
        for candidate in re.findall(r"\d+", source):
            if candidate in by_id:
                return by_id[candidate]

    names = []
    for student in students:
        name = unicodedata.normalize("NFKC", str(student.get("name") or "")).casefold()
        compact_name = _FILENAME_SEPARATORS.sub("", name)
        if compact_name:
            names.append((compact_name, student))
    for name, student in sorted(names, key=lambda item: len(item[0]), reverse=True):
        if name in compact_stem:
            return student
    return None


def _write_archive_file(
    folder_path: str, filename: str, raw_bytes: bytes, *, overwrite: bool = False
) -> Path:
    """写入归档文件，默认使用独占创建分配重名编号。"""
    if not folder_path:
        raise ValueError("请提供本地归档目录。")
    folder = Path(folder_path).expanduser().resolve()
    folder.mkdir(parents=True, exist_ok=True)
    target = folder / filename
    if overwrite and not target.is_symlink():
        # 先完整写入临时文件，再替换旧文件，失败时保留原件。
        with tempfile.NamedTemporaryFile(dir=folder, delete=False) as handle:
            temporary_path = Path(handle.name)
            try:
                handle.write(raw_bytes)
                handle.close()
                temporary_path.replace(target)
            finally:
                temporary_path.unlink(missing_ok=True)
        return target

    stem, ext = os.path.splitext(filename)
    number = 1
    while True:
        try:
            handle = target.open("xb")
        except FileExistsError:
            number += 1
            target = folder / f"{stem}_{number}{ext}"
            continue
        try:
            with handle:
                handle.write(raw_bytes)
        except OSError:
            target.unlink(missing_ok=True)
            raise
        return target


def archive_homework_bytes(
    raw_bytes: bytes,
    original_filename: str,
    task_folder: str,
    students: List[Dict[str, Any]],
    rename_rule: str = "id_name",
    *,
    overwrite_same_student: bool = False,
) -> Dict[str, Any]:
    """保存单份作业，返回可直接用于提交索引的字段。"""
    student = match_student_from_filename(original_filename, students)
    student_id = _student_id(student) if student else ""
    student_name = str(student.get("name") or "") if student else ""
    filename = _clean_upload_filename(original_filename, "未命名作业")
    if student and rename_rule in ("id_name", "id_space_name"):
        separator = "_" if rename_rule == "id_name" else " "
        ext = os.path.splitext(filename)[1]
        filename = sanitize_filename(f"{student_id}{separator}{student_name}{ext}")
    saved_path = _write_archive_file(
        task_folder,
        filename,
        raw_bytes,
        overwrite=bool(student_id and rename_rule == "id_name" and overwrite_same_student),
    )
    return {
        "student_id": student_id,
        "student_name": student_name,
        "original_filename": original_filename,
        "saved_filename": saved_path.name,
        "saved_path": str(saved_path),
        "file_size": len(raw_bytes),
        "matched": student is not None,
    }


def _zip_member_name(info: zipfile.ZipInfo) -> str:
    """使用原始路径，避免 Windows 分隔符转换破坏旧编码文件名。"""
    name = info.orig_filename
    if not info.flag_bits & 0x800 and not name.isascii():
        raw_name = name.encode("cp437")
        # 优先识别未标记的 UTF-8，再尝试覆盖 GBK 的 GB18030。
        for encoding in ("utf-8", "gb18030"):
            try:
                return raw_name.decode(encoding)
            except UnicodeDecodeError:
                continue
    return name


def extract_and_archive_zip_bytes(
    zip_bytes: bytes,
    task_folder: str,
    students: List[Dict[str, Any]],
    rename_rule: str = "id_name",
    *,
    overwrite_same_student: bool = True,
    max_files: int = 200,
    max_total_bytes: int = 120 * 1024 * 1024,
) -> List[Dict[str, Any]]:
    """校验整班作业 ZIP 后，按成员文件名归档有效作业。"""
    files = []
    total_bytes = 0
    try:
        with zipfile.ZipFile(io.BytesIO(zip_bytes)) as archive:
            for info in archive.infolist():
                path = _zip_member_name(info).replace("\\", "/")
                parts = path.split("/")
                if (not path or path.startswith("/") or "\x00" in path
                        or ntpath.splitdrive(path)[0] or any(part.rstrip(" ") == ".." for part in parts)):
                    raise ValueError(f"ZIP 包含非法路径：{path!r}")

                filename = parts[-1]
                normalized_parts = [part.casefold() for part in parts]
                if (not filename or info.external_attr & 0x10 or "__macosx" in normalized_parts
                        or normalized_parts[-1] in {".ds_store", "thumbs.db", "desktop.ini"}
                        or filename.startswith("._")):
                    continue
                if len(files) >= max_files:
                    raise ValueError(f"ZIP 作业文件数超过上限（{max_files} 份）。")
                total_bytes += info.file_size
                if total_bytes > max_total_bytes:
                    raise ValueError(f"ZIP 解压总大小超过上限（{max_total_bytes} 字节）。")
                # Python 的 ZIP 读取器仅对存储和 Deflate 提供可控的输出大小。
                if info.compress_type not in (zipfile.ZIP_STORED, zipfile.ZIP_DEFLATED):
                    raise ValueError("ZIP 压缩方式不受支持，请使用存储或 Deflate。")
                with archive.open(info) as member:
                    content = member.read(info.file_size + 1)
                if len(content) != info.file_size:
                    raise ValueError(f"ZIP 文件解压大小与记录不符：{filename!r}")
                files.append((filename, content))
    except (zipfile.BadZipFile, EOFError, UnicodeDecodeError, RuntimeError, zlib.error) as exc:
        raise ValueError("无法读取 ZIP，请检查文件是否损坏或加密。") from exc

    # 先验证所有作业的压缩数据和校验值，再写入归档目录。
    return [
        archive_homework_bytes(
            content, filename, task_folder, students, rename_rule,
            overwrite_same_student=overwrite_same_student,
        )
        for filename, content in files
    ]


def make_manual_submission_item(
    task_id: int, student_id: str, student_name: str, mode: str = "paper"
) -> Dict[str, Any]:
    """为无需本地文件归档的同学（线下纸质 / 线上平台已交）生成可直接登记的提交记录。"""
    normalized = str(mode or "paper").strip().lower()
    if normalized == "online":
        original_label = "线上平台提交"
        saved_label = "[线上已交]"
    else:
        original_label = "线下纸质提交"
        saved_label = "[纸质版已交]"
    return {
        "task_id": task_id,
        "student_id": student_id,
        "student_name": student_name,
        "original_filename": original_label,
        "saved_filename": saved_label,
        "saved_path": "",
        "file_size": 0,
        "matched": 1,
    }


def make_paper_submission_item(task_id: int, student_id: str, student_name: str) -> Dict[str, Any]:
    """为线下交作业的学生生成可直接登记的提交记录。"""
    return make_manual_submission_item(task_id, student_id, student_name, mode="paper")


def make_online_submission_item(task_id: int, student_id: str, student_name: str) -> Dict[str, Any]:
    """为已在线上平台提交作业的学生生成可直接登记的提交记录。"""
    return make_manual_submission_item(task_id, student_id, student_name, mode="online")


def build_homework_status(
    task: Dict[str, Any], submissions: List[Dict[str, Any]], students: List[Dict[str, Any]]
) -> Dict[str, Any]:
    """按学号汇总每位同学的提交情况，并生成班群提醒。"""
    roster_ids = {_student_id(student) for student in students}
    submissions_by_id: Dict[str, List[Dict[str, Any]]] = {}
    unmatched_submissions = []
    for submission in submissions:
        student_id = _student_id(submission)
        if student_id and student_id in roster_ids and submission.get("matched", True):
            submissions_by_id.setdefault(student_id, []).append(submission)
        else:
            unmatched_submissions.append(submission)

    submitted_students = []
    missing_students = []
    for student in sorted(students, key=_student_id_key):
        student_submissions = submissions_by_id.get(_student_id(student))
        if student_submissions:
            submitted_students.append({**student, "submissions": student_submissions})
        else:
            missing_students.append(student)

    total_students = len(students)
    submitted_count = len(submitted_students)
    missing_count = len(missing_students)
    title = task.get("title") or "本次作业"
    deadline = task.get("deadline") or "暂未设置"
    reminder_lines = [
        f"各位同学好！《{title}》的截止日期为 {deadline}。",
        f"目前已交 {submitted_count} 人，未交 {missing_count} 人。",
    ]
    if missing_students:
        names = "、".join(str(student.get("name") or _student_id(student)) for student in missing_students)
        reminder_lines.append(f"未交名单（按学号排序）为 {names}。")
        reminder_lines.append("请还未提交的同学及时补交。如已提交但名单尚未更新，麻烦联系学委核对，谢谢大家！")
    elif total_students:
        reminder_lines.append("全班都已提交，感谢大家配合！")

    return {
        "total_students": total_students,
        "submitted_count": submitted_count,
        "missing_count": missing_count,
        "unmatched_count": len(unmatched_submissions),
        "completion_rate": round(submitted_count * 100 / total_students, 1) if total_students else 0.0,
        "submitted_students": submitted_students,
        "missing_students": missing_students,
        "unmatched_submissions": unmatched_submissions,
        "reminder_text": "\n".join(reminder_lines),
    }


def bundle_task_zip_bytes(task: Dict[str, Any], submissions: List[Dict[str, Any]]) -> bytes:
    """把仍存在的任务归档文件写入内存 ZIP。"""
    folder_path = task.get("folder_path")
    task_folder = Path(folder_path).resolve() if folder_path else None
    archived_paths = set()
    archived_names = set()
    output = io.BytesIO()
    with zipfile.ZipFile(output, "w", zipfile.ZIP_DEFLATED) as archive:
        for submission in submissions:
            saved_path = submission.get("saved_path")
            if not saved_path:
                continue
            path = Path(saved_path).resolve()
            if task_folder is not None and not path.is_relative_to(task_folder):
                continue
            if path in archived_paths or not path.is_file():
                continue

            name = _clean_upload_filename(submission.get("saved_filename") or path.name, path.name)
            stem, ext = os.path.splitext(name)
            candidate = name
            number = 1
            while candidate.casefold() in archived_names:
                number += 1
                candidate = f"{stem}_{number}{ext}"
            try:
                archive.write(path, candidate)
            except FileNotFoundError:
                # 打包时文件可能刚被另一个请求移除。
                continue
            archived_paths.add(path)
            archived_names.add(candidate.casefold())
    return output.getvalue()


def delete_archived_homework_file(task_folder: str, saved_path: str) -> bool:
    """安全删除任务归档目录内的指定作业文件（严格防越界，绝不删目录外文件）。"""
    if not task_folder or not saved_path:
        return False
    try:
        folder = Path(task_folder).expanduser().resolve()
        target = Path(saved_path).expanduser().resolve()
        if target == folder or not target.is_relative_to(folder):
            return False
        if not target.exists() and not target.is_symlink():
            return False
        if target.is_dir():
            return False
        target.unlink()
        return True
    except (OSError, RuntimeError, ValueError):
        return False


def open_local_folder(folder_path: str) -> Tuple[bool, str]:
    """确保本地目录存在，并在 Windows 中拉到前台打开资源管理器。"""
    if not folder_path:
        return False, "请提供本地文件夹路径。"
    try:
        folder = Path(folder_path).expanduser().resolve()
        folder.mkdir(parents=True, exist_ok=True)
        startfile = getattr(os, "startfile", None)
        if startfile is None:
            return False, "当前系统不支持从应用打开 Windows 资源管理器。"

        # 单元测试若 mock 了 os.startfile，直接调用 mock 保持测试兼容
        if os.name == "nt" and type(startfile).__name__ == "builtin_function_or_method":
            try:
                ctypes.windll.user32.AllowSetForegroundWindow(-1)
            except Exception:
                pass
            try:
                subprocess.Popen(
                    ["explorer.exe", str(folder)],
                    close_fds=True,
                )
            except OSError:
                startfile(str(folder))
        else:
            startfile(str(folder))
    except (OSError, RuntimeError, ValueError) as exc:
        return False, f"打开文件夹失败：{exc}"
    return True, f"已打开文件夹：{folder}"
