import type { ReactNode, Ref } from 'react';
import { Link } from 'react-router';

export const SECTIONS = [
  { id: 'about', label: 'About' },
  { id: 'career', label: 'Career' },
  { id: 'stack', label: 'Stack' },
  { id: 'work', label: 'Work' },
  { id: 'side', label: 'Side' },
  { id: 'education', label: 'Education' },
  { id: 'contact', label: 'Contact' },
];

const num = (i: number) => String(i + 1).padStart(2, '0');

/** 첫 화면에서는 배너를 지나야 나타남 */
export function PortfolioNav({ hideUntilScroll = false }: { hideUntilScroll?: boolean }) {
  return (
    <header className={hideUntilScroll ? 'pf-nav wait' : 'pf-nav'}>
      <div className="pf-nav-in">
        <Link className="pf-logo" to="/">
          badul13<span>.</span>
        </Link>
        <nav className="pf-menu">
          {SECTIONS.map((s, i) => (
            <a key={s.id} href={`/#${s.id}`}>
              <small>{num(i)}</small>
              {s.label}
            </a>
          ))}
          <Link className="pf-blog" to="/blog">
            Blog
            <svg viewBox="0 0 16 16">
              <path d="M5 11 11 5M6 5h5v5" />
            </svg>
          </Link>
        </nav>
      </div>
    </header>
  );
}

export function SecTitle({ id }: { id: string }) {
  const i = SECTIONS.findIndex((s) => s.id === id);
  return (
    <div className="sec-title">
      <span className="sec-n">{num(i)}</span>
      <h2 className="sec-word">{SECTIONS[i].label.toUpperCase()}</h2>
      <svg className="sec-arrow" viewBox="0 0 96 40" aria-hidden="true">
        <path d="M4 20h84M70 4l18 16-18 16" />
      </svg>
    </div>
  );
}

export function Chips({ items }: { items: string[] }) {
  return (
    <ul className="chips">
      {items.map((t) => (
        <li key={t}>{t}</li>
      ))}
    </ul>
  );
}

export function Points({ items }: { items: string[] }) {
  return (
    <ul className="card-points">
      {items.map((p) => (
        <li key={p}>{p}</li>
      ))}
    </ul>
  );
}

type CardProps = {
  screen: ReactNode;
  status: string;
  period: string;
  title: string;
  badge?: string;
  summary: string;
  role: string;
  highlights: string[];
  tags: string[];
  action?: ReactNode;
  ref?: Ref<HTMLElement>;
};

/** 실무·사이드 공용 카드 */
export function Card({ ref, screen, status, period, title, badge, summary, role, highlights, tags, action }: CardProps) {
  return (
    <article className="card" ref={ref}>
      <div className="card-screen" aria-hidden="true">
        <span>{screen}</span>
        <span className="ok">{status}</span>
      </div>
      <div className="card-body">
        <span className="card-period">{period}</span>
        <h3 className="card-title">
          {title}
          {badge && <span className="badge card-badge">{badge}</span>}
        </h3>
        <p className="card-summary">{summary}</p>
        <dl className="card-meta">
          <dt>맡은 부분</dt>
          <dd>{role}</dd>
        </dl>
        <Points items={highlights} />
        <Chips items={tags} />
        {action}
      </div>
    </article>
  );
}
