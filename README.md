# 🧊 3D Minesweeper

> **3차원 공간에서 즐기는 혁신적인 지뢰찾기** — 루빅스 큐브처럼 입체적인 큐브 덩어리를 돌려가며, 색상 단서와 분해 보기로 내부까지 파헤쳐 보세요.

[![Live Demo](https://img.shields.io/badge/🎮_Live_Demo-지금_플레이하기-0969da?style=for-the-badge)](https://UT-operator.github.io/3D_Minesweeper-/)
[![License](https://img.shields.io/badge/License-MIT-green?style=flat-square)](LICENSE)
[![Vite](https://img.shields.io/badge/Vite-6-646CFF?style=flat-square&logo=vite&logoColor=white)](https://vitejs.dev/)
[![Three.js](https://img.shields.io/badge/Three.js-0.170-black?style=flat-square&logo=three.js)](https://threejs.org/)
[![JavaScript](https://img.shields.io/badge/JavaScript-ES6+-F7DF1E?style=flat-square&logo=javascript&logoColor=black)](https://developer.mozilla.org/en-US/docs/Web/JavaScript)

**▶ [https://UT-operator.github.io/3D_Minesweeper-/](https://UT-operator.github.io/3D_Minesweeper-/)** 에서 바로 플레이할 수 있습니다.

---

## ✨ 주요 기능

### 🛡️ First Click Safe
첫 클릭은 **무조건 안전**합니다. 클릭한 순간 지뢰가 배치되며, 해당 칸과 **6방향 이웃(총 7칸)** 은 지뢰가 없도록 보장됩니다. 시작부터 넓은 빈 공간이 열리며, 불공정한 첫 턴으로 게임이 끝나는 일이 없습니다.

### 🎯 6방향 인접 탐색
대각선 26방향이 아닌, **면이 맞닿은 6방향**만 인접으로 판정합니다. 3D 공간에서도 논리를 따라가기 쉽고, 주변 지뢰 단서는 **최대 6**까지 표시됩니다.

### ⚡ Quick Open (스마트 어시스트)
이미 열린 숫자 칸에서, 주변에 꽂아 둔 **깃발 수 = 단서 숫자**일 때 퀵 오픈이 발동합니다. 남은 이웃 칸을 한 번에 열어 쾌속으로 진행할 수 있습니다. 깃발을 잘못 꽂았다면 지뢰가 터지며 게임 오버!

### 📱 터치스크린 완벽 지원
모바일·태블릿에서도 플레이할 수 있도록 터치 입력을 지원합니다.

| 제스처 | 동작 |
|--------|------|
| **짧은 탭** | 큐브 열기 |
| **길게 누르기** (500ms) | 깃발 꽂기 / 해제 |
| **더블 탭** (열린 칸) | 퀵 오픈 |

### 🔍 Exploded View (분해 보기)
슬라이더 또는 단축키로 큐브 덩어리의 **레이어 사이를 물리적으로 벌려** 내부를 관찰할 수 있습니다. 숨기지 않고 틈을 만들어 3D 공간의 색상 단서를 선명하게 확인하세요.

### 🎨 색상 단서 시스템
열린 큐브는 주변 지뢰 수에 따라 **표준 지뢰찾기 색상**으로 칠해집니다. 5·6은 형광 경고색으로 강조되어, 3D에서도 한눈에 위험도를 파악할 수 있습니다.

| 숫자 | 색상 | 숫자 | 색상 |
|:---:|:---:|:---:|:---:|
| 0 | 밝은 회색 | 4 | 남색 |
| 1 | 파랑 | 5 | 핫핑크 ⚠️ |
| 2 | 초록 | 6 | 블러드 레드 🔴 |
| 3 | 빨강 | | |

### ⚙️ 동적 난이도 설정
HUD에서 **큐브 크기 (3³~10³)** 와 **지뢰 개수**를 자유롭게 조절한 뒤 **새 게임**으로 즉시 적용할 수 있습니다.

---

## 🕹️ 플레이 방법

### 큐브 조작

| 입력 | 동작 |
|------|------|
| **좌클릭** / 탭 | 큐브 열기 |
| **우클릭** / 길게 누르기 | 깃발 꽂기 · 해제 |
| **열린 칸 우클릭** / 더블클릭 / 휠클릭 | 퀵 오픈 |
| **열린 칸 더블 탭** (터치) | 퀵 오픈 |

### 카메라 조작 (OrbitControls)

| 입력 | 동작 |
|------|------|
| **마우스 드래그** | 큐브 덩어리 회전 |
| **마우스 휠** | 줌 인 / 아웃 |
| **우클릭 드래그** | 시점 패닝 (이동) |

큐브 크기에 따라 카메라 거리가 자동으로 조정되어, 작은 판이든 큰 판이든 전체가 화면에 잘 들어옵니다.

### 분해 보기 (Exploded View)

| 단축키 | 축 | 동작 |
|--------|-----|------|
| `Q` / `W` | X축 | 레이어 분해 / 복구 |
| `A` / `S` | Y축 | 레이어 분해 / 복구 |
| `Z` / `X` | Z축 | 레이어 분해 / 복구 |

HUD의 슬라이더로도 동일하게 조작할 수 있으며, 키보드와 슬라이더는 **양방향 동기화**됩니다.

### 승리 조건
지뢰가 **아닌** 모든 칸을 열면 승리합니다. 깃발만 맞춰도 이기지 않으며, 지뢰를 밟으면 게임 오버입니다.

---

## 🚀 로컬에서 실행하기

```bash
# 의존성 설치
npm install

# 개발 서버 실행 (http://localhost:5173)
npm run dev

# 프로덕션 빌드
npm run build

# GitHub Pages 배포
npm run deploy
```

---

## 🏗️ 프로젝트 구조

```
3Dminesweeper/
├── src/
│   ├── main.js          # 게임 루프, HUD, 이벤트 연결
│   ├── GameLogic.js     # 지뢰 배치, Flood Fill, 퀵 오픈
│   ├── Renderer.js      # Three.js InstancedMesh 렌더링
│   ├── InputHandler.js  # 마우스 · 터치 입력
│   └── style.css        # HUD 스타일
├── index.html
├── vite.config.js
└── package.json
```

| 모듈 | 역할 |
|------|------|
| `GameLogic.js` | 6방향 인접, 첫 클릭 Safe Zone, 퀵 오픈, 승패 판정 |
| `Renderer.js` | `InstancedMesh` 기반 고성능 렌더링, 색상 단서, Exploded View |
| `InputHandler.js` | 레이캐스팅, 터치 롱프레스, 더블탭 |
| `main.js` | 설정 UI, 슬라이더 동기화, 게임 상태 갱신 |

---

## 🛠️ 기술 스택

![HTML5](https://img.shields.io/badge/HTML5-E34F26?style=flat-square&logo=html5&logoColor=white)
![CSS3](https://img.shields.io/badge/CSS3-1572B6?style=flat-square&logo=css3&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript-ES6+-F7DF1E?style=flat-square&logo=javascript&logoColor=black)
![Three.js](https://img.shields.io/badge/Three.js-WebGL-000000?style=flat-square&logo=three.js)
![Vite](https://img.shields.io/badge/Vite-Build_Tool-646CFF?style=flat-square&logo=vite&logoColor=white)
![WebGL](https://img.shields.io/badge/WebGL-3D_Rendering-990000?style=flat-square)

- **렌더링**: Three.js `InstancedMesh` — 수백 개의 큐브를 단일 Draw Call로 처리
- **카메라**: `OrbitControls` — 부드러운 회전 · 줌 · 패닝
- **빌드**: Vite 6 — 빠른 HMR과 최적화된 프로덕션 번들
- **배포**: GitHub Pages + `gh-pages`

---

## 📄 라이선스

MIT License — 자유롭게 사용·수정·배포할 수 있습니다.

---

<p align="center">
  <strong>즐거운 3D 지뢰찾기 되세요! 💣🧊</strong><br>
  <a href="https://UT-operator.github.io/3D_Minesweeper-/">▶ Live Demo에서 바로 플레이하기</a>
</p>
