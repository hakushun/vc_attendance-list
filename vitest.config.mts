import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  test: {
    // 各テストファイルで describe / it / expect を import する形にすると、Jest からの移行で全テストファイルを
    // 書き換えることになるため、Jest と同じくグローバルに置く
    globals: true,
    // 全体を jsdom にしない。DOM を使うのは SheetJS の table_to_book を通すテストだけで、
    // コンポーネントは renderToStaticMarkup の文字列で検証しているため。DOM が要るファイルだけ先頭の
    // `@vitest-environment jsdom` で切り替える
    environment: 'node',
    include: ['src/**/__tests__/**/?(*.)+(spec|test).{ts,tsx,js}'],
    setupFiles: ['./src/setupTests.ts'],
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
  },
});
