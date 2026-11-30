// 커서 옆에 뜨는 목록 - 슬래시 명령, : 이모지 자동완성
// 방향키로 고르고 Enter·Tab 으로 넣음, Esc 로 닫음
import { forwardRef, useEffect, useImperativeHandle, useLayoutEffect, useRef, useState } from 'react';
import { ReactRenderer } from '@tiptap/react';
import type { SuggestionKeyDownProps, SuggestionOptions, SuggestionProps } from '@tiptap/suggestion';

export type PopupItem = { key: string; icon: string; label: string };

type ListProps = {
  className: string;
  items: PopupItem[];
  rect: DOMRect | null;
  pick: (item: PopupItem) => void;
};
type ListHandle = { onKeyDown: (event: KeyboardEvent) => boolean };

const PopupList = forwardRef<ListHandle, ListProps>(function PopupList({ className, items, rect, pick }, ref) {
  const [active, setActive] = useState(0);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => setActive(0), [items]);

  useImperativeHandle(ref, () => ({
    onKeyDown(event) {
      if (!items.length) return false;
      if (event.key === 'ArrowDown') setActive((active + 1) % items.length);
      else if (event.key === 'ArrowUp') setActive((active - 1 + items.length) % items.length);
      else if (event.key === 'Enter' || event.key === 'Tab') pick(items[active]);
      else return false;
      return true;
    },
  }));

  // 아래에 자리가 없으면 커서 위로
  useLayoutEffect(() => {
    const el = box.current;
    if (!el || !rect) return;
    const below = rect.bottom + 6;
    el.style.left = `${Math.min(rect.left, innerWidth - el.offsetWidth - 12)}px`;
    el.style.top = `${below + el.offsetHeight < innerHeight ? below : rect.top - el.offsetHeight - 6}px`;
  });

  useEffect(() => {
    box.current?.querySelector('.on')?.scrollIntoView({ block: 'nearest' });
  }, [active]);

  return (
    // 누르는 순간 편집기 포커스가 빠지면 목록이 닫혀 버림
    <div ref={box} className={`wr-pop ${className}`} onMouseDown={(e) => e.preventDefault()}>
      {items.length ? (
        items.map((item, i) => (
          <button key={item.key} type="button" className={i === active ? 'wr-pop-item on' : 'wr-pop-item'} onClick={() => pick(item)}>
            <span className="wr-pop-icon">{item.icon}</span>
            <span>{item.label}</span>
          </button>
        ))
      ) : (
        <p className="wr-pop-empty">결과 없음</p>
      )}
    </div>
  );
});

/** Suggestion 의 render - 목록을 React 로 그림 */
export function popup<T extends PopupItem>(className: string): SuggestionOptions<T, T>['render'] {
  return () => {
    let renderer: ReactRenderer<ListHandle, ListProps> | null = null;
    const propsOf = (p: SuggestionProps<T, T>): ListProps => ({
      className,
      items: p.items,
      rect: p.clientRect?.() ?? null,
      pick: (item) => p.command(item as T),
    });
    const close = () => {
      renderer?.destroy();
      renderer?.element.remove();
      renderer = null;
    };
    return {
      onStart(p) {
        renderer = new ReactRenderer(PopupList, { props: propsOf(p), editor: p.editor });
        document.body.append(renderer.element);
      },
      onUpdate(p) {
        renderer?.updateProps(propsOf(p));
      },
      onKeyDown({ event }: SuggestionKeyDownProps) {
        if (!renderer) return false;
        if (event.key === 'Escape') {
          close();
          return true;
        }
        return renderer.ref?.onKeyDown(event) ?? false;
      },
      onExit: close,
    };
  };
}
