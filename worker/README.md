# 작성 화면 Worker

블로그의 `/write` 화면이 부르는 작은 API. 하는 일은 두 가지다.

1. 깃허브 OAuth 로 **badul13 본인인지만** 확인한다 (`OWNER` 와 로그인 이름이 다르면 세션을 안 만든다).
2. 확인된 요청에 한해 `src/content/<컬렉션>/<파일>.md` 를 커밋한다. 커밋이 들어가면
   `deploy.yml` 이 알아서 빌드·배포한다.

깃허브 토큰은 `SESSION_KEY` 로 AES-GCM 암호화한 세션 안에만 있다. 브라우저는 그 세션을 들고 있다가
`Authorization` 헤더로 보낼 뿐 안의 토큰은 읽지 못한다. 세션 저장소(KV)는 쓰지 않는다.

코드는 `src/` 에 역할별로 나눠 두었다 - `index.js`(주소 연결), `auth.js`(로그인), `content.js`(글·이미지),
`github.js`(깃허브 호출·토큰 갱신), `seal.js`(세션 암호화), `http.js`(응답·CORS·쿠키).

## 차리는 순서

Worker 주소가 있어야 깃허브 App 의 콜백 주소를 적을 수 있고, App 이 있어야 Worker 가 동작한다.
그래서 **먼저 빈 채로 배포해서 주소를 받는다.**

### 1. Worker 배포해서 주소 받기

```bash
cd worker
npm install
npx wrangler login
npx wrangler deploy
```

`https://badul13-write.<내-서브도메인>.workers.dev` 가 나온다. 이 주소를 아래에서 계속 쓴다.

### 2. 깃허브 App 만들기

https://github.com/settings/apps/new 에서:

| 칸 | 값 |
|---|---|
| GitHub App name | `badul13-blog-writer` (아무 이름) |
| Homepage URL | `https://badul13.github.io` |
| Callback URL | `https://badul13-write.<내-서브도메인>.workers.dev/auth/callback` |
| Request user authorization (OAuth) during installation | **체크** |
| Webhook → Active | **체크 해제** |
| Repository permissions → Contents | **Read and write** |
| Where can this app be installed | Only on this account |

만든 뒤 **Install App → Only select repositories → `badul13.github.io` 만** 선택해서 설치한다.
이 레포 하나에만 권한이 묶이는 게 OAuth App(공개 레포 전체 쓰기) 대신 이걸 쓰는 이유다.

App 페이지에서 **Client ID** 를 복사하고, **Generate a new client secret** 으로 시크릿을 만든다
(시크릿은 그 화면을 벗어나면 다시 못 본다).

### 3. 값 넣기

`wrangler.toml` 의 `GITHUB_CLIENT_ID` 에 Client ID 를 적는다. 비밀이 아니라 공개돼도 되는 값이다.

세션 암호화 키를 하나 만든다.

```bash
node -e "console.log(Buffer.from(crypto.getRandomValues(new Uint8Array(32))).toString('base64url'))"
```

나머지 둘은 시크릿으로 넣는다. 프롬프트가 뜨면 직접 붙여넣는다.

```bash
npx wrangler secret put GITHUB_CLIENT_SECRET
npx wrangler secret put SESSION_KEY
npx wrangler deploy
```

### 4. 블로그에 주소 알려주기

`app/write/config.ts` 의 `WRITE_API` 를 1번에서 받은 주소로 바꾸고 커밋·푸시한다.
배포가 끝나면 https://badul13.github.io/write/ 에서 로그인 버튼이 보인다.

첫 로그인에서 한 번만 깃허브 승인 화면이 뜨고, 그다음부터는 눌렀을 때 바로 되돌아온다.
세션은 30일, 깃허브 토큰은 8시간마다 리프레시 토큰으로 자동 갱신되므로 그 때문에 다시 로그인할 일은 없다.

## 엔드포인트

| | |
|---|---|
| `GET /auth/login?return=` | 깃허브로 보낸다. `return` 은 우리 사이트 안이어야 한다 |
| `GET /auth/callback` | 토큰 교환 → 본인 확인 → 세션을 `#s=` 로 실어 되돌려 보냄 |
| `POST /auth/logout` | 응답만 함 (세션은 브라우저가 지움) |
| `GET /api/session` | 로그인 상태. 아니면 401 |
| `GET /api/list?collection=` | 그 컬렉션의 파일 목록 |
| `GET /api/file?path=` | 파일 원문과 sha |
| `POST /api/save` | 커밋. `sha` 를 같이 보내면 덮어쓰기 |
| `POST /api/upload` | 이미지를 `public/art` 에 커밋 |

## 문 잠금 장치

- `OWNER` 와 깃허브 로그인 이름이 다르면 세션 자체를 만들지 않는다.
- CORS 허용 오리진은 `ALLOWED_ORIGINS` 한 곳뿐이고, 쓰기 요청(`save`, `upload`)은 `Origin` 을 한 번 더 확인한다.
- 세션은 쿠키가 아니라 `Authorization: Bearer` 헤더로 오간다. 블로그와 Worker 가 다른 오리진이라
  쿠키는 사파리 등에서 막힌다.
- OAuth `state` 는 짧은 수명의 서명 쿠키로 왕복을 검증한다.
- 커밋 신원은 서버가 정한다(`COMMIT_NAME` / `COMMIT_EMAIL`). 클라이언트가 바꿀 수 없다.

## 로그

```bash
npx wrangler tail
```
