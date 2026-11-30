// Study · Work 공용 - 짧은 기록을 한 페이지에 이어서 보여 줌
import type { Route } from './+types/log';
import { getCollection, renderMarkdown } from '~/lib/content.server';
import { Shell } from '~/components/Shell';
import { EditLink } from '~/lib/writer';

const LABEL = { study: 'Study', work: 'Work' } as const;

export function meta({ data }: Route.MetaArgs) {
  return [{ title: `${data ? LABEL[data.name] : 'Log'} · badul13` }];
}

export async function loader({ request }: Route.LoaderArgs) {
  const name: keyof typeof LABEL = new URL(request.url).pathname.startsWith('/work') ? 'work' : 'study';
  const entries = await Promise.all(
    getCollection(name).map(async (e) => ({ id: e.id, title: e.title, date: e.date, html: await renderMarkdown(e.body) })),
  );
  return { name, entries };
}

export default function Log({ loaderData }: Route.ComponentProps) {
  const { name, entries } = loaderData;
  return (
    <Shell>
      <div className="page-head">
        <h1>{LABEL[name]}</h1>
      </div>
      <div style={{ marginTop: 32 }}>
        {entries.map((entry) => (
          <div className="log-entry" id={entry.id} key={entry.id}>
            <div className="log-head">
              <h3>{entry.title}</h3>
              <span className="log-actions">
                <EditLink collection={name} id={entry.id} />
              </span>
            </div>
            <time className="muted small" dateTime={entry.date}>
              {entry.date}
            </time>
            <div className="log-body" dangerouslySetInnerHTML={{ __html: entry.html }} />
          </div>
        ))}
        {entries.length === 0 && <p className="muted small">아직 기록 없음</p>}
      </div>
    </Shell>
  );
}
