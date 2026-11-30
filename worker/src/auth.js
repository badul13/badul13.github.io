// 깃허브 로그인 - 주인(OWNER)일 때만 세션을 만듦

import { authorizeUrl, exchange, getUser, SESSION_TTL } from './github.js';
import { cookie, json, notice, readCookie } from './http.js';
import { randomToken, seal, unseal } from './seal.js';

const STATE_COOKIE = 'gw_state';
const STATE_TTL = 600;

/** 로그인 후 돌아갈 곳은 이 사이트 안으로만 */
function safeReturn(value, env) {
  const fallback = env.SITE + '/write/';
  if (!value) return fallback;
  try {
    const target = new URL(value, env.SITE);
    return target.origin === new URL(env.SITE).origin ? target.toString() : fallback;
  } catch {
    return fallback;
  }
}

export async function login(env, url) {
  const state = randomToken();
  const pending = await seal(env, { state, back: safeReturn(url.searchParams.get('return'), env) }, STATE_TTL);
  const headers = new Headers({ Location: authorizeUrl(env, state, url.origin + '/auth/callback') });
  // github.com 에서 돌아오는 최상위 이동이라 SameSite=Lax 쿠키도 따라옴
  headers.append('Set-Cookie', cookie(STATE_COOKIE, pending, STATE_TTL));
  return new Response(null, { status: 302, headers });
}

export async function callback(request, env, url) {
  const code = url.searchParams.get('code');
  const state = url.searchParams.get('state');
  const pending = await unseal(env, readCookie(request, STATE_COOKIE));

  // App 설치 직후 돌아온 경우 - 여기서 시작한 로그인이 아니라 state 가 없으니 작성 화면으로만 보냄
  if (url.searchParams.get('setup_action') && !pending) {
    return new Response(null, { status: 302, headers: { Location: env.SITE + '/write/' } });
  }
  if (!code || !state || !pending || pending.state !== state) return notice('로그인 상태 불일치 · 다시 시도', 400);

  const token = await exchange(env, { grant_type: 'authorization_code', code, redirect_uri: url.origin + '/auth/callback' });
  if (!token) return notice('깃허브 토큰 수신 실패', 502);

  const who = await getUser(token.access);
  if (!who.ok) return notice('깃허브 계정 확인 실패', 502);
  const user = await who.json();
  if (user.login !== env.OWNER) return notice('비공개 페이지', 403);

  // 세션은 #s= 로 넘김 (# 뒤는 서버로 가지 않아 로그에 안 남음)
  const session = await seal(env, { login: user.login, avatar: user.avatar_url, ...token }, SESSION_TTL);
  const headers = new Headers({ Location: pending.back + '#s=' + encodeURIComponent(session) });
  headers.append('Set-Cookie', cookie(STATE_COOKIE, '', 0));
  return new Response(null, { status: 302, headers });
}

/** 세션은 브라우저가 들고 있어서 Worker 쪽에서 지울 것이 없음 */
export const logout = (cors) => json({ ok: true }, 200, cors);
