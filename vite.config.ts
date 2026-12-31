import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  base: './', // 하위 경로에 배포해도 동작하도록 상대 경로 사용
  plugins: [react()],
  build: { chunkSizeWarningLimit: 700 }, // three.js는 화면이 뜬 뒤 따로 불러온다
  test: { include: ['tests/**/*.test.ts'] },
});
