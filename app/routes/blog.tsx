// 블로그 첫 화면 - 최근 글, 공부·실무 기록, 일기 달력
import { Link } from 'react-router';
import type { Route } from './+types/blog';
import { diaryDays, excerpt, getCollection, postSummaries } from '~/lib/content.server';
import { Shell } from '~/components/Shell';
import { DiaryCalendar } from '~/components/DiaryCalendar';
import { PostList } from '~/components/PostList';
import { Chevron } from '~/components/Chevron';
import { newPostHref, useWriter } from '~/lib/writer';

export function meta() {
  return [{ title: "Blog · Taehyeon's" }, { name: 'description', content: '기록 · 개인 공부 · 실무 학습 · 일기' }];
}

export async function loader() {
  // 공부·실무 기록은 글마다 페이지가 없어서 목록 페이지의 그 글 위치로 연결
  const recent = (name: 'study' | 'work') =>
    getCollection(name)
      .slice(0, 3)
      .map((e) => ({ id: e.id, title: e.title, date: e.date, excerpt: excerpt(e.body), href: `/${name}/#${e.id}` }));
  return {
    posts: postSummaries().slice(0, 5),
    sections: [
      { id: 'study', label: 'Study', note: '개인 공부', items: recent('study') },
      { id: 'work', label: 'Work', note: '실무 학습', items: recent('work') },
    ],
    written: diaryDays(),
    year: new Date().getFullYear(),
  };
}

/** 로그인한 브라우저에서는 새 글 쓰기 링크 */
function Note({ collection, children }: { collection?: string; children: string }) {
  const { writer } = useWriter();
  if (!collection || !writer) return <span className="h3-note">{children}</span>;
  return (
    <a className="h3-note writable" href={newPostHref(collection)}>
      {children}
    </a>
  );
}

export default function Blog({ loaderData: data }: Route.ComponentProps) {
  return (
    <Shell>
      <div className="blog-home">
        <section>
          <h3>
            <i className="mk" />
            Post
            <Note collection="posts">기록</Note>
          </h3>
          <PostList posts={data.posts} />
          <Link className="more" to="/posts">
            모든 글 <Chevron />
          </Link>
        </section>

        {data.sections.map((g) => (
          <section key={g.id}>
            <h3>
              <i className="mk dim" />
              {g.label}
              <Note collection={g.id}>{g.note}</Note>
            </h3>
            <ul className="list log">
              {g.items.map((e) => (
                <li key={e.id}>
                  <Link to={e.href}>
                    <span className="t">{e.title}</span>
                    <span className="s">{e.excerpt}</span>
                    <span className="li-meta">
                      <time>{e.date}</time>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
            {g.items.length === 0 && <p className="empty">아직 기록 없음</p>}
          </section>
        ))}

        <section>
          <h3>
            <i className="mk dim" />
            Diary
            <Note>일기</Note>
          </h3>
          <DiaryCalendar year={data.year} written={data.written} />
        </section>
      </div>
    </Shell>
  );
}
