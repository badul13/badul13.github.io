// 포트폴리오 첫 화면 - 배너 아래로 About ~ Contact
import { useCallback, useEffect, useRef, type RefCallback } from 'react';
import { Link } from 'react-router';
import { Hero } from '~/components/Hero';
import { Card, Chips, Points, PortfolioNav, SecTitle } from '~/components/PortfolioParts';
import { Chevron } from '~/components/Chevron';
import { Footer } from '~/components/Shell';
import { career, education, educationFolded, profile, school, sideProjects, stack, work, type School } from '~/data/portfolio';
import '~/styles/portfolio.css';

export function meta() {
  return [
    { title: `${profile.name} · ${profile.nameEn} | Portfolio` },
    { name: 'description', content: '사내 AI 플랫폼 백엔드 개발자 정태현의 포트폴리오' },
  ];
}

type CardRef = RefCallback<HTMLElement>;

/** 2열일 때 실무·사이드 카드 높이를 가장 긴 카드에 맞춤 - 돌려준 ref 를 카드마다 붙임 */
function useEqualHeights(): CardRef {
  const cards = useRef(new Set<HTMLElement>());

  useEffect(() => {
    const twoCol = matchMedia('(min-width: 961px)');
    const fit = () => {
      const all = [...cards.current];
      all.forEach((c) => (c.style.minHeight = ''));
      if (!twoCol.matches) return;
      const max = Math.max(...all.map((c) => c.offsetHeight));
      all.forEach((c) => (c.style.minHeight = `${max}px`));
    };
    fit();
    // 높이를 바꾸면 다시 불려서 무한히 돌지 않게, 폭이 바뀔 때만 다시 맞춤
    let width = innerWidth;
    const onResize = () => {
      if (innerWidth === width) return;
      width = innerWidth;
      fit();
    };
    addEventListener('resize', onResize);
    document.fonts?.ready.then(fit);
    return () => removeEventListener('resize', onResize);
  }, []);

  return useCallback((el) => {
    if (!el) return;
    cards.current.add(el);
    return () => {
      cards.current.delete(el);
    };
  }, []);
}

function GitHubButton({ href }: { href: string }) {
  return (
    <a className="card-btn" href={href} target="_blank" rel="noreferrer">
      GitHub <Chevron />
    </a>
  );
}

function SchoolRow({ s }: { s: School }) {
  return (
    <li className="edu-row">
      <span className="edu-period">{s.period}</span>
      <div>
        <b>{s.title}</b>
        <p>{s.summary}</p>
        <Chips items={s.tags} />
      </div>
      {s.href && (
        <a className="edu-link" href={s.href} target="_blank" rel="noreferrer">
          GitHub
        </a>
      )}
    </li>
  );
}

function About() {
  return (
    <section id="about" className="pf-sec">
      <SecTitle id="about" />
      <div className="about">
        <div className="about-card">
          <img src="/art/photo.jpg" width={150} height={210} alt={profile.name} />
          <b>{profile.name}</b>
          <span>{profile.role}</span>
          <a href={profile.github}>github.com/badul13</a>
        </div>
        <div className="about-text">
          {profile.intro.map((line) => (
            <p key={line}>{line}</p>
          ))}
          <dl className="facts">
            {profile.facts.map((f) => (
              <div key={f.k}>
                <dt>{f.k}</dt>
                <dd>
                  {f.v}
                  {f.sub?.map((x) => (
                    <span className="fact-sub" key={x}> · {x}</span>
                  ))}
                </dd>
              </div>
            ))}
          </dl>
          <p className="about-bio">{profile.bio}</p>
        </div>
      </div>
    </section>
  );
}

function Career() {
  return (
    <section id="career" className="pf-sec">
      <SecTitle id="career" />
      <ol className="timeline">
        {career.map((c) => (
          <li key={c.period} className={c.minor ? 'minor' : undefined}>
            <span className="tl-period">{c.period}</span>
            <div className="tl-body">
              <b>{c.title}</b>
              <span className="tl-org">{c.org}</span>
              {c.points.length > 0 && (
                <ul>
                  {c.points.map((p) => (
                    <li key={p}>{p}</li>
                  ))}
                </ul>
              )}
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}

function Stack() {
  return (
    <section id="stack" className="pf-sec">
      <SecTitle id="stack" />
      <div className="stack">
        {stack.map((g) => (
          <div className="stack-row" key={g.group}>
            <span className="stack-group">{g.group}</span>
            <Chips items={g.items} />
          </div>
        ))}
      </div>
    </section>
  );
}

function Work({ cardRef }: { cardRef: CardRef }) {
  return (
    <section id="work" className="pf-sec">
      <SecTitle id="work" />
      <p className="sec-lead">회사에서 만든 것</p>
      <div className="cards">
        {work.map((w) => (
          <Card
            ref={cardRef}
            key={w.id}
            {...w}
            screen={
              <>
                <span className="kw">GET</span> /projects/<span className="str">{w.id}</span>
              </>
            }
            status="200 OK"
            action={
              <Link className="card-btn" to={`/projects/${w.id}`}>
                자세히 보기 <Chevron />
              </Link>
            }
          />
        ))}
      </div>
    </section>
  );
}

function Side({ cardRef }: { cardRef: CardRef }) {
  return (
    <section id="side" className="pf-sec">
      <SecTitle id="side" />
      <div className="cards">
        {sideProjects.map((s) => (
          <Card
            ref={cardRef}
            key={s.title}
            {...s}
            screen={
              <>
                <span className="cmt">$</span> {s.screen.cmd}
              </>
            }
            status={s.screen.ok}
            action={s.href && <GitHubButton href={s.href} />}
          />
        ))}
      </div>
    </section>
  );
}

function Education() {
  const [lead, ...rest] = education;
  return (
    <section id="education" className="pf-sec">
      <SecTitle id="education" />
      <div className="school">
        <div>
          <b>{school.name}</b>
          <span>{school.period}</span>
        </div>
        <dl>
          <div>
            <dt>학점</dt>
            <dd>{school.gpa}</dd>
          </div>
          {school.extras.map((x) => (
            <div key={x}>
              <dt>·</dt>
              <dd>{x}</dd>
            </div>
          ))}
        </dl>
      </div>
      <article className="edu-lead">
        <div>
          <span className="card-period">{lead.period}</span>
          <h3 className="card-title">{lead.title}</h3>
          {lead.badge && <span className="badge">{lead.badge}</span>}
          <p className="card-summary">{lead.summary}</p>
          <Points items={lead.points} />
          <Chips items={lead.tags} />
        </div>
        {lead.href && <GitHubButton href={lead.href} />}
      </article>
      <ul className="edu-list">
        {rest.map((s) => (
          <SchoolRow key={s.title} s={s} />
        ))}
      </ul>
      <details className="edu-fold">
        <summary>AI 모델링 경험</summary>
        <ul className="edu-list">
          {educationFolded.map((s) => (
            <SchoolRow key={s.title} s={s} />
          ))}
        </ul>
      </details>
    </section>
  );
}

function Contact() {
  return (
    <section id="contact" className="pf-sec">
      <SecTitle id="contact" />
      <div className="contact">
        <p className="contact-hand">Thanks for stopping by.</p>
        <ul>
          <li>
            <span>GitHub</span>
            <a href={profile.github}>github.com/badul13</a>
          </li>
          <li>
            <span>Blog</span>
            <Link to="/blog">badul13.github.io/blog</Link>
          </li>
          <li>
            <span>Mail</span>
            <a href={`mailto:${profile.mail}`}>{profile.mail}</a>
          </li>
        </ul>
      </div>
    </section>
  );
}

export default function Home() {
  const cardRef = useEqualHeights();
  return (
    <div className="pf-page">
      <Hero />
      <PortfolioNav hideUntilScroll />
      <main className="pf">
        <About />
        <Career />
        <Stack />
        <Work cardRef={cardRef} />
        <Side cardRef={cardRef} />
        <Education />
        <Contact />
        <Footer className="pf-foot" />
      </main>
    </div>
  );
}
