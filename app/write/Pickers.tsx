// 작성 화면의 떠 있는 고르기 판 - 날짜, 표 크기
import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import { dayKey } from './post';

const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];
const TABLE_MAX = 8;

const monthOf = (d: Date) => new Date(d.getFullYear(), d.getMonth(), 1);

/** 바깥을 누르거나 Esc 를 누르면 닫힘 */
function useDismiss(ref: RefObject<HTMLElement | null>, open: boolean, close: () => void) {
  useEffect(() => {
    if (!open) return;
    const onClick = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) close();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close();
    };
    document.addEventListener('click', onClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('click', onClick);
      document.removeEventListener('keydown', onKey);
    };
  }, [ref, open, close]);
}

export function DatePicker({ value, onChange }: { value: Date; onChange: (date: Date) => void }) {
  const [open, setOpen] = useState(false);
  const [shown, setShown] = useState(() => monthOf(value));
  const box = useRef<HTMLDivElement>(null);
  const close = useCallback(() => setOpen(false), []);
  useDismiss(box, open, close);

  // 고른 날짜가 바뀌면 그 달을 보여 줌
  const [lastValue, setLastValue] = useState(value);
  if (value !== lastValue) {
    setLastValue(value);
    setShown(monthOf(value));
  }

  const pick = (date: Date) => {
    onChange(date);
    setOpen(false);
  };
  const move = (by: number) => setShown(new Date(shown.getFullYear(), shown.getMonth() + by, 1));

  const blanks = new Date(shown.getFullYear(), shown.getMonth(), 1).getDay();
  const days = new Date(shown.getFullYear(), shown.getMonth() + 1, 0).getDate();
  const picked = dayKey(value);

  return (
    <div className="wr-date" ref={box}>
      <button id="date-open" className="wr-date-value" type="button" onClick={() => setOpen(!open)}>
        {picked}
      </button>
      <div id="picker" className="wr-picker" hidden={!open}>
        <div className="wr-picker-head">
          <button id="prev" type="button" aria-label="이전 달" onClick={() => move(-1)}>
            ‹
          </button>
          <span id="month">
            {shown.getFullYear()}. {String(shown.getMonth() + 1).padStart(2, '0')}
          </span>
          <button id="next" type="button" aria-label="다음 달" onClick={() => move(1)}>
            ›
          </button>
        </div>
        <div id="grid" className="wr-picker-grid">
          {WEEKDAYS.map((w) => (
            <span key={w}>{w}</span>
          ))}
          {Array.from({ length: blanks }, (_, i) => (
            <button key={`b${i}`} className="blank" type="button" />
          ))}
          {Array.from({ length: days }, (_, i) => {
            const date = new Date(shown.getFullYear(), shown.getMonth(), i + 1);
            const key = dayKey(date);
            return (
              <button key={key} className={key === picked ? 'on' : ''} type="button" data-day={key} onClick={() => pick(date)}>
                {i + 1}
              </button>
            );
          })}
        </div>
        <button id="today" className="wr-picker-today" type="button" onClick={() => pick(new Date())}>
          오늘
        </button>
      </div>
    </div>
  );
}

export function TablePicker({ onPick }: { onPick: (rows: number, cols: number) => void }) {
  const [open, setOpen] = useState(false);
  const [size, setSize] = useState({ rows: 0, cols: 0 });
  const box = useRef<HTMLSpanElement>(null);
  const close = useCallback(() => setOpen(false), []);
  useDismiss(box, open, close);

  const toggle = () => {
    setSize({ rows: 0, cols: 0 });
    setOpen(!open);
  };

  const cells = [];
  for (let row = 1; row <= TABLE_MAX; row++) {
    for (let col = 1; col <= TABLE_MAX; col++) {
      cells.push(
        <i
          key={`${row}-${col}`}
          data-row={row}
          data-col={col}
          className={row <= size.rows && col <= size.cols ? 'on' : undefined}
          onMouseOver={() => setSize({ rows: row, cols: col })}
          onClick={() => {
            onPick(row, col);
            setOpen(false);
          }}
        />,
      );
    }
  }

  return (
    <span className="wr-tool-wrap" ref={box}>
      <button id="table-open" type="button" onClick={toggle}>
        표
      </button>
      <div id="table-pick" className="wr-table-pick" hidden={!open}>
        <div id="table-grid" className="wr-table-grid">
          {cells}
        </div>
        <span id="table-size" className="wr-table-size">
          {size.rows ? `${size.rows} × ${size.cols}` : '칸 고르기'}
        </span>
      </div>
    </span>
  );
}
