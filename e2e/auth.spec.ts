import { PASSWORD } from './support/constants';
import { getOobCodes } from './support/emulator';
import { expect, login, test } from './support/fixtures';

const EMAIL = 'new-member@example.com';

test('新規登録 → ログアウト → ログイン → パスワードリセットのメールを送る', async ({ page }) => {
  await page.goto('/signup');
  await page.locator('#email').fill(EMAIL);
  await page.locator('#password').fill(PASSWORD);
  await page.getByRole('button', { name: 'Sign Up' }).click();
  await expect(page.getByRole('heading', { name: 'イベント一覧' })).toBeVisible();

  await page.getByRole('button', { name: 'Logout' }).click();
  await expect(page).toHaveURL(/\/login$/);

  await login(page, EMAIL);

  await page.getByRole('button', { name: 'Logout' }).click();
  await expect(page).toHaveURL(/\/login$/);
  await page.getByRole('button', { name: 'パスワードリセット' }).click();
  const dialog = page.getByRole('dialog', { name: 'パスワードリセットフォーム' });
  await dialog.locator('#reset_email').fill(EMAIL);
  await dialog.getByRole('button', { name: 'リセットメールの送信' }).click();

  // エミュレーターは実際にはメールを送らない。入力したアドレス宛てにリセット用のコードが発行されたことで確かめる
  await expect
    .poll(async () =>
      (await getOobCodes()).some(
        (code) => code.email === EMAIL && code.requestType === 'PASSWORD_RESET',
      ),
    )
    .toBe(true);
  await expect(dialog).toBeHidden();
  // 失敗したときだけ、エラーのメッセージ（M3）がモーダルで開く
  await expect(page.getByRole('dialog')).toHaveCount(0);
});
