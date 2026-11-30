// 글 상세 - 글이 없으면 이 주소가 등록되지 않아(routes.ts) 자동 생성 타입(+types) 대신 직접 타입을 씀
import { Link, useLoaderData, type LoaderFunctionArgs } from 'react-router';
import { getCollection, renderMarkdown } from '~/lib/content.server';
import { Shell } from '~/components/Shell';
import { EditLink } from '~/lib/writer';

type Post = Awaited<ReturnType<typeof loader>>;

export function meta({ data }: { data?: Post }) {
  if (!data) return [{ title: 'badul13' }];
  return [{ title: `${data.title} · badul13` }, { name: 'description', content: data.summary }];
}

export async function loader({ params }: LoaderFunctionArgs) {
  const post = getCollection('posts').find((p) => p.id === params.slug);
  if (!post) throw new Response('Not Found', { status: 404 });
  return {
    id: post.id,
    title: post.title,
    date: post.date,
    tags: post.tags,
    summary: post.summary,
    html: await renderMarkdown(post.body),
  };
}

export default function PostPage() {
  const post = useLoaderData<typeof loader>();
  return (
    <Shell>
      <article className="prose">
        <h1 style={{ marginBottom: 4 }}>{post.title}</h1>
        <p className="muted small" style={{ marginTop: 0 }}>
          <time dateTime={post.date}>{post.date}</time>
          {post.tags.length > 0 && ' · ' + post.tags.join(', ')}
          <EditLink collection="posts" id={post.id} />
        </p>
        <div dangerouslySetInnerHTML={{ __html: post.html }} />
      </article>
      <p className="small">
        <Link to="/posts">← 목록으로</Link>
      </p>
    </Shell>
  );
}
