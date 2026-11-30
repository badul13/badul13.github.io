// Worker 테스트 - 깃허브를 가짜로 바꿔 끼우고 요청을 보내 응답과 깃허브 호출을 확인
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import worker from '../src/index.js';

const env = {
  OWNER: 'badul13',
  REPO: 'badul13.github.io',
  BRANCH: 'main',
  SITE: 'https://badul13.github.io',
  ALLOWED_ORIGINS: 'https://badul13.github.io',
  COMMIT_NAME: 'Taehyeon Jeong',
  COMMIT_EMAIL: 'x@users.noreply.github.com',
  GITHUB_CLIENT_ID: 'cid',
  GITHUB_CLIENT_SECRET: 'secret',
  SESSION_KEY: Buffer.alloc(32, 7).toString('base64url'),
};
const ORIGIN = 'https://badul13.github.io';
const REPO = 'https://api.github.com/repos/badul13/badul13.github.io/contents/';

/* 가짜 깃허브 */

let calls;
const b64 = (s) => Buffer.from(s, 'utf8').toString('base64');
const reply = (status, data) => new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json' } });
const TOKENS = { good: ['A1', 'R1'], stale: ['STALE', 'R1'], other: ['O1', 'R9'] };

async function github(input, init = {}) {
  const url = String(input);
  const method = init.method ?? 'GET';
  const auth = new Headers(init.headers).get('authorization');
  let body = init.body ? JSON.parse(init.body) : undefined;
  if (body?.content) body = { ...body, content: Buffer.from(body.content, 'base64').toString('utf8') };
  calls.push({ method, url, auth, body });

  if (url === 'https://github.com/login/oauth/access_token') {
    if (body.grant_type === 'refresh_token') return reply(200, body.refresh_token === 'R1' ? { access_token: 'A2', refresh_token: 'R2' } : { error: 'bad' });
    const t = TOKENS[body.code];
    return reply(200, t ? { access_token: t[0], refresh_token: t[1] } : { error: 'bad_verification_code' });
  }
  if (url === 'https://api.github.com/user') return reply(200, { login: auth === 'Bearer O1' ? 'someone' : 'badul13', avatar_url: 'https://a/av.png' });
  if (auth === 'Bearer STALE') return reply(401, { message: 'Bad credentials' });

  const path = url.replace(REPO, '');
  if (method === 'GET') {
    if (path === 'src/content/posts?ref=main')
      return reply(200, [
        { type: 'file', name: '2026-10-01-old.md', path: 'src/content/posts/2026-10-01-old.md', sha: 's1' },
        { type: 'file', name: '2026-11-15-hello.md', path: 'src/content/posts/2026-11-15-hello.md', sha: 's2' },
        { type: 'dir', name: 'img', path: 'src/content/posts/img', sha: 's3' },
        { type: 'file', name: 'notes.txt', path: 'src/content/posts/notes.txt', sha: 's4' },
      ]);
    if (path === 'src/content/work?ref=main') return reply(500, { message: 'boom' });
    if (path === 'src/content/diary/2026-11-27.md?ref=main')
      return reply(200, { path: 'src/content/diary/2026-11-27.md', sha: 'd1', content: b64('---\ntitle: "한글"\n---\n\n본문 🙂\n').replace(/(.{20})/g, '$1\n') });
    if (/^public\/art\/\d{4}-\d{2}-\d{2}-my-pic\.png\?ref=main$/.test(path)) return reply(200, { sha: 'exists' });
    return reply(404, { message: 'Not Found' });
  }
  if (path.includes('conflict')) return reply(409, { message: 'sha mismatch' });
  if (path.includes('broken')) return reply(422, { message: 'invalid' });
  if (path.includes('forbidden')) return reply(403, { message: 'Resource not accessible' });
  return reply(201, { content: { sha: 'new-sha' }, commit: { html_url: 'https://github.com/commit/1' } });
}

beforeEach(() => {
  calls = [];
  vi.stubGlobal('fetch', github);
});
afterEach(() => vi.unstubAllGlobals());

/* 요청 보내기 */

async function call(method, path, { token, origin = ORIGIN, body, raw, cookie } = {}) {
  const headers = new Headers();
  if (origin) headers.set('Origin', origin);
  if (token) headers.set('Authorization', 'Bearer ' + token);
  if (cookie) headers.set('Cookie', cookie);
  if (body !== undefined) headers.set('content-type', 'application/json');
  calls = [];
  const res = await worker.fetch(new Request('https://w.example.dev' + path, { method, headers, body: raw ?? (body === undefined ? undefined : JSON.stringify(body)) }), env);
  const text = await res.text();
  let json;
  try {
    json = JSON.parse(text);
  } catch {
    json = undefined;
  }
  return { res, status: res.status, text, json, github: calls };
}

/** 로그인 → 콜백까지 마치고 돌아간 주소와 세션 */
async function signIn(code, back = 'https://badul13.github.io/write/?new=posts') {
  const login = await call('GET', '/auth/login?return=' + encodeURIComponent(back), { origin: null });
  const state = new URL(login.res.headers.get('location')).searchParams.get('state');
  const cookie = login.res.headers.getSetCookie()[0].split(';')[0];
  const cb = await call('GET', `/auth/callback?code=${code}&state=${state}`, { origin: null, cookie });
  const location = cb.res.headers.get('location') ?? '';
  return { login, cb, cookie, back: location.split('#s=')[0], token: decodeURIComponent(location.split('#s=')[1] ?? '') };
}

const post = { collection: 'posts', slug: '2026-11-30-hello', title: '  Hello "q" \\ ', date: '2026-11-30', summary: ' 요약 ', tags: [' a ', '', 'b c'], body: '본문\n\n## 제목\n\n\n', message: '', sha: null };
const putOf = (r) => r.github.find((c) => c.method === 'PUT');

describe('로그인', () => {
  it('깃허브로 보내고 state 쿠키를 심음', async () => {
    const { login } = await signIn('good');
    expect(login.status).toBe(302);
    const to = new URL(login.res.headers.get('location'));
    expect(to.origin + to.pathname).toBe('https://github.com/login/oauth/authorize');
    expect(to.searchParams.get('client_id')).toBe('cid');
    expect(to.searchParams.get('redirect_uri')).toBe('https://w.example.dev/auth/callback');
    expect(login.res.headers.getSetCookie()[0]).toMatch(/^gw_state=.+; Path=\/; HttpOnly; Secure; SameSite=Lax; Max-Age=600$/);
  });

  it('주인이면 세션을 #s= 로 실어 돌려보내고 state 쿠키를 지움', async () => {
    const { cb, back, token } = await signIn('good');
    expect(cb.status).toBe(302);
    expect(back).toBe('https://badul13.github.io/write/?new=posts');
    expect(token.length).toBeGreaterThan(40);
    expect(cb.res.headers.getSetCookie()).toEqual(['gw_state=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0']);
  });

  it('돌아갈 곳은 이 사이트 안으로만', async () => {
    expect((await signIn('good', 'https://evil.example/x')).back).toBe('https://badul13.github.io/write/');
    expect((await signIn('good', '/posts/')).back).toBe('https://badul13.github.io/posts/');
  });

  it('주인이 아니면 세션을 안 만듦', async () => {
    const { cb, token } = await signIn('other');
    expect(cb.status).toBe(403);
    expect(token).toBe('');
  });

  it('코드 교환 실패, state 불일치, state 쿠키 없음', async () => {
    expect((await signIn('bad')).cb.status).toBe(502);
    const { cookie } = await signIn('good');
    expect((await call('GET', '/auth/callback?code=good&state=nope', { origin: null, cookie })).status).toBe(400);
    expect((await call('GET', '/auth/callback?code=good&state=x', { origin: null })).status).toBe(400);
  });

  it('App 설치 직후에는 작성 화면으로만', async () => {
    const r = await call('GET', '/auth/callback?setup_action=install', { origin: null });
    expect(r.status).toBe(302);
    expect(r.res.headers.get('location')).toBe('https://badul13.github.io/write/');
  });

  it('로그아웃은 쿠키 없이 응답만', async () => {
    const r = await call('POST', '/auth/logout');
    expect(r.json).toEqual({ ok: true });
    expect(r.res.headers.getSetCookie()).toEqual([]);
  });
});

describe('CORS', () => {
  it('허용한 오리진만 열어 줌', async () => {
    const ok = await call('OPTIONS', '/api/save');
    expect(ok.status).toBe(204);
    expect(ok.res.headers.get('access-control-allow-origin')).toBe(ORIGIN);
    expect(ok.res.headers.get('access-control-expose-headers')).toBe('X-Session');
    const bad = await call('OPTIONS', '/api/save', { origin: 'https://evil.example' });
    expect(bad.res.headers.get('access-control-allow-origin')).toBeNull();
  });
  it('없는 주소는 404', async () => {
    expect((await call('GET', '/nope')).status).toBe(404);
  });
});

describe('세션', () => {
  it('세션이 있으면 로그인 이름', async () => {
    const { token } = await signIn('good');
    expect((await call('GET', '/api/session', { token })).json).toEqual({ login: 'badul13', avatar: 'https://a/av.png' });
  });
  it('없거나 위조됐거나 30일 지나면 401', async () => {
    const { token } = await signIn('good');
    expect((await call('GET', '/api/session')).status).toBe(401);
    expect((await call('GET', '/api/session', { token: 'abc' })).status).toBe(401);
    vi.spyOn(Date, 'now').mockReturnValue(Date.now() + 31 * 24 * 3600 * 1000);
    expect((await call('GET', '/api/session', { token })).status).toBe(401);
    vi.restoreAllMocks();
  });
  it('깃허브 토큰이 만료되면 한 번 갱신하고 새 세션을 X-Session 으로 내림', async () => {
    const { token } = await signIn('stale');
    const r = await call('GET', '/api/list?collection=posts', { token });
    expect(r.status).toBe(200);
    expect(r.github.map((c) => [c.method, c.auth])).toEqual([
      ['GET', 'Bearer STALE'],
      ['POST', null],
      ['GET', 'Bearer A2'],
    ]);
    const renewed = r.res.headers.get('x-session');
    expect(renewed).toBeTruthy();
    const again = await call('GET', '/api/list?collection=posts', { token: renewed });
    expect(again.github[0].auth).toBe('Bearer A2');
    expect(again.res.headers.get('x-session')).toBeNull();
  });
});

describe('읽기', () => {
  it('목록 - .md 파일만, 이름 역순', async () => {
    const { token } = await signIn('good');
    const r = await call('GET', '/api/list?collection=posts', { token });
    expect(r.json.entries.map((e) => e.slug)).toEqual(['2026-11-15-hello', '2026-10-01-old']);
    expect(r.github[0].url).toBe(REPO + 'src/content/posts?ref=main');
  });
  it('목록 - 폴더가 없으면 빈 목록, 깃허브 오류는 그대로', async () => {
    const { token } = await signIn('good');
    expect((await call('GET', '/api/list?collection=study', { token })).json).toEqual({ entries: [] });
    expect((await call('GET', '/api/list?collection=work', { token })).status).toBe(500);
  });
  it('목록 - 컬렉션 검사는 세션보다 먼저', async () => {
    const r = await call('GET', '/api/list?collection=../x');
    expect(r.status).toBe(400);
    expect(r.github).toEqual([]);
    expect((await call('GET', '/api/list?collection=posts')).status).toBe(401);
  });
  it('파일 - 줄바꿈 섞인 base64 를 UTF-8 로', async () => {
    const { token } = await signIn('good');
    const r = await call('GET', '/api/file?path=' + encodeURIComponent('src/content/diary/2026-11-27.md'), { token });
    expect(r.json).toEqual({ path: 'src/content/diary/2026-11-27.md', sha: 'd1', text: '---\ntitle: "한글"\n---\n\n본문 🙂\n' });
  });
  it('파일 - 글 폴더 밖이나 .. 은 막음', async () => {
    const { token } = await signIn('good');
    for (const p of ['src/content/diary/../../x.md', 'app/root.tsx', '']) {
      expect((await call('GET', '/api/file?path=' + encodeURIComponent(p), { token })).status).toBe(400);
    }
    expect((await call('GET', '/api/file?path=' + encodeURIComponent('src/content/diary/none.md'), { token })).status).toBe(404);
  });
});

describe('저장', () => {
  it('새 글 - 프런트매터를 만들어 노리플라이 작성자로 커밋', async () => {
    const { token } = await signIn('good');
    const r = await call('POST', '/api/save', { token, body: post });
    expect(r.json).toEqual({ path: 'src/content/posts/2026-11-30-hello.md', sha: 'new-sha', commit: 'https://github.com/commit/1', message: 'Add posts: 2026-11-30-hello' });
    const put = putOf(r);
    expect(put.url).toBe(REPO + 'src/content/posts/2026-11-30-hello.md');
    expect(put.body).toEqual({
      message: 'Add posts: 2026-11-30-hello',
      content: '---\ntitle: "Hello \\"q\\" \\\\"\ndate: 2026-11-30\nsummary: "요약"\ntags: ["a", "b c"]\n---\n\n본문\n\n## 제목\n',
      branch: 'main',
      author: { name: 'Taehyeon Jeong', email: 'x@users.noreply.github.com' },
      committer: { name: 'Taehyeon Jeong', email: 'x@users.noreply.github.com' },
    });
  });
  it('덮어쓰기 - sha 와 직접 쓴 메시지', async () => {
    const { token } = await signIn('good');
    const put = putOf(await call('POST', '/api/save', { token, body: { ...post, sha: 'old', message: ' 내 메시지 ' } }));
    expect(put.body.sha).toBe('old');
    expect(put.body.message).toBe('내 메시지');
  });
  it('posts 가 아니면 요약·태그를 안 씀', async () => {
    const { token } = await signIn('good');
    const put = putOf(await call('POST', '/api/save', { token, body: { ...post, collection: 'diary', slug: '2026-11-30', body: undefined } }));
    expect(put.body.content).toBe('---\ntitle: "Hello \\"q\\" \\\\"\ndate: 2026-11-30\n---\n\n\n');
  });
  it('긴 글도 base64 로 바꿈', async () => {
    const { token } = await signIn('good');
    const long = '가나다🙂'.repeat(60000);
    const put = putOf(await call('POST', '/api/save', { token, body: { ...post, body: long } }));
    expect(put.body.content.endsWith(long + '\n')).toBe(true);
  });
  it('충돌·실패 메시지', async () => {
    const { token } = await signIn('good');
    expect((await call('POST', '/api/save', { token, body: { ...post, slug: 'conflict' } })).json.error).toBe('파일이 그 사이 변경됨 · 다시 불러온 뒤 저장');
    expect((await call('POST', '/api/save', { token, body: { ...post, slug: 'broken' } })).status).toBe(422);
    const denied = await call('POST', '/api/save', { token, body: { ...post, slug: 'forbidden' } });
    expect([denied.status, denied.json.error]).toEqual([403, 'Resource not accessible']);
  });
  it('입력 검사는 세션보다 먼저, 깃허브는 안 부름', async () => {
    const { token } = await signIn('good');
    const cases = [
      [{ method: 'GET' }, 405],
      [{ origin: null }, 403],
      [{ origin: 'https://evil.example' }, 403],
      [{ body: { ...post, collection: 'x' } }, 400],
      [{ body: { ...post, slug: 'a/b' } }, 400],
      [{ body: { ...post, title: '  ' } }, 400],
      [{ body: { ...post, date: '2026-1-1' } }, 400],
      [{ token: null }, 401],
      [{ raw: '{nope' }, 500],
    ];
    for (const [o, status] of cases) {
      const method = o.method ?? 'POST';
      const body = method === 'GET' || o.raw ? undefined : (o.body ?? post);
      const r = await call(method, '/api/save', { token: o.token === null ? undefined : token, body, ...('origin' in o ? { origin: o.origin } : {}), raw: o.raw });
      expect(r.status, JSON.stringify(o)).toBe(status);
      expect(r.github).toEqual([]);
    }
  });
});

describe('이미지', () => {
  const png = Buffer.from('fake png').toString('base64');
  it('public/art 에 커밋 - 이름이 겹치면 -2', async () => {
    const { token } = await signIn('good');
    const r = await call('POST', '/api/upload', { token, body: { name: 'My Pic!.PNG', type: 'image/png', data: png } });
    const today = new Date().toISOString().slice(0, 10);
    expect(r.json.url).toBe(`/art/${today}-my-pic-2.png`);
    expect(r.github.map((c) => c.method)).toEqual(['GET', 'GET', 'PUT']);
    expect(putOf(r).body.message).toBe(`Add image: ${today}-my-pic-2.png`);
  });
  it('이름이 없으면 image', async () => {
    const { token } = await signIn('good');
    expect((await call('POST', '/api/upload', { token, body: { type: 'image/webp', data: png } })).json.url).toMatch(/-image\.webp$/);
  });
  it('형식·크기·세션 검사', async () => {
    const { token } = await signIn('good');
    expect((await call('POST', '/api/upload', { token, body: { name: 'a.bmp', type: 'image/bmp', data: png } })).status).toBe(400);
    expect((await call('POST', '/api/upload', { token, body: { name: 'a.png', type: 'image/png', data: 'A'.repeat(11 * 1024 * 1024) } })).status).toBe(400);
    expect((await call('GET', '/api/upload', { token })).status).toBe(405);
    expect((await call('POST', '/api/upload', { body: { name: 'a.png', type: 'image/png', data: png } })).status).toBe(401);
  });
});
