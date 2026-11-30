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
  },
});
