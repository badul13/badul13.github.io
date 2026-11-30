import type { Route } from './+types/posts';
import { postSummaries } from '~/lib/content.server';
import { Shell } from '~/components/Shell';
import { PostList } from '~/components/PostList';

export function meta() {
  return [{ title: 'Post · badul13' }];
}

export async function loader() {
  return { posts: postSummaries() };
}

export default function Posts({ loaderData }: Route.ComponentProps) {
  return (
    <Shell>
      <div className="page-head">
        <h1>Post</h1>
      </div>
      <PostList posts={loaderData.posts} />
    </Shell>
  );
}
