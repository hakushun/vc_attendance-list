import { readFileSync } from 'node:fs';
import type { RulesTestEnvironment } from '@firebase/rules-unit-testing';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
} from '@firebase/rules-unit-testing';
import { deleteDoc, doc, getDoc, setDoc, setLogLevel } from 'firebase/firestore';

// demo- で始まるプロジェクト ID は、実在のプロジェクトのリソースに接続しない
const PROJECT_ID = 'demo-vc-attendance';
const ADMIN = 'gWGFZShxTVZieKGPDTGELbC8Ser2';
const ALICE = 'alice';
const BOB = 'bob';
const EVENT_ID = 'event1';

const attendanceOf = (userId: string) => ({
  userId,
  occupation: 'working',
  name: userId,
  part: 'Vn',
  comment: '',
  attendances: [{ dateId: 'd1', attendance: 'presence', remark: '' }],
});

let env: RulesTestEnvironment;

const dbAs = (uid: string | null) =>
  (uid ? env.authenticatedContext(uid) : env.unauthenticatedContext()).firestore();

// ルールを通さずにデータを置く
const seed = async (path: string, data: Record<string, unknown>) => {
  await env.withSecurityRulesDisabled(async (context) => {
    await setDoc(doc(context.firestore(), path), data);
  });
};

beforeAll(async () => {
  // 拒否されることを確かめるテストでも、SDK が拒否のたびにエラーのログを出し、結果が読みにくくなるため止める
  setLogLevel('silent');
  env = await initializeTestEnvironment({
    projectId: PROJECT_ID,
    firestore: { rules: readFileSync('firestore.rules', 'utf8') },
  });
});

afterAll(async () => {
  await env.cleanup();
});

beforeEach(async () => {
  await env.clearFirestore();
});

describe('ログインしていない人', () => {
  it.each([
    `events/${EVENT_ID}`,
    `parts/${EVENT_ID}`,
    `practices/${EVENT_ID}/practice/d1`,
    `roles/${EVENT_ID}`,
    `programs/${EVENT_ID}`,
    `attendances/${EVENT_ID}/attendance/${ALICE}`,
  ])('%s を読めず、書けない', async (path) => {
    await seed(path, { userId: ALICE });
    const db = dbAs(null);
    await assertFails(getDoc(doc(db, path)));
    await assertFails(setDoc(doc(db, path), { userId: ALICE }));
    await assertFails(deleteDoc(doc(db, path)));
  });
});

describe('イベントと、イベントに付随するデータ', () => {
  it.each([
    `events/${EVENT_ID}`,
    `parts/${EVENT_ID}`,
    `practices/${EVENT_ID}/practice/d1`,
    `roles/${EVENT_ID}`,
    `programs/${EVENT_ID}`,
  ])(
    '%s は、ログインしていれば誰でも読み・作成・更新でき、削除は管理者だけができる',
    async (path) => {
      const db = dbAs(ALICE);
      await assertSucceeds(setDoc(doc(db, path), { title: '作成' }));
      await assertSucceeds(setDoc(doc(db, path), { title: '更新' }, { merge: true }));
      await assertSucceeds(getDoc(doc(db, path)));
      await assertFails(deleteDoc(doc(db, path)));
      await assertSucceeds(deleteDoc(doc(dbAs(ADMIN), path)));
    },
  );

  it('乗り番は、他人のキーも含めて誰でも書き換えられる', async () => {
    await seed(`roles/${EVENT_ID}`, { [BOB]: { userId: BOB, program1: '1st' } });
    await assertSucceeds(
      setDoc(
        doc(dbAs(ALICE), `roles/${EVENT_ID}`),
        { [BOB]: { userId: BOB, program1: '2nd' } },
        { merge: true },
      ),
    );
  });
});

describe('出欠', () => {
  const path = (userId: string) => `attendances/${EVENT_ID}/attendance/${userId}`;

  it('ログインしていれば、誰の出欠でも読める', async () => {
    await seed(path(BOB), attendanceOf(BOB));
    await assertSucceeds(getDoc(doc(dbAs(ALICE), path(BOB))));
  });

  it('本人は、自分の出欠を作成・更新・削除できる', async () => {
    const db = dbAs(ALICE);
    await assertSucceeds(setDoc(doc(db, path(ALICE)), attendanceOf(ALICE)));
    await assertSucceeds(
      setDoc(doc(db, path(ALICE)), { ...attendanceOf(ALICE), comment: '更新' }, { merge: true }),
    );
    await assertSucceeds(deleteDoc(doc(db, path(ALICE))));
  });

  it('自分の場所でも、データの userId が他人なら書けない', async () => {
    await assertFails(setDoc(doc(dbAs(ALICE), path(ALICE)), attendanceOf(BOB)));
  });

  it('他人の出欠の場所には、データの userId を自分にしても作成・上書きできない', async () => {
    const db = dbAs(ALICE);
    await assertFails(setDoc(doc(db, path(BOB)), attendanceOf(ALICE)));

    await seed(path(BOB), attendanceOf(BOB));
    await assertFails(setDoc(doc(db, path(BOB)), attendanceOf(ALICE)));
    await assertFails(setDoc(doc(db, path(BOB)), attendanceOf(ALICE), { merge: true }));
    await assertFails(setDoc(doc(db, path(BOB)), attendanceOf(BOB), { merge: true }));
  });

  it('他人の出欠は削除できない', async () => {
    await seed(path(BOB), attendanceOf(BOB));
    await assertFails(deleteDoc(doc(dbAs(ALICE), path(BOB))));
  });

  it('管理者は、日付の追加・削除のために他人の出欠を書き換え・削除できる', async () => {
    await seed(path(BOB), attendanceOf(BOB));
    const db = dbAs(ADMIN);
    await assertSucceeds(
      setDoc(
        doc(db, path(BOB)),
        {
          ...attendanceOf(BOB),
          attendances: [
            { dateId: 'd1', attendance: 'presence', remark: '' },
            { dateId: 'd2', attendance: 'presence', remark: '' },
          ],
        },
        { merge: true },
      ),
    );
    await assertSucceeds(deleteDoc(doc(db, path(BOB))));
  });
});

describe('今のアプリが使わない場所', () => {
  it.each([
    `attendances/${EVENT_ID}/attendance/${ALICE}/attendances/d1`,
    `covids/${EVENT_ID}/dates/d1/covid/${ALICE}`,
    'users/alice',
  ])('%s には、本人の userId でも書けない', async (path) => {
    await assertFails(setDoc(doc(dbAs(ALICE), path), { userId: ALICE }));
  });
});
