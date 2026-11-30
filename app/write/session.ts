// Worker 세션 - 브라우저에만 저장, Authorization 헤더로 보냄
// 쿠키를 안 쓰는 이유: 블로그와 Worker 의 오리진이 달라 사파리에서 막힘
// 세션 값은 Worker 키로 암호화돼 있어 안의 깃허브 토큰은 브라우저에서 읽을 수 없음
import { WRITE_API } from './config';

const SESSION = 'gw_session';
/** 로그인한 적 있는 브라우저 표시 - 다른 페이지는 이게 있을 때만 세션을 확인함 */
const MARK = 'gw';

export const hasMark = () => localStorage.getItem(MARK) === '1';
export const setMark = () => localStorage.setItem(MARK, '1');
export const clearMark = () => localStorage.removeItem(MARK);

export function clearSession() {
  localStorage.removeItem(SESSION);
  localStorage.removeItem(MARK);
}

export async function api(path: string, init: RequestInit = {}) {
  const headers = new Headers(init.headers);
  const token = localStorage.getItem(SESSION);
  if (token) headers.set('authorization', 'Bearer ' + token);
  const response = await fetch(WRITE_API + path, { ...init, headers });

  // 깃허브 토큰이 갱신되면 새 세션이 헤더로 옴
  const renewed = response.headers.get('x-session');
  if (renewed) localStorage.setItem(SESSION, renewed);
  return response;
}

export const postJson = (path: string, body: unknown) =>
  api(path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });

/** 로그인하고 돌아오면 세션이 #s= 로 실려 옴. 저장하고 주소창에서는 지움 */
export function catchSession() {
  const match = location.hash.match(/^#s=(.+)$/);
  if (!match) return;
  localStorage.setItem(SESSION, decodeURIComponent(match[1]));
  history.replaceState(null, '', location.pathname + location.search);
}

export const loginHref = () => WRITE_API + '/auth/login?return=' + encodeURIComponent(location.href);
