// 이모지 데이터 - emojibase 한글·영문 이름으로 검색, 최근에 쓴 것은 브라우저에 기억

export type Emoji = { u: string; g: number; l: string; s: string };

export const GROUPS = [
  { g: -1, icon: '🕘', label: '최근' },
  { g: 0, icon: '😀', label: '표정' },
  { g: 1, icon: '👋', label: '사람' },
  { g: 3, icon: '🐻', label: '동물·자연' },
  { g: 4, icon: '🍔', label: '음식' },
  { g: 5, icon: '✈️', label: '여행·장소' },
  { g: 6, icon: '⚽', label: '활동' },
  { g: 7, icon: '💡', label: '사물' },
  { g: 8, icon: '❤️', label: '기호' },
  { g: 9, icon: '🚩', label: '깃발' },
];
export const RECENT = -1;

let cache: Promise<Emoji[]> | null = null;

/** 1MB 남짓이라 처음 쓸 때 받음 */
export function loadEmoji() {
  cache ??= Promise.all([import('emojibase-data/ko/compact.json'), import('emojibase-data/en/compact.json')]).then(([ko, en]) => {
    const english = new Map(en.default.map((e) => [e.hexcode, e]));
    return ko.default
      .filter((e) => e.group !== undefined && e.group !== 2) // 2 는 피부색 같은 조각
      .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
      .map((e) => {
        const other = english.get(e.hexcode);
        const words = [e.label, ...(e.tags ?? []), other?.label ?? '', ...(other?.tags ?? [])];
        return { u: e.unicode, g: e.group!, l: e.label, s: words.join(' ').toLowerCase() };
      });
  });
  return cache;
}

export function searchEmoji(data: Emoji[], query: string) {
  const q = query.toLowerCase().trim();
  return q ? data.filter((e) => e.s.includes(q)) : data;
}

const RECENT_KEY = 'wr_emoji_recent';

export function recentEmoji(): string[] {
  try {
    return JSON.parse(localStorage.getItem(RECENT_KEY) ?? '[]');
  } catch {
    return [];
  }
}

export function rememberEmoji(emoji: string) {
  const list = [emoji, ...recentEmoji().filter((e) => e !== emoji)].slice(0, 24);
  try {
    localStorage.setItem(RECENT_KEY, JSON.stringify(list));
  } catch {
    // 시크릿 창 등에서 저장이 막혀도 이모지는 그대로 넣음
  }
}
