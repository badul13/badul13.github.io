import { defineConfig } from '@playwright/test';

// 브라우저 테스트 - npm run test:e2e (먼저 e2e/build.mjs 로 build-e2e/ 를 구움)
// 브라우저는 설치된 크롬을 씀 (Playwright 브라우저를 따로 받지 않음)
// 가짜 Worker 의 요청 기록을 테스트끼리 나눠 쓰므로 하나씩 차례로
export default defineConfig({
  testDir: 'e2e',
  workers: 1,
  fullyParallel: false,
  retries: 0,
  use: { baseURL: 'http://localhost:4330', channel: 'chrome', viewport: { width: 1280, height: 1000 } },
  webServer: [
    { command: 'node e2e/mock-worker.mjs', url: 'http://localhost:8787/__log', reuseExistingServer: false },
    { command: 'node e2e/serve.mjs', url: 'http://localhost:4330/', reuseExistingServer: false },
  ],
});
