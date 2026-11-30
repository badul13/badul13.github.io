// 작성 화면 - 세션을 확인하고 로그인 안내 또는 편집기를 띄움 (저장 권한은 Worker 가 다시 확인)
import { useEffect, useState } from 'react';
import { Shell } from '~/components/Shell';
import { api, catchSession, clearSession, loginHref, setMark } from '~/write/session';
import { WriteForm } from '~/write/WriteForm';
import '~/styles/write.css';

export function meta() {
  return [{ title: 'Write' }, { name: 'robots', content: 'noindex, nofollow' }];
}

type Phase = { kind: 'checking' } | { kind: 'login'; href: string } | { kind: 'ready'; login: string };

export default function Write() {
  const [phase, setPhase] = useState<Phase>({ kind: 'checking' });

  useEffect(() => {
    catchSession();
    api('/api/session').then(async (response) => {
      if (!response.ok) {
        clearSession();
        return setPhase({ kind: 'login', href: loginHref() });
      }
      const me = await response.json();
      setMark();
      setPhase({ kind: 'ready', login: me.login });
    });
  }, []);

  return (
    <Shell>
      {phase.kind === 'checking' && (
        <p id="boot" className="muted small">
          확인 중…
        </p>
      )}
      {phase.kind === 'login' && (
        <div id="gate">
          <h1>Write</h1>
          <p className="muted small">작성하려면 깃허브 로그인 필요</p>
          <a id="login" className="wr-btn" href={phase.href}>
            GitHub 로 로그인
          </a>
        </div>
      )}
      {phase.kind === 'ready' && <WriteForm login={phase.login} />}
    </Shell>
  );
}
