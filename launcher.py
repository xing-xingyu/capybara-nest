# -*- coding: utf-8 -*-
"""
《水豚小窝》无命令行黑框桌面启动器（launcher.py）
说明：
1. 作为 PyInstaller --noconsole 独立打包入口，启动瞬间（< 0.3 秒）弹出暖奶油水豚温泉动画启动窗；
2. 后台异步完成单实例防多开检测、重型模块加载、SQLite 初始化与 Flask 服务启动；
3. 无黑框模式下安全重定向 stdout/stderr 并把运行日志写入 data/app.log，彻底避免 Werkzeug 写空流报错；
4. 服务就绪后自动唤起系统默认浏览器并平滑淡出启动动画；后续通过网页左下角「⏻ 退出程序」释放全部内存。
"""

from __future__ import annotations

import json
import logging
import os
import sys
import threading
import time
import traceback
import urllib.request
import webbrowser
from typing import Optional

os.environ.setdefault("PYTHONUTF8", "1")

IS_FROZEN = getattr(sys, "frozen", False)
if IS_FROZEN:
    RESOURCE_DIR = sys._MEIPASS  # type: ignore[attr-defined]
    APP_DATA_ROOT = os.path.dirname(os.path.abspath(sys.executable))
else:
    RESOURCE_DIR = os.path.dirname(os.path.abspath(__file__))
    APP_DATA_ROOT = RESOURCE_DIR

DATA_DIR = os.path.join(APP_DATA_ROOT, "data")
LOG_FILE = os.path.join(DATA_DIR, "app.log")


class _SafeLogStream:
    """在 --noconsole 模式下替代 None 的 stdout/stderr，防止 Flask/Click/Werkzeug 输出崩溃。"""

    encoding = "utf-8"
    errors = "replace"

    def __init__(self, log_path: str) -> None:
        self._log_path = log_path
        self._lock = threading.Lock()
        self._fp = None
        try:
            os.makedirs(os.path.dirname(log_path), exist_ok=True)
            self._fp = open(log_path, "a", encoding="utf-8", errors="replace")
        except OSError:
            self._fp = None

    def write(self, data) -> int:
        if not data:
            return 0
        if isinstance(data, (bytes, bytearray)):
            text = data.decode("utf-8", errors="replace")
        else:
            text = str(data)
        with self._lock:
            if self._fp is not None:
                try:
                    self._fp.write(text)
                    self._fp.flush()
                except OSError:
                    pass
        return len(data)

    def flush(self) -> None:
        with self._lock:
            if self._fp is not None:
                try:
                    self._fp.flush()
                except OSError:
                    pass

    def isatty(self) -> bool:
        return False


def _setup_noconsole_logging() -> None:
    """将无黑框模式下的运行日志安全定向到 data/app.log。"""
    os.makedirs(DATA_DIR, exist_ok=True)
    stream = _SafeLogStream(LOG_FILE)
    if sys.stdout is None:
        sys.stdout = stream  # type: ignore[assignment]
    if sys.stderr is None:
        sys.stderr = stream  # type: ignore[assignment]

    root_logger = logging.getLogger()
    if not any(isinstance(h, logging.FileHandler) for h in root_logger.handlers):
        try:
            fh = logging.FileHandler(LOG_FILE, encoding="utf-8")
            fh.setFormatter(logging.Formatter("[%(asctime)s] %(levelname)s %(name)s: %(message)s"))
            root_logger.addHandler(fh)
            root_logger.setLevel(logging.INFO)
        except OSError:
            pass


def _probe_running_instance(preferred_port: int = 5288, host: str = "127.0.0.1", span: int = 5) -> str:
    """轻量单实例探测（不依赖 Flask 导入，毫秒级完成）。"""
    for candidate in range(preferred_port, preferred_port + span):
        url = f"http://{host}:{candidate}/api/health"
        try:
            with urllib.request.urlopen(url, timeout=0.32) as resp:
                if resp.status == 200:
                    payload = json.loads(resp.read().decode("utf-8", errors="ignore"))
                    if payload.get("app") == "capybara-nest":
                        return f"http://{host}:{candidate}"
        except Exception:
            continue
    return ""


def _wait_for_server_ready(url: str, timeout_sec: float = 18.0) -> bool:
    """轮询本地 /api/health 直到 Flask 服务真正开始监听。"""
    health_url = f"{url}/api/health"
    deadline = time.monotonic() + timeout_sec
    while time.monotonic() < deadline:
        try:
            with urllib.request.urlopen(health_url, timeout=0.4) as resp:
                if resp.status == 200:
                    return True
        except Exception:
            pass
        time.sleep(0.08)
    return False


def main() -> None:
    _setup_noconsole_logging()
    logger = logging.getLogger("capybara.launcher")
    logger.info("========== 启动《水豚小窝》桌面端 ==========")

    preferred_port = int(os.environ.get("CAPYBARA_PORT", "5288"))
    allow_multi = os.environ.get("CAPYBARA_ALLOW_MULTI") == "1"
    no_browser = os.environ.get("CAPYBARA_NO_BROWSER") == "1"
    no_splash = os.environ.get("CAPYBARA_NO_SPLASH") == "1"

    state: dict[str, object] = {
        "server_thread": None,
        "exit_code": 0,
        "keep_alive": False,
    }

    def _boot_worker(splash) -> None:
        try:
            if splash:
                splash.set_status(16, "正在检测水豚小窝运行状态...")

            # 1. 单实例防多开探测
            if not allow_multi:
                existing_url = _probe_running_instance(preferred_port)
                if existing_url:
                    logger.info("检测到实例已在 %s 运行，直接唤起浏览器。", existing_url)
                    if splash:
                        splash.set_status(100, "水豚小窝已在运行，正在为你打开窗口 ✨")
                    if not no_browser:
                        try:
                            webbrowser.open(existing_url)
                        except Exception:
                            pass
                    state["keep_alive"] = False
                    state["exit_code"] = 0
                    if splash:
                        splash.finish_and_close(hold_ms=520)
                    return

            # 2. 导入后端核心与 Flask 工厂
            if splash:
                splash.set_status(36, "正在加载本地数据库与离线模块...")
            import app as app_module

            if splash:
                splash.set_status(64, "正在初始化数据库与服务路由...")
            flask_app = app_module.create_app()
            port = app_module.find_available_port(preferred_port, app_module.DEFAULT_HOST)
            url = f"http://{app_module.DEFAULT_HOST}:{port}"

            # 3. 后台非守护线程启动 Flask 服务（主线程关闭启动窗后继续保持服务存活）
            if splash:
                splash.set_status(84, "正在启动水豚本地服务引擎...")

            serve_error: dict[str, str] = {"msg": ""}

            def _serve() -> None:
                try:
                    flask_app.run(
                        host=app_module.DEFAULT_HOST,
                        port=port,
                        debug=False,
                        use_reloader=False,
                    )
                except Exception as exc:
                    serve_error["msg"] = str(exc)
                    logger.error("Flask 服务线程异常：\n%s", traceback.format_exc())

            server_thread = threading.Thread(target=_serve, name="capybara-flask", daemon=False)
            server_thread.start()
            state["server_thread"] = server_thread
            state["keep_alive"] = True

            # 4. 等待健康探针就绪后再拉起浏览器与淡出动画
            ready = _wait_for_server_ready(url, timeout_sec=18.0)
            if not ready:
                raise RuntimeError(serve_error["msg"] or "本地服务启动超时，请查看 data/app.log")
            logger.info("水豚小窝服务就绪：%s", url)

            if splash:
                splash.set_status(100, "准备就绪，正在为你打开水豚小窝 ✨")

            if not no_browser:
                try:
                    webbrowser.open(url)
                except Exception:
                    pass

            if splash:
                splash.finish_and_close(hold_ms=480)
        except Exception as exc:
            logger.error("启动失败：\n%s", traceback.format_exc())
            state["keep_alive"] = False
            state["exit_code"] = 1
            if splash:
                splash.show_error(str(exc))

    if no_splash:
        _boot_worker(None)
    else:
        from core.splash import CapybaraSplashScreen

        splash = CapybaraSplashScreen(
            resource_dir=RESOURCE_DIR,
            app_title="水豚小窝",
            app_subtitle="个人生活 · 学委事务 · 纯离线温泉小窝",
            version_tag="v3.0",
        )
        splash.run(_boot_worker)

    server_thread: Optional[threading.Thread] = state.get("server_thread")  # type: ignore[assignment]
    if state.get("keep_alive") and server_thread is not None:
        try:
            server_thread.join()
        except KeyboardInterrupt:
            os._exit(0)
    else:
        sys.exit(int(state.get("exit_code") or 0))


if __name__ == "__main__":
    main()
