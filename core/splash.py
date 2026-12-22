# -*- coding: utf-8 -*-
"""
《水豚小窝》桌面启动动画模块（core/splash.py）
说明：
- 仅依赖标准库 tkinter 与 Pillow，导入极快（< 100ms），可在重型后端模块加载前瞬间弹出；
- 暖奶油水豚温泉无边框圆角卡片 + 专属水豚 Logo + 3D 噜噜动态 GIF + 平滑渐变进度条；
- 支持淡入淡出动画、线程安全进度更新、单实例快速提示与友好异常展示。
"""

from __future__ import annotations

import math
import os
import threading
from typing import Callable, List, Optional, Tuple


def _enable_windows_dpi_awareness() -> None:
    """开启 Windows 高 DPI 感知，确保圆角卡片、字体与 3D Logo 清晰锐利。"""
    if os.name != "nt":
        return
    try:
        import ctypes

        try:
            ctypes.windll.shcore.SetProcessDpiAwareness(1)
        except Exception:
            ctypes.windll.user32.SetProcessDPIAware()
    except Exception:
        pass


class CapybaraSplashScreen:
    """暖奶油水豚温泉主题无边框启动动画窗口。"""

    WIDTH = 468
    HEIGHT = 328
    CHROMA = "#010203"

    def __init__(
        self,
        resource_dir: str,
        app_title: str = "水豚小窝",
        app_subtitle: str = "个人生活 · 学委事务 · 纯离线温泉小窝",
        version_tag: str = "v3.0",
    ) -> None:
        self.resource_dir = resource_dir
        self.app_title = app_title
        self.app_subtitle = app_subtitle
        self.version_tag = version_tag

        self._lock = threading.Lock()
        self._target_progress: float = 8.0
        self._display_progress: float = 0.0
        self._status_text: str = "正在唤醒头顶小橘子的噜噜..."
        self._closing: bool = False
        self._close_delay_ticks: int = 0
        self._error_text: str = ""
        self._alpha: float = 0.0
        self._tick_count: int = 0
        self._gif_idx: int = 0
        self._gif_elapsed_ms: int = 0

        self._root = None
        self._canvas = None
        self._tk_refs: List[object] = []
        self._gif_frames: List[Tuple[object, int]] = []
        self._gif_item_id: Optional[int] = None
        self._status_item_id: Optional[int] = None
        self._pct_item_id: Optional[int] = None
        self._prog_bar_items: List[int] = []
        self._bubble_items: List[Tuple[int, float, float, float, float]] = []
        self._shimmer_item_id: Optional[int] = None

    def set_status(self, progress: float, message: str) -> None:
        """线程安全地更新目标进度（0~100）和当前阶段提示文案。"""
        with self._lock:
            self._target_progress = max(self._target_progress, min(100.0, float(progress)))
            if message:
                self._status_text = str(message)

    def finish_and_close(self, hold_ms: int = 450) -> None:
        """线程安全地将进度推进至 100%，短暂停留后平滑淡出关闭。"""
        with self._lock:
            self._target_progress = 100.0
            self._closing = True
            self._close_delay_ticks = max(4, int(hold_ms / 33))

    def show_error(self, message: str) -> None:
        """线程安全地展示启动错误信息，避免无黑框模式下静默退出。"""
        with self._lock:
            self._error_text = str(message)
            self._closing = False

    def _resolve_asset(self, *parts: str) -> str:
        return os.path.join(self.resource_dir, *parts)

    def _build_backdrop_image(self):
        """用 Pillow 2x 超采样绘制暖奶油渐变圆角卡片与柔光边框。"""
        from PIL import Image, ImageDraw

        scale = 2
        w, h = self.WIDTH * scale, self.HEIGHT * scale
        pad = 6 * scale
        radius = 28 * scale

        img = Image.new("RGBA", (w, h), (1, 2, 3, 255))
        draw = ImageDraw.Draw(img)

        # 暖奶油垂直渐变底板
        grad = Image.new("RGBA", (w, h), (255, 251, 244, 255))
        gdraw = ImageDraw.Draw(grad)
        top_rgb = (255, 252, 245)
        bot_rgb = (255, 236, 209)
        for y in range(h):
            ratio = y / max(1, h - 1)
            r = int(top_rgb[0] + (bot_rgb[0] - top_rgb[0]) * ratio)
            g = int(top_rgb[1] + (bot_rgb[1] - top_rgb[1]) * ratio)
            b = int(top_rgb[2] + (bot_rgb[2] - top_rgb[2]) * ratio)
            gdraw.line([(0, y), (w, y)], fill=(r, g, b, 255))

        # 柔和温泉暖橘光晕点缀
        overlay = Image.new("RGBA", (w, h), (0, 0, 0, 0))
        odraw = ImageDraw.Draw(overlay)
        odraw.ellipse(
            [w * 0.62, -h * 0.18, w * 1.12, h * 0.50],
            fill=(255, 208, 150, 72),
        )
        odraw.ellipse(
            [-w * 0.16, h * 0.54, w * 0.36, h * 1.16],
            fill=(255, 214, 165, 68),
        )
        grad = Image.alpha_composite(grad, overlay)

        # 圆角遮罩合成到透明色键背景上
        mask = Image.new("L", (w, h), 0)
        mdraw = ImageDraw.Draw(mask)
        mdraw.rounded_rectangle(
            [pad, pad, w - pad - 1, h - pad - 1],
            radius=radius,
            fill=255,
        )
        img.paste(grad, (0, 0), mask)

        # 精致双层暖橘描边
        draw.rounded_rectangle(
            [pad, pad, w - pad - 1, h - pad - 1],
            radius=radius,
            outline=(236, 174, 108, 255),
            width=2 * scale,
        )
        draw.rounded_rectangle(
            [pad + 3 * scale, pad + 3 * scale, w - pad - 3 * scale - 1, h - pad - 3 * scale - 1],
            radius=radius - 3 * scale,
            outline=(255, 248, 236, 220),
            width=scale,
        )

        # 顶部轻暖色品牌分隔线
        draw.line(
            [(28 * scale, 66 * scale), (w - 28 * scale, 66 * scale)],
            fill=(242, 204, 156, 180),
            width=scale,
        )

        return img.resize((self.WIDTH, self.HEIGHT), Image.Resampling.LANCZOS)

    def _make_circular_badge(self, pil_img, size: int, ring_color=(242, 148, 60, 255), ring_px: int = 3):
        """将方形或矩形图片居中裁剪为带暖金光环的高清圆形头像/Logo。"""
        from PIL import Image, ImageDraw

        scale = 2
        s = size * scale
        im = pil_img.convert("RGBA")
        side = min(im.width, im.height)
        left = (im.width - side) // 2
        top = (im.height - side) // 2
        im = im.crop((left, top, left + side, top + side))

        inner = s - ring_px * 2 * scale - 2 * scale
        im = im.resize((inner, inner), Image.Resampling.LANCZOS)

        out = Image.new("RGBA", (s, s), (0, 0, 0, 0))
        odraw = ImageDraw.Draw(out)
        odraw.ellipse([0, 0, s - 1, s - 1], fill=ring_color)
        odraw.ellipse(
            [ring_px * scale, ring_px * scale, s - ring_px * scale - 1, s - ring_px * scale - 1],
            fill=(255, 250, 240, 255),
        )

        mask = Image.new("L", (inner, inner), 0)
        ImageDraw.Draw(mask).ellipse([0, 0, inner - 1, inner - 1], fill=255)
        offset = (s - inner) // 2
        out.paste(im, (offset, offset), mask)
        return out.resize((size, size), Image.Resampling.LANCZOS)

    def _load_logo_photo(self, size: int = 38):
        """加载用户专属水豚小窝 Logo（lulu3d_03_laugh.jpg）。"""
        from PIL import Image, ImageTk

        candidates = [
            self._resolve_asset("static", "img", "lulu", "lulu3d_03_laugh.jpg"),
            self._resolve_asset("capybara.ico"),
        ]
        for path in candidates:
            if os.path.isfile(path):
                try:
                    with Image.open(path) as im:
                        badge = self._make_circular_badge(im, size=size, ring_color=(232, 122, 53, 255), ring_px=2)
                        photo = ImageTk.PhotoImage(badge)
                        self._tk_refs.append(photo)
                        return photo
                except Exception:
                    continue
        return None

    def _load_hero_gif_frames(self, size: int = 114) -> List[Tuple[object, int]]:
        """加载居中动态 3D 噜噜 GIF 帧列表（回退到高清静态 Logo）。"""
        from PIL import Image, ImageSequence, ImageTk

        candidates = [
            self._resolve_asset("static", "img", "lulu", "lulu3d_13_xiaonie03.gif"),
            self._resolve_asset("static", "img", "lulu", "lulu3d_extra_03.gif"),
            self._resolve_asset("static", "img", "lulu", "lulu3d_03_laugh.jpg"),
        ]
        frames: List[Tuple[object, int]] = []
        for path in candidates:
            if not os.path.isfile(path):
                continue
            try:
                with Image.open(path) as im:
                    seq = list(ImageSequence.Iterator(im))
                    # 控制帧数上限，既丝滑又省内存
                    step = max(1, len(seq) // 24) if len(seq) > 28 else 1
                    for frame in seq[::step]:
                        dur = int(frame.info.get("duration", 75) or 75) * step
                        dur = max(45, min(180, dur))
                        badge = self._make_circular_badge(
                            frame.copy(),
                            size=size,
                            ring_color=(244, 152, 62, 255),
                            ring_px=4,
                        )
                        photo = ImageTk.PhotoImage(badge)
                        self._tk_refs.append(photo)
                        frames.append((photo, dur))
                if frames:
                    return frames
            except Exception:
                frames.clear()
                continue
        return frames

    def _draw_rounded_rect(self, canvas, x1: float, y1: float, x2: float, y2: float, r: float, **kwargs) -> int:
        r = min(r, (x2 - x1) / 2.0, (y2 - y1) / 2.0)
        pts = [
            x1 + r, y1,
            x2 - r, y1,
            x2, y1,
            x2, y1 + r,
            x2, y2 - r,
            x2, y2,
            x2 - r, y2,
            x1 + r, y2,
            x1, y2,
            x1, y2 - r,
            x1, y1 + r,
            x1, y1,
        ]
        return canvas.create_polygon(pts, smooth=True, **kwargs)

    def _render_progress_bar(self, pct: float) -> None:
        if self._canvas is None:
            return
        for item_id in self._prog_bar_items:
            try:
                self._canvas.delete(item_id)
            except Exception:
                pass
        self._prog_bar_items.clear()

        x1, y1, x2, y2 = 42, 252, self.WIDTH - 42, 266
        # 底槽
        track = self._draw_rounded_rect(
            self._canvas, x1, y1, x2, y2, 7, fill="#F4DFC1", outline="#E8C69B", width=1
        )
        self._prog_bar_items.append(track)

        # 进度填充（暖橘色）
        fill_w = max(14.0, (x2 - x1) * (max(0.0, min(100.0, pct)) / 100.0))
        fill_color = "#E87A35" if pct < 99.5 else "#38A169"
        bar = self._draw_rounded_rect(
            self._canvas, x1 + 1, y1 + 1, min(x2 - 1, x1 + fill_w), y2 - 1, 6, fill=fill_color, outline=""
        )
        self._prog_bar_items.append(bar)

        # 流动高光条
        if fill_w > 34 and pct < 99.5:
            shimmer_span = fill_w - 22
            offset = (self._tick_count * 5) % max(20, int(shimmer_span + 30))
            sx1 = x1 + 4 + offset
            sx2 = min(x1 + fill_w - 4, sx1 + 26)
            if sx2 > sx1 + 6:
                sh = self._draw_rounded_rect(
                    self._canvas, sx1, y1 + 3, sx2, y2 - 3, 4, fill="#FFC987", outline=""
                )
                self._prog_bar_items.append(sh)

    def run(self, on_ready_callback: Callable[["CapybaraSplashScreen"], None]) -> None:
        """在主线程运行启动动画窗口，并自动启动后台初始化回调。"""
        _enable_windows_dpi_awareness()
        try:
            import tkinter as tk
            from PIL import ImageTk
        except Exception:
            # 无 GUI 环境回退：直接同步执行回调
            on_ready_callback(self)
            return

        root = tk.Tk()
        self._root = root
        root.title(self.app_title)
        root.overrideredirect(True)
        root.configure(bg=self.CHROMA)
        try:
            root.wm_attributes("-topmost", True)
            root.wm_attributes("-transparentcolor", self.CHROMA)
            root.wm_attributes("-alpha", 0.0)
        except Exception:
            pass

        ico_path = self._resolve_asset("capybara.ico")
        if os.path.isfile(ico_path):
            try:
                root.iconbitmap(ico_path)
            except Exception:
                pass

        sw = root.winfo_screenwidth()
        sh = root.winfo_screenheight()
        pos_x = max(0, (sw - self.WIDTH) // 2)
        pos_y = max(0, (sh - self.HEIGHT) // 2 - 24)
        root.geometry(f"{self.WIDTH}x{self.HEIGHT}+{pos_x}+{pos_y}")

        canvas = tk.Canvas(
            root,
            width=self.WIDTH,
            height=self.HEIGHT,
            bg=self.CHROMA,
            highlightthickness=0,
            bd=0,
        )
        canvas.pack(fill="both", expand=True)
        self._canvas = canvas

        # 1. 暖奶油圆角底图
        bg_photo = ImageTk.PhotoImage(self._build_backdrop_image())
        self._tk_refs.append(bg_photo)
        canvas.create_image(0, 0, anchor="nw", image=bg_photo)

        # 2. 顶部品牌栏（专属水豚 Logo + 标题 + 版本徽章）
        logo_photo = self._load_logo_photo(size=36)
        if logo_photo is not None:
            canvas.create_image(44, 38, anchor="center", image=logo_photo)
            title_x = 70
        else:
            title_x = 34

        canvas.create_text(
            title_x,
            31,
            anchor="w",
            text=self.app_title,
            fill="#4A2B16",
            font=("Microsoft YaHei UI", 14, "bold"),
        )
        canvas.create_text(
            title_x,
            50,
            anchor="w",
            text=self.app_subtitle,
            fill="#8D6342",
            font=("Microsoft YaHei UI", 8),
        )

        # 右上角暖橘胶囊徽章
        self._draw_rounded_rect(
            canvas, self.WIDTH - 102, 24, self.WIDTH - 28, 48, 12, fill="#FFE6C4", outline="#F0B97A", width=1
        )
        canvas.create_text(
            self.WIDTH - 65,
            36,
            anchor="center",
            text=f"♨️ {self.version_tag}",
            fill="#C65D1B",
            font=("Microsoft YaHei UI", 9, "bold"),
        )

        # 3. 轻盈漂浮温泉泡泡点缀
        bubble_specs = [
            (116, 152, 8, 0.0, "#FFE2BA"),
            (352, 136, 10, 1.4, "#FFD6A3"),
            (142, 198, 6, 2.5, "#FFEBC8"),
            (332, 196, 7, 3.6, "#FFE0B2"),
        ]
        for bx, by, br, phase, col in bubble_specs:
            bid = canvas.create_oval(bx - br, by - br, bx + br, by + br, fill=col, outline="")
            self._bubble_items.append((bid, bx, by, br, phase))

        # 4. 居中柔光底环 + 动态 3D 噜噜 GIF
        canvas.create_oval(
            self.WIDTH // 2 - 66,
            88,
            self.WIDTH // 2 + 66,
            220,
            fill="#FFF0D8",
            outline="#F8D29D",
            width=2,
        )
        self._gif_frames = self._load_hero_gif_frames(size=114)
        if self._gif_frames:
            self._gif_item_id = canvas.create_image(
                self.WIDTH // 2,
                154,
                anchor="center",
                image=self._gif_frames[0][0],
            )

        # 5. 状态文案与百分比
        self._status_item_id = canvas.create_text(
            42,
            236,
            anchor="w",
            text=self._status_text,
            fill="#684226",
            font=("Microsoft YaHei UI", 9),
        )
        self._pct_item_id = canvas.create_text(
            self.WIDTH - 42,
            236,
            anchor="e",
            text="0%",
            fill="#C65D1B",
            font=("Microsoft YaHei UI", 9, "bold"),
        )
        self._render_progress_bar(0.0)

        # 底部温馨提示
        canvas.create_text(
            self.WIDTH // 2,
            292,
            anchor="center",
            text="100% 本地纯离线运行 · 数据安全保存在本机 · 关闭请点网页「退出程序」",
            fill="#9B7556",
            font=("Microsoft YaHei UI", 8),
        )

        # 拖拽支持（万一用户想拖动启动卡片）
        drag_state = {"x": 0, "y": 0}

        def _on_press(evt):
            drag_state["x"] = evt.x
            drag_state["y"] = evt.y

        def _on_drag(evt):
            nx = root.winfo_x() + (evt.x - drag_state["x"])
            ny = root.winfo_y() + (evt.y - drag_state["y"])
            root.geometry(f"+{nx}+{ny}")

        canvas.bind("<ButtonPress-1>", _on_press)
        canvas.bind("<B1-Motion>", _on_drag)

        # 启动后台工作线程
        worker = threading.Thread(target=on_ready_callback, args=(self,), daemon=True)
        worker.start()

        error_shown = {"done": False}

        def _tick() -> None:
            if self._root is None:
                return
            self._tick_count += 1

            with self._lock:
                target = self._target_progress
                status = self._status_text
                closing = self._closing
                delay_ticks = self._close_delay_ticks
                err = self._error_text
                if closing and delay_ticks > 0:
                    self._close_delay_ticks -= 1

            # 1) 错误弹窗兜底
            if err and not error_shown["done"]:
                error_shown["done"] = True
                try:
                    root.wm_attributes("-alpha", 0.99)
                except Exception:
                    pass
                canvas.itemconfigure(self._status_item_id, text=f"启动遇到小状况：{err[:42]}", fill="#C53030")
                btn = tk.Button(
                    root,
                    text="关闭窗口",
                    command=root.destroy,
                    bg="#E87A35",
                    fg="#FFFFFF",
                    relief="flat",
                    font=("Microsoft YaHei UI", 9, "bold"),
                    cursor="hand2",
                    padx=14,
                    pady=3,
                )
                canvas.create_window(self.WIDTH // 2, 294, window=btn)
                return

            # 2) 平滑淡入 / 淡出透明度控制
            if closing and delay_ticks <= 0 and self._display_progress >= 98.5:
                self._alpha = max(0.0, self._alpha - 0.12)
                try:
                    root.wm_attributes("-alpha", self._alpha)
                except Exception:
                    pass
                if self._alpha <= 0.02:
                    try:
                        root.destroy()
                    except Exception:
                        pass
                    self._root = None
                    return
            else:
                if self._alpha < 0.98:
                    self._alpha = min(0.98, self._alpha + 0.14)
                    try:
                        root.wm_attributes("-alpha", self._alpha)
                    except Exception:
                        pass

            # 3) 丝滑进度插值（若后端在加载重模块，进度也会缓慢蠕动不卡死）
            if not closing and self._display_progress < min(target, 96.0):
                self._display_progress += max(0.9, (target - self._display_progress) * 0.18)
            elif not closing and self._display_progress < 92.0:
                self._display_progress += 0.18
            elif closing:
                self._display_progress = min(100.0, self._display_progress + max(2.2, (100.0 - self._display_progress) * 0.35))

            self._display_progress = min(100.0, self._display_progress)

            # 4) 更新 3D 噜噜 GIF 帧与轻微上下浮动
            if self._gif_frames and self._gif_item_id is not None:
                self._gif_elapsed_ms += 33
                _, frame_dur = self._gif_frames[self._gif_idx]
                if self._gif_elapsed_ms >= frame_dur:
                    self._gif_elapsed_ms = 0
                    self._gif_idx = (self._gif_idx + 1) % len(self._gif_frames)
                    canvas.itemconfigure(self._gif_item_id, image=self._gif_frames[self._gif_idx][0])
                bob_y = 154 + math.sin(self._tick_count * 0.14) * 3.0
                canvas.coords(self._gif_item_id, self.WIDTH // 2, bob_y)

            # 5) 温泉小泡泡柔和漂浮
            for bid, bx, by, br, ph in self._bubble_items:
                dy = math.sin(self._tick_count * 0.09 + ph) * 5.0
                dx = math.cos(self._tick_count * 0.07 + ph) * 2.5
                canvas.coords(bid, bx + dx - br, by + dy - br, bx + dx + br, by + dy + br)

            # 6) 刷新文案与进度条
            canvas.itemconfigure(self._status_item_id, text=status)
            canvas.itemconfigure(self._pct_item_id, text=f"{int(round(self._display_progress))}%")
            self._render_progress_bar(self._display_progress)

            root.after(33, _tick)

        root.after(16, _tick)
        root.mainloop()
