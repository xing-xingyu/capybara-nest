# -*- coding: utf-8 -*-
"""
离线账单截图 OCR 识别引擎（core/ocr_bill.py）
功能说明：
1. 基于 OpenCV（图像读取与预处理）与 RapidOCR（纯离线中文文字检测与识别引擎），断网即可运行。
2. 自动区分微信账单截图与支付宝账单截图，并自动过滤顶部状态栏与底部悬浮导航栏。
3. 基于空间坐标聚类（嵌套循环匹配右侧金额锚点与左侧商户/分类/时间文本框），精准还原每一条交易。
4. 智能识别非真实消费项：
   - 无正负号的“转入零钱通 / 零钱通转出 / 余额充值”自动标记为内部资金流转，默认不勾选；
   - 带“对方已退还 / 已全额退款”的记录自动标记提醒，默认不勾选；
   - 支持支付宝“今天 / 昨天 HH:MM”相对日期自动换算；
   - 支持商户关键词分类纠偏（如将“高校食堂”从“教育培训”自动纠正为“餐饮美食”）。
"""

import re
from datetime import date, timedelta
from typing import Any, Dict, List, Optional, Tuple

import cv2
import numpy as np
from rapidocr_onnxruntime import RapidOCR

from core.config import CATEGORY_KEYWORD_RULES, EXPENSE_CATEGORIES

# 单例缓存 RapidOCR 引擎，避免每次识别重复加载 ONNX 模型造成卡顿
_OCR_ENGINE: Optional[RapidOCR] = None


def get_ocr_engine() -> RapidOCR:
    """懒加载并复用离线 RapidOCR 引擎实例。"""
    global _OCR_ENGINE
    if _OCR_ENGINE is None:
        _OCR_ENGINE = RapidOCR()
    return _OCR_ENGINE


def infer_category(merchant: str, platform_category: str = "") -> str:
    """
    智能分类推断函数：
    1. 优先依据商户名称中的高频校园/生活关键词匹配（可纠正支付宝将食堂误标为教育培训的问题）；
    2. 若未命中商户关键词，再参考支付宝自带分类映射到系统标准分类；
    3. 兜底返回“其他消费”。
    """
    merchant_text = (merchant or "").strip()
    for std_cat, keywords in CATEGORY_KEYWORD_RULES:
        for kw in keywords:
            if kw in merchant_text:
                return std_cat

    # 支付宝自带分类到标准分类的映射字典
    alipay_map = {
        "餐饮美食": "餐饮美食",
        "交通出行": "交通出行",
        "日用百货": "日用百货",
        "教育培训": "学习教育",
        "文化休闲": "娱乐社交",
        "服饰装扮": "日用百货",
        "运动户外": "运动健康",
        "医疗健康": "运动健康",
        "通讯物流": "话费通讯",
        "转账红包": "红包转账",
        "账户存取": "其他消费",
    }
    if platform_category in alipay_map:
        return alipay_map[platform_category]
    if platform_category in EXPENSE_CATEGORIES:
        return platform_category
    return "其他消费"


def _read_image_unicode(image_path: str) -> np.ndarray:
    """兼容 Windows 中文路径的 OpenCV 图像读取函数。"""
    data = np.fromfile(image_path, dtype=np.uint8)
    img = cv2.imdecode(data, cv2.IMREAD_COLOR)
    if img is None:
        raise ValueError(f"无法读取图像文件：{image_path}")
    return img


def _preprocess_for_ocr(img: np.ndarray) -> np.ndarray:
    """
    OpenCV 轻度预处理：
    - 若截图宽度过大或过小，按比例适度缩放以兼顾速度与文字清晰度；
    - 保持彩色三通道（便于清晰识别浅灰时间文字与金色收入数字）。
    """
    h, w = img.shape[:2]
    if w > 1200:
        scale = 1080.0 / w
        img = cv2.resize(img, (int(w * scale), int(h * scale)), interpolation=cv2.INTER_AREA)
    elif w < 500:
        scale = 750.0 / w
        img = cv2.resize(img, (int(w * scale), int(h * scale)), interpolation=cv2.INTER_CUBIC)
    return img


def _normalize_amount_text(raw: str) -> Optional[Tuple[str, float, str]]:
    """
    解析金额字符串，返回 (原始符号: '-'/'+'/'', 绝对金额, 交易类型)。
    说明：统一处理全角减号 '－'/'−'、误识别的 '¥' 或逗号。
    """
    cleaned = raw.strip().replace("¥", "").replace("￥", "").replace(",", "").replace(" ", "")
    cleaned = cleaned.replace("−", "-").replace("—", "-").replace("–", "-").replace("－", "-")
    m = re.fullmatch(r"([+\-]?)(\d+\.\d{2})", cleaned)
    if not m:
        return None
    sign = m.group(1)
    amount = round(float(m.group(2)), 2)
    if sign == "+":
        tx_type = "收入"
    elif sign == "-":
        tx_type = "支出"
    else:
        tx_type = "内部流转"
    return sign, amount, tx_type


def _parse_time_text(
    text: str,
    header_year: int,
    header_month: int,
    ref_today: Optional[date] = None,
) -> Optional[Tuple[str, str]]:
    """
    解析微信或支付宝账单中的日期时间文本，返回 (YYYY-MM-DD, HH:MM)。
    支持格式：
    - 微信：`11月30日 19:06`、`12月7日 01:03`
    - 支付宝：`12-05 18:07`、`今天 19:58`、`昨天 20:10`
    """
    ref_today = ref_today or date.today()
    s = text.strip().replace("：", ":")

    # 1. 微信格式：MM月DD日 HH:MM
    m_wx = re.search(r"(\d{1,2})\s*月\s*(\d{1,2})\s*日\s*(\d{1,2}:\d{2})", s)
    if m_wx:
        mm = int(m_wx.group(1))
        dd = int(m_wx.group(2))
        hhmm = m_wx.group(3)
        year = header_year
        # 跨年保护：若顶部显示 1 月但条目是 12 月，年份减 1
        if header_month == 1 and mm == 12:
            year -= 1
        return f"{year:04d}-{mm:02d}-{dd:02d}", hhmm.zfill(5)

    # 2. 支付宝相对日期：今天 / 昨天 HH:MM
    m_rel = re.search(r"(今天|昨天)\s*(\d{1,2}:\d{2})", s)
    if m_rel:
        target = ref_today if m_rel.group(1) == "今天" else ref_today - timedelta(days=1)
        return target.strftime("%Y-%m-%d"), m_rel.group(2).zfill(5)

    # 3. 支付宝格式：MM-DD HH:MM（兼容 OCR 省略空格输出如 12-0518:07）
    m_ali = re.search(r"(\d{1,2})-(\d{1,2})\s*(\d{1,2}:\d{2})", s)
    if m_ali:
        mm = int(m_ali.group(1))
        dd = int(m_ali.group(2))
        hhmm = m_ali.group(3)
        year = header_year
        if header_month == 1 and mm == 12:
            year -= 1
        return f"{year:04d}-{mm:02d}-{dd:02d}", hhmm.zfill(5)

    return None


def _is_noise_line(text: str) -> bool:
    """过滤非交易文本（如底部导航栏、状态栏、按钮文字）。"""
    t = text.strip()
    noise_exact = {
        "全部", "支出", "转账", "退款", "订单", "筛选", "列表", "分析", "记账",
        "账单", "筛选交易", "查找交易", "收支统计", "收支分析", "搜索交易记录",
    }
    if t in noise_exact:
        return True
    if any(k in t for k in ("搜索交易记录", "收支统计", "收支分析", "贴纸")):
        return True
    if re.fullmatch(r"支出[¥￥]?\d+(\.\d+)?.*", t) or re.fullmatch(r"收入[¥￥]?\d+(\.\d+)?.*", t):
        return True
    return False


def parse_bill_screenshot(
    image_path: str,
    ref_today: Optional[date] = None,
) -> Dict[str, Any]:
    """
    核心离线 OCR 账单截图解析入口：
    读取微信或支付宝账单截图，返回平台类型、顶部月度汇总及逐条结构化交易列表。
    """
    ref_today = ref_today or date.today()
    img = _read_image_unicode(image_path)
    img = _preprocess_for_ocr(img)
    img_h, img_w = img.shape[:2]

    engine = get_ocr_engine()
    ocr_result, _ = engine(img)

    if not ocr_result:
        return {
            "platform": "未知",
            "header_month": ref_today.strftime("%Y-%m"),
            "summary_text": "",
            "items": [],
            "raw_count": 0,
        }

    # 将 RapidOCR 返回的 [[box, text, score], ...] 规整为带中心坐标的字典列表
    # 若某条超长商户名与右侧金额被 OCR 合并在同一个文本框（如“零食有鸣... -18.69”），自动拆分为左右两个框
    boxes: List[Dict[str, Any]] = []
    for entry in ocr_result:
        pts, text, score = entry[0], str(entry[1]).strip(), float(entry[2])
        if not text or score < 0.35:
            continue
        xs = [float(p[0]) for p in pts]
        ys = [float(p[1]) for p in pts]
        x1, x2 = min(xs), max(xs)
        y1, y2 = min(ys), max(ys)

        # 检测“超长商户名 + 右侧金额”合并框（仅当右边缘靠近屏幕右侧且非头部汇总栏）
        m_merged = re.search(r"^(.*?\S)\s*([+\-−—–－]\d+\.\d{2})$", text)
        if m_merged and x2 > img_w * 0.78 and x1 < img_w * 0.45 and not ("支出" in text and "收入" in text):
            left_txt = m_merged.group(1).strip()
            right_txt = m_merged.group(2).strip()
            split_x = img_w * 0.76
            boxes.append(
                {
                    "text": left_txt,
                    "score": score,
                    "x1": x1,
                    "x2": split_x,
                    "y1": y1,
                    "y2": y2,
                    "xc": (x1 + split_x) / 2.0,
                    "yc": (y1 + y2) / 2.0,
                    "h": y2 - y1,
                }
            )
            boxes.append(
                {
                    "text": right_txt,
                    "score": score,
                    "x1": split_x,
                    "x2": x2,
                    "y1": y1,
                    "y2": y2,
                    "xc": (split_x + x2) / 2.0,
                    "yc": (y1 + y2) / 2.0,
                    "h": y2 - y1,
                }
            )
        else:
            boxes.append(
                {
                    "text": text,
                    "score": score,
                    "x1": x1,
                    "x2": x2,
                    "y1": y1,
                    "y2": y2,
                    "xc": (x1 + x2) / 2.0,
                    "yc": (y1 + y2) / 2.0,
                    "h": y2 - y1,
                }
            )

    # 1. 自动识别平台（微信 vs 支付宝）
    all_text = " ".join(b["text"] for b in boxes)
    if any(k in all_text for k in ("搜索交易记录", "收支分析", "贴纸", "账户存取", "餐饮美食")):
        platform = "支付宝"
    elif any(k in all_text for k in ("筛选交易", "查找交易", "收支统计", "零钱通", "微信红包")):
        platform = "微信"
    else:
        platform = "支付宝" if "今天" in all_text else "微信"

    # 2. 提取顶部月份栏（如 2026年12月）与头部截止 y 坐标
    header_year = ref_today.year
    header_month = ref_today.month
    header_bottom_y = img_h * 0.14
    summary_parts: List[str] = []

    for b in boxes:
        if b["yc"] > img_h * 0.32:
            continue
        m_ym = re.search(r"(20\d{2})\s*年\s*(\d{1,2})\s*月", b["text"])
        if m_ym:
            header_year = int(m_ym.group(1))
            header_month = int(m_ym.group(2))
            header_bottom_y = max(header_bottom_y, b["y2"] + img_h * 0.015)
        if ("支出" in b["text"] or "收入" in b["text"]) and any(ch.isdigit() for ch in b["text"]):
            summary_parts.append(b["text"])
            header_bottom_y = max(header_bottom_y, b["y2"] + img_h * 0.015)

    # 3. 底部裁剪阈值（支付宝底部有悬浮导航栏“列表/分析/记账”，需过滤）
    footer_top_y = img_h * (0.875 if platform == "支付宝" else 0.965)

    # 4. 筛选交易正文区域内的所有右侧金额锚点
    anchors: List[Dict[str, Any]] = []
    for b in boxes:
        if not (header_bottom_y < b["yc"] < footer_top_y):
            continue
        if b["xc"] < img_w * 0.62:
            continue
        parsed_amt = _normalize_amount_text(b["text"])
        if parsed_amt is not None:
            sign, amount, tx_type = parsed_amt
            anchors.append(
                {
                    "box": b,
                    "sign": sign,
                    "amount": amount,
                    "tx_type": tx_type,
                    "yc": b["yc"],
                    "y1": b["y1"],
                    "y2": b["y2"],
                }
            )

    anchors.sort(key=lambda a: a["yc"])

    # 估计平均行高，用于精确切分相邻交易行的上下边界
    if len(anchors) >= 2:
        gaps = [anchors[i + 1]["yc"] - anchors[i]["yc"] for i in range(len(anchors) - 1)]
        gaps_valid = [g for g in gaps if g > img_h * 0.04]
        avg_row_h = float(np.median(gaps_valid)) if gaps_valid else img_h * 0.10
    else:
        avg_row_h = img_h * 0.11

    # 5. 使用嵌套循环将每个金额锚点与对应的左侧商户/分类/时间、右侧状态标签进行匹配
    parsed_items: List[Dict[str, Any]] = []
    for idx, anc in enumerate(anchors):
        top_bound = max(
            header_bottom_y,
            anc["y1"] - avg_row_h * 0.28,
            (anchors[idx - 1]["yc"] + avg_row_h * 0.65) if idx > 0 else header_bottom_y,
        )
        if idx + 1 < len(anchors):
            bottom_bound = min(
                footer_top_y,
                anchors[idx + 1]["y1"] - avg_row_h * 0.16,
            )
        else:
            bottom_bound = min(footer_top_y, anc["yc"] + avg_row_h * 0.82)

        left_boxes: List[Dict[str, Any]] = []
        right_status_texts: List[str] = []

        for b in boxes:
            if b is anc["box"]:
                continue
            if not (top_bound <= b["yc"] <= bottom_bound):
                continue
            if _is_noise_line(b["text"]):
                continue
            # 过滤最左侧头像图标内部可能误识的极短字母（如可口可乐/IOT 图标字）
            if b["x2"] < img_w * 0.17:
                continue
            if b["xc"] < img_w * 0.68:
                left_boxes.append(b)
            elif b["xc"] >= img_w * 0.62 and b["yc"] > anc["yc"]:
                right_status_texts.append(b["text"])

        left_boxes.sort(key=lambda b: (b["yc"], b["x1"]))
        if not left_boxes:
            continue

        # 拆解左侧行：日期时间行、支付宝自带分类行、商户主名称
        tx_date = f"{header_year:04d}-{header_month:02d}-01"
        tx_time = "00:00"
        platform_cat = ""
        merchant_parts: List[str] = []

        known_alipay_cats = {
            "餐饮美食", "交通出行", "日用百货", "教育培训", "账户存取",
            "文化休闲", "服饰装扮", "运动户外", "医疗健康", "通讯物流",
            "转账红包", "生活服务", "数码电器", "美容美发", "酒店旅游",
        }

        for lb in left_boxes:
            txt = lb["text"].strip()
            t_res = _parse_time_text(txt, header_year, header_month, ref_today)
            if t_res:
                tx_date, tx_time = t_res
                continue
            if platform == "支付宝" and txt in known_alipay_cats:
                platform_cat = txt
                continue
            merchant_parts.append(txt)

        merchant = "".join(merchant_parts).strip()
        if not merchant:
            continue

        status_note = " / ".join(right_status_texts).strip()
        tx_type = anc["tx_type"]
        amount = anc["amount"]

        # 智能判断是否默认选中导入（过滤零钱通/余额充值等内部流转及已退款交易）
        default_selected = True
        skip_reason = ""

        # 仅当分类为“账户存取”或商户包含明确内部资金流转词时才判定为内部流转，
        # 避免普通商户因 OCR 漏掉细小负号而被误跳过（如尚旺餐饮店 -167.97）
        is_internal = (
            platform_cat == "账户存取"
            or any(k in merchant for k in ("零钱通", "余额充值", "余额提现", "提现", "信用卡还款", "零钱提现"))
        )
        # 兼容 OCR 将“已”误识为“己”或将“全额退款”误识为“全题退款”
        is_refunded = any(k in status_note for k in ("退还", "退款"))

        if tx_type == "内部流转":
            tx_type = "支出"

        if is_internal:
            default_selected = False
            skip_reason = "内部资金流转（默认跳过）"
        elif is_refunded:
            default_selected = False
            skip_reason = "已退款/退还（默认跳过）"
        elif tx_type == "收入" and "退款" in merchant:
            default_selected = False
            skip_reason = "退款入账（默认跳过）"

        category = infer_category(merchant, platform_cat)

        parsed_items.append(
            {
                "tx_date": tx_date,
                "tx_time": tx_time,
                "merchant": merchant,
                "amount": amount,
                "tx_type": tx_type,
                "category": category,
                "platform": platform,
                "platform_category": platform_cat,
                "note": status_note,
                "default_selected": default_selected,
                "skip_reason": skip_reason,
            }
        )

    return {
        "platform": platform,
        "header_month": f"{header_year:04d}-{header_month:02d}",
        "summary_text": " ".join(summary_parts),
        "items": parsed_items,
        "raw_count": len(boxes),
    }
