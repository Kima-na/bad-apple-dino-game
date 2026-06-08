import argparse
import ctypes
import shutil
import sys
import time

import cv2


DEFAULT_VIDEO_PATH = "Video\\bad_apple.mp4"
STD_OUTPUT_HANDLE = -11


class COORD(ctypes.Structure):
    _fields_ = [("X", ctypes.c_short), ("Y", ctypes.c_short)]


def move_cursor_home() -> None:
    handle = ctypes.windll.kernel32.GetStdHandle(STD_OUTPUT_HANDLE)
    ctypes.windll.kernel32.SetConsoleCursorPosition(handle, COORD(0, 0))


def terminal_size() -> tuple[int, int]:
    size = shutil.get_terminal_size((80, 30))
    return max(size.columns, 1), max(size.lines - 1, 1)


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="Play Bad Apple as ASCII in the console.")
    parser.add_argument("video", nargs="?", default=DEFAULT_VIDEO_PATH)
    parser.add_argument("--threshold", type=int, default=128)
    parser.add_argument("--fill", default="8")
    return parser.parse_args()


def main() -> int:
    args = parse_args()
    fill_char = args.fill[0] if args.fill else "8"

    capture = cv2.VideoCapture(args.video)
    if not capture.isOpened():
        print(f"Cannot open video: {args.video}", file=sys.stderr)
        print("Put the file at Video\\bad_apple.mp4 or pass a video path.", file=sys.stderr)
        return 1

    fps = capture.get(cv2.CAP_PROP_FPS)
    if fps <= 0 or fps > 240:
        fps = 30

    print("\033[?25l", end="")
    start = time.perf_counter()
    frame_index = 0

    try:
        while True:
            ok, frame = capture.read()
            if not ok:
                break

            width, height = terminal_size()
            gray = cv2.cvtColor(frame, cv2.COLOR_BGR2GRAY)
            resized = cv2.resize(gray, (width, height), interpolation=cv2.INTER_AREA)

            lines = []
            for row in resized:
                lines.append("".join(fill_char if pixel > args.threshold else " " for pixel in row))

            move_cursor_home()
            sys.stdout.write("\n".join(lines))
            sys.stdout.flush()

            frame_index += 1
            target = start + frame_index / fps
            delay = target - time.perf_counter()
            if delay > 0:
                time.sleep(delay)
    except KeyboardInterrupt:
        pass
    finally:
        print("\033[?25h", end="")
        capture.release()

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
