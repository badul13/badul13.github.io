// /write 작성 화면 - 실제 클릭·키 입력으로 쓰고 저장해서, 가짜 Worker 로 간 요청을 확인
import { expect, test, type Page } from '@playwright/test';

const MOCK = 'http://localhost:8787';
type Sent = { method: string; path: string; token: string; body?: Record<string, unknown> };

const pad = (n: number) => String(n).padStart(2, '0');
const dayKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const today = dayKey(new Date());

async function sent(): Promise<Sent[]> {
  return (await fetch(MOCK + '/__log')).json();
}

/** 세션을 심고 작성 화면을 엶. 연 뒤의 요청 기록을 돌려줌 */
async function open(page: Page, path: string, token: string | null, recent?: string[]) {
  await page.goto('/blog/');
  await page.evaluate(
    ([t, r]) => {
      localStorage.clear();
      if (t) localStorage.setItem('gw_session', t);
      if (r) localStorage.setItem('wr_emoji_recent', r);
    },
    [token, recent ? JSON.stringify(recent) : null] as const,
  );
  await sent();
  await page.goto(path);
  await expect(page.locator('#boot')).toHaveCount(0);
  if (token === 'GOOD' || token === 'RENEW') await expect(page.locator('.ProseMirror h2, .ProseMirror p').first()).toBeVisible();
  await page.waitForLoadState('networkidle');
  return sent();
}

const editorEnd = async (page: Page) => {
  await page.locator('.ProseMirror').click();
  await page.keyboard.press('Control+End');
};
const openMore = async (page: Page) => {
  if (!(await page.locator('details.wr-more').evaluate((d: HTMLDetailsElement) => d.open))) await page.locator('details.wr-more > summary').click();
};
async function fill(page: Page, sel: string, text: string) {
  if (['#tags', '#summary', '#message'].includes(sel)) await openMore(page);
  await page.locator(sel).click();
  await page.locator(sel).selectText();
  await page.keyboard.insertText(text);
}
async function saveAndGet(page: Page, how: 'click' | 'key' = 'click') {
  if (how === 'key') await page.keyboard.press('Control+s');
  else await page.locator('#save').click();
  await expect(page.locator('#status')).toContainText('커밋 완료');
  return (await sent()).filter((r) => r.path === '/api/save');
}
const items = (page: Page) => page.locator('.wr-pop .wr-pop-item');

/** 이모지를 고르면 편집기 포커스가 다음 화면 갱신 때 돌아옴 - 돌아온 뒤에 이어서 입력 */
async function pickEmoji(page: Page) {
  await page.locator('.wr-emoji [data-u]').first().click();
  await expect(page.locator('.ProseMirror')).toBeFocused();
}

test('로그인 전에는 로그인 버튼만', async ({ page }) => {
  const reqs = await open(page, '/write/', null);
  await expect(page.locator('#gate')).toBeVisible();
  await expect(page.locator('#editor')).toHaveCount(0);
  const href = await page.locator('#login').getAttribute('href');
  expect(href).toBe(`${MOCK}/auth/login?return=${encodeURIComponent('http://localhost:4330/write/')}`);
  expect(reqs.map((r) => r.path)).toEqual(['/api/session']);
});

test('만료된 세션은 지우고 로그인 버튼', async ({ page }) => {
  await open(page, '/write/', 'EXPIRED');
  await expect(page.locator('#gate')).toBeVisible();
  expect(await page.evaluate(() => [localStorage.getItem('gw_session'), localStorage.getItem('gw')])).toEqual([null, null]);
});

test('새 글 - 제목·날짜·태그·서식·표·이모지 후 Ctrl+S, 다시 저장', async ({ page }) => {
  const reqs = await open(page, '/write/?new=posts', 'GOOD');
  expect(reqs.map((r) => r.path)).toEqual(['/api/session', '/api/list?collection=posts']);
  await expect(page.locator('#heading')).toHaveText('Write');
  await expect(page.locator('#who')).toHaveText('badul13');
  await expect(page.locator('#message')).toHaveValue(`Add posts: ${today}`);
  expect(await page.evaluate(() => localStorage.getItem('gw'))).toBe('1');

  await fill(page, '#title', 'Hello World');
  await expect(page.locator('#message')).toHaveValue(`Add posts: ${today}-hello-world`);

  // 지난달 15일
  await openMore(page);
  await page.locator('#date-open').click();
  await expect(page.locator('#picker')).toBeVisible();
  await page.locator('#prev').click();
  await page.locator('#grid [data-day$="-15"]').click();
  const now = new Date();
  const picked = dayKey(new Date(now.getFullYear(), now.getMonth() - 1, 15));
  await expect(page.locator('#date-open')).toHaveText(picked);
  await expect(page.locator('#picker')).toBeHidden();

  await fill(page, '#tags', 'react, blog');
  await fill(page, '#summary', '요약 한 줄');
  await editorEnd(page);
  await page.keyboard.insertText('본문 테스트 ');
  await page.locator('#tools [data-md="bold"]').click();
  await page.keyboard.insertText('굵게');
  await expect(page.locator('#tools [data-md="bold"]')).toHaveClass('on');
  await page.keyboard.press('Enter');

  await page.locator('#table-open').click();
  await page.locator('#table-grid [data-row="2"][data-col="3"]').hover();
  await expect(page.locator('#table-size')).toHaveText('2 × 3');
  await page.locator('#table-grid [data-row="2"][data-col="3"]').click();

  await page.locator('#emoji-open').click();
  await pickEmoji(page);
  await expect(page.locator('.wr-emoji')).toHaveCount(0);

  const [first] = await saveAndGet(page, 'key');
  expect(first.body).toEqual({
    collection: 'posts',
    slug: `${picked}-hello-world`,
    title: 'Hello World',
    date: picked,
    summary: '요약 한 줄',
    tags: ['react', 'blog'],
    body:
      '무엇을 다루는 글인지, 결론이 무엇인지 두어 줄.\n\n## 문제 상황\n\n## 원인을 찾은 과정\n\n처음 의심한 것과 실제 원인.\n\n## 해결\n\n## 배운 것\n\n' +
      '본문 테스트 **굵게**\n\n&nbsp;\n\n\n| 😀     | &nbsp; | &nbsp; |\n| ------ | ------ | ------ |\n| &nbsp; | &nbsp; | &nbsp; |\n',
    message: `Add posts: ${picked}-hello-world`,
    sha: null,
  });
  await expect(page.locator('#heading')).toHaveText('Edit');
  await expect(page.locator('#save')).toHaveText('수정 내용 저장');
  await expect(page.locator('#status a')).toHaveAttribute('href', 'https://github.com/badul13/x/commit/abc');
  await expect(page).toHaveTitle('Edit');

  await fill(page, '#message', 'custom message');
  const [second] = await saveAndGet(page);
  expect(second.body).toMatchObject({ slug: `${picked}-hello-world`, message: 'custom message', sha: 'sha-new' });
  await expect(page.locator('#message')).toHaveValue(`Update posts: ${picked}-hello-world`);
});

test('작성 위치를 바꾸면 뼈대와 이름이 바뀌고, 쓴 글은 그대로', async ({ page }) => {
  await open(page, '/write/?new=posts', 'GOOD');
  await page.locator('#collection').selectOption('work');
  await expect(page.locator('.ProseMirror h2').first()).toHaveText('상황');
  await expect(page.locator('#message')).toHaveValue(`Add work: ${today}`);
  await openMore(page);
  await expect(page.locator('#summary')).toBeHidden();
  await expect(page.locator('#tags')).toBeHidden();

  await fill(page, '#title', 'abc def');
  await page.locator('#collection').selectOption('diary');
  await expect(page.locator('.ProseMirror h2').first()).toHaveText('회사');
  await expect(page.locator('#message')).toHaveValue(`Add diary: ${today}`);

  await editorEnd(page);
  await page.keyboard.insertText('쓴 글');
  await page.locator('#collection').selectOption('study');
  await expect(page.locator('.ProseMirror')).toContainText('쓴 글');
  await expect(page.locator('#message')).toHaveValue(`Add study: ${today}-abc-def`);
  expect((await sent()).map((r) => r.path)).toEqual(['/api/list?collection=work', '/api/list?collection=diary', '/api/list?collection=study']);
});

test('같은 날짜 일기는 새로 만들지 않음', async ({ page }) => {
  await open(page, '/write/?new=diary&date=2026-11-27', 'GOOD');
  await fill(page, '#title', '중복');
  await page.locator('#save').click();
  await expect(page.locator('#status')).toHaveText('그 날짜 일기 존재 · 해당 일기의 수정 버튼 사용');
  await expect(page.locator('#status')).toHaveClass(/bad/);
  expect(await sent()).toEqual([]);
});

test('일기 수정 - 불러와서 고치고 sha 와 함께 저장, 위치를 바꾸면 새 글', async ({ page }) => {
  const reqs = await open(page, '/write/?edit=diary/2026-11-27', 'GOOD');
  expect(reqs.map((r) => r.path)).toEqual(['/api/session', '/api/file?path=src%2Fcontent%2Fdiary%2F2026-11-27.md']);
  await expect(page.locator('#heading')).toHaveText('Edit');
  await expect(page.locator('#title')).toHaveValue('시연기획');
  await expect(page.locator('#date-open')).toHaveText('2026-11-27');
  await expect(page.locator('#message')).toHaveValue('Update diary: 2026-11-27');

  await fill(page, '#title', '시연기획 2');
  await editorEnd(page);
  await page.keyboard.insertText(' 추가');
  const [save] = await saveAndGet(page);
  expect(save.body).toEqual({
    collection: 'diary',
    slug: '2026-11-27',
    title: '시연기획 2',
    date: '2026-11-27',
    summary: '',
    tags: [],
    body: '## 회사\n\n시연 준비 추가\n',
    message: 'Update diary: 2026-11-27',
    sha: 'sha-old',
  });

  await page.locator('#collection').selectOption('work');
  await expect(page.locator('#heading')).toHaveText('Write');
  await expect(page.locator('#message')).toHaveValue('Add work: 2026-11-27');
  await expect(page.locator('.ProseMirror')).toContainText('시연 준비 추가');
});

test('글 수정 - 따옴표 제목·요약·태그를 되살려 그대로 저장', async ({ page }) => {
  await open(page, '/write/?edit=posts/2026-10-01-old', 'GOOD');
  await expect(page.locator('#title')).toHaveValue('Old "quoted" post');
  const [save] = await saveAndGet(page);
  expect(save.body).toEqual({
    collection: 'posts',
    slug: '2026-10-01-old',
    title: 'Old "quoted" post',
    date: '2026-10-01',
    summary: '옛 요약',
    tags: ['a', 'b c'],
    body: '본문 **굵게**\n',
    message: 'Update posts: 2026-10-01-old',
    sha: 'sha-old',
  });
});

test('없는 글을 수정하러 오면 안내', async ({ page }) => {
  await open(page, '/write/?edit=posts/none', 'GOOD');
  await expect(page.locator('#status')).toHaveText('불러오기 실패 · 주소 확인 필요');
});

test('이미지를 끌어다 놓으면 올리고 본문에 넣음', async ({ page }) => {
  await open(page, '/write/?new=study', 'GOOD');
  await fill(page, '#title', 'img');
  await page.locator('.ProseMirror').evaluate((pm) => {
    const bytes = Uint8Array.from(atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=='), (c) => c.charCodeAt(0));
    const dt = new DataTransfer();
    dt.items.add(new File([bytes], 'My Pic.png', { type: 'image/png' }));
    const r = pm.getBoundingClientRect();
    pm.dispatchEvent(new DragEvent('drop', { dataTransfer: dt, clientX: r.left + 20, clientY: r.top + 20, bubbles: true, cancelable: true }));
  });
  await expect(page.locator('#status')).toHaveText('My Pic.png 업로드 완료');
  const upload = (await sent()).find((r) => r.path === '/api/upload');
  expect(upload?.body).toEqual({ name: 'My Pic.png', type: 'image/png', data: 'len:96' });
  const [save] = await saveAndGet(page);
  expect(save.body?.body).toBe('![My Pic](/art/2026-11-30-pic.png)\n\n## 학습 내용\n\n## 핵심 정리\n\n## 실습\n\n## 참고 자료\n');
});

test('/ 명령 목록 - 방향키·걸러내기·Tab·Esc·마우스', async ({ page }) => {
  await open(page, '/write/?new=study', 'GOOD');
  await editorEnd(page);
  await page.keyboard.insertText('/');
  await expect(items(page)).toHaveCount(12);
  await expect(items(page).nth(0)).toHaveClass(/on/);
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowUp');
  await expect(items(page).nth(1)).toHaveClass(/on/);

  await page.keyboard.insertText('번호');
  await expect(items(page)).toHaveText(['1.번호 목록']);
  await page.keyboard.press('Enter');
  await page.keyboard.insertText('첫 항목');
  await page.keyboard.press('Enter');
  await page.keyboard.press('Enter');

  await page.keyboard.insertText('/없는명령');
  await expect(page.locator('.wr-pop .wr-pop-empty')).toHaveText('결과 없음');
  await page.keyboard.press('Escape');
  await expect(page.locator('.wr-pop')).toHaveCount(0);
  await page.keyboard.press('Enter');

  await page.keyboard.insertText('/h3');
  await page.keyboard.press('Tab');
  await page.keyboard.insertText('제목3');
  await page.keyboard.press('Enter');
  await page.keyboard.insertText('/구분');
  await items(page).first().click();
  await page.keyboard.insertText('/표');
  await page.keyboard.press('Enter');

  const [save] = await saveAndGet(page);
  const body = String(save.body?.body);
  expect(body).toContain('1. 첫 항목');
  expect(body).toContain('/없는명령');
  expect(body).toContain('### 제목3');
  expect(body).toContain('\n---\n');
  expect(body).toContain('| &nbsp; | &nbsp; | &nbsp; |\n| ------ | ------ | ------ |');
});

test('이모지 - /이모지 명령(마우스·Enter), :자동완성', async ({ page }) => {
  await open(page, '/write/?new=study', 'GOOD');
  await editorEnd(page);
  await page.keyboard.insertText('/이모');
  await expect(items(page)).toHaveText(['😀이모지']);
  await items(page).first().click();
  await expect(page.locator('.wr-emoji')).toBeVisible();
  await expect(page.locator('.wr-emoji-search')).toBeFocused();
  await pickEmoji(page);
  await expect(page.locator('.wr-emoji')).toHaveCount(0);

  await page.keyboard.press('Enter');
  await page.keyboard.insertText('/이모');
  await expect(items(page)).toHaveCount(1);
  await page.keyboard.press('Enter');
  await expect(page.locator('.wr-emoji')).toBeVisible();
  // 방금 쓴 것이 최근 탭에
  await expect(page.locator('.wr-emoji-tabs .on')).toHaveAttribute('data-g', '-1');
  await pickEmoji(page);

  await editorEnd(page);
  await page.keyboard.insertText(' :하트');
  await expect(items(page)).toHaveCount(8);
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await page.keyboard.insertText(' 10:30 ');
  await expect(page.locator('.wr-pop')).toHaveCount(0);
  await page.keyboard.insertText(':zzzzqq');
  await expect(page.locator('.wr-pop .wr-pop-empty')).toHaveText('결과 없음');
  await page.keyboard.press('Escape');

  const [save] = await saveAndGet(page);
  expect(save.body?.body).toBe('## 학습 내용\n\n## 핵심 정리\n\n## 실습\n\n## 참고 자료\n\n😀\n\n😀 😍 10:30 :zzzzqq\n');
});

test('이모지 판 - 최근·탭·검색·Enter·Esc·열고 닫기', async ({ page }) => {
  await open(page, '/write/?new=study', 'GOOD', ['🍎', '🚀']);
  await editorEnd(page);
  const panel = page.locator('.wr-emoji');
  const cells = panel.locator('[data-u]');

  await page.locator('#emoji-open').click();
  await expect(panel.locator('.wr-emoji-tabs .on')).toHaveAttribute('data-g', '-1');
  await expect(cells).toHaveCount(2);

  await panel.locator('[data-g="4"]').click();
  await expect(cells.first()).toHaveText('🍇');

  await page.keyboard.insertText('rocket');
  await expect(panel.locator('.wr-emoji-tabs .on')).toHaveCount(0);
  await expect(cells).toHaveCount(4);
  await page.keyboard.press('Enter');
  await expect(panel).toHaveCount(0);
  await expect(page.locator('.ProseMirror')).toBeFocused();
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('wr_emoji_recent')!)[0])).toBe('🧑‍🚀');

  await page.locator('#emoji-open').click();
  await expect(cells).toHaveCount(3);
  await page.keyboard.insertText('없는검색어zz');
  await expect(panel.locator('.wr-pop-empty')).toHaveText('결과 없음');
  await page.keyboard.press('Escape');
  await expect(panel).toHaveCount(0);

  await page.locator('#emoji-open').click();
  await expect(panel).toBeVisible();
  await page.locator('#emoji-open').click();
  await expect(panel).toHaveCount(0);

  await page.locator('#emoji-open').click();
  await page.locator('#title').click();
  await expect(panel).toHaveCount(0);

  const [save] = await saveAndGet(page);
  expect(save.body?.body).toBe('## 학습 내용\n\n## 핵심 정리\n\n## 실습\n\n## 참고 자료\n\n🧑‍🚀\n');
});

test('깃허브 토큰이 갱신되면 새 세션으로 바꿔 끼움', async ({ page }) => {
  await open(page, '/write/?new=posts', 'RENEW');
  expect(await page.evaluate(() => localStorage.getItem('gw_session'))).toBe('RENEWED');
});

test('로그아웃', async ({ page }) => {
  await open(page, '/write/?new=posts', 'GOOD');
  await page.locator('#logout').click();
  await expect(page.locator('#gate')).toBeVisible();
  expect(page.url()).toBe('http://localhost:4330/write/');
  expect(await page.evaluate(() => [localStorage.getItem('gw_session'), localStorage.getItem('gw')])).toEqual([null, null]);
  expect((await sent()).map((r) => `${r.method} ${r.path}`)).toContain('POST /auth/logout');
});
