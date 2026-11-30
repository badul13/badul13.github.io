// 이모지 판 - 도구 막대 😎 와 /이모지 명령이 엶
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { GROUPS, RECENT, loadEmoji, recentEmoji, rememberEmoji, searchEmoji, type Emoji } from './emoji';

export type EmojiAnchor = { left: number; bottom: number; opener: Element | null };

type Props = { at: EmojiAnchor; onPick: (emoji: string) => void; onClose: () => void };

export function EmojiPicker({ at, onPick, onClose }: Props) {
  const [data, setData] = useState<Emoji[]>([]);
  const [group, setGroup] = useState(() => (recentEmoji().length ? RECENT : 0));
  const [query, setQuery] = useState('');
  const panel = useRef<HTMLDivElement>(null);
  const search = useRef<HTMLInputElement>(null);
  const grid = useRef<HTMLDivElement>(null);

  useEffect(() => {
    loadEmoji().then(setData);
    search.current?.focus();
  }, []);

  // 아래에 자리가 없으면 위로
  useLayoutEffect(() => {
    const el = panel.current!;
    el.style.left = `${Math.min(at.left, innerWidth - el.offsetWidth - 12)}px`;
    const top = at.bottom + 6;
    el.style.top = `${top + el.offsetHeight > innerHeight ? Math.max(12, at.bottom - el.offsetHeight - 30) : top}px`;
  }, [at]);

  // 바깥 클릭이면 닫음. 판을 연 클릭(명령 목록에서 고른 것)과 판을 연 버튼은 제외
  useEffect(() => {
    const openedAt = performance.now();
    const onClick = (e: MouseEvent) => {
      const target = e.target as Node;
      if (e.timeStamp < openedAt) return;
      if (!panel.current?.contains(target) && !at.opener?.contains(target)) onClose();
    };
    document.addEventListener('click', onClick);
    return () => document.removeEventListener('click', onClick);
  }, [at, onClose]);

  const list = query ? searchEmoji(data, query).map((e) => e.u) : group === RECENT ? recentEmoji() : data.filter((e) => e.g === group).map((e) => e.u);

  useEffect(() => {
    if (grid.current) grid.current.scrollTop = 0;
  }, [query, group]);

  const pick = (emoji: string) => {
    rememberEmoji(emoji);
    onPick(emoji);
    onClose();
  };

  return createPortal(
    <div
      ref={panel}
      className="wr-emoji"
      // 검색칸 말고는 눌러도 편집기 선택이 풀리지 않게
      onMouseDown={(e) => {
        if (e.target !== search.current) e.preventDefault();
      }}
    >
      <input
        ref={search}
        className="wr-emoji-search"
        type="text"
        placeholder="검색 · 하트, smile"
        autoComplete="off"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Escape') onClose();
          if (e.key === 'Enter') {
            e.preventDefault();
            if (list[0]) pick(list[0]);
          }
        }}
      />
      <div className="wr-emoji-tabs">
        {GROUPS.map((t) => (
          <button
            key={t.g}
            type="button"
            data-g={t.g}
            title={t.label}
            className={!query && t.g === group ? 'on' : undefined}
            onClick={() => {
              setGroup(t.g);
              setQuery('');
            }}
          >
            {t.icon}
          </button>
        ))}
      </div>
      <div ref={grid} className="wr-emoji-grid">
        {list.length ? (
          list.map((u) => (
            <button key={u} type="button" data-u={u} onClick={() => pick(u)}>
              {u}
            </button>
          ))
        ) : (
          <p className="wr-pop-empty">결과 없음</p>
        )}
      </div>
    </div>,
    document.body,
  );
}
