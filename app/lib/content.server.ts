// 글 읽기 - 빌드 때만 실행
// 위치 src/content/<컬렉션>/<이름>.md 는 Worker 가 커밋하는 경로와 같아야 함
import fs from 'node:fs';
import path from 'node:path';
import matter from 'gray-matter';
import { unified } from 'unified';
import remarkParse from 'remark-parse';
import remarkGfm from 'remark-gfm';
import remarkBreaks from 'remark-breaks';
import remarkSmartypants from 'remark-smartypants';
import remarkRehype from 'remark-rehype';
import rehypeRaw from 'rehype-raw';
import rehypeShiki from '@shikijs/rehype';
import rehypeStringify from 'rehype-stringify';

export type CollectionName = 'posts' | 'study' | 'work' | 'diary';

export type Entry = {
  id: string;
  title: string;
  /** YYYY-MM-DD */
  date: string;
  summary: string;
  tags: string[];
  body: string;
};

const ROOT = path.resolve('src/content');

/** YAML 날짜는 UTC 자정이라 ISO 앞 10자리가 그 날짜 */
function day(value: unknown) {
  const date = value instanceof Date ? value : new Date(String(value));
  return Number.isNaN(date.valueOf()) ? '' : date.toISOString().slice(0, 10);
}

/** 초안 제외, 최신순 */
export function getCollection(name: CollectionName): Entry[] {
  const dir = path.join(ROOT, name);
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir)
    .filter((file) => /\.mdx?$/.test(file))
    .map((file) => {
      const { data, content } = matter(fs.readFileSync(path.join(dir, file), 'utf8'));
      return {
        id: file.replace(/\.mdx?$/, ''),
        title: String(data.title ?? ''),
        date: day(data.date),
        summary: String(data.summary ?? ''),
        tags: Array.isArray(data.tags) ? data.tags.map(String) : [],
        body: content,
        draft: data.draft === true,
      };
    })
    .filter((entry) => !entry.draft && entry.date)
    .map(({ draft, ...entry }) => entry)
    .sort((a, b) => b.date.localeCompare(a.date));
}

// 줄바꿈 하나도 <br> 로 (remark-breaks) - /write 편집기와 같은 규칙
const processor = unified()
  .use(remarkParse)
  .use(remarkGfm)
  .use(remarkBreaks)
  .use(remarkSmartypants)
  .use(remarkRehype, { allowDangerousHtml: true })
  .use(rehypeRaw)
  .use(rehypeShiki, { theme: 'github-dark', defaultLanguage: 'plaintext', fallbackLanguage: 'plaintext', lazy: true })
  .use(rehypeStringify);

export async function renderMarkdown(markdown: string) {
  return String(await processor.process(markdown));
}

/** 목록에 보일 첫 문단 - 제목·구분선·코드 블록은 건너뛰고 마크다운 기호를 뺌 */
export function excerpt(body: string) {
  const plain = (text: string) =>
    text
      .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
      .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
      .replace(/^\s*(?:>|[-*+]|\d+\.)\s+(?:\[[ xX]\]\s+)?/gm, '')
      .replace(/[*_~`]+/g, '')
      .replace(/&nbsp;/g, ' ')
      .replace(/&gt;/g, '>')
      .replace(/&lt;/g, '<')
      .replace(/&amp;/g, '&')
      .replace(/\s+/g, ' ')
      .trim();
  return (
    body
      .split(/\n\s*\n/)
      .filter((block) => !/^\s*(#{1,6}\s|&nbsp;\s*$|(?:-{3,}|\*{3,})\s*$|```)/.test(block))
      .map(plain)
      .find(Boolean) ?? ''
  );
}

/** 500자당 1분 */
export const readMin = (body: string) => Math.max(1, Math.round(body.length / 500));

export type PostSummary = { id: string; title: string; date: string; tags: string[]; summary: string; min: number };

export const postSummaries = (): PostSummary[] =>
  getCollection('posts').map((p) => ({
    id: p.id,
    title: p.title,
    date: p.date,
    tags: p.tags,
    summary: p.summary,
    min: readMin(p.body),
  }));

/** 날짜 → 일기 id */
export const diaryDays = () => Object.fromEntries(getCollection('diary').map((e) => [e.date, e.id]));
