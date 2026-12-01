import { defineConfig, devices } from '@playwright/test';
import { ADMIN_UID, PROJECT_ID } from './e2e/support/constants';

// E2E は firebase emulators:exec の中で実行する（npm run test:e2e）。エミュレーターは渡したコマンドが
// 終わるまで動き続けるため、Playwright の全体を外側から包む
export default defineConfig({
  testDir: './e2e',
  // テストは 1 つのエミュレーターのデータを共有し、テストごとに全件を消すため、並列に実行しない。
  // 並列にするなら、テストごとに ID を分けて全件を消す後片付けをやめてからにする
  workers: 1,
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  reporter: process.env.CI ? [['github'], ['list']] : 'list',
  use: {
    // 127.0.0.1 で開くと initFirebase.ts の localhost の条件を満たさず、エラーも出ないまま本番の設定で動く
    baseURL: 'http://localhost:3000',
    // 日付を扱う画面があるため、unit・browser のテストと同じく日本の時刻に固定する
    timezoneId: 'Asia/Tokyo',
    locale: 'ja-JP',
    // build で作られる Service Worker のキャッシュで古い画面が出ないようにする
    serviceWorkers: 'block',
    trace: 'retain-on-failure',
  },
  // ブラウザごとの違いは Vitest Browser Mode のテストで確かめているため、E2E は Chromium だけで実行する
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    // next dev はページの初回のコンパイルが遅くタイムアウトしやすいため、build して next start で動かす。
    // NEXT_PUBLIC_* は build の時点で埋め込まれるため、E2E 用の値で毎回 build する
    command: 'npm run build && npm run start',
    url: 'http://localhost:3000',
    // 手元で動いている next dev（本番の Firebase に繋がる）を使い回さない
    reuseExistingServer: false,
    timeout: 300_000,
    env: {
      NEXT_PUBLIC_USE_FIREBASE_EMULATOR: 'true',
      // demo- で始まるプロジェクト ID は実在のプロジェクトに接続しない。エミュレーターの --project と揃える
      NEXT_PUBLIC_FIREBASE_PROJECT_ID: PROJECT_ID,
      NEXT_PUBLIC_FIREBASE_PUBLIC_API_KEY: 'demo-api-key',
      NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN: `${PROJECT_ID}.firebaseapp.com`,
      NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET: `${PROJECT_ID}.appspot.com`,
      NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID: '000000000000',
      NEXT_PUBLIC_FIREBASE_APP_ID: 'demo-app-id',
      NEXT_PUBLIC_ADMIN_USER_ID: ADMIN_UID,
    },
  },
});
