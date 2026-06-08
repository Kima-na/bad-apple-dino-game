# Bad Apple Console

C++ 콘솔에서 OpenCV로 영상을 읽고, 각 프레임을 흑백 ASCII 문자로 출력하는 작은 프로젝트입니다.

## 웹 게임 실행

구글 공룡게임처럼 점프해서 장애물을 피하는 웹 버전도 들어있습니다. 공룡 종류를 고를 수 있고, 메뉴 아래쪽의 작은 `apple?` 버튼을 누르면 Bad Apple 이스터에그가 나옵니다.

```powershell
python -m http.server 5173 --bind 127.0.0.1
```

브라우저에서 `http://127.0.0.1:5173`을 열면 됩니다.

영상 파일은 `assets\bad-apple.mp4`에 복사해두었습니다.

## 준비

1. OpenCV를 설치합니다.
2. `Video/bad_apple.mp4` 위치에 영상을 넣습니다.
3. CMake 또는 Visual Studio에서 `src/main.cpp`를 빌드합니다.

빌드 환경 잡기가 번거롭다면 Python 버전도 같이 넣어두었습니다.

```powershell
.\scripts\setup_python.ps1
.\scripts\run_python.ps1
```

## CMake 빌드 예시

```powershell
cmake -S . -B build -DOpenCV_DIR="C:\opencv\build"
cmake --build build --config Release
.\build\Release\BadAppleConsole.exe
```

OpenCV를 공식 Windows 패키지로 받았다면 `OpenCV_DIR`은 보통 `C:\opencv\build`처럼 `OpenCVConfig.cmake`가 들어있는 폴더입니다.

## 실행 옵션

```powershell
BadAppleConsole.exe [video-path] [threshold] [fill-char]
```

예시:

```powershell
BadAppleConsole.exe Video\bad_apple.mp4 128 8
```

- `video-path`: 기본값 `Video\bad_apple.mp4`
- `threshold`: 흰색/검정색을 나누는 밝기 기준, 기본값 `128`
- `fill-char`: 밝은 픽셀에 찍을 문자, 기본값 `8`

실행 중 `Esc`를 누르면 종료합니다.

Python 버전은 `Ctrl+C`로 종료합니다.
