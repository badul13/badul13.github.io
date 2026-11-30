import { describe, expect, it } from 'vitest';
import { baseName, dayKey, freeName, parseDay, parsePost, parseTags, readTarget, unquote } from './post';

const day = new Date(2026, 10, 30);

describe('파일 이름', () => {
  it('날짜 + 영문 제목', () => {
    expect(baseName('posts', day, 'Hello World!')).toBe('2026-11-30-hello-world');
  });
  it('한글 제목이나 너무 짧은 제목은 날짜만', () => {
    expect(baseName('posts', day, '한글 제목')).toBe('2026-11-30');
    expect(baseName('study', day, 'ab')).toBe('2026-11-30');
  });
  it('일기는 언제나 날짜만', () => {
    expect(baseName('diary', day, 'English title')).toBe('2026-11-30');
  });
  it('60자에서 자르고 끝의 - 는 뗌', () => {
    expect(baseName('work', day, 'a'.repeat(59) + ' b')).toBe('2026-11-30-' + 'a'.repeat(59));
  });
  it('겹치면 -2, -3', () => {
    expect(freeName('x', new Set())).toBe('x');
    expect(freeName('x', new Set(['x', 'x-2']))).toBe('x-3');
  });
});

describe('날짜', () => {
  it('YYYY-MM-DD 와 오가기', () => {
    expect(dayKey(new Date(2026, 0, 5))).toBe('2026-01-05');
    expect(dayKey(parseDay('2026-02-28')!)).toBe('2026-02-28');
    expect(parseDay('nope')).toBeNull();
  });
});

describe('프런트매터 읽기', () => {
  it('Worker 가 쓴 모양', () => {
    const { data, body } = parsePost('---\ntitle: "A \\"q\\""\ndate: 2026-10-01\ntags: ["a", "b c"]\n---\n\n본문\n');
    expect(unquote(data.title)).toBe('A "q"');
    expect(data.date).toBe('2026-10-01');
    expect(parseTags(data.tags)).toBe('a, b c');
    expect(body).toBe('\n본문\n');
  });
  it('CRLF 도 읽음', () => {
    expect(parsePost('---\r\ntitle: x\r\n---\r\nbody').data.title).toBe('x');
  });
  it('프런트매터가 없으면 전부 본문', () => {
    expect(parsePost('그냥 글')).toEqual({ data: {}, body: '그냥 글' });
  });
});

describe('주소로 들어온 작성 대상', () => {
  it('수정', () => {
    expect(readTarget('?edit=diary/2026-11-27')).toEqual({ kind: 'edit', collection: 'diary', slug: '2026-11-27' });
  });
  it('새 글과 날짜', () => {
    const t = readTarget('?new=diary&date=2026-11-27');
    expect(t?.kind).toBe('new');
    expect(t?.kind === 'new' && t.date && dayKey(t.date)).toBe('2026-11-27');
    expect(readTarget('?new=posts&date=2026-11-27x')).toEqual({ kind: 'new', collection: 'posts', date: null });
  });
  it('모르는 컬렉션이나 이상한 이름은 무시', () => {
    expect(readTarget('?edit=secret/x')).toBeNull();
    expect(readTarget('?edit=posts/../x')).toBeNull();
    expect(readTarget('?new=secret')).toBeNull();
    expect(readTarget('')).toBeNull();
  });
});
