// 글·이미지 읽기와 커밋 - 사이트가 읽는 위치(src/content, public/art)에만 씀

import { contents, putFile } from './github.js';
import { allowedOrigin, json } from './http.js';
import { fromBase64, toBase64 } from './seal.js';

const COLLECTIONS = ['posts', 'study', 'work', 'diary'];
const SLUG = /^[\w가-힣.-]+$/;
const IMAGE_TYPES = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/gif': 'gif', 'image/webp': 'webp' };
const IMAGE_LIMIT = 8 * 1024 * 1024;

const isContentPath = (path) => /^src\/content\/(posts|study|work|diary)\/[\w가-힣.-]+\.mdx?$/.test(path) && !path.includes('..');

export const session = ({ session: s, cors }) => json({ login: s.login, avatar: s.avatar }, 200, cors);

export async function list({ gh, env, url, cors }) {
  const response = await gh(contents(env, `src/content/${url.searchParams.get('collection')}`, true));
  if (response.status === 404) return json({ entries: [] }, 200, cors);
  if (!response.ok) return json({ error: 'list failed' }, response.status, cors);

  const entries = (await response.json())
    .filter((f) => f.type === 'file' && /\.mdx?$/.test(f.name))
    .map((f) => ({ name: f.name, path: f.path, slug: f.name.replace(/\.mdx?$/, ''), sha: f.sha }))
    .sort((a, b) => b.slug.localeCompare(a.slug));
  return json({ entries }, 200, cors);
}

export async function read({ gh, env, url, cors }) {
  const response = await gh(contents(env, url.searchParams.get('path'), true));
  if (!response.ok) return json({ error: 'read failed' }, response.status, cors);
  const file = await response.json();
  return json({ path: file.path, sha: file.sha, text: fromBase64(file.content) }, 200, cors);
}

/** 세션 확인 전에 거르는 입력 검사 - 통과하면 null */
export function checkRequest(request, env, url, cors) {
  const needsPost = url.pathname === '/api/save' || url.pathname === '/api/upload';
  if (needsPost && request.method !== 'POST') return json({ error: 'method' }, 405, cors);
  // CORS 와 별개로 쓰기 요청은 Origin 을 한 번 더 확인
  if (needsPost && !allowedOrigin(request.headers.get('Origin'), env)) return json({ error: 'origin' }, 403, cors);
  if (url.pathname === '/api/list' && !COLLECTIONS.includes(url.searchParams.get('collection'))) {
    return json({ error: 'bad collection' }, 400, cors);
  }
  if (url.pathname === '/api/file' && !isContentPath(url.searchParams.get('path') ?? '')) {
    return json({ error: 'bad path' }, 400, cors);
  }
  return null;
}

export function checkPost(input, cors) {
  const slug = String(input.slug ?? '').trim();
  if (!COLLECTIONS.includes(input.collection)) return json({ error: '컬렉션 값 오류' }, 400, cors);
  if (!SLUG.test(slug)) return json({ error: '파일 이름에 쓸 수 없는 글자 포함' }, 400, cors);
  if (!String(input.title ?? '').trim()) return json({ error: '제목 비어 있음' }, 400, cors);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.date ?? '')) return json({ error: '날짜 형식 오류' }, 400, cors);
  return null;
}

export async function save({ gh, env, input, cors }) {
  const slug = String(input.slug).trim();
  const path = `src/content/${input.collection}/${slug}.md`;
  const message = String(input.message ?? '').trim() || `${input.sha ? 'Update' : 'Add'} ${input.collection}: ${slug}`;

  const response = await putFile(gh, env, path, { message, content: toBase64(markdown(input)), sha: input.sha });
  const result = await response.json();
  if (!response.ok) {
    const conflict = response.status === 409 || response.status === 422;
    return json({ error: conflict ? '파일이 그 사이 변경됨 · 다시 불러온 뒤 저장' : result.message }, response.status, cors);
  }
  return json({ path, sha: result.content.sha, commit: result.commit.html_url, message }, 200, cors);
}

export function checkImage(input, cors) {
  if (!IMAGE_TYPES[input.type]) return json({ error: '올릴 수 없는 형식 · png, jpg, gif, webp 만 가능' }, 400, cors);
  // base64 는 원본의 4/3
  if (String(input.data ?? '').length * 0.75 > IMAGE_LIMIT) return json({ error: '이미지가 너무 큼 · 8MB 까지' }, 400, cors);
  return null;
}

/** public/art 에 커밋 - 같은 이름이 있으면 -2, -3 … */
export async function upload({ gh, env, input, cors }) {
  const extension = IMAGE_TYPES[input.type];
  const stem =
    String(input.name ?? 'image')
      .replace(/\.[^.]+$/, '')
      .toLowerCase()
      .replace(/[^a-z0-9가-힣-]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 40) || 'image';
  const today = new Date().toISOString().slice(0, 10);

  let name = `${today}-${stem}.${extension}`;
  for (let n = 2; ; n++) {
    const check = await gh(contents(env, `public/art/${name}`, true));
    if (check.status === 404) break;
    if (!check.ok) return json({ error: '레포를 확인하지 못했습니다.' }, check.status, cors);
    name = `${today}-${stem}-${n}.${extension}`;
  }

  const response = await putFile(gh, env, `public/art/${name}`, { message: `Add image: ${name}`, content: String(input.data ?? '') });
  const result = await response.json();
  if (!response.ok) return json({ error: result.message }, response.status, cors);
  return json({ url: `/art/${name}`, commit: result.commit.html_url }, 200, cors);
}

/** 사이트가 읽는 프런트매터 필드만 씀 (app/lib/content.server.ts) */
function markdown(input) {
  const lines = ['---', `title: ${yaml(input.title.trim())}`, `date: ${input.date}`];
  if (input.collection === 'posts') {
    const summary = String(input.summary ?? '').trim();
    if (summary) lines.push(`summary: ${yaml(summary)}`);
    const tags = (input.tags ?? []).map((t) => String(t).trim()).filter(Boolean);
    if (tags.length) lines.push(`tags: [${tags.map(yaml).join(', ')}]`);
  }
  lines.push('---', '');
  return lines.join('\n') + '\n' + String(input.body ?? '').replace(/\s*$/, '') + '\n';
}

const yaml = (value) => '"' + String(value).replace(/\\/g, '\\\\').replace(/"/g, '\\"') + '"';
