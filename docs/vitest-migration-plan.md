# Jest → Vitest 移行 / TypeScript 7 更新 実装計画書

作成日: 2026-11-30

## 1. 目的

- TypeScript 7 に上げられない状態を解消する。Dependabot の PR #32（typescript 5.9.3 → 7.0.2）は、`ts-jest@29.4.15`（最新版）の peerDependencies が `typescript: >=4.3 <7` のため `npm ci` の依存解決に失敗し、Vercel のビルドも失敗している
- ts-jest は TypeScript の JavaScript 向けコンパイラ API を使って変換する。TypeScript 7 はネイティブ実装になりこの API を持たないため、`--legacy-peer-deps` で入れても全テストスイートが変換時に失敗する。ts-jest が対応するまで待つのではなく、TypeScript 本体に依存しないテストランナーに移る
- テストの変換を、lint / フォーマット（oxlint / oxfmt）と同じ oxc 系のツールチェーンに揃える

## 2. 決定事項

| 項目 | 方針 |
|---|---|
| テストランナー | Jest を Vitest に置き換える。テスト環境は jsdom のまま |
| `describe` / `it` / `expect` | `globals: true` にし、各テストファイルに import を追加しない。書き換えを Jest 固有の API がある 2 ファイルだけに抑えるため |
| テスト時の型チェック | Vitest は型チェックをしない。テストファイルも `tsconfig.json` の `include: ["src"]` に含まれるため、`npm run typecheck` で引き続きチェックされる |
| `next/jest`（SWC で変換）への置き換え | 採用しない。TypeScript 7 の問題は解消できるが、Vitest に移るなら捨てる作業になるため |
| ts-jest を残して `@typescript/typescript6` を併用する案 | 採用しない。peerDependencies の衝突を overrides か `legacy-peer-deps` で抑え込む必要があり、TypeScript が 2 系統残るため |
| TypeScript 6 で止める案 | 採用しない。次のメジャー更新で同じ問題が起きるため |
| PR の分け方 | Vitest への移行と TypeScript 7 への更新を別の PR にする。失敗したときに原因を切り分けられるようにするため |

## 3. 現状（2026-11-30 時点）

### 3.1 構成

| 種別 | パッケージ / ファイル |
|---|---|
| テスト | `jest@30`, `jest-environment-jsdom@30`, `ts-jest@29`, `@types/jest@30` / `jest.config.js` |
| セットアップ | `src/setupTests.ts`（jest-dom の読み込み、`next/router` と Firebase のモック） |
| テスト | 28 ファイル、185 件 |
| Jest 固有の API | 2 ファイルのみ。`jest.fn` 52 件、`jest.mock` 5 件、`jest.Mock` 4 件。`requireActual` / `spyOn` / フェイクタイマー / スナップショットは使っていない |
| lint | `.oxlintrc.json` の `overrides` で、`src/**/__tests__/**` と `src/setupTests.ts` に `env.jest` を指定 |

### 3.2 TypeScript 7 での試行結果（PR #32 のブランチ）

| 項目 | 結果 |
|---|---|
| `npm ci` | 失敗。ts-jest の peerDependencies と衝突する（Vercel の失敗原因） |
| `npm run typecheck`（tsc 7.0.2） | 成功。エラー 0 件で、コードの修正は不要 |
| `next build` | 型チェックとコンパイルは成功。Next.js 16.4 は TypeScript 7 で動く |
| oxlint / knip | 成功。`oxlint-tsgolint` はもともと TypeScript 7 系を前提にしている |
| `jest`（`--legacy-peer-deps` で入れた場合） | 28 スイートすべて失敗。`The TypeScript compiler "typescript" (version 7.0.2) does not expose the JavaScript compiler API required by ts-jest.` |

### 3.3 Vitest での試行結果

作業用のワークツリーで vitest 5.1.2 / vite 8.4.0 / jsdom 31.0.1 を試した。

- 4 章の変更だけで 28 ファイル・185 件がすべて通過した。実行時間は Jest と同程度（約 1.3 秒）
- vitest は peerDependencies に `typescript` を持たない。Jest 関連を削除した状態で `typescript@7.0.2` を入れると、`npm install` は衝突なく成功し、`tsc` / Vitest / oxlint / knip / `oxfmt --check` もすべて成功した
- `src/setupTests.ts` の `vi.mock('firebase/app', () => mockFirebase)` は、巻き上げ後もファクトリ関数の中で外側の変数を参照している。ファクトリはモジュールが import されたときに呼ばれるため、`vi.hoisted()` は不要だった。ファクトリで例外を投げるように一時的に書き換え、テストが失敗することから、セットアップファイルのモックが全テストに効いていることを確認した
- tsconfig に `types` を指定しないと、`describe` / `it` / `expect` の型が見つからず `tsc` が失敗する
- `sign.test.ts` の `as jest.Mock` は、`vi.mocked()` に書き換えると型エラーなく通った
- knip は `vitest.config.mts` を自動で認識し、未使用ファイルとして報告しなかった
- Vitest から「jsdom の環境を 28 回作っている」という性能のヒントが出た。テストは 1 秒強で終わるため、今回は対応しない

## 4. 実施ステップ

### PR 1: Jest → Vitest（TypeScript は 5.9 のまま）

#### Step 1: 依存の入れ替え

- 削除: `jest`, `jest-environment-jsdom`, `ts-jest`, `@types/jest`
- 追加: `vitest`, `vite`, `jsdom`
- `package.json` の scripts
  - `test`: `vitest run`
  - `test:watch`: `vitest`

#### Step 2: 設定ファイル

- `jest.config.js` を削除し、`vitest.config.mts` を作る

  ```ts
  import { fileURLToPath } from 'node:url';
  import { defineConfig } from 'vitest/config';

  export default defineConfig({
    resolve: {
      alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
    },
    test: {
      globals: true,
      environment: 'jsdom',
      include: ['src/**/__tests__/**/?(*.)+(spec|test).{ts,tsx,js}'],
      setupFiles: ['./src/setupTests.ts'],
    },
  });
  ```

- `tsconfig.json` の `compilerOptions` に `"types": ["node", "vitest/globals"]` を追加する
  - `types` を指定すると `@types/*` が自動では読み込まれなくなる。`process.env` などで使う `node` も明示する
- `.oxlintrc.json` の `overrides` の `env` を `"jest": true` から `"vitest": true` にする

#### Step 3: テストコードの書き換え

- `src/setupTests.ts`
  - `import '@testing-library/jest-dom'` → `import '@testing-library/jest-dom/vitest'`
  - `jest.fn` → `vi.fn`、`jest.mock` → `vi.mock`
  - 先頭のコメント `// Jest 29 setup file` を更新する
- `src/redux/modules/__tests__/sign.test.ts`
  - `jest.fn` → `vi.fn`、`jest.mock` → `vi.mock`
  - `(fn as jest.Mock).mockImplementationOnce(...)` → `vi.mocked(fn).mockImplementationOnce(...)`

#### Step 4: ドキュメント

- README にテストについての記述があれば更新する
- この計画書に実施結果を追記する

完了条件: 5 章の確認のうち、「（PR 2）」と付いたもの以外がすべて通る

#### 実施結果

- 計画どおりの変更で、28 ファイル・185 件がすべて通過した。`npm run lint` も成功した
- `package-lock.json` の差分は、Jest 関連（Babel を含む）296 パッケージの削除と、Vitest 関連 59 パッケージの追加だけだった。既存の依存でバージョンが変わったのは jsdom（Jest 経由の 26 系 → 31 系）とその依存だけ
- `vite` は vitest の peerDependencies のため、`package.json` に明示した
- `src/setupTests.ts` の `firebase/app` のモックのファクトリで一時的に例外を投げると、28 ファイル中 11 ファイルが失敗した。セットアップファイルのモックが効いていることを確認した
- ローカルの `next build` は、型チェックとコンパイルまで成功した。その後のページデータの収集は、Firebase の環境変数が無いため失敗する（移行前と同じ）
- Vercel Preview のビルド（`next build` と `serwist build`）が成功した
- `vitest --watch` の実行中にテストファイルを書き換えると、そのファイルだけが再実行された。`npm run test:watch`（`vitest`）は、端末から実行したときだけウォッチモードになる。CI など端末がない環境では 1 回だけ実行して終わる
- README にはテストについての記述がなかったため、変更していない

### PR 2: TypeScript 7.0.2

- PR #32 を rebase して使うか、同じ変更（`typescript` を `^7.0.2` に上げる）で作り直す
- 3.2 のとおり、コードの修正は不要な見込み
- エディタが CLI と同じ TypeScript 7 を使うことを確認する（VS Code の TypeScript 拡張がネイティブ版を使う設定になっているか）。リポジトリにエディタ設定は無いため、各自の環境で確認する

完了条件: 5 章の確認がすべて通り、`npm ci` が `--legacy-peer-deps` なしで成功する

#### 実施結果

- Dependabot に #32 の rebase を依頼したが、すぐには反映されなかった。計画書に結果を残すため、同じ変更（`typescript` を `^7.0.2` に上げる）で作り直した
- コードと `tsconfig.json` の修正は不要だった
- `npm ci` は `--legacy-peer-deps` なしで成功した。`package-lock.json` の差分は、TypeScript 7 のプラットフォームごとのネイティブバイナリ（optionalDependencies）の追加が大半
- `npm run typecheck` / `npm test`（28 ファイル・185 件）/ `npm run lint` が成功した
- ソースコードとテストファイルに型エラーを一時的に入れると、`npm run typecheck` と `next build` の両方が検出して失敗した。TypeScript 7 でも型チェックが効いていることを確認した
- ローカルの `next build` は型チェックとコンパイルまで成功した（それ以降は PR 1 と同じく、Firebase の環境変数が無いため失敗する）
- Vercel Preview のビルド（`next build` と `serwist build`）が成功した
- 未確認: Vercel Preview での手動確認（ログイン、出欠の登録、Excel 出力）と、各自のエディタが TypeScript 7 を使う設定になっているか。どちらもマージ前に作業者が確認する

## 5. 検証方法

| 種別 | 内容 |
|---|---|
| 自動 | `npm ci` が `--legacy-peer-deps` なしで成功する |
| 自動 | `npm test` で 28 ファイル・185 件がすべて通る（移行前と同じ件数） |
| 自動 | `npm run lint`（typecheck / oxlint / oxfmt / knip / stylelint）が成功する |
| 自動 | Vercel の Preview ビルド（`next build` と `serwist build`）が成功する |
| 手動 | `src/setupTests.ts` の Firebase のモックのファクトリで一時的に例外を投げ、テストが失敗することを確認する（セットアップファイルのモックが効いていることの確認） |
| 手動 | `npm run test:watch` で、ファイルを変更すると該当するテストが再実行されることを確認する |
| 手動（PR 2） | Vercel Preview で、ログイン、出欠の登録、Excel 出力を確認する |

## 6. スコープ外

- テストの追加や書き換え。今回は既存のテストをそのまま動かすことだけを目的とする
- テストファイルへの `describe` / `it` / `expect` の明示的な import（`globals: false` への移行）
- jsdom の環境の作り方の最適化（`pool: 'vmThreads'` / `isolate: false`）
- カバレッジの計測。現在も設定していない
- `redux-mock-store`（非推奨パッケージ）の置き換え

## 7. リスクと対策

| リスク | 対策 |
|---|---|
| Jest と Vitest でモックの巻き上げやモジュールの分離の挙動が違い、テストが本来の意図と違う理由で通る | 5 章のとおり、セットアップファイルのモックを一時的に壊してテストが失敗することを確かめる。件数が 185 件のままであることも確認する |
| `tsconfig.json` に `types` を指定したことで、これまで自動で読み込まれていた型が読み込まれなくなる | `npm run typecheck` と `next build` の型チェックで検出できる。不足した型は `types` に追加する |
| Vitest / Vite のメジャー更新で設定が変わる | Dependabot のメジャー更新はパッケージごとの PR になるため、その PR で 5 章の確認をする |
| TypeScript 7 で、今後追加する依存が JavaScript 向けのコンパイラ API を必要とする | peerDependencies で TypeScript のバージョンを制限している依存なら、`npm ci` が衝突で失敗するため気づける。制限していない依存もあるため、依存を追加したら `npm run typecheck` / `npm test` / Vercel Preview のビルドでも確認する。使えないとわかったら代替を探す（2 章の方針に従い、`@typescript/typescript6` の併用は採用しない） |
