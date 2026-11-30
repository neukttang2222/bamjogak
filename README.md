# 밤하늘로 띄워 보내기 (Stardust Void)

마음속에 담아둔 무거운 기억과 감정을 텍스트로 적어 보내면, **어디에도 저장되지 않고 밤하늘의 별가루가 되어 조용히 흩어지는** 미니멀 감정 쓰레기통 웹 프로젝트입니다.

## 특징

- **완전한 무저장(프라이버시)**: 서버, 데이터베이스, `localStorage`, `sessionStorage`, 쿠키, 외부 네트워크 요청이 전혀 없습니다. 브라우저에서 입력한 텍스트는 전송 버튼을 누르는 순간 메모리에서 즉시 비워집니다.
- **텍스트-투-별가루 연출**: 작성한 글자의 실제 픽셀 좌표를 샘플링해 별가루 파티클로 분해하고, 밤하늘로 부드럽게 띄워 보냅니다.
- **미니멀한 밤하늘 감성**: 전송 후 별도 알림이나 팝업 없이 조용히 빈 입력창으로 돌아옵니다.
- **단축키 지원**: `Ctrl + Enter` (macOS는 `Cmd + Enter`)로 바로 띄워 보낼 수 있습니다.

## 로컬에서 실행하기

별도의 빌드나 패키지 설치가 필요 없습니다. `index.html`을 브라우저로 열거나, 간단한 정적 서버로 실행할 수 있습니다.

```bash
python -m http.server 8000
```

## GitHub Pages로 무료 배포하기

1. [GitHub](https://github.com/new)에서 새 **Public** 저장소를 생성합니다 (예: `stardust-void`).
2. 이 폴더에서 원격 저장소를 연결하고 푸시합니다:
   ```bash
   git remote add origin https://github.com/<본인-아이디>/<저장소-이름>.git
   git branch -M main
   git push -u origin main
   ```
3. GitHub 저장소 페이지에서 **Settings → Pages**로 이동합니다.
4. **Build and deployment → Source**를 `Deploy from a branch`로 선택하고, Branch를 `main` / `/ (root)`로 저장합니다.
5. 1~2분 뒤 `https://<본인-아이디>.github.io/<저장소-이름>/` 주소에서 웹사이트를 확인할 수 있습니다.
