// /write 뒤를 받는 Worker - 깃허브 로그인으로 본인인지 확인하고 저장소에 커밋
// 깃허브 토큰은 SESSION_KEY 로 암호화한 세션 안에만 있고, 브라우저는 세션을 Authorization 헤더로 보냄

import { callback, login, logout } from './auth.js';
import { checkImage, checkPost, checkRequest, list, read, save, session, upload } from './content.js';
import { withSession } from './github.js';
import { corsFor, json } from './http.js';

/** 세션이 필요한 API - body 는 세션 확인 전에 보는 본문 검사 */
const API = {
  '/api/session': { run: session },
  '/api/list': { run: list },
  '/api/file': { run: read },
  '/api/save': { body: checkPost, run: save },
  '/api/upload': { body: checkImage, run: upload },
};

async function route(request, env, url, cors) {
  if (url.pathname === '/auth/login') return login(env, url);
  if (url.pathname === '/auth/callback') return callback(request, env, url);
  if (url.pathname === '/auth/logout') return logout(cors);

  const api = API[url.pathname];
  if (!api) return json({ error: 'not found' }, 404, cors);

  const refused = checkRequest(request, env, url, cors);
  if (refused) return refused;
  const input = api.body ? await request.json() : undefined;
  const bad = api.body?.(input, cors);
  if (bad) return bad;

  return withSession(request, env, cors, (gh, s) => api.run({ gh, env, session: s, url, cors, input }));
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const cors = corsFor(request, env);
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
    try {
      return await route(request, env, url, cors);
    } catch (error) {
      return json({ error: String(error?.message ?? error) }, 500, cors);
    }
  },
};
