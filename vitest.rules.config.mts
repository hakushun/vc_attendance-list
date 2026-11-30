import { defineConfig } from 'vitest/config';

// Firestore のセキュリティルールのテスト。npm run test:rules がエミュレーターを起動してから、この設定で実行する。
// vitest.config.mts の test.projects に入れない。npm test はエミュレーターを起動しないため、毎回失敗するから。
// setupFiles も持たせない。src/setupTests.ts は firebase/* をモックに置き換えるため、書き込みがエミュレーターに
// 届かないまま通ってしまう
export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    // 別の設定ファイルは vitest.config.mts の include を引き継がず、既定ではすべての *.test.* が対象になる
    include: ['src/rules/__tests__/**/*.rules.test.ts'],
    // ルールのテストは 1 つのエミュレーターのデータを共有し、テストごとに全件を消すため、並列に実行しない
    fileParallelism: false,
  },
});
