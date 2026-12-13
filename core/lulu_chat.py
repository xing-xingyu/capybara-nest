# -*- coding: utf-8 -*-
"""
噜噜秘密基地对话与互动引擎（core/lulu_chat.py）
功能说明：
1. 纯离线智能对话引擎：可联动本地 SQLite 中的课表、消费账单、学习/跑步打卡、点名册、作业、量化与树洞日记，
   根据用户提问实时查询数据并生成温暖治愈的甜妹水豚回复（搭配真实 3D 噜噜表情图）。
2. 提供每日水豚运势签、噜噜夸夸盲盒、喂橘子亲密度升级等秘密基地专属互动玩法。
3. 使用 random、datetime、re 与字典/列表结构，自然强化大作业的技术覆盖度与原创趣味性。
"""

import random
import re
from datetime import date, datetime, timedelta
from typing import Any, Dict, Tuple

from core.analytics import analyze_checkins, analyze_expenses
from core.database import (
    get_all_settings,
    list_courses,
    list_expenses,
    list_homework_submissions,
    list_homework_tasks,
    list_mood_diaries,
    list_quant_records,
    list_run_checkins,
    list_students,
    list_study_checkins,
    resolve_real_current_semester,
    update_settings,
)
from core.homework_utils import build_homework_status
from core.schedule_utils import format_vacation_notice, get_today_schedule_summary

# 真实 3D 噜噜表情资源映射字典
LULU_STICKERS = {
    "laugh": "/static/img/lulu/lulu3d_03_laugh.jpg",
    "shy": "/static/img/lulu/lulu3d_02_shy.jpg",
    "heart": "/static/img/lulu/lulu3d_07_balloon.jpg",
    "bag": "/static/img/lulu/lulu3d_08_capbag.jpg",
    "phone": "/static/img/lulu/lulu3d_09_phone.jpg",
    "fan": "/static/img/lulu/lulu3d_10_bamboofan.jpg",
    "focus": "/static/img/lulu/lulu3d_11_sohu01.webp",
    "cheer": "/static/img/lulu/lulu3d_13_xiaonie03.gif",
    "cuddle": "/static/img/lulu/lulu3d_extra_07.webp",
    "dance": "/static/img/lulu/lulu3d_extra_16.webp",
}

FORTUNE_POOL = (
    ("上上签 · 满橘大吉 🍊", "今天灵感爆棚！写代码一次跑通，食堂打饭阿姨手不抖，连晚风都偏爱你～"),
    ("上吉签 · 稳步高升 ✨", "适合推进专业课和跑步打卡！节奏稳稳的，越到晚上效率越高哦。"),
    ("温泉签 · 治愈顺遂 ♨️", "今天适合拒绝内耗！先把手头最关键的一件事做完，剩下的时间安心享受生活吧。"),
    ("学霸签 · 过目不忘 📚", "今天复习数据结构、数据库和 Python 事半功倍，难题一看就有思路！"),
    ("元气签 · 活力满满 🏃‍♂️", "去校园田径场跑两圈说不定会收获超棒配速，多喝热水少熬夜哟。"),
)

PRAISE_POOL = (
    "小宇今天也超级厉害！既能把 Python 大作业做出这么好看的网站，又是靠谱的班级学委，噜噜给你一万颗小星星 ✨",
    "认真学习、坚持跑步、还会好好记账规划生活的男孩子，本身就在闪闪发光呀！*头顶小橘子疯狂鼓掌* 🍊",
    "哪怕今天只往前迈了一小步，也是超棒的进步！哥哥不用太苛责自己，噜噜永远站在你这边贴贴～ 🦫",
    "代码报错被你一个一个揪出来的样子真的太帅啦！稳稳拿下高分，冲鸭好哥哥 💛",
    "能把这么多课表、账单和班级事务都打理得井井有条，哥哥的执行力简直满分！快让噜噜蹭蹭～ ♨️",
)

FOOD_IDEAS = (
    "去校园食堂整一份热乎乎的黄焖鸡米饭或者麻辣香锅，再来杯水果茶 🍲",
    "吃碗热腾腾的牛肉拉面或者特色汤配饼，冬天喝口热汤最治愈啦 🍜",
    "来份轻盈又抗饿的鸡腿饭 + 小番茄，吃完刚好元气满满继续写代码 🍗",
    "犒劳一下努力的你！去校园水果店买份水果杯，或者来份香喷喷的烤盘饭 🍓",
)

_CAPYBARA_FACTS = (
    "水豚是现存体型最大的啮齿动物。圆圆一大只，和小仓鼠还真是亲戚呢！",
    "水豚会游泳，脚趾间有部分蹼。瞧，噜噜这几根小脚趾划水还挺管用～",
    "水豚的眼睛、耳朵和鼻孔长在头部偏高的位置，泡在水里也能抬起头来看看岸上有什么热闹。",
)

# 用户选的心情优先，未选具体心情时再从标题和正文找线索。
_DIARY_MOOD_REPLIES = (
    (
        ("难过", "伤心", "委屈", "失落", "沮丧", "低落", "不开心", "想哭", "哭了", "轻微emo", "轻微 emo", "emo了"),
        "先让噜噜轻轻抱抱你。想哭就哭一会儿吧，我陪你坐着，等你想说了再慢慢说。",
        "cuddle",
    ),
    (
        ("焦虑", "紧张", "害怕", "担心", "压力", "心慌", "不安"),
        "心里装着这么多事，难怪有点静不下来。先喝口水，挑一件眼下能做的小事，剩下的我们慢慢想。",
        "cuddle",
    ),
    (
        ("生气", "愤怒", "烦躁", "火大", "气死", "烦死"),
        "噜噜陪你坐一会儿。先把让你生气的那句话写下来，等心里松一点，再想要不要回应。",
        "fan",
    ),
    (
        ("疲惫", "累", "困倦", "疲倦", "没睡好", "失眠", "熬夜"),
        "今天辛苦啦。揉揉肩，伸个懒腰，困了就去睡。噜噜把小窝的灯调暗一点，陪你歇歇。",
        "cuddle",
    ),
    (
        ("开心", "高兴", "元气", "兴奋", "幸福", "快乐", "喜悦", "顺利", "好消息", "成就感"),
        "看到这里，噜噜也跟着开心起来啦！把今天最想回味的那个瞬间留在这页，哪天翻回来还能笑一次。",
        "laugh",
    ),
)

_DIARY_TOPIC_REPLIES = (
    (("备考", "考试", "复习", "期末", "期中"), "复习时可以把最想弄懂的一道题圈起来，歇够了再回去看看。"),
    (("报错", "代码", "调试", "debug"), "可以先记下报错和当时的操作，下次打开代码就知道从哪儿继续啦。"),
    (("吵架", "争执", "误会"), "如果还想说说刚才发生的事，噜噜就在这儿听。"),
)


def get_intimacy_level(points: int) -> Tuple[str, int]:
    """根据亲密度积分计算当前水豚羁绊等级与下一级进度百分比。"""
    tiers = (
        (0, 20, "Lv.1 泡汤初遇"),
        (20, 60, "Lv.2 橘子搭档"),
        (60, 120, "Lv.3 温泉挚友"),
        (120, 220, "Lv.4 灵魂甜妹"),
        (220, 9999, "Lv.5 永久秘密基地守护豚"),
    )
    for low, high, title in tiers:
        if low <= points < high:
            pct = min(100, int((points - low) / max(1, high - low) * 100))
            return title, pct
    return "Lv.5 永久秘密基地守护豚", 100


def get_lulu_profile() -> Dict[str, Any]:
    """读取当前秘密基地亲密度、投喂橘子数等互动档案。"""
    settings = get_all_settings()
    points = int(settings.get("lulu_intimacy", "12") or 12)
    oranges = int(settings.get("lulu_oranges", "3") or 3)
    level_name, level_pct = get_intimacy_level(points)
    return {
        "intimacy": points,
        "oranges": oranges,
        "level_name": level_name,
        "level_pct": level_pct,
        "owner_name": settings.get("owner_name", "小宇"),
    }


def bump_intimacy(delta: int = 2, add_orange: int = 0) -> Dict[str, Any]:
    """增加亲密度或投喂橘子计数并持久化。"""
    settings = get_all_settings()
    points = int(settings.get("lulu_intimacy", "12") or 12) + delta
    oranges = int(settings.get("lulu_oranges", "3") or 3) + add_orange
    update_settings({"lulu_intimacy": str(points), "lulu_oranges": str(oranges)})
    return get_lulu_profile()


def draw_daily_fortune() -> Dict[str, str]:
    """按当天日期与随机因子抽取水豚每日运势签。"""
    title, desc = random.choice(FORTUNE_POOL)
    lucky_item = random.choice(("头顶小橘子", "热奶茶", "蓝色中性笔", "降噪耳机", "暖呼呼保温杯"))
    text = f"🎋 【{title}】\n{desc}\n今日幸运物：{lucky_item} · 祝哥哥顺风顺水呀～"
    return {"content": text, "sticker": LULU_STICKERS["dance"], "tag": "每日运势签"}


def open_praise_box() -> Dict[str, str]:
    """拆开一个噜噜夸夸盲盒。"""
    text = f"🎁 【噜噜夸夸盲盒】\n{random.choice(PRAISE_POOL)}"
    return {"content": text, "sticker": LULU_STICKERS["heart"], "tag": "夸夸盲盒"}


def feed_lulu_orange() -> Dict[str, str]:
    """给噜噜投喂小橘子，提升亲密度。"""
    profile = bump_intimacy(delta=5, add_orange=1)
    text = (
        f"🍊 啊呜——谢谢哥哥投喂第 {profile['oranges']} 颗甜滋滋的小橘子！\n"
        f"*头顶稳稳顶住新橘子，开心得原地转圈圈* 亲密度 +5，现在是【{profile['level_name']}】（{profile['intimacy']} 分）啦～"
    )
    return {"content": text, "sticker": LULU_STICKERS["laugh"], "tag": "投喂小橘子"}


def generate_diary_lulu_reply(mood: str, title: str, content: str) -> Tuple[str, str]:
    """根据心情与日记关键词生成离线回信，返回（回信正文，表情资源路径）。"""
    context = f"{title or ''}\n{content or ''}".casefold()
    reply = "今天的故事，噜噜好好听完啦。谢谢你愿意写在这里，想起什么新鲜事的时候再来找我呀。"
    sticker = "heart"
    for text in ((mood or "").casefold(), context):
        mood_reply = next((entry for entry in _DIARY_MOOD_REPLIES if any(k in text for k in entry[0])), None)
        if mood_reply:
            _, reply, sticker = mood_reply
            break

    for keywords, extra in _DIARY_TOPIC_REPLIES:
        if any(k in context for k in keywords):
            reply += f"\n{extra}"
            break
    return f"{reply} 💛", LULU_STICKERS[sticker]


def _reply_about_homework() -> Dict[str, str]:
    """使用作业查漏的同一套规则统计最新任务。"""
    tasks = list_homework_tasks()
    if not tasks:
        text = "📚 还没有作业收缴任务呢。建好任务、归档同学们的文件后，就来找噜噜一起查漏吧！"
    else:
        task = tasks[0]
        status = build_homework_status(task, list_homework_submissions(task["id"]), list_students())
        text = (
            f"📚 最新作业《{task['title']}》已交 {status['submitted_count']} 人，"
            f"未交 {status['missing_count']} 人。"
        )
        if status["missing_students"]:
            names = "、".join(student["name"] for student in status["missing_students"][:5])
            suffix = f"等 {status['missing_count']} 位同学" if status["missing_count"] > 5 else ""
            text += f"\n还没交的同学有 {names}{suffix}。"
        elif status["total_students"]:
            text += "\n全班都交齐啦，辛苦学委！"
        else:
            text += "\n班级点名册还是空的，导入名单后就能查漏啦。"
    return {"content": text, "sticker": LULU_STICKERS["bag"], "tag": "作业联动"}


def _reply_about_quant() -> Dict[str, str]:
    """汇总本地量化记录与关联照片。"""
    records = list_quant_records()
    if not records:
        text = "📷 量化册里还没有活动，照片墙也在等第一张照片呢。"
    else:
        latest = records[0]
        image_count = sum(len(record["images"]) for record in records)
        text = (
            f"📷 文体部已经归档 {len(records)} 条活动，共 {image_count} 张照片。\n"
            f"最近一条是 {latest['activity_date']} 的「{latest['activity_name']}」，辛苦奔波啦！"
        )
    return {"content": text, "sticker": LULU_STICKERS["phone"], "tag": "量化联动"}


def _reply_about_diary() -> Dict[str, str]:
    """回顾最新日记的题目和心情，并按当时的内容写一封回信。"""
    diaries = list_mood_diaries()
    if not diaries:
        text = "💌 树洞里还没有日记。愿意的话，先留下一句今天的心情，噜噜就在这里听。"
        sticker = LULU_STICKERS["heart"]
    else:
        latest = diaries[0]
        title = latest["title"] or "未命名日记"
        mood = latest["mood"]
        reply, sticker = generate_diary_lulu_reply(mood, latest["title"], latest["content"])
        text = f"💌 最近一篇是 {latest['diary_date']} 的《{title}》，那天的心情是「{mood}」。\n{reply}"
    return {"content": text, "sticker": sticker, "tag": "树洞联动"}


def _reply_about_checkins(settings: Dict[str, str]) -> Dict[str, str]:
    """使用原有打卡分析逻辑整理学习与跑步进度。"""
    study_rows = list_study_checkins()
    run_rows = list_run_checkins()
    goal = float(settings.get("semester_run_goal_km", "100") or 100)
    st = analyze_checkins(study_rows, run_rows, semester_run_goal_km=goal)
    s_info = st["study"]
    r_info = st["run"]
    reply = (
        f"🏃‍♂️📚 哥哥的自律战绩噜噜都帮你记着呢！\n"
        f"• 学习打卡：已连续打卡 {s_info['streak_days']} 天，今日专注 {s_info['today_min']} 分钟，累计 {s_info['total_hours']} 小时；\n"
        f"• 跑步打卡：累计 {r_info['total_km']} km（目标 {r_info['goal_km']} km，完成 {r_info['goal_pct']}%），平均配速 {r_info['avg_pace']}！\n"
        f"继续保持，哥哥真的超自律的 ✨"
    )
    return {"content": reply, "sticker": LULU_STICKERS["focus"], "tag": "打卡联动"}


def generate_lulu_reply(user_text: str) -> Dict[str, str]:
    """
    核心离线智能回复生成器：
    按意图联动本地 SQLite 的课表、账单、打卡、点名册、作业、量化记录和树洞日记，
    若为日常闲聊则进入治愈甜妹水豚陪伴模式。
    """
    msg = (user_text or "").strip()
    settings = get_all_settings()
    owner = settings.get("owner_name", "哥哥")

    # 1. 运势 / 夸夸 / 吃什么 快捷互动
    if any(k in msg for k in ("运势", "抽签", "占卜")):
        return draw_daily_fortune()

    # 先识别明确的归档查询，避免被通用的查找、同学或情绪关键词抢先处理。
    if any(k in msg for k in ("作业", "未交", "没交", "催交")):
        return _reply_about_homework()
    if any(k in msg for k in ("量化", "文体部", "活动记录", "照片墙")):
        return _reply_about_quant()
    if any(k in msg for k in ("树洞", "日记", "最近心情", "最近的心情")):
        return _reply_about_diary()

    if any(k in msg for k in ("夸夸", "夸我", "鼓励", "安慰", "好累", "焦虑", "难过", "压力")):
        if any(k in msg for k in ("好累", "焦虑", "难过", "压力", "烦")):
            return {
                "content": (
                    f"抱抱{owner}～ *轻轻蹭蹭哥哥，把头顶最甜的小橘子分你一半*\n"
                    f"累了就先停下来歇 10 分钟、喝口温水，什么都别急！天大的事咱们拆成一小步一小步慢慢来，噜噜一直在这儿陪你呀 💛"
                ),
                "sticker": LULU_STICKERS["cuddle"],
                "tag": "温柔安慰",
            }
        return open_praise_box()
    if any(k in msg for k in ("吃什么", "吃啥", "午饭", "晚饭", "饿了", "夜宵")):
        return {
            "content": f"咕噜咕噜～噜噜帮哥哥出主意：\n{random.choice(FOOD_IDEAS)}\n记得吃完顺手在「消费账单」里记一笔哟 🍊",
            "sticker": LULU_STICKERS["cheer"],
            "tag": "干饭建议",
        }

    # 2. 联动本地课表（今天/明天上什么课）
    if any(k in msg for k in ("课表", "什么课", "上课", "下节课", "教室", "作息")):
        is_tomorrow = "明天" in msg
        day_label = "明天" if is_tomorrow else "今天"
        now_dt = datetime.now()
        target_day = now_dt.date() + (timedelta(days=1) if is_tomorrow else timedelta(days=0))
        query_dt = datetime(
            target_day.year, target_day.month, target_day.day, now_dt.hour, now_dt.minute, now_dt.second
        )

        # 统一按真实今天（或明天）所属学期的真实 start_date / total_weeks 查课，
        # 绝不使用可能被历史学期浏览改写的 is_current，也绝不上错学期的课
        resolved = resolve_real_current_semester(today=target_day)
        if resolved["in_vacation"]:
            notice = format_vacation_notice(resolved["nearest_semester"])
            if is_tomorrow:
                notice = notice.replace("今天是假期", "明天是假期", 1)
                notice = f"明天（{target_day.strftime('%Y-%m-%d')}）" + notice
            return {"content": notice, "sticker": LULU_STICKERS["bag"], "tag": "课表联动"}

        sem = resolved["semester"]
        courses = list_courses(sem["id"])
        summary = get_today_schedule_summary(
            courses,
            semester_start_str=sem.get("start_date"),
            now_dt=query_dt,
        )
        t_courses = summary["today_courses"]
        if not t_courses:
            reply = (
                f"{day_label}（{summary['today_str']} {summary['weekday_label']} · 第{summary['current_week']}周）没有排课哦！\n"
                f"当前执行【{summary['season_label']}】，哥哥可以安心复习、跑步或者泡在秘密基地陪噜噜摸鱼 ♨️"
            )
        else:
            lines = [
                f"{day_label}（{summary['today_str']} {summary['weekday_label']} · 第{summary['current_week']}周 · {summary['season_label']}）共有 {len(t_courses)} 门课："
            ]
            for c in t_courses:
                lines.append(
                    f"• {c['start_time']}-{c['end_time']}（第{c['start_period']}-{c['end_period']}节）{c['course_name']} @ {c['location'] or '线上'}"
                )
            if not is_tomorrow:
                lines.append(f"⏰ {summary['countdown_text']}")
            reply = "\n".join(lines)
        return {"content": reply, "sticker": LULU_STICKERS["bag"], "tag": "课表联动"}

    # 3. 联动本地消费账单（本月/全部花了多少钱）
    if any(k in msg for k in ("花了", "消费", "账单", "预算", "多少钱", "花销", "记账")):
        all_exp = list_expenses()
        budget = float(settings.get("monthly_budget", "1500") or 1500)
        is_all = "全部" in msg or "总共" in msg or "累计" in msg
        target_month = "全部" if is_all else date.today().strftime("%Y-%m")
        stat = analyze_expenses(all_exp, month=target_month, monthly_budget=budget)
        top_cat = stat["category_breakdown"][0]["category"] if stat["category_breakdown"] else "暂无"
        scope = f"全部 {stat['month_count']} 个月累计" if is_all else f"{target_month} 本月"
        budget_tip = (
            f"已经超出预算 ¥{abs(stat['remaining_budget']):.2f} 啦，接下来稍微捂紧小钱包哟！"
            if stat["is_over_budget"]
            else f"预算还剩 ¥{stat['remaining_budget']:.2f}（已用 {stat['budget_ratio']}%），控制得超稳！"
        )
        reply = (
            f"💳 噜噜帮你翻了翻账本——{scope}共支出 ¥{stat['total_spend']:.2f}（{stat['spend_count']} 笔），收入 ¥{stat['total_income']:.2f}。\n"
            f"占比最高的分类是【{top_cat}】，单笔最高 ¥{stat['max_spend']:.2f}。\n"
            f"🍊 {budget_tip}"
        )
        return {"content": reply, "sticker": LULU_STICKERS["phone"], "tag": "账单联动"}

    # 4. 明确的学习或跑步记录查询优先于一般生活话题。
    if any(k in msg for k in ("跑步", "配速", "里程", "打卡", "番茄钟", "专注", "学习时长", "学习记录")):
        return _reply_about_checkins(settings)

    # 具体生活场景优先于点名册的通用查找和日常问候。
    if any(k in msg for k in ("熬夜", "通宵")):
        return {
            "content": "夜深啦，先保存手头的进度，记一行明天从哪儿接着做。洗漱完就去睡吧，噜噜给你留盏小夜灯 🌙",
            "sticker": LULU_STICKERS["cuddle"],
            "tag": "晚安贴贴",
        }
    if any(k in msg for k in ("备考", "复习", "考试", "期末", "期中")):
        return {
            "content": "📚 先挑一章最拿不准的内容，合上笔记做两道题，再翻书看看卡在了哪里。把易错点写在纸上，明天做题前读一遍，噜噜陪你慢慢来～",
            "sticker": LULU_STICKERS["focus"],
            "tag": "备考复习",
        }
    normalized_msg = msg.casefold()
    if any(k in normalized_msg for k in ("代码", "报错", "调试", "debug", "bug")):
        return {
            "content": "💻 先记下触发报错的输入和操作，跑一遍确认能重现。再顺着报错栈找到你自己的代码，看看出错那一行收到的值。每次只改一处，噜噜陪你揪出这只小 bug！",
            "sticker": LULU_STICKERS["focus"],
            "tag": "调试陪伴",
        }
    if any(k in msg for k in ("天气", "气温", "冷不冷", "热不热", "下雨", "降温", "下雪", "刮风", "天冷", "天热")):
        if any(k in msg for k in ("下雨", "雨伞")):
            tip = "如果出门时在下雨，把折叠伞塞进包里，路滑就走慢一点。☔"
        elif any(k in msg for k in ("下雪", "降温", "天冷", "冷不冷", "刮风")):
            tip = "要是外面降温或刮风，带件能挡风的外套，回小窝再喝口热乎的。🧣"
        else:
            tip = "出门前看看当地预报，包里带瓶水。要在外面待到晚上，可以带件薄外套。🍊"
        return {"content": f"噜噜提醒你～{tip}", "sticker": LULU_STICKERS["bag"], "tag": "天气关怀"}
    if any(k in msg for k in ("冷知识", "水豚", "卡皮巴拉")):
        return {
            "content": f"🦫 噜噜的小知识时间～{random.choice(_CAPYBARA_FACTS)}",
            "sticker": LULU_STICKERS["laugh"],
            "tag": "水豚冷知识",
        }

    if "学习" in msg:
        return _reply_about_checkins(settings)

    # 5. 联动班级点名册查同学
    class_label = settings.get("class_name", "软件工程示例班")
    m_stu = re.search(r"(?:查一下|查查|查找|找一下|搜索|查询|联系|学号|电话)\s*([^\s，。！？?的]{2,12})", msg)
    if m_stu or "同学" in msg or "点名册" in msg or "全班" in msg:
        kw = ""
        if m_stu:
            cand = m_stu.group(1)
            if cand not in ("同学", "全班", "点名册", "人数", "班级", "名单"):
                kw = cand
        if kw:
            matched = list_students(keyword=kw)
            if matched:
                lines = [f"📋 噜噜在 {class_label}点名册里找到 {len(matched)} 位匹配同学（按学号升序）："]
                for s in matched[:6]:
                    lines.append(f"• {s['student_id']} | {s['name']}（{s['gender']}）| 手机：{s['phone']}")
                return {"content": "\n".join(lines), "sticker": LULU_STICKERS["phone"], "tag": "点名册联动"}
            return {
                "content": f"唔…噜噜翻遍了点名册，没找到包含「{kw}」的同学呢，可以检查一下名字或学号再试试～",
                "sticker": LULU_STICKERS["shy"],
                "tag": "点名册联动",
            }
        all_stu = list_students()
        if not all_stu:
            return {
                "content": "📋 班级点名册还是空的，导入同学名单后就可以来找噜噜查学号啦！",
                "sticker": LULU_STICKERS["bag"],
                "tag": "点名册联动",
            }
        male_n = sum(1 for s in all_stu if s.get("gender") == "男")
        female_n = sum(1 for s in all_stu if s.get("gender") == "女")
        return {
            "content": f"📋 {class_label}目前共有 {len(all_stu)} 位同学（男生 {male_n} 人 / 女生 {female_n} 人），学号从 {all_stu[0]['student_id']} 到 {all_stu[-1]['student_id']} 升序排列！直接跟我说「查一下 姓名」也能秒查哦～",
            "sticker": LULU_STICKERS["bag"],
            "tag": "点名册联动",
        }

    # 6. 早安 / 晚安 / 打招呼
    if any(k in msg for k in ("早安", "早上好", "上午好")):
        return {
            "content": f"早安呀！*顶着刚摘的小橘子伸个大懒腰* 新的一天开始啦，记得吃早饭，看看今天有没有早八课哟 ☀️🍊",
            "sticker": LULU_STICKERS["laugh"],
            "tag": "暖心问候",
        }
    if any(k in msg for k in ("晚安", "睡觉", "困了")):
        return {
            "content": f"晚安呀～ *帮主人盖好暖呼呼的小被子* 不要熬太晚啦，明天醒来噜噜还在秘密基地等你哦 🌙💛",
            "sticker": LULU_STICKERS["cuddle"],
            "tag": "晚安贴贴",
        }
    if any(k in msg for k in ("你好", "哈喽", "在吗", "噜噜", "露露", "秘密基地")):
        return {
            "content": (
                f"在呢在呢！*啪嗒啪嗒从温泉池探出圆圆小脑袋* 欢迎回到只属于哥哥和噜噜的秘密基地 ♨️🍊\n"
                f"可以问我「今天有什么课」「本月花了多少钱」「作业谁没交」「最近心情怎么样」，也可以来抽签、开夸夸盲盒，或者聊聊今天的小事呀！"
            ),
            "sticker": LULU_STICKERS["dance"],
            "tag": "秘密基地",
        }

    # 7. 默认温馨陪伴回复（贴合日常倾诉）
    fallback_replies = (
        (
            f"噜噜认真听完啦！*头顶小橘子点点小脑袋* 哥哥跟我分享的每一件小事我都记在心坎里呢～要不要顺便抽张「每日运势签」或者喝口水休息一下？ 🍊",
            LULU_STICKERS["shy"],
        ),
        (
            f"嘿嘿，听到哥哥这么说我也跟着开心起来啦！不管今天发生什么，秘密基地的温泉永远为你热着，随时回来找噜噜贴贴呀 ♨️✨",
            LULU_STICKERS["heart"],
        ),
        (
            f"收到收到！*摇摇小蒲扇认真思考* 哥哥真厉害，思路好清晰～如果想要我顺手查今天课表、本月消费或者班级同学信息，直接发一句话就行哦 🦫",
            LULU_STICKERS["fan"],
        ),
    )
    reply_text, sticker = random.choice(fallback_replies)
    return {"content": reply_text, "sticker": sticker, "tag": "温泉闲聊"}
