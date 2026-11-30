// 첫 화면 배너 - 화면 전체가 코드 모니터, 아래 기동 로그에 방문 시각이 찍힘
import { Fragment, useEffect, useState } from 'react';
import { useHydrated, useMedia } from '~/lib/client';

/** 배너에 깔리는 코드 - 줄마다 글자 또는 [색 이름, 글자] (색은 portfolio.css 의 .kw .cls 등) */
type Token = string | [string, string];
const CODE: Token[][] = [
  [' ', ['ann', '@SpringBootApplication']],
  [' ', ['kw', 'public class'], ' ', ['cls', 'Badul13Application'], ' {'],
  ['   ', ['kw', 'public static void'], ' ', ['fn', 'main'], '(', ['cls', 'String'], '[] args) {'],
  ['     ', ['cls', 'SpringApplication'], '.', ['fn', 'run'], '(', ['cls', 'Badul13Application'], '.', ['kw', 'class'], ', args);'],
  ['   }'],
  [' }'],
  [],
  [' ', ['ann', '@RestController']],
  [' ', ['ann', '@RequiredArgsConstructor']],
  [' ', ['kw', 'class'], ' ', ['cls', 'ProjectController'], ' {'],
  ['   ', ['kw', 'private final'], ' ', ['cls', 'ProjectService'], ' service;'],
  [],
  ['   ', ['ann', '@GetMapping'], '(', ['str', '"/projects/{id}"'], ')'],
  ['   ', ['cls', 'ResponseEntity'], '<', ['cls', 'Project'], '> ', ['fn', 'get'], '(', ['ann', '@PathVariable'], ' ', ['cls', 'String'], ' id) {'],
  ['     ', ['kw', 'return'], ' ', ['cls', 'ResponseEntity'], '.', ['fn', 'ok'], '(service.', ['fn', 'find'], '(id));  ', ['cmt', '// 200 OK']],
  ['   }'],
  [' }'],
];
const FIRST_LINE = 17;

function Code() {
  return (
    <pre className="code">
      {CODE.map((line, i) => (
        <Fragment key={i}>
          {i > 0 && '\n'}
          <span className="ln">{FIRST_LINE + i}</span>
          {line.map((t, j) => (typeof t === 'string' ? t : <span key={j} className={t[0]}>{t[1]}</span>))}
        </Fragment>
      ))}
    </pre>
  );
}

const TITLE = "Taehyeon's portfolio";
const SUB = 'Started badul13 in 0.42 seconds';

/** 2026-11-27T21:04:13.512+09:00 (방문자 시간대) */
function stamp(date: Date) {
  const pad = (n: number, w = 2) => String(n).padStart(w, '0');
  const offset = -date.getTimezoneOffset();
  const sign = offset >= 0 ? '+' : '-';
  const tz = `${sign}${pad(Math.floor(Math.abs(offset) / 60))}:${pad(Math.abs(offset) % 60)}`;
  return (
    `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T` +
    `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}.${pad(date.getMilliseconds(), 3)}${tz}`
  );
}

function bootLog(start: Date) {
  const later = new Date(start.getTime() + 420);
  return [
    `${stamp(start)}  INFO 1 --- [badul13] [main] c.b.Badul13Application : Starting Badul13Application using Java 21`,
    `${stamp(later)}  INFO 1 --- [badul13] [main] c.b.Badul13Application : ${SUB} (process running for 0.61)`,
  ];
}

/** 제목을 한 글자씩 찍고 부제 - 움직임 줄이기 설정이면 처음부터 다 보임 */
function useTyping() {
  const reduced = useMedia('(prefers-reduced-motion: reduce)');
  const [title, setTitle] = useState('');
  const [sub, setSub] = useState('');
  const [phase, setPhase] = useState<'title' | 'sub'>('title');

  useEffect(() => {
    if (reduced) return;
    const timers: ReturnType<typeof setTimeout>[] = [];
    const type = (text: string, set: (s: string) => void, min: number, jit: number, done?: () => void) => {
      let i = 0;
      const tick = () => {
        set(text.slice(0, ++i));
        if (i < text.length) timers.push(setTimeout(tick, min + Math.random() * jit));
        else done?.();
      };
      tick();
    };
    timers.push(
      setTimeout(
        () =>
          type(TITLE, setTitle, 88, 62, () =>
            timers.push(
              setTimeout(() => {
                setPhase('sub');
                type(SUB, setSub, 34, 26);
              }, 340),
            ),
          ),
        420,
      ),
    );
    return () => timers.forEach(clearTimeout);
  }, [reduced]);

  return reduced ? { title: TITLE, sub: SUB, phase: 'sub' as const } : { title, sub, phase };
}

export function Hero() {
  const { title, sub, phase } = useTyping();
  // 방문한 시각 - 브라우저에서 이어받은 뒤에만 찍음
  const hydrated = useHydrated();
  const [start] = useState(() => new Date());

  // 스크롤 진행도를 CSS 변수로 - 배너가 흐려지고 메뉴가 나타남
  useEffect(() => {
    const root = document.documentElement;
    let raf = 0;
    const onScroll = () => {
      if (raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        const vh = innerHeight;
        const y = scrollY;
        const room = (document.scrollingElement!.scrollHeight - vh) * 0.88;
        const range = Math.max(1, Math.min(vh * 0.95, room));
        const p = Math.min(1, Math.max(0, y / range));
        root.style.setProperty('--p', p.toFixed(4));
        root.style.setProperty('--pe', (p * p * (3 - 2 * p)).toFixed(4));
        root.classList.toggle('past-hero', y > vh * 0.8);
      });
    };
    addEventListener('scroll', onScroll, { passive: true });
    addEventListener('resize', onScroll);
    onScroll();
    return () => {
      removeEventListener('scroll', onScroll);
      removeEventListener('resize', onScroll);
      cancelAnimationFrame(raf);
      root.classList.remove('past-hero');
      root.style.removeProperty('--p');
      root.style.removeProperty('--pe');
    };
  }, []);

  return (
    <>
      <div className="hero" aria-hidden="true">
        <div className="hero-art" />
        <div className="screen">
          <Code />
          <pre className="boot-log">{hydrated ? bootLog(start).join('\n') : ''}</pre>
        </div>
      </div>
      <div className="hero-mid">
        <h1>
          <span>{title}</span>
          <span className={phase === 'title' ? 'caret' : 'caret gone'} aria-hidden="true" />
        </h1>
        <p>
          <span>{sub}</span>
          <span className={phase === 'sub' ? 'caret slow' : 'caret hidden'} aria-hidden="true" />
        </p>
        <span className="cue">
          <svg viewBox="0 0 16 16">
            <path d="m4 6 4 4 4-4" />
          </svg>
        </span>
      </div>
      <div className="gap" />
    </>
  );
}
