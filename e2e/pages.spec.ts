// 페이지 점검 - 콘솔 오류, 좁은 화면 가로 넘침, 카드 높이, 로그인했을 때만 보이는 입구
import { expect, test, type Page } from '@playwright/test';

const PAGES = ['/', '/projects/ai-assistant/', '/projects/doc-agent/', '/blog/', '/posts/', '/study/', '/work/', '/diary/', '/diary/2026-11-27/'];

function collectErrors(page: Page) {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  return errors;
}

test('콘솔 오류 없음', async ({ page }) => {
  const errors = collectErrors(page);
  for (const path of PAGES) {
    await page.goto(path);
    await page.waitForLoadState('networkidle');
  }
  expect(errors).toEqual([]);
});

for (const width of [320, 390, 768]) {
  test(`${width}px 에서 가로로 넘치지 않음`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    for (const path of PAGES) {
      await page.goto(path);
      await page.waitForLoadState('networkidle');
      // 스크롤바 자리를 뺀 보이는 폭보다 넓으면 옆으로 밀림
      const [scroll, client] = await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
      expect(scroll, path).toBeLessThanOrEqual(client);
    }
  });
}

test('카드 높이 - 2열이면 전부 같게, 한 열이면 제각각', async ({ page }) => {
  const heights = () => page.locator('.pf .card').evaluateAll((cards) => cards.map((c) => (c as HTMLElement).offsetHeight));

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await page.waitForLoadState('networkidle');
  const wide = await heights();
  expect(wide.length).toBeGreaterThan(2);
  expect(new Set(wide).size).toBe(1);

  await page.setViewportSize({ width: 390, height: 844 });
  await expect.poll(async () => new Set(await heights()).size).toBeGreaterThan(1);
});

test('로그인 표시가 있고 세션이 맞을 때만 쓰기·수정 입구', async ({ page }) => {
  const count = async (path: string, session: string | null, mark: boolean) => {
    await page.goto('/posts/');
    await page.evaluate(
      ([s, m]) => {
        localStorage.clear();
        if (s) localStorage.setItem('gw_session', s);
        if (m) localStorage.setItem('gw', '1');
      },
      [session, mark] as const,
    );
    await page.goto(path);
    await page.waitForLoadState('networkidle');
    return [await page.locator('.edit-link').count(), await page.locator('.h3-note.writable').count()];
  };
  expect(await count('/blog/', null, false)).toEqual([0, 0]);
  expect(await count('/blog/', 'GOOD', true)).toEqual([0, 3]);
  expect(await count('/diary/2026-11-27/', 'GOOD', true)).toEqual([1, 0]);
  expect(await count('/blog/', 'EXPIRED', true)).toEqual([0, 0]);
  expect(await page.evaluate(() => localStorage.getItem('gw'))).toBeNull();
  expect(await count('/blog/', 'GOOD', false)).toEqual([0, 0]);
});
