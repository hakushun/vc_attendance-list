import type { Page } from '@playwright/test';
import * as XLSX from 'xlsx';
import { readFileSync } from 'node:fs';
import type { Attendance, AttendanceType } from '../src/redux/modules/app/attendance';
import { SPRING_CONCERT, seedAttendance, seedEvent } from './support/data';
import { createUser } from './support/emulator';
import { expect, login, test } from './support/fixtures';

const MEMBER = { uid: 'member', email: 'member@example.com' };
const [DAY1, DAY2] = SPRING_CONCERT.dates;

const table = (page: Page) => page.locator('#xlsx_table');
const rowOf = (page: Page, name: string) =>
  table(page)
    .locator('tbody tr')
    .filter({ has: page.getByText(name, { exact: true }) });
const cellOf = (page: Page, name: string, dateId: string) =>
  rowOf(page, name).locator(`td[data-columns="${dateId}"]`);
// 〇 / × は文字を視覚的に隠したラベルで、input も 1px に縮めているため、input を包むラベルを押して選ぶ
const radio = (page: Page, dateId: string, value: AttendanceType) =>
  page.locator(`input[name="attendance-${dateId}"][value="${value}"]`);
const choose = (page: Page, dateId: string, value: AttendanceType) =>
  radio(page, dateId, value).locator('xpath=..').click();

const openEvent = async (page: Page) => {
  await page.getByRole('link', { name: SPRING_CONCERT.title }).click();
  await expect(
    page.getByRole('heading', { name: `${SPRING_CONCERT.title}の出欠表` }),
  ).toBeVisible();
};

test.beforeEach(async () => {
  await createUser(MEMBER.uid, MEMBER.email);
  await seedEvent(SPRING_CONCERT);
});

test('出欠を作成すると出欠表に選んだとおりの記号が出て、自分の名前から編集・削除できる', async ({
  page,
}) => {
  await login(page, MEMBER.email);
  await openEvent(page);

  await page.getByRole('button', { name: '出欠作成' }).click();
  await page.locator('#attendance_occupation').selectOption('working');
  await page.locator('#attendance_part').selectOption('Vn');
  await page.locator('#attendance_name').fill('山田太郎');
  await choose(page, DAY1.id, 'late');
  await page.locator(`#attendance_remark-${DAY1.id}`).fill('30分遅れ');
  await page.getByRole('button', { name: '出欠の作成' }).click();

  // 備考がある出欠は、記号がボタンになり、備考は押すと開く吹き出しに入る
  await expect(cellOf(page, '山田太郎', DAY1.id).getByRole('button')).toHaveText('遅刻');
  await expect(cellOf(page, '山田太郎', DAY2.id)).toHaveText('○');

  // 自分の名前を押すと、登録済みの内容でフォームが開く
  await rowOf(page, '山田太郎').getByRole('button', { name: '山田太郎' }).click();
  await expect(radio(page, DAY1.id, 'late')).toBeChecked();
  await expect(radio(page, DAY2.id, 'presence')).toBeChecked();
  await expect(page.locator(`#attendance_remark-${DAY1.id}`)).toHaveValue('30分遅れ');
  await choose(page, DAY2.id, 'absence');
  await page.getByRole('button', { name: '出欠の更新' }).click();
  await expect(cellOf(page, '山田太郎', DAY2.id)).toHaveText('×');
  await expect(cellOf(page, '山田太郎', DAY1.id).getByRole('button')).toHaveText('遅刻');

  await rowOf(page, '山田太郎').getByRole('button', { name: '山田太郎' }).click();
  await page.getByRole('button', { name: '削除' }).click();
  await expect(rowOf(page, '山田太郎')).toHaveCount(0);
});

test.describe('出欠表の操作', () => {
  const attendanceOf = (
    userId: string,
    name: string,
    part: string,
    day1: Attendance['attendances'][number] = {
      dateId: DAY1.id,
      attendance: 'presence',
      remark: '',
    },
  ): Attendance => ({
    userId,
    occupation: 'working',
    name,
    part,
    comment: '',
    attendances: [day1, { dateId: DAY2.id, attendance: 'absence', remark: '' }],
  });

  test.beforeEach(async ({ page }) => {
    await seedAttendance(SPRING_CONCERT.id, attendanceOf('u-vn', 'バイオリンの人', 'Vn'));
    await seedAttendance(
      SPRING_CONCERT.id,
      attendanceOf('u-va', 'ビオラの人', 'Va', {
        dateId: DAY1.id,
        attendance: 'late',
        remark: '30分遅れ',
      }),
    );
    await seedAttendance(SPRING_CONCERT.id, attendanceOf('u-vc', 'チェロの人', 'Vc'));
    await login(page, MEMBER.email);
    await openEvent(page);
    // 列の非表示は、押した時点で画面にあるセルにだけ印を付ける。出欠が届く前に押すと、あとから描画された行が隠れない
    for (const name of ['バイオリンの人', 'ビオラの人', 'チェロの人']) {
      await expect(rowOf(page, name)).toBeVisible();
    }
  });

  test('パートで絞り込むと選んだパートの行だけが出て、すべて表示で元に戻る', async ({ page }) => {
    await page.getByRole('button', { name: 'パート', exact: true }).click();
    await page.getByRole('checkbox', { name: 'Va' }).check();
    await expect(rowOf(page, 'ビオラの人')).toBeVisible();
    await expect(rowOf(page, 'バイオリンの人')).toBeHidden();
    await expect(rowOf(page, 'チェロの人')).toBeHidden();

    await page.getByRole('button', { name: 'すべて表示' }).click();
    for (const name of ['バイオリンの人', 'ビオラの人', 'チェロの人']) {
      await expect(rowOf(page, name)).toBeVisible();
    }
  });

  test('列の非表示でその日付の列が隠れ、全列表示で元に戻る', async ({ page }) => {
    const headOfDay1 = table(page).locator(`th[data-columns="${DAY1.id}"]`);
    await page.getByRole('button', { name: '列の非表示' }).first().click();
    await expect(headOfDay1).toBeHidden();
    await expect(cellOf(page, 'ビオラの人', DAY1.id)).toBeHidden();
    await expect(cellOf(page, 'ビオラの人', DAY2.id)).toBeVisible();

    await page.getByRole('button', { name: '全列表示' }).click();
    await expect(headOfDay1).toBeVisible();
    await expect(cellOf(page, 'ビオラの人', DAY1.id)).toBeVisible();
  });

  test('export でダウンロードした Excel に、絞り込み・ハイライト・備考の表示に関係なく全員の出欠が入っている', async ({
    page,
  }) => {
    await page.getByRole('button', { name: 'パート', exact: true }).click();
    await page.getByRole('checkbox', { name: 'Va' }).check();
    await page.keyboard.press('Escape');
    // 行をハイライトし、備考を開いた状態にする
    const vaRow = rowOf(page, 'ビオラの人');
    await vaRow.locator('td').last().click();
    await vaRow.getByRole('button', { name: '遅刻' }).click();
    await expect(page.getByText('30分遅れ')).toBeVisible();

    page.once('dialog', (dialog) => dialog.accept());
    const downloadPromise = page.waitForEvent('download');
    await page.getByRole('button', { name: 'export' }).click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toBe('出欠表.xlsx');

    const workbook = XLSX.read(readFileSync(await download.path()));
    const rows = XLSX.utils.sheet_to_json<string[]>(workbook.Sheets[workbook.SheetNames[0]], {
      header: 1,
      defval: '',
    });
    const bodyRows = rows.filter((row) => ['Vn', 'Va', 'Vc'].includes(row[0]));
    expect(bodyRows.map((row) => row.slice(0, 2).concat(row.slice(3, 5)))).toEqual([
      ['Vn', 'バイオリンの人', '○', '×'],
      // 備考は、出欠の記号に続けて出力される
      ['Va', 'ビオラの人', '遅刻30分遅れ', '×'],
      ['Vc', 'チェロの人', '○', '×'],
    ]);
  });
});
