# LineMemo Lite Setup

LineMemo Lite는 Windows 우선 로컬 메모/복사 도구입니다. 데이터는 기본적으로 이 PC 안의 JSON 파일로 저장되며, 계정, 클라우드 동기화, 텔레메트리는 사용하지 않습니다.

설치 앱은 `값 가리기`를 켠 줄의 값과 카드 편집 초안 전체를 Windows DPAPI로 암호화합니다. 일반 줄과 제목, 라벨, 태그는 평문으로 저장됩니다.

## 빠른 설치

[GitHub 릴리스](https://github.com/sungreong/LineMemo/releases/latest)에서 Windows x64용 설치 파일 하나를 내려받아 실행합니다. 일반 설치에는 EXE를, Windows Installer를 통한 배포에는 MSI를 사용하세요.

```text
LineMemo_Lite_0.2.7_x64_Setup.exe
LineMemo_Lite_0.2.7_x64.msi
```

0.2.7 설치 파일은 코드 서명이 없어 Windows에서 게시자 경고가 표시될 수 있습니다. 설치 후 앱 이름은 `LineMemo Lite`로 표시됩니다.

## 사용자 데이터 위치

기본 데이터 파일은 아래 경로에 저장됩니다.

```text
%APPDATA%\LineMemoLite\data.json
```

설정에서 데이터 파일 위치를 바꾸면 위치 정보는 아래 파일에 저장됩니다.

```text
%APPDATA%\LineMemoLite\storage.json
```

민감값 암호화는 Windows 사용자 계정에 묶입니다. 같은 Windows 계정으로 실행한 LineMemo Lite에서는 자동으로 복호화되어 기존처럼 보이고 복사할 수 있지만, 파일만 복사하거나 다른 PC/다른 Windows 계정에서 열면 민감값을 복호화할 수 없습니다.

앱 잠금은 화면 접근을 막는 기능입니다. 내 Windows 계정으로 로그인된 상태에서 앱이 열려 있으면 LineMemo Lite는 민감값을 복호화할 수 있으므로, 자리를 비울 때는 앱 잠금과 Windows 잠금을 함께 사용하세요.

기존 평문 데이터가 있는 상태에서 새 버전을 설치해도 데이터는 초기화되지 않습니다. 앱이 기존 `data.json`을 읽은 뒤, 다음 저장 시 기존 파일을 `%APPDATA%\LineMemoLite\backup\` 아래에 먼저 백업하고 현재 저장 파일에는 민감값을 암호문으로 기록합니다. 첫 마이그레이션 백업에는 이전 평문 민감값이 남아 있을 수 있으니 새 파일 동작을 확인한 뒤 필요에 따라 별도로 보관하거나 삭제하세요.

## 개발 환경 요구사항

Windows에서 개발하거나 설치 파일을 빌드하려면 아래 도구가 필요합니다.

- Bun
- Rust 및 Cargo
- Microsoft Edge WebView2 Runtime

설치 확인:

```powershell
bun --version
cargo --version
```

Cargo가 설치되어 있는데 PowerShell에서 인식되지 않으면 현재 세션에 경로를 추가합니다.

```powershell
$env:PATH="$env:USERPROFILE\.cargo\bin;$env:PATH"
```

## 개발 실행

의존성 설치:

```powershell
bun install
```

웹 개발 서버 실행:

```powershell
bun run dev
```

Tauri 데스크톱 앱으로 실행:

```powershell
bun run tauri:dev
```

## 검증

테스트 실행:

```powershell
bun test
```

웹 프로덕션 빌드:

```powershell
bun run build
```

Windows 설치 패키지 빌드:

```powershell
bun run tauri:build
```

빌드 결과물은 보통 아래 위치에 생성됩니다.

```text
src-tauri\target\release\linememo-lite.exe
src-tauri\target\release\bundle\nsis\LineMemo Lite_0.2.7_x64-setup.exe
src-tauri\target\release\bundle\msi\LineMemo Lite_0.2.7_x64_en-US.msi
```

## 문제 해결

`bun run tauri:dev`에서 WebView 관련 오류가 나면 Microsoft Edge WebView2 Runtime 설치 여부를 확인합니다.

`cargo` 명령을 찾을 수 없다는 오류가 나면 Rust 설치 후 새 PowerShell을 열거나, 위의 Cargo PATH 명령을 실행합니다.

포트가 이미 사용 중이면 Vite가 다른 포트를 안내할 수 있습니다. Tauri 설정은 기본 개발 주소로 `http://127.0.0.1:5173`을 사용합니다.

다른 PC로 옮길 때는 설정 → 데이터 → 암호화 백업 만들기를 사용하세요. 새 PC에서 가져오기를 선택하고 백업 비밀번호를 입력합니다. 기존 Windows 계정으로 암호화된 로컬 데이터 파일은 원래 계정에서 열어야 합니다.
