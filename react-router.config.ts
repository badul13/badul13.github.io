import type { Config } from '@react-router/dev/config';
import { prerenderPaths } from './app/lib/paths.server';

// GitHub Pages 라 서버 없이 전 주소를 빌드 때 HTML 로 구움
// 새 글은 /write → Worker 커밋 → Actions 재빌드로 반영
// BUILD_DIR - 브라우저 테스트용 빌드가 배포용 build/ 를 덮지 않게 (e2e/build.mjs)
export default {
  appDirectory: 'app',
  buildDirectory: process.env.BUILD_DIR ?? 'build',
  ssr: false,
  prerender: prerenderPaths,
} satisfies Config;
