import type { Config } from '@react-router/dev/config';
import { prerenderPaths } from './app/lib/paths.server';

// GitHub Pages 라 서버 없이 전 주소를 빌드 때 HTML 로 구움
// 새 글은 /write → Worker 커밋 → Actions 재빌드로 반영
export default {
  appDirectory: 'app',
  ssr: false,
  prerender: prerenderPaths,
} satisfies Config;
