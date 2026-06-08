#include <opencv2/opencv.hpp>

#include <windows.h>

#include <chrono>
#include <cstdlib>
#include <iostream>
#include <stdexcept>
#include <string>
#include <thread>

namespace
{
constexpr const char* kDefaultVideoPath = "Video\\bad_apple.mp4";

class CursorGuard
{
public:
    explicit CursorGuard(HANDLE console) : console_(console)
    {
        CONSOLE_CURSOR_INFO info{};
        if (GetConsoleCursorInfo(console_, &info))
        {
            original_ = info;
            hasOriginal_ = true;
            info.bVisible = FALSE;
            SetConsoleCursorInfo(console_, &info);
        }
    }

    ~CursorGuard()
    {
        if (hasOriginal_)
        {
            SetConsoleCursorInfo(console_, &original_);
        }
    }

private:
    HANDLE console_;
    CONSOLE_CURSOR_INFO original_{};
    bool hasOriginal_ = false;
};

COORD getConsoleSize(HANDLE console)
{
    CONSOLE_SCREEN_BUFFER_INFO info{};
    if (!GetConsoleScreenBufferInfo(console, &info))
    {
        throw std::runtime_error("Failed to read console size.");
    }

    const SHORT width = info.srWindow.Right - info.srWindow.Left + 1;
    const SHORT height = info.srWindow.Bottom - info.srWindow.Top;
    return {width, static_cast<SHORT>(height > 1 ? height : 1)};
}

void moveCursorHome(HANDLE console)
{
    SetConsoleCursorPosition(console, {0, 0});
}

int parseIntArg(char* value, int fallback)
{
    if (value == nullptr)
    {
        return fallback;
    }

    char* end = nullptr;
    const long parsed = std::strtol(value, &end, 10);
    if (end == value)
    {
        return fallback;
    }

    return static_cast<int>(parsed);
}

double normalizedFps(const cv::VideoCapture& capture)
{
    const double fps = capture.get(cv::CAP_PROP_FPS);
    if (fps <= 0.0 || fps > 240.0)
    {
        return 30.0;
    }

    return fps;
}
}

int main(int argc, char* argv[])
{
    try
    {
        const std::string videoPath = argc > 1 ? argv[1] : kDefaultVideoPath;
        const int threshold = parseIntArg(argc > 2 ? argv[2] : nullptr, 128);
        const char fillChar = argc > 3 && argv[3][0] != '\0' ? argv[3][0] : '8';

        HANDLE console = GetStdHandle(STD_OUTPUT_HANDLE);
        if (console == INVALID_HANDLE_VALUE)
        {
            throw std::runtime_error("Failed to open stdout console handle.");
        }

        cv::VideoCapture capture(videoPath);
        if (!capture.isOpened())
        {
            std::cerr << "Cannot open video: " << videoPath << '\n';
            std::cerr << "Put the file at Video\\bad_apple.mp4 or pass a video path as the first argument.\n";
            return 1;
        }

        CursorGuard cursorGuard(console);
        const double fps = normalizedFps(capture);
        const auto frameDuration = std::chrono::duration<double>(1.0 / fps);
        const auto start = std::chrono::steady_clock::now();

        cv::Mat frame;
        cv::Mat grayFrame;
        cv::Mat resizedFrame;
        int frameIndex = 0;

        while ((GetAsyncKeyState(VK_ESCAPE) & 0x8000) == 0)
        {
            if (!capture.read(frame))
            {
                break;
            }

            const COORD size = getConsoleSize(console);
            cv::cvtColor(frame, grayFrame, cv::COLOR_BGR2GRAY);
            cv::resize(grayFrame, resizedFrame, cv::Size(size.X, size.Y), 0.0, 0.0, cv::INTER_AREA);

            std::string buffer;
            buffer.reserve(static_cast<size_t>((size.X + 1) * size.Y));

            for (int y = 0; y < size.Y; ++y)
            {
                const uchar* row = resizedFrame.ptr<uchar>(y);
                for (int x = 0; x < size.X; ++x)
                {
                    buffer.push_back(row[x] > threshold ? fillChar : ' ');
                }
                buffer.push_back('\n');
            }

            moveCursorHome(console);
            std::cout << buffer << std::flush;

            ++frameIndex;
            const auto target = start + std::chrono::duration_cast<std::chrono::steady_clock::duration>(
                frameDuration * frameIndex);
            std::this_thread::sleep_until(target);
        }

        return 0;
    }
    catch (const std::exception& error)
    {
        std::cerr << error.what() << '\n';
        return 1;
    }
}
