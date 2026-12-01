import type { Attendance } from '../src/redux/modules/app/attendance';
import { ADMIN_UID, SUPERUSER_UID } from './support/constants';
import { SPRING_CONCERT, seedAttendance, seedEvent } from './support/data';
import { createUser } from './support/emulator';
import { expect, login, test } from './support/fixtures';

const ADMIN_EMAIL = 'admin@example.com';
const MEMBER = { uid: 'member', email: 'member@example.com' };
const NEW_DAY = '2099-04-18';

const memberAttendance: Attendance = {
  userId: MEMBER.uid,
  occupation: 'student',
  name: '佐藤花子',
  part: 'Va',
  comment: '',
  attendances: SPRING_CONCERT.dates.map((date) => ({
    dateId: date.id,
    attendance: 'presence',
    remark: '',
  })),
};

test.beforeEach(async () => {
  await createUser(ADMIN_UID, ADMIN_EMAIL);
  await createUser(MEMBER.uid, MEMBER.email);
  await seedEvent(SPRING_CONCERT);
  await seedAttendance(SPRING_CONCERT.id, memberAttendance);
});

test('管理者ではない superuser も、タイトルを編集して更新でき、他のメンバーの出欠には触らない', async ({
  page,
}) => {
  await createUser(SUPERUSER_UID, 'superuser@example.com');
  // 以前の更新が途中で失敗するなどして、イベントの日付と食い違ったままの出欠
  await seedAttendance(SPRING_CONCERT.id, {
    ...memberAttendance,
    userId: 'out-of-sync',
    name: '鈴木一郎',
    attendances: memberAttendance.attendances.slice(0, 1),
  });
  await login(page, 'superuser@example.com');
  await page.goto(`/event/${SPRING_CONCERT.id}`);
  const memberRow = page.locator('#xlsx_table tbody tr').filter({ hasText: '佐藤花子' });
  await expect(memberRow).toBeVisible();

  await page.getByRole('button', { name: 'イベント編集' }).click();
  // 日付の追加・削除は管理者だけができる
  await expect(page.getByRole('button', { name: '追加' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: '削除' })).toHaveCount(0);
  await page.locator('#event_title').fill('春の定期演奏会（改）');
  await page.getByRole('button', { name: '春の定期演奏会（改）の更新' }).click();

  // 更新が最後まで終わるとフォームが閉じる。途中で失敗するとフォームは開いたままになる
  await expect(page.locator('#event_title')).toBeHidden();
  // 他のメンバーの出欠を書き直そうとして拒否されると、エラーのメッセージがモーダルで開く
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByRole('heading', { name: '春の定期演奏会（改）の出欠表' })).toBeVisible();
  await expect(memberRow.locator('td[data-columns]')).toHaveText(['○', '○']);
});

test('一般のメンバーには「イベント編集」が出ない', async ({ page }) => {
  await login(page, MEMBER.email);
  await page.goto(`/event/${SPRING_CONCERT.id}`);
  await expect(
    page.getByRole('heading', { name: `${SPRING_CONCERT.title}の出欠表` }),
  ).toBeVisible();
  await expect(page.getByRole('button', { name: 'イベント編集' })).toHaveCount(0);
});

test('管理者はイベントを編集し、日付を追加・削除でき、他のメンバーの出欠にも日付が足し引きされる', async ({
  page,
}) => {
  await login(page, ADMIN_EMAIL);
  await page.goto(`/event/${SPRING_CONCERT.id}`);
  const table = page.locator('#xlsx_table');
  const memberRow = table.locator('tbody tr').filter({ hasText: '佐藤花子' });

  await page.getByRole('button', { name: 'イベント編集' }).click();
  await page.locator('#event_title').fill('春の定期演奏会（改）');
  await page.getByRole('button', { name: '追加' }).click();
  await page.locator('#event_day-2').fill(NEW_DAY);
  await page.locator('#event_time-2').fill('10:00~12:00');
  await page.getByRole('button', { name: '春の定期演奏会（改）の更新' }).click();
  // 出欠表はリアルタイムの購読で先に変わるため、更新の処理が終わってフォームが閉じるのを待ってから次へ進む。
  // 待たずに「イベント編集」を押すと、開いたままのフォームを閉じる操作になる
  await expect(page.locator('#event_title')).toBeHidden();

  await expect(page.getByRole('heading', { name: '春の定期演奏会（改）の出欠表' })).toBeVisible();
  await expect(table.locator('thead th').filter({ hasText: NEW_DAY })).toBeVisible();
  // 日付を足すと、登録済みの全員の出欠に、新しい日付が「出席」で足される
  await expect(memberRow.locator('td[data-columns]')).toHaveText(['○', '○', '○']);

  await page.getByRole('button', { name: 'イベント編集' }).click();
  await page.getByRole('button', { name: '削除' }).click();
  await page.getByRole('button', { name: '春の定期演奏会（改）の更新' }).click();
  await expect(page.locator('#event_title')).toBeHidden();

  await expect(table.locator('thead th').filter({ hasText: NEW_DAY })).toHaveCount(0);
  await expect(memberRow.locator('td[data-columns]')).toHaveText(['○', '○']);
});
