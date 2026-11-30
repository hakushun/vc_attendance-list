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
    // DOM を使うテストが無いため jsdom にしない。コンポーネントは renderToStaticMarkup の文字列で検証している
    environment: 'node',
    include: ['src/**/__tests__/**/?(*.)+(spec|test).{ts,tsx,js}'],
    setupFiles: ['./src/setupTests.ts'],
  },
});
