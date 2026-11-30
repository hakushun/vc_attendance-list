import { fileURLToPath } from 'node:url';
import { playwright } from '@vitest/browser-playwright';
import type { BrowserCommand } from 'vitest/node';
import { defineConfig } from 'vitest/config';

type EmulateMediaOptions = {
  reducedMotion?: 'reduce' | 'no-preference' | null;
  forcedColors?: 'active' | 'none' | null;
};

// Vitest の page には emulateMedia が無いため、Playwright の page.emulateMedia() を呼ぶコマンドを用意する
const emulateMedia: BrowserCommand<[EmulateMediaOptions]> = async ({ page }, options) => {
  await page.emulateMedia(options);
};

const BROWSER_TEST = 'src/**/__tests__/**/*.browser.test.tsx';

export default defineConfig({
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  test: {
    // 各テストファイルで describe / it / expect を import する形にすると、Jest からの移行で全テストファイルを
    // 書き換えることになるため、Jest と同じくグローバルに置く
    globals: true,
    env: {
      // setSystemTime() で時刻を固定しても、「今日」が何日かは TZ で決まる。CI（UTC）と手元（JST）で日付が変わる時刻が
      // 9 時間ずれ、日付の境界のテストが実行環境によって結果を変えるため、利用者のいる日本の時刻に固定する
      TZ: 'Asia/Tokyo',
    },
    coverage: {
      provider: 'v8',
      include: ['src/**/*.{ts,tsx}'],
      reporter: ['text-summary', 'html'],
    },
    // setupFiles はルートに置かない。extends: true は配列を上書きせずつなげるため、ルートに置くと browser にも
    // Firebase のモック（src/setupTests.ts）が読み込まれる
    projects: [
      {
        // extends: true が無いと、globals・env.TZ・alias のようなルートの設定を引き継がない
        extends: true,
        test: {
          name: 'unit',
          // 全体を jsdom にしない。DOM を使うのは SheetJS の table_to_book を通すテストだけで、
          // コンポーネントは renderToStaticMarkup の文字列で検証しているため。DOM が要るファイルだけ先頭の
          // `@vitest-environment jsdom` で切り替える
          environment: 'node',
          include: ['src/**/__tests__/**/?(*.)+(spec|test).{ts,tsx,js}'],
          // ルールのテストはエミュレーターが要るため、npm run test:rules（vitest.rules.config.mts）でだけ実行する
          exclude: [BROWSER_TEST, 'src/rules/__tests__/**'],
          setupFiles: ['./src/setupTests.ts'],
        },
      },
      {
        extends: true,
        // 依存の事前バンドルを実行中に見つけると、Vite がページを読み込み直し、読み込み中のテストが失敗する。
        // CI はキャッシュが無く毎回これが起きるため、テストが使う依存を先にバンドルしておく
        optimizeDeps: {
          include: [
            'clsx',
            'dayjs',
            'react',
            'react-dom',
            'react-dom/client',
            'react/jsx-dev-runtime',
            'vitest-browser-react',
            'xlsx',
          ],
        },
        test: {
          name: 'browser',
          include: [BROWSER_TEST],
          setupFiles: ['./src/setupBrowserTests.ts'],
          browser: {
            enabled: true,
            headless: true,
            provider: playwright({
              // 日付を扱うテストのために、ブラウザの TZ も unit と同じく日本の時刻に固定する
              contextOptions: { timezoneId: 'Asia/Tokyo' },
            }),
            // フォーカスや <dialog>・popover の挙動はブラウザごとに違いが出るため、対応ブラウザ（Chrome・Safari）に
            // 当たる 2 つで確かめる。Firefox は対応ブラウザから外したため実行しない
            instances: [{ browser: 'chromium' }, { browser: 'webkit' }],
            commands: { emulateMedia },
          },
        },
      },
    ],
  },
});
