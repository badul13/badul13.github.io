// 깃허브 호출 - 토큰 교환, 세션이 필요한 API 호출

import { json } from './http.js';
import { seal, unseal } from './seal.js';

const API = 'https://api.github.com';
const GITHUB = 'https://github.com';
export const SESSION_TTL = 60 * 60 * 24 * 30;

export function ghHeaders(token) {
  return {
    authorization: 'Bearer ' + token,
    accept: 'application/vnd.github+json',
    'user-agent': 'badul13-blog-writer',
    'x-github-api-version': '2022-11-28',
  };
}

/** 코드 교환과 리프레시가 같은 엔드포인트 */
export async function exchange(env, params) {
  const response = await fetch(GITHUB + '/login/oauth/access_token', {
    method: 'POST',
    headers: { 'content-type': 'application/json', accept: 'application/json' },
    body: JSON.stringify({ client_id: env.GITHUB_CLIENT_ID, client_secret: env.GITHUB_CLIENT_SECRET, ...params }),
  });
  if (!response.ok) return null;
  const data = await response.json();
  if (!data.access_token) return null;
  return { access: data.access_token, refresh: data.refresh_token ?? null };
}

export const authorizeUrl = (env, state, callback) => {
  const url = new URL(GITHUB + '/login/oauth/authorize');
  url.searchParams.set('client_id', env.GITHUB_CLIENT_ID);
  url.searchParams.set('redirect_uri', callback);
  url.searchParams.set('state', state);
  return url.toString();
};

export const getUser = (token) => fetch(API + '/user', { headers: ghHeaders(token) });

/**
 * 세션이 있어야 하는 요청. handler 에는 깃허브를 부르는 함수 gh(path, init) 를 넘김
 * 사용자 토큰은 8시간이면 만료 - 401 이면 한 번 갱신하고 다시 시도하고,
 * 갱신됐으면 새 세션을 X-Session 헤더로 내려 브라우저가 갈아 끼우게 함
 */
export async function withSession(request, env, cors, handler) {
  const header = request.headers.get('Authorization') ?? '';
  const session = await unseal(env, header.match(/^Bearer\s+(.+)$/i)?.[1]);
  if (!session) return json({ error: 'unauthorized' }, 401, cors);

  let renewed = false;
  const call = (path, init) => fetch(API + path, { ...init, headers: ghHeaders(session.access) });
  const gh = async (path, init = {}) => {
    const response = await call(path, init);
    if (response.status !== 401 || !session.refresh) return response;
    const token = await exchange(env, { grant_type: 'refresh_token', refresh_token: session.refresh });
    if (!token) return response;
    session.access = token.access;
    session.refresh = token.refresh ?? session.refresh;
    renewed = true;
    return call(path, init);
  };

  const result = await handler(gh, session);
  if (!renewed) return result;
  const headers = new Headers(result.headers);
  headers.set('X-Session', await seal(env, session, SESSION_TTL));
  return new Response(result.body, { status: result.status, headers });
}

/** 저장소 안 경로 → Contents API 경로 */
export const contents = (env, path, read = false) =>
  `/repos/${env.OWNER}/${env.REPO}/contents/${path}` + (read ? `?ref=${env.BRANCH}` : '');

/** 파일 하나 커밋 - 작성자는 노리플라이 주소로 고정 (잔디에 잡히게) */
export function putFile(gh, env, path, { message, content, sha }) {
  const who = { name: env.COMMIT_NAME, email: env.COMMIT_EMAIL };
  const body = { message, content, branch: env.BRANCH, author: who, committer: who };
  if (sha) body.sha = sha;
  return gh(contents(env, path), { method: 'PUT', body: JSON.stringify(body) });
}
