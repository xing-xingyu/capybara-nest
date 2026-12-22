# -*- coding: utf-8 -*-
"""
PyInstaller 独立可执行程序（.exe）一键打包脚本（build_exe.py）
说明：
- 自动将 3D 噜噜头像转换为多尺寸 Windows 图标（capybara.ico）作为程序图标；
- 使用 `--noconsole` 无黑框模式配合 `launcher.py` 启动暖奶油水豚温泉动画窗；
- 自动打包 Flask 模板、静态资源（含 3D 噜噜 Logo/GIF 与游戏素材）、预置班级点名册、
  python-docx 内置 Word 模板及 rapidocr_onnxruntime 离线 OCR 模型；
- 生成的 dist/水豚小窝/水豚小窝.exe 可在未安装 Python 环境的 Windows 电脑上双击运行并自动打开浏览器。
"""

import os
import subprocess
import sys


def _prepare_icon(root: str) -> str:
    """用 Pillow 从本地 3D 水豚噜噜图片生成高清多尺寸 .ico 图标。"""
    ico_path = os.path.join(root, "capybara.ico")
    src_img = os.path.join(root, "static", "img", "lulu", "lulu3d_03_laugh.jpg")
    if os.path.isfile(src_img):
        try:
            from PIL import Image

            with Image.open(src_img) as im:
                im = im.convert("RGBA")
                side = min(im.size)
                left = (im.width - side) // 2
                top = (im.height - side) // 2
                im = im.crop((left, top, left + side, top + side))
                im.save(
                    ico_path,
                    format="ICO",
                    sizes=[(16, 16), (32, 32), (48, 48), (64, 64), (128, 128), (256, 256)],
                )
            return ico_path
        except Exception as exc:
            print(f"[提示] 生成图标失败，将使用默认图标：{exc}")
    return ""


def main() -> None:
    root = os.path.dirname(os.path.abspath(__file__))
    sep = ";" if os.name == "nt" else ":"
    ico_path = _prepare_icon(root)

    roster_src = os.path.join(root, "data", "roster_local.csv")
    if not os.path.isfile(roster_src):
        roster_src = os.path.join(root, "data", "roster_demo.csv")

    cmd = [
        sys.executable,
        "-m",
        "PyInstaller",
        "--noconfirm",
        "--clean",
        "--noconsole",
        "--name",
        "水豚小窝",
        "--add-data",
        f"{os.path.join(root, 'templates')}{sep}templates",
        "--add-data",
        f"{os.path.join(root, 'static')}{sep}static",
        "--add-data",
        f"{roster_src}{sep}data",
        "--collect-all",
        "rapidocr_onnxruntime",
        "--collect-data",
        "docx",
        "--hidden-import",
        "openpyxl",
        "--hidden-import",
        "openpyxl.cell._writer",
        "--hidden-import",
        "matplotlib.backends.backend_agg",
        "--hidden-import",
        "PIL._tkinter_finder",
    ]
    if ico_path and os.path.isfile(ico_path):
        cmd.extend(["--icon", ico_path, "--add-data", f"{ico_path}{sep}."])

    cmd.append(os.path.join(root, "launcher.py"))

    print("开始打包《水豚小窝》无黑框动画启动版独立可执行程序...")
    print("执行命令:", " ".join(cmd))
    subprocess.run(cmd, cwd=root, check=True)
    print("\n打包完成！可执行程序位于：", os.path.join(root, "dist", "水豚小窝", "水豚小窝.exe"))


if __name__ == "__main__":
    main()
