import react from '@vitejs/plugin-react';
import type { Plugin } from 'vite';
import { defineConfig } from 'vitest/config';
import { updateLatest } from './scripts/update-data.ts';

const RETRY_AFTER = 10 * 60 * 1000;

/** 개발 서버에서 페이지를 열 때 지난주 회차가 저장되어 있는지 확인하고, 없으면 받아서 저장한다. 저장되면 화면에도 바로 반영된다. */
function latestRound(): Plugin {
  let nextTry = 0;
  return {
    name: 'latest-round',
    apply: 'serve',
    transformIndexHtml() {
      if (Date.now() < nextTry) return;
      nextTry = Date.now() + RETRY_AFTER; // 새로고침할 때마다 요청하지 않는다
      updateLatest().then(({ message, error }) => {
        console.log(`[추첨 데이터] ${message}`);
        if (error) console.warn(`[추첨 데이터] 새 회차를 받지 못했습니다. 10분 뒤 페이지를 열면 다시 시도합니다: ${error.message}`);
      }).catch((e: Error) => console.error(`[추첨 데이터] 갱신 실패: ${e.message}`));
    },
  };
}

export default defineConfig({
  base: './', // 하위 경로에 배포해도 동작하도록 상대 경로 사용
  plugins: [react(), latestRound()],
  build: { chunkSizeWarningLimit: 700 }, // three.js는 화면이 뜬 뒤 따로 불러온다
  test: { include: ['tests/**/*.test.ts'] },
});
