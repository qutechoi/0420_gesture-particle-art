# 0420_gesture-particle-art

손 제스처로 파티클 흐름을 조작하는 인터랙티브 아트 웹앱입니다.

웹캠으로 손을 추적하고, index finger 위치를 기반으로 파티클 필드를 밀어내거나 끌어당기며, pinch 제스처로 수축/폭발 같은 반응을 만듭니다.

## Features

- MediaPipe Hand Landmarker 기반 손 추적
- 손끝 위치를 따라 반응하는 파티클 필드
- pinch 강도 기반 수축/폭발 느낌의 시각효과
- 라이브 카메라 오버레이와 랜드마크 표시
- 몰입형 다크 인터랙티브 아트 UI

## Stack

- React
- Vite
- MediaPipe Tasks Vision
- Canvas 2D

## Local Development

```bash
npm install
npm run dev
```

브라우저에서 카메라 권한 허용이 필요합니다.

## Build

```bash
npm run build
```

## Interaction

- 손을 천천히 움직이면 파티클이 손 주변으로 흐릅니다.
- 엄지와 검지를 가까이 모으면 pinch power가 올라가면서 파티클 흐름이 수축하고 회전합니다.
- 손이 화면에서 사라지면 파티클은 다시 부드러운 드리프트 상태로 돌아갑니다.
