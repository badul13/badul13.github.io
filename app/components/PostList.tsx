import { Link } from 'react-router';
import type { PostSummary } from '~/lib/content.server';

export function PostList({ posts }: { posts: PostSummary[] }) {
  return (
    <>
      <ul className="list">
        {posts.map((p) => (
          <li key={p.id}>
            <Link to={`/posts/${p.id}`}>
              <span className="t">{p.title}</span>
              {p.summary && <span className="s">{p.summary}</span>}
              <span className="li-meta">
                <time>{p.date}</time>
                <span className="tags">{p.tags.join(' / ')}</span>
                <span className="min">{p.min} min</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
      {posts.length === 0 && <p className="empty">아직 글 없음</p>}
    </>
  );
}
