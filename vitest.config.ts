import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

// 단위 테스트 - 브라우저 테스트(e2e/)는 Playwright 가 맡음
export default defineConfig({
  resolve: { alias: { '~': fileURLToPath(new URL('./app', import.meta.url)) } },
  test: { include: ['app/**/*.test.ts', 'worker/test/**/*.test.js'] },
});
