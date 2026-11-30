// 가짜 Worker - /write 가 보내는 요청을 기록하고 정해진 응답을 돌려줌
// GET /__log 로 기록을 꺼내고 비움. 세션 값 GOOD·RENEW 만 로그인으로 침 (RENEW 는 새 세션 RENEWED 를 내려 줌)
import http from 'node:http';

const PORT = Number(process.env.MOCK_PORT ?? 8787);

const FILES = {
  'src/content/diary/2026-11-27.md': '---\ntitle: "시연기획"\ndate: 2026-11-27\n---\n\n## 회사\n\n시연 준비\n',
  'src/content/posts/2026-10-01-old.md': '---\ntitle: "Old \\"quoted\\" post"\ndate: 2026-10-01\nsummary: "옛 요약"\ntags: ["a", "b c"]\n---\n\n본문 **굵게**\n',
};
const LISTS = {
  posts: ['2026-11-15-hello-world', '2026-10-01-old'],
  diary: ['2026-11-27', '2026-11-26'],
  study: [],
  work: ['2026-10-27-gpu-npu'],
};

let log = [];

function send(req, res, status, body, extra = {}) {
  res.writeHead(status, {
    'access-control-allow-origin': req.headers.origin ?? '*',
    'access-control-allow-headers': 'content-type, authorization',
    'access-control-allow-methods': 'GET,POST,OPTIONS',
    'access-control-expose-headers': 'X-Session',
    'content-type': 'application/json',
    ...extra,
  });
  res.end(body === null ? '' : JSON.stringify(body));
}

http
  .createServer(async (req, res) => {
    const url = new URL(req.url, 'http://x');
    if (req.method === 'OPTIONS') return send(req, res, 204, null);
    if (url.pathname === '/__log') {
      const out = log;
      log = [];
      return send(req, res, 200, out);
    }

    let raw = '';
    for await (const chunk of req) raw += chunk;
    let body = raw ? JSON.parse(raw) : undefined;
    if (body?.data) body = { ...body, data: `len:${body.data.length}` };
    const token = (req.headers.authorization ?? '').replace(/^Bearer /, '');
    log.push({ method: req.method, path: url.pathname + url.search, token, body });
    const authed = ['GOOD', 'RENEW', 'RENEWED'].includes(token);
    const renew = token === 'RENEW' ? { 'x-session': 'RENEWED' } : {};

    switch (url.pathname) {
      case '/api/session':
        return authed ? send(req, res, 200, { login: 'badul13', avatar: '' }) : send(req, res, 401, { error: 'unauthorized' });
      case '/api/list':
        if (!authed) return send(req, res, 401, { error: 'unauthorized' });
        return send(req, res, 200, { entries: (LISTS[url.searchParams.get('collection')] ?? []).map((slug) => ({ slug })) }, renew);
      case '/api/file': {
        const text = FILES[url.searchParams.get('path')];
        return text ? send(req, res, 200, { path: url.searchParams.get('path'), sha: 'sha-old', text }) : send(req, res, 404, { error: 'read failed' });
      }
      case '/api/save':
        return send(req, res, 200, { path: 'x', sha: 'sha-new', commit: 'https://github.com/badul13/x/commit/abc', message: body.message }, renew);
      case '/api/upload':
        return send(req, res, 200, { url: '/art/2026-11-30-pic.png', commit: 'https://github.com/c' });
      case '/auth/logout':
        return send(req, res, 200, { ok: true });
      default:
        return send(req, res, 404, { error: 'not found' });
    }
  })
  .listen(PORT, () => console.log(`mock worker :${PORT}`));
