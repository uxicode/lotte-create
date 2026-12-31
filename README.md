# 로또 번호 생성기

3D 추첨기에서 공이 뽑히는 과정을 보여 주는 로또 번호 생성기입니다. Vite + React + TypeScript + three.js로 만들었습니다.
번호는 추첨 버튼을 누르기 전에 생성 로직이 정하고, 3D 화면은 그 번호를 추첨하는 연출입니다.

```bash
npm install
npm run dev      # 터미널에 표시되는 주소를 브라우저로 열기
```

## 생성 방식

- **분산 조합 (기본):** 게임끼리 번호가 겹치지 않게 나눕니다. 5게임 기준 5등 이상이 하나라도 나올 확률이 약 11.4%에서 11.9%로 오릅니다. 1등 확률과 평균 당첨금은 그대로입니다.
- **완전 무작위 / 빈도 가중치(재미용):** 선택 모드입니다.

## 지난 회차 보기

**지난 회차**에서 회차 번호나 날짜로 찾아 고르면, 추첨기가 그 회차의 실제 당첨 번호 6개와 보너스 번호를 뽑습니다. 원본 데이터에 추첨 순서가 없어서 공이 나오는 순서는 실제와 다를 수 있습니다.

## 명령어

```bash
npm run dev                                   # 개발 서버
npm run build                                 # 타입 검사 후 dist/에 배포 파일 생성
npm run preview                               # 빌드 결과 확인
npm test                                      # 테스트 (Vitest)
npm run typecheck                             # 타입 검사만
npm run update-data                           # 2023년 1월부터 최신 회차까지 갱신
npm run update-data -- --to 2026-08-31        # 처음 데이터(2026년 8월까지)로 되돌리기
```

`update-data`는 TypeScript 파일을 Node.js로 직접 실행하므로 Node.js 22.18 이상이 필요합니다.

## 구조

- `src/lib/lotto.ts`: 생성, 확률, 통계 로직 (화면과 분리)
- `src/scene/`: 3D 추첨기 (`physics.ts` 공 충돌 계산, `buildMachine.ts` 모형, `LottoMachine.ts` 진행과 카메라)
- `src/components/`: 화면 컴포넌트
- `src/data/draws.json`: 추첨 데이터와 검정 결과 (자동 생성)
- `scripts/update-data.ts`: 데이터 갱신

데이터는 비공식 공개 자료(smok95.github.io)에서 받습니다. 누락과 번호 오류는 검사하지만, 공식 기록과 대조하지는 않습니다.
