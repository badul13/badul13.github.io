// 응답·CORS·쿠키

export function json(data, status, cors) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...cors, 'content-type': 'application/json; charset=utf-8' },
  });
}

/** 로그인 도중 브라우저에 직접 보이는 안내 */
export function notice(text, status) {
  return new Response(`<!doctype html><meta charset="utf-8"><body style="font:15px system-ui;padding:40px">${text}`, {
    status,
    headers: { 'content-type': 'text/html; charset=utf-8' },
  });
}

export function allowedOrigin(origin, env) {
  if (!origin) return false;
  return String(env.ALLOWED_ORIGINS ?? '')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean)
    .includes(origin);
}

export function corsFor(request, env) {
  const origin = request.headers.get('Origin');
  const headers = {
    vary: 'Origin',
    'access-control-allow-methods': 'GET,POST,OPTIONS',
    'access-control-allow-headers': 'content-type, authorization',
    'access-control-expose-headers': 'X-Session',
    'access-control-max-age': '86400',
  };
  if (allowedOrigin(origin, env)) headers['access-control-allow-origin'] = origin;
  return headers;
}

export function cookie(name, value, maxAge) {
  return `${name}=${value}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${maxAge}`;
}

export function readCookie(request, name) {
  const header = request.headers.get('Cookie') ?? '';
  for (const part of header.split(';')) {
    const [key, ...rest] = part.trim().split('=');
    if (key === name) return rest.join('=');
  }
  return null;
}
