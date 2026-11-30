// 브라우저 테스트용 빌드 - 가짜 Worker 를 부르게 build-e2e/ 에 따로 구움
import { execSync } from 'node:child_process';

execSync('npm run build', {
  stdio: 'inherit',
  env: { ...process.env, BUILD_DIR: 'build-e2e', VITE_WRITE_API: 'http://localhost:8787' },
});
