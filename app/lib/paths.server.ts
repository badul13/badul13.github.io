// 빌드 때 HTML 로 구울 주소
import { getCollection } from './content.server';
import { allDays } from './calendar';
import { work } from '../data/portfolio';

export function prerenderPaths() {
  const year = new Date().getFullYear();
  return [
    '/',
    ...work.map((w) => `/projects/${w.id}`),
    '/blog',
    '/posts',
    ...getCollection('posts').map((p) => `/posts/${p.id}`),
    '/study',
    '/work',
    '/diary',
    ...allDays(year).map((d) => `/diary/${d}`),
    '/write',
  ];
}
