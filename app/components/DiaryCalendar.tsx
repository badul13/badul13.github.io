// 일기 달력 - 글 있는 날은 숫자 아래 점
// 로그인한 브라우저에서는 더블클릭으로 쓰기(있으면 수정). 그래서 첫 클릭의 이동을 잠깐 미룸
import { useRef } from 'react';
import { Link, useNavigate } from 'react-router';
import { months, WEEKDAYS } from '~/lib/calendar';
import { editHref, newPostHref, useWriter } from '~/lib/writer';

export function DiaryCalendar({ year, written }: { year: number; written: Record<string, string> }) {
  const { writer } = useWriter();
  const navigate = useNavigate();
  const pending = useRef<ReturnType<typeof setTimeout> | null>(null);

  const onClick = (event: React.MouseEvent, day: string) => {
    if (!writer) return;
    event.preventDefault();
    if (pending.current) clearTimeout(pending.current);
    pending.current = setTimeout(() => navigate(`/diary/${day}`), 220);
  };
  const onDoubleClick = (event: React.MouseEvent, day: string) => {
    if (!writer) return;
    event.preventDefault();
    if (pending.current) clearTimeout(pending.current);
    // 작성 화면은 페이지를 새로 불러야 해서 전체 이동
    location.assign(written[day] ? editHref('diary', written[day]) : newPostHref('diary', day));
  };

  return (
    <div className="cal-year">
      {months(year).map((m) => (
        <div className="cal" key={m.label}>
          <h2>{m.label}</h2>
          <div className="cal-grid">
            {WEEKDAYS.map((w) => (
              <span className="cal-head" key={w}>
                {w}
              </span>
            ))}
            {m.cells.map((day, i) =>
              day === null ? (
                <span className="cal-cell empty" key={`e${i}`} />
              ) : (
                <Link
                  key={day}
                  to={`/diary/${day}`}
                  className={written[day] ? 'cal-cell has' : 'cal-cell'}
                  onClick={(e) => onClick(e, day)}
                  onDoubleClick={(e) => onDoubleClick(e, day)}
                >
                  {Number(day.slice(8))}
                </Link>
              ),
            )}
          </div>
        </div>
      ))}
    </div>
  );
}
