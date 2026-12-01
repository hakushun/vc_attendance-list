import type { Page } from '@playwright/test';
import { test as base, expect } from '@playwright/test';
import { PASSWORD } from './constants';
import { clearEmulators } from './emulator';

// テストごとにエミュレーターのデータを空にしてから始める
export const test = base.extend<{ cleanEmulators: void }>({
  cleanEmulators: [
    async ({}, use) => {
      await clearEmulators();
      await use();
    },
    { auto: true },
  ],
});
export { expect };

export const login = async (page: Page, email: string): Promise<void> => {
  await page.goto('/login');
  await page.locator('#email').fill(email);
  await page.locator('#password').fill(PASSWORD);
  await page.getByRole('button', { name: 'Login' }).click();
  await expect(page.getByRole('heading', { name: 'イベント一覧' })).toBeVisible();
};
