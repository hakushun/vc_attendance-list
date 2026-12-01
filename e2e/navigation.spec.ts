import type { Page } from '@playwright/test';
import { AUTUMN_CONCERT, SPRING_CONCERT, seedEvent } from './support/data';
import { createUser } from './support/emulator';
import { expect, login, test } from './support/fixtures';

const MEMBER = { uid: 'member', email: 'member@example.com' };

const spinner = (page: Page) => page.getByRole('progressbar', { name: '読み込み中' });
const eventHeading = (page: Page, title: string) =>
  page.getByRole('heading', { name: `${title}の出欠表` });
const openDialogs = (page: Page) => page.getByRole('dialog');

// スピナーは読み込みが速いと一瞬で消え、表示中を待ち受けて確かめると取りこぼす。
// ページが読み込まれる前から DOM を見張り、一度でも出たかを記録しておく
const watchSpinner = async (page: Page) => {
  await page.addInitScript(() => {
    const w = window as unknown as { spinnerSeen: boolean };
    w.spinnerSeen = false;
    const check = () => {
      if (document.querySelector('progress[aria-label="読み込み中"]')) w.spinnerSeen = true;
    };
    new MutationObserver(check).observe(document, { childList: true, subtree: true });
  });
};
const spinnerSeen = (page: Page) =>
  page.evaluate(() => (window as unknown as { spinnerSeen: boolean }).spinnerSeen);
const resetSpinnerSeen = (page: Page) =>
  page.evaluate(() => {
    (window as unknown as { spinnerSeen: boolean }).spinnerSeen = false;
  });

test.beforeEach(async ({ page }) => {
  await createUser(MEMBER.uid, MEMBER.email);
  await seedEvent(SPRING_CONCERT);
  await seedEvent(AUTUMN_CONCERT);
  await login(page, MEMBER.email);
});

test('練習の詳細のモーダルを開いたまま別のイベントへ移っても、ブラウザの戻るで移っても、モーダルが残らない', async ({
  page,
}) => {
  await page.goto(`/event/${SPRING_CONCERT.id}`);
  await page.getByRole('button', { name: new RegExp(SPRING_CONCERT.dates[0].day) }).click();
  await expect(openDialogs(page)).toHaveCount(1);

  // モーダルの外の画面は操作できないため、リンクをたどったときと同じクライアント側の遷移を router から起こす
  await page.evaluate((id) => {
    (window as unknown as { next: { router: { push: (url: string) => void } } }).next.router.push(
      `/event/${id}`,
    );
  }, AUTUMN_CONCERT.id);
  await expect(eventHeading(page, AUTUMN_CONCERT.title)).toBeVisible();
  await expect(openDialogs(page)).toHaveCount(0);

  await page.getByRole('button', { name: new RegExp(AUTUMN_CONCERT.dates[0].day) }).click();
  await expect(openDialogs(page)).toHaveCount(1);
  await page.goBack();
  await expect(eventHeading(page, SPRING_CONCERT.title)).toBeVisible();
  await expect(openDialogs(page)).toHaveCount(0);
});

test('ホーム・イベント詳細を開くと、読み込み中にスピナーが出て、読み込みが終わると消える', async ({
  page,
}) => {
  await watchSpinner(page);

  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'イベント一覧' })).toBeVisible();
  await expect(spinner(page)).toHaveCount(0);
  expect(await spinnerSeen(page)).toBe(true);

  await page.goto(`/event/${SPRING_CONCERT.id}`);
  await expect(eventHeading(page, SPRING_CONCERT.title)).toBeVisible();
  await expect(spinner(page)).toHaveCount(0);
  expect(await spinnerSeen(page)).toBe(true);
});

// パートの設定は、開いただけでは読み込みが無く、登録の処理中にスピナーを出す
test('設定でパートを登録すると、処理中にスピナーが出て、終わると消える', async ({ page }) => {
  await watchSpinner(page);
  await page.goto(`/event/${SPRING_CONCERT.id}`);
  await expect(eventHeading(page, SPRING_CONCERT.title)).toBeVisible();
  await resetSpinnerSeen(page);

  await page.getByRole('button', { name: '設定' }).click();
  await page.getByRole('tab', { name: 'パート' }).click();
  await expect(page.getByRole('heading', { name: 'パート 登録フォーム' })).toBeVisible();
  await page.getByRole('button', { name: 'パートの登録' }).click();

  await expect(page.getByRole('heading', { name: 'パート 登録フォーム' })).toBeHidden();
  await expect(spinner(page)).toHaveCount(0);
  expect(await spinnerSeen(page)).toBe(true);
});

test('ホームからイベント詳細へ移ると main にフォーカスが移って枠線は出ず、続けて Tab を押すと次の要素にフォーカスリングが出る', async ({
  page,
}) => {
  await page.goto('/');
  await page.getByRole('link', { name: SPRING_CONCERT.title }).click();
  await expect(eventHeading(page, SPRING_CONCERT.title)).toBeVisible();

  const main = page.locator('main#main');
  await expect(main).toBeFocused();
  // :focus-visible では確かめない。main:focus に枠線を付ける CSS が入っても :focus-visible は false のままで、
  // 枠線が出るようになった回帰を見逃すため、実際に描かれる枠線を見る
  const outline = await main.evaluate((element) => {
    const style = getComputedStyle(element);
    return { style: style.outlineStyle, width: style.outlineWidth };
  });
  expect(outline.style === 'none' || outline.width === '0px').toBe(true);

  await page.keyboard.press('Tab');
  const focused = page.locator(':focus');
  await expect(focused).not.toHaveCount(0);
  const ring = await focused.evaluate((element) => {
    const style = getComputedStyle(element);
    return { style: style.outlineStyle, width: style.outlineWidth };
  });
  expect(ring.style).not.toBe('none');
  expect(ring.width).not.toBe('0px');
});

test('各ページのタブのタイトルが「出欠さん」', async ({ page }) => {
  for (const path of ['/', `/event/${SPRING_CONCERT.id}`]) {
    await page.goto(path);
    await expect(page).toHaveTitle('出欠さん');
  }
  await page.getByRole('button', { name: 'Logout' }).click();
  await expect(page).toHaveURL(/\/login$/);
  await expect(page).toHaveTitle('出欠さん');
  await page.goto('/signup');
  await expect(page).toHaveTitle('出欠さん');
});
