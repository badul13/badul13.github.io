// 블로그 쪽 페이지 틀 - 상단 메뉴, 왼쪽 프로필, 본문
import type { ReactNode } from 'react';
import { Link, NavLink } from 'react-router';
import { WriterProvider } from '~/lib/writer';
import { profile } from '~/data/portfolio';

const NAV = [
  { to: '/blog', label: 'Blog' },
  { to: '/posts', label: 'Post' },
  { to: '/study', label: 'Study' },
  { to: '/work', label: 'Work' },
  { to: '/diary', label: 'Diary' },
];

function Nav() {
  return (
    <header className="nav">
      <div className="nav-in">
        <Link className="nav-home" to="/">
          Portfolio
        </Link>
        <nav className="menu">
          {NAV.map((n) => (
            <NavLink key={n.to} to={n.to} className={({ isActive }) => (isActive ? 'on' : undefined)}>
              {n.label}
            </NavLink>
          ))}
        </nav>
      </div>
    </header>
  );
}

function Profile() {
  return (
    <aside className="side">
      <img className="pfp" src="/art/avatar.jpg" width={60} height={60} alt={profile.name} />
      <div>
        <h2>{profile.name}</h2>
        <p className="role">{profile.role}</p>
        <div className="links">
          <a href={profile.github}>GitHub</a>
          <span className="dotsep" />
          <a href={`mailto:${profile.mail}`}>Mail</a>
        </div>
      </div>
    </aside>
  );
}

export function Footer({ className }: { className?: string }) {
  return (
    <footer className={className ? `foot ${className}` : 'foot'}>
      <span className="dots" aria-hidden="true" />© Taehyeon Jeong | {new Date().getFullYear()}
    </footer>
  );
}

export function Shell({ children }: { children: ReactNode }) {
  return (
    <WriterProvider>
      <Nav />
      <div className="content">
        <Profile />
        <main>
          {children}
          <Footer />
        </main>
      </div>
    </WriterProvider>
  );
}
