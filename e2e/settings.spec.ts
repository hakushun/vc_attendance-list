import type { Page } from '@playwright/test';
import { PARTS, SPRING_CONCERT, seedEvent } from './support/data';
import { createUser } from './support/emulator';
import { expect, login, test } from './support/fixtures';

// 設定の入力欄は、日付・パート・曲目の ID ごとに値を持つ。テストデータの ID は - を含む（e2e/support/data.ts）
const MEMBER = { uid: 'member', email: 'member@example.com' };
const [DAY1, DAY2] = SPRING_CONCERT.dates;

const openSetting = async (page: Page, tab: string) => {
  await page.getByRole('button', { name: '設定' }).click();
  await page.getByRole('tab', { name: tab }).click();
};

test.beforeEach(async ({ page }) => {
  await createUser(MEMBER.uid, MEMBER.email);
  await seedEvent(SPRING_CONCERT);
  await login(page, MEMBER.email);
  await page.goto(`/event/${SPRING_CONCERT.id}`);
  await expect(
    page.getByRole('heading', { name: `${SPRING_CONCERT.title}の出欠表` }),
  ).toBeVisible();
});

test('練習予定の入力は、入力した日付の練習予定にだけ反映される', async ({ page }) => {
  await openSetting(page, '練習予定');
  // 日付ごとの入力欄は折りたたまれている
  await page.getByText(`${DAY2.day}の予定`).click();
  await page.locator(`[id="category-${DAY2.id}"]`).fill('分奏');
  await page.locator(`[id="name1-${DAY2.id}"]`).fill('市民会館');
  await page.getByRole('button', { name: '練習予定の登録' }).click();

  const head = (dateId: string) => page.locator(`#xlsx_table th[data-columns="${dateId}"]`);
  await expect(head(DAY2.id)).toContainText('分奏');
  await expect(head(DAY1.id)).not.toContainText('分奏');

  await head(DAY2.id).getByRole('button').click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toContainText('市民会館');
  await dialog.getByRole('button', { name: '閉じる' }).first().click();
  await head(DAY1.id).getByRole('button').click();
  await expect(dialog).not.toContainText('市民会館');
});

test('パートの名前を変えると、そのパートだけが変わる', async ({ page }) => {
  const [vn, va] = PARTS;
  await openSetting(page, 'パート');
  await page.locator(`[id="part-${va.id}"]`).fill('Viola');
  await page.getByRole('button', { name: 'パートの登録' }).click();
  await expect(page.getByRole('heading', { name: 'パート 登録フォーム' })).toBeHidden();

  await page.getByRole('button', { name: 'パート', exact: true }).click();
  await expect(page.getByRole('checkbox', { name: 'Viola' })).toBeVisible();
  await expect(page.getByRole('checkbox', { name: vn.name })).toBeVisible();
  await expect(page.getByRole('checkbox', { name: va.name, exact: true })).toHaveCount(0);
});

test('プログラムを足して名前を入れると、出欠表の乗り番の選択肢に出る', async ({ page }) => {
  await openSetting(page, 'プログラム');
  await page.getByRole('button', { name: '追加' }).click();
  await page.getByRole('textbox').last().fill('交響曲第 9 番');
  await page.getByRole('button', { name: 'プログラムの登録' }).click();
  await expect(page.getByRole('heading', { name: 'プログラム 登録フォーム' })).toBeHidden();

  await expect(page.locator('select[name="role_program"] option')).toContainText([
    '乗り番',
    '交響曲第 9 番',
  ]);
});
