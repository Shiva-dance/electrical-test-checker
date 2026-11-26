"""用默认浏览器打开几何贪吃蛇。"""

import webbrowser
from pathlib import Path


def main():
    page = Path(__file__).resolve().parent / "index.html"
    webbrowser.open(page.as_uri())


if __name__ == "__main__":
    main()
