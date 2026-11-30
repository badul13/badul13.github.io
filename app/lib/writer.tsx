// 글쓰기 입구 - 로그인한 브라우저에서만 드러남
// writer: 이 브라우저에 로그인 표시(gw)가 있음 → 쓰기 입구
// me: Worker 에서 세션까지 확인됨 → 수정 링크
// 표시가 없는 방문자는 Worker 를 부르지 않음
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { WRITE_API, WRITE_READY } from '~/write/config';

type Writer = { writer: boolean; me: boolean };

const WriterContext = createContext<Writer>({ writer: false, me: false });

export function WriterProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<Writer>({ writer: false, me: false });

  useEffect(() => {
    if (!WRITE_READY || localStorage.getItem('gw') !== '1') return;
    setState({ writer: true, me: false });
    const token = localStorage.getItem('gw_session');
    fetch(WRITE_API + '/api/session', { headers: token ? { authorization: 'Bearer ' + token } : {} })
      .then((response) => {
        if (response.ok) return setState({ writer: true, me: true });
        localStorage.removeItem('gw');
        setState({ writer: false, me: false });
      })
      .catch(() => {});
  }, []);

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
