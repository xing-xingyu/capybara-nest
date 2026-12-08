# -*- coding: utf-8 -*-
"""文体部量化条活动目录与原图归档。"""

import os
from datetime import date
from pathlib import Path
from typing import Tuple

from .config import DATA_DIR, QUANT_TAGS
from .homework_utils import (
    _clean_upload_filename,
    _ensure_archive_folder,
    _write_archive_file,
    open_local_folder,
    sanitize_filename,
)


QUANT_ACTIVITY_TAGS = QUANT_TAGS
_IMAGE_EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp", ".gif", ".bmp"}

__all__ = [
    "QUANT_ACTIVITY_TAGS",
    "format_quant_folder_name",
    "ensure_quant_folder",
    "save_quant_image_bytes",
    "open_local_folder",
]


def format_quant_folder_name(activity_date: str, activity_name: str) -> str:
    """用不带前导零的月份和日期拼接活动名称。"""
    date_text = activity_date.strip()
    try:
        activity_day = date.fromisoformat(date_text)
        if activity_day.isoformat() != date_text:
            raise ValueError
    except ValueError as exc:
        raise ValueError("活动日期须为有效的 YYYY-MM-DD 日期。") from exc

    name = sanitize_filename(activity_name)
    if not name:
        raise ValueError("请输入有效的活动名称。")
    return f"{activity_day.month}月{activity_day.day}日{name}"


def ensure_quant_folder(root_dir: str, activity_date: str, activity_name: str) -> Tuple[str, str]:
    """创建量化条活动目录，根目录不可用时存入 data/quant。"""
    folder_name = format_quant_folder_name(activity_date, activity_name)
    folder = _ensure_archive_folder(root_dir, folder_name, Path(DATA_DIR) / "quant")
    return folder_name, str(folder)


def save_quant_image_bytes(
    folder_path: str, original_filename: str, raw_bytes: bytes
) -> Tuple[str, str]:
    """校验图片后缀，原样保存图片字节并自动处理重名。"""
    filename = _clean_upload_filename(original_filename, "图片")
    extension = os.path.splitext(filename)[1]
    if not extension:
        filename += ".jpg"
    elif extension.lower() not in _IMAGE_EXTENSIONS:
        raise ValueError("量化条图片须为 JPG、JPEG、PNG、WebP、GIF 或 BMP 格式。")
    saved_path = _write_archive_file(folder_path, filename, raw_bytes)
    return saved_path.name, str(saved_path)
