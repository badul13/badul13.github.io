// 글쓰기 입구 - 로그인한 적 있는 브라우저에서만 드러남
// writer: 로그인 표시가 있음 → 쓰기 입구
// me: Worker 에서 세션까지 확인됨 → 수정 링크
// 표시가 없는 방문자는 Worker 를 부르지 않음
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { useHydrated } from '~/lib/client';
import { api, clearMark, hasMark } from '~/write/session';

type Writer = { writer: boolean; me: boolean };

const WriterContext = createContext<Writer>({ writer: false, me: false });

export function WriterProvider({ children }: { children: ReactNode }) {
  // 표시는 페이지를 열 때 한 번만 봄 (작성 화면이 로그인하며 남기는 표시로 세션을 다시 확인하지 않게)
  const [markedAtLoad] = useState(() => typeof localStorage !== 'undefined' && hasMark());
  const marked = useHydrated() && markedAtLoad;
  const [checked, setChecked] = useState<'ok' | 'rejected' | null>(null);

  useEffect(() => {
    if (!marked) return;
    api('/api/session')
      .then((response) => {
        if (!response.ok) clearMark();
        setChecked(response.ok ? 'ok' : 'rejected');
      })
      .catch(() => {});
  }, [marked]);

  const state = { writer: marked && checked !== 'rejected', me: checked === 'ok' };
  return <WriterContext.Provider value={state}>{children}</WriterContext.Provider>;
}

export const useWriter = () => useContext(WriterContext);

export const newPostHref = (collection: string, date?: string) =>
  `/write/?new=${collection}` + (date ? `&date=${date}` : '');

export const editHref = (collection: string, id: string) => `/write/?edit=${collection}/${id}`;

export function EditLink({ collection, id }: { collection: string; id: string }) {
  const { me } = useWriter();
  if (!me) return null;
  return (
    <a className="edit-link" href={editHref(collection, id)}>
      수정
    </a>
  );
}
