// 글 파일 이름·프런트매터 - 화면과 상관없는 계산만
import { isCollection, type CollectionId } from './config';

const pad = (n: number) => String(n).padStart(2, '0');
export const dayKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export function parseDay(value: string) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
  return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : null;
}

/** 날짜 + 영문 제목. 한글 제목은 남는 글자가 없어 날짜만, 일기는 언제나 날짜만 */
export function baseName(collection: CollectionId, date: Date, title: string) {
  const day = dayKey(date);
  if (collection === 'diary') return day;
  const ascii = title
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .slice(0, 60)
    .replace(/^-+|-+$/g, '');
  return ascii.length >= 3 ? `${day}-${ascii}` : day;
}

/** 이미 있는 이름이면 -2, -3 … */
export function freeName(base: string, taken: Set<string>) {
  if (!taken.has(base)) return base;
  for (let n = 2; ; n++) if (!taken.has(`${base}-${n}`)) return `${base}-${n}`;
}

/** Worker 가 쓴 모양의 프런트매터만 읽음 */
export function parsePost(text: string) {
  const match = text.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?/);
  const data: Record<string, string> = {};
  if (!match) return { data, body: text };
  for (const line of match[1].split(/\r?\n/)) {
    const pair = line.match(/^(\w+):\s*(.*)$/);
    if (pair) data[pair[1]] = pair[2].trim();
  }
  return { data, body: text.slice(match[0].length) };
}

export const unquote = (value = '') => value.replace(/^"(.*)"$/, '$1').replace(/\\"/g, '"').replace(/\\\\/g, '\\');

export const parseTags = (value = '') =>
  value
    .replace(/^\[|\]$/g, '')
    .split(',')
    .map((t) => unquote(t.trim()))
    .filter(Boolean)
    .join(', ');

export type Target = { kind: 'edit'; collection: CollectionId; slug: string } | { kind: 'new'; collection: CollectionId; date: Date | null };

/** ?edit=posts/2026-09-22-something, ?new=diary&date=2026-09-22 */
export function readTarget(search: string): Target | null {
  const params = new URLSearchParams(search);
  const edit = params.get('edit');
  if (edit) {
    const [collection, ...rest] = edit.split('/');
    const slug = rest.join('/');
    if (isCollection(collection) && /^[\w가-힣.-]+$/.test(slug)) return { kind: 'edit', collection, slug };
  }
  const collection = params.get('new');
  const date = params.get('date') ?? '';
  if (isCollection(collection)) return { kind: 'new', collection, date: /^\d{4}-\d{2}-\d{2}$/.test(date) ? parseDay(date) : null };
  return null;
}
