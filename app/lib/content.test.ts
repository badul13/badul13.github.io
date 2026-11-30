import { describe, expect, it } from 'vitest';
import { allDays, months } from './calendar';
import { diaryDays, excerpt, getCollection, readMin } from './content.server';

describe('목록 발췌', () => {
  it('제목·구분선·코드 블록을 건너뛴 첫 문단, 마크다운 기호는 뺌', () => {
    const body = '## 제목\n\n---\n\n```js\ncode\n```\n\n**굵게** [링크](http://x) `코드` &gt; 끝\n\n둘째 문단';
    expect(excerpt(body)).toBe('굵게 링크 코드 > 끝');
  });
  it('목록 기호와 체크박스도 뺌', () => {
    expect(excerpt('- [x] 할 일\n- 둘')).toBe('할 일 둘');
  });
  it('읽는 시간은 500자당 1분, 최소 1분', () => {
    expect(readMin('a'.repeat(10))).toBe(1);
    expect(readMin('a'.repeat(1600))).toBe(3);
  });
});

describe('저장소의 글', () => {
  for (const name of ['posts', 'study', 'work', 'diary'] as const) {
    it(`${name} - 전부 제목과 날짜가 있고 최신순`, () => {
      const entries = getCollection(name);
      for (const e of entries) {
        expect(e.title, e.id).not.toBe('');
        expect(e.date, e.id).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      }
      const dates = entries.map((e) => e.date);
      expect(dates).toEqual([...dates].sort().reverse());
    });
  }
  it('일기 날짜 → id', () => {
    const days = diaryDays();
    for (const [date, id] of Object.entries(days)) expect(id.startsWith(date)).toBe(true);
  });
});

describe('일기 달력', () => {
  it('달마다 42칸, 9~12월', () => {
    const m = months(2026);
    expect(m.map((x) => x.label)).toEqual(['2026. 09', '2026. 10', '2026. 11', '2026. 12']);
    for (const x of m) expect(x.cells).toHaveLength(42);
    // 2026-09-01 은 화요일 → 앞에 빈칸 둘
    expect(m[0].cells.slice(0, 3)).toEqual([null, null, '2026-09-01']);
  });
  it('구울 날짜는 30 + 31 + 30 + 31 일', () => {
    expect(allDays(2026)).toHaveLength(122);
  });
});
