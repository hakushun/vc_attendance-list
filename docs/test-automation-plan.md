# 自動テスト拡充 実装計画書

作成日: 2026-11-30

## 1. 目的

- PR ごとの手動確認の工数を減らす。`docs/modern-web-improvement-plan.md` の 7 章には 63 項目の確認観点があり、多くを Chrome・Safari・Firefox・iOS で繰り返し確かめていた（Firefox は 2026-12-01 に対応ブラウザから外した）。#59 では、Vite で出欠表の検証ページを作って 3 つのブラウザで開く作業も手作業で行った
- 実ブラウザでしか確かめられない操作（フォーカス、`<dialog>`、popover、キーボード操作）と、画面をまたぐ一連の操作を自動テストに置き換え、手動確認を自動化できない項目（VoiceOver の読み上げ、ブラウザの自動入力、iOS / Android の実機）と、Safari に依存する項目の Safari での確認だけに絞る
- テストを手元で実行したときだけでなく、すべての PR で必ず実行されるようにする

## 2. 決定事項

| 項目 | 方針 |
|---|---|
| 対応ブラウザ | Chrome（Android を含む）と Safari（iOS を含む）。Firefox は 2026-12-01 に対応ブラウザから外した。自動テスト・手動確認のどちらでも確かめない。Firefox 向けに入れた CSS の代替（Anchor Positioning が無いときの表示など）は消さずに残すが、壊れても直さない |
| CI | GitHub Actions で、lint（ファイルを書き換えない `lint:ci`）・`npm test`・`npm run build` を PR ごとに実行する。最初に入れ、以降のステップの前提にする |
| マージの条件 | `master` のブランチ保護で、CI の通過を必須にする。管理者にも適用する |
| ロジックのテスト | 今の Vitest（node / jsdom）のまま、テストの無いモジュールを埋める |
| Firestore のセキュリティルール | コンソールで管理している今のルールをリポジトリに取り込み、リポジトリを正とする。エミュレーターでルールのテストを書き、E2E も本番と同じルールで動かす。コンソールでの直接の編集はやめる |
| 実ブラウザでのコンポーネントのテスト | **Vitest Browser Mode**（provider は Playwright、Chromium・WebKit）を使う。Vite の上で描画するため、#59 で手作業で作った検証ページがそのままテストになる。設定・書き方・`npm test` の入口を今の Vitest と共有できる |
| 画面をまたぐ操作のテスト | **Playwright Test** と **Firebase Local Emulator Suite**（Auth・Firestore）で E2E を書く。Browser Mode と同じ Playwright のブラウザを使える |
| E2E の本数 | 主要な流れだけに絞る（5 章の Step 5）。細かい分岐はコンポーネントのテストで確かめる。E2E は遅く、壊れやすく、保守が重いため |
| Testing Library の導入 | 採用しない。Browser Mode では `vitest-browser-react` の `render` と `page` のロケーター・`userEvent` を使う。jsdom のテストは今の `createRoot` と `act` の書き方を続ける。master で `@testing-library/jest-dom` を外したばかりで、書き方を 3 系統にしたくないため |
| jsdom のテストを Browser Mode に全部移す案 | 採用しない。ブラウザの起動が要るぶん遅くなる。ブラウザの挙動に依存するテスト（`Modal.behavior.test.tsx` のように `showModal()` を偽の実装に置き換えているもの）だけを移す |
| 本番の Firebase プロジェクトに E2E を向ける案 | 採用しない。本番のデータを書き換えてしまい、実行のたびに後片付けが要るため |
| カバレッジ | `@vitest/coverage-v8` で計測し、穴を見つけるために使う。率の下限で CI を落とすことはしない。数字を上げるためだけのテストが増えるため |
| スクリーンショットの比較 | この計画では入れない。7 章の未決事項として、Step 5 のあとで判断する |
| 確認観点の管理 | 今後の計画書の「動作確認観点」の表に「自動 / 手動」の列を足す。自動化した項目にはテストの名前を書き、PR の手動チェックリストから外す |

## 3. 現状（2026-11-30 時点、master）

### 3.1 構成

| 種別 | 内容 |
|---|---|
| ランナー | Vitest 5。既定の環境は `node` で、DOM が要るファイルだけ先頭の `// @vitest-environment jsdom` で切り替える |
| セットアップ | `src/setupTests.ts`（`next/router` と Firebase のモック） |
| テスト | 39 ファイル、228 件。手元で 1 秒未満。TZ が UTC でも Asia/Tokyo でも通る |
| CI | **無い**。`.github` には `dependabot.yml` だけがある。pre-commit フックは lint-staged と knip だけを実行し、Vercel のビルドもテストを実行しない |
| カバレッジ | 計測していない（`@vitest/coverage-v8` が入っていない） |

### 3.2 テストがあるもの・無いもの

| 対象 | 状況 |
|---|---|
| `libs/utils`（入力チェック、変換、URL の分割など） | 揃っている。`hideColumns`・`showAllColumns` は無い |
| `libs/xlsx/exportToExcel` | ある |
| `redux/modules/app/*`、`redux/modules/ui/*` | 揃っている |
| `redux/modules/domain/*`（6 ファイル） | **無い**。`selectAttendances`（パートの並び順に出欠を並べる）や `selectBreakdownAttendances`（日付ごとの出欠の内訳）のように、画面にそのまま出るロジックを含む |
| `libs/dayjs`（`isBefore` など） | **無い**。今日の日付で結果が変わり、過去の日付の列を隠す処理や、出欠の初期値（過去は「欠席」）に使われている |
| コンポーネント | `AttendanceTable`・`AttendanceForm`・`Modal`・`Loading`・`CloseButton`・`SignIn`・`SignUp`・`StringWithUrl` だけ。`renderToStaticMarkup` の文字列か、jsdom 上の `createRoot` と `act` で検証している |
| hooks（22 ファイル）、`libs/firestore`、pages | **無い** |

### 3.3 jsdom では確かめられないこと

- `showModal()` / `close()`、popover、Anchor Positioning が実装されていない。`Modal.behavior.test.tsx` は `showModal()` を偽の実装に置き換えており、フォーカスの閉じ込めや、閉じたときのフォーカスの戻り先は確かめられていない
- Tab や矢印キーによるフォーカスの移動、`:focus-visible`、CSS（位置、z-index、`forced-colors`）が再現されない
- ブラウザごとの違い（#56 で直した Safari のフォーカスの戻り先、#59 の Firefox の Anchor Positioning など）を確かめられない

## 4. 手動確認観点の振り分け

`docs/modern-web-improvement-plan.md` の 7 章の 63 項目のうち、Firefox だけを対象にした 4-5・5-6 を除く 61 項目を、自動化の手段ごとに分けた。

| 区分 | 手段 | 項目 | 件数 |
|---|---|---|---|
| A | jsdom（今の Vitest） | 2-6、3-6、3-9、5-7、5-10、5-11、5-12、5-14。多くはテスト済み | 8 |
| B | Vitest Browser Mode | 1-8、2-2、2-3、2-4a、2-4b、2-5、2-7、2-14、3-1〜3-5、4-2、4-4、5-1〜5-5、5-8 | 21 |
| C | Playwright E2E | 2-12、2-13、3-7、3-8、4-1、5-13、6-1、6-2、7-1。加えて、ログイン → 出欠の登録 → 出欠表に反映 → export の流れ | 9 |
| D | スクリーンショットの比較（未決） | 2-1、3-11、5-9、6-5（「見た目が変更前と同じ」項目） | 4 |
| E | 手動のまま残す | VoiceOver（1-1、2-8、2-9、3-10、4-3）、自動入力・パスワードの保存（1-2〜1-7）、iOS / Android の実機（2-10、2-11、6-3、6-4、7-2、7-4）、Safari に固有の挙動（6-6）、ファビコン（7-3） | 19 |

- 1-8 は #59 で備考が popover になったため B に置く。jsdom は `popovertarget` を処理しない
- 4-1（各ページの読み込み中の表示）と 6-1 / 6-2（ページ遷移で `main` にフォーカスが移る）は、ページの読み込みや遷移を通さないと再現しないため C に置く
- 7-1 は、タブのタイトルだけを E2E で確かめる。もう半分の「開発サーバーのコンソールに `<title>` の警告が出ない」は、E2E が `next dev` ではなく `next start` で動くため確かめられない。この部分は手動の確認に残す
- 2-14（モーダルが出欠表の sticky ヘッダー・固定列より手前に出る）は、Browser Mode で `AttendanceTable` と `Modal` を同じ画面に描画し、`document.elementFromPoint()` で重なった位置の最前面がモーダルであることを確かめる
- 4-2（視差効果を減らす）と 4-4（`forced-colors`）は、Playwright のメディア機能のエミュレーションで確かめる（5 章 Step 3 のカスタムコマンド）
- 6-6 は Safari のクリック時の枠に関する項目で、Playwright の WebKit は Safari と同じではないため E に置く
- E の VoiceOver の項目は、Browser Mode でアクセシビリティツリー上の名前と役割を確かめることで、構造の回帰だけは自動で検出できる。実際の読み上げは手動で確認する
- B・C のうち、確認環境に Safari を含む項目は、自動テストが通っても Safari での手動確認を残す（9 章の「WebKit の Playwright 版と実際の Safari で挙動が違う」）。次の 17 項目
  - B: 2-2、2-3、2-4a、2-4b、2-5、3-1、3-2、3-4、3-5、4-2、5-1、5-2、5-5、5-8
  - C: 4-1、6-1、6-2（E2E は Chromium だけで実行するため）
  - 3-4 と 5-8 は iOS での確認も残す
  - Step 3 で WebKit の実行から外した項目も、Safari での手動確認が残る
  - これらは、Chrome での確認を自動テストに任せ、手動では Safari（と iOS）だけを確かめる
- A〜C の 38 項目のうち、手動確認から完全に外れるのは 20 項目の見込み（Step 6 の時点で 18 項目。2-6 はテストが無かったため、3-9 は当日の日付をテストしていないため、手動に残した）。手動確認として残るのは次のとおり
  - E の 19 項目
  - 上の 17 項目の、Safari（と iOS）での確認
  - 7-1 の、開発サーバーのコンソールの確認
  - 2-6（閉じるボタンや「キャンセル」で閉じたあとの Redux の状態）と、3-9 の当日の日付の初期値
  - D を自動化しない場合は D の 4 項目

## 5. 実施ステップ

各 Step を 1 つの PR にする。

### Step 1: CI を作る

- `.github/workflows/ci.yml` を追加する
  - トリガー: `pull_request` と `master` への `push`
  - Node のバージョンは `.nvmrc` から読む（`actions/setup-node` の `node-version-file`）。`npm ci` の結果を `cache: npm` でキャッシュする
  - ジョブ: `npm run lint:ci`（次の項目）/ `npm test` / `npm run build`。`build` には `.env.example` と同じキーのダミーの環境変数を渡す
- `npm run lint` は `oxlint --fix` / `stylelint --fix` を含み、`lint:oxfmt`（`oxfmt 'src/**/*.{ts,tsx}'`）もファイルを書き換える。CI ではそのまま実行すると、直したことに気づけず通ってしまう。そのため、ファイルを書き換えない `lint:ci` を `package.json` に追加し、CI ではそれを実行する
  - 中身は `npm run lint` と同じ順の 5 つで、書き換えをやめたものにする: `typecheck` → `oxlint src`（`--fix` を外す）→ `oxfmt --check 'src/**/*.{ts,tsx}'` → `knip` → `stylelint './src/**/*.{css,scss}'`（`--fix` を外す）
  - `typecheck` と `knip` も外さない。`next build` は型エラーをすべては報告せず、pre-commit の knip は `--include unlisted,unresolved` だけで、使われていないファイルや依存を見ないため。どちらも CI で実行しないと、確かめる場所が無くなる
- GitHub のブランチ保護（`master`）で、CI の通過をマージの条件にする。2026-11-30 時点では、`master` に保護は設定されていない
  - 必須にするチェックは、Step 1 の PR で CI が一度動いてから選ぶ。GitHub は、一度実行されたチェックの名前しか候補に出さないため
  - 管理者にも適用する。マージの条件を例外なく守るため。緊急時は、保護を一時的に外してからマージする
  - 「マージ前にブランチを最新にする」は必須にしない。Dependabot の PR が並んだときに、1 つマージするたびに他の PR の更新と CI の再実行が要るため
  - 以降の Step でジョブ（`browser`・`rules`・`e2e`）を足したら、そのジョブも必須のチェックに加える。どのジョブも毎 PR で実行する

### Step 2: ロジックのテストの穴を埋める

- `@vitest/coverage-v8` を追加し、`npm run test:coverage` で HTML のレポートを出せるようにする
- `.github/dependabot.yml` の `groups` に `vitest-major` を足す（中身は Step 3 の Dependabot の項目）。`@vitest/coverage-v8` は Vitest 本体と同じ版を要求するため、追加した時点でメジャー更新をまとめておかないと、Step 3 より前に Vitest のメジャー更新が出たときに `npm install` が ERESOLVE で失敗する
- `redux/modules/domain/*` の reducer と selector のテストを書く
  - `selectAttendances`: パートの並び順に出欠が並ぶ。どのパートにも属さない出欠は表に出ない
  - `selectBreakdownAttendances`: 選んだ日付の出欠だけが、出席・遅刻・早退・未定・欠席に分かれる
  - 非同期処理の started / done / failed で `isLoading` が切り替わる
- テストのタイムゾーンを固定する。`vitest.config.mts` の `test.env` に `TZ: 'Asia/Tokyo'` を指定する。`setSystemTime()` で時刻を固定しても、「今日」が何日かは TZ で決まる。CI（UTC）と手元（JST）で日付が変わる時刻が 9 時間ずれ、日付が変わる直前・直後の時刻を使うテストの結果が変わるため。利用者がいる日本の時刻に合わせる
- `libs/dayjs` のテストを書く。`vi.useFakeTimers()` と `vi.setSystemTime()` で今日の日付を固定し、当日・前日・翌日の境界を確かめる。当日の 0:00 直後と 23:59 にも固定し、日の単位で比べていること（当日は「過去」にならない）を確かめる
- `hideColumns`・`showAllColumns` のテストを jsdom で書く
- hooks と `libs/firestore` はこの Step では書かない。Firestore を呼ぶだけの薄い処理が多く、モックで確かめても得るものが少ないため、Step 5 の E2E で確かめる

### Step 3: Vitest Browser Mode を入れる

- 追加: `@vitest/browser-playwright`、`vitest-browser-react`、`playwright`
- `vitest.config.mts` を `test.projects` で 2 つに分ける
  - どちらのプロジェクトにも `extends: true` を指定する。`test.projects` に直接書いたプロジェクトは、指定しないとルートの設定（`globals`・Step 2 の `env.TZ`・`@` の alias）を引き継がない。引き継がないと `describe` などが未定義になり、TZ の固定も外れて、日付の境界のテストが UTC の CI でだけ落ちる
  - `setupFiles` はルートから外し、各プロジェクトに書く。`extends: true` はルートの設定とプロジェクトの設定を合わせるとき、配列を上書きせずにつなげる。ルートに残すと、`browser` に別のファイルを指定しても `src/setupTests.ts`（Firebase のモック）が一緒に読み込まれる
  - `unit`: 今の設定のまま（`setupFiles` は `src/setupTests.ts`）。`*.browser.test.tsx` を除く
  - `browser`: `*.browser.test.tsx` だけを対象に、Chromium・WebKit の 2 つで実行する。`setupFiles` には Browser Mode 用の別のファイルを指定する（`next/router` のモックは Browser Mode でも `vi.mock` で行える）
- `npm test` は両方を実行する。`npm run test:unit` で `unit` だけを実行できるようにし、手元で素早く回せるようにする
- 手元で初めて `npm test` を実行する前に、`npx playwright install chromium webkit` でブラウザ本体を入れる必要がある。README の開発手順に追記する
- CI では `npx playwright install --with-deps chromium webkit` を実行する。ブラウザ本体をキャッシュするかは、実行時間を測ってから決める。Playwright の公式ドキュメントは、ブラウザ本体のキャッシュをあまり勧めていない。キャッシュの復元はダウンロードと時間が大差なく、`--with-deps` による OS の依存は結局毎回入れることになるため
- `.github/dependabot.yml` の `groups` に、バージョンを揃える必要がある 2 組のグループを足す（`vitest-major` は Step 2 で先に足す）。どちらも `stylelint-major` と同じく、`development-minor-and-patch` より前に置く（グループは上から順に照合されるため）
  - `playwright`: `playwright` と `@playwright/test`（Step 5 で追加）。`update-types` を指定せず、すべての更新をまとめる。2 つの版がずれると、使うブラウザ本体の版もずれる。マイナー更新でもブラウザの版は上がる
  - `vitest-major`: パターンを `vitest*` と `@vitest/*` にし、メジャー更新をまとめる。対象は `vitest`、`vitest-browser-react`、`@vitest/browser-playwright`、`@vitest/coverage-v8`
    - `@vitest/*` は Vitest 本体と同じ版を要求する。`vitest-browser-react` は別に版を付けているが、Vitest のメジャーの範囲を peer で指定している
    - マイナー・パッチは今の `development-minor-and-patch` で一緒に上がる。しかしメジャーはパッケージごとの PR になり、stylelint と同じく `npm install` が ERESOLVE で失敗する
    - パッケージ名を列挙せずパターンにするのは、今後 `@vitest/*` を足したときに漏れないようにするため
  - `@vitest/browser-playwright` が揃える相手は Vitest の版で、Playwright の版ではない。そのため `playwright` のグループには入れない
- Browser Mode に固有の準備
  - テストは iframe の中で描画され、既定の viewport は小さい（414×896）。備考の位置（`getBoundingClientRect()`）や、画面の端で向きが反転するか（5-5）は viewport の大きさで結果が変わるため、テストごとに `page.viewport()` で大きさを指定する
  - Vitest の `page` には `emulateMedia` が無い。Playwright の `page.emulateMedia()` を呼ぶカスタムコマンドを `commands` に定義し、`forced-colors` と `prefers-reduced-motion` の切り替えに使う
  - 日付を扱うテストのために、provider の `contextOptions` で `timezoneId: 'Asia/Tokyo'` を指定する（Step 2 の TZ の固定と同じ理由）
  - 最初に、Playwright の WebKit で Tab がボタンやラジオに止まるかを確かめる。Safari は初期設定では Tab でテキスト欄以外に移らない（`docs/modern-web-improvement-plan.md` の 7.2、Step 3）
    - この確認は、手元の Mac ではなく CI（または Linux のコンテナ）で行う。CI の Linux で動く Playwright の WebKit は、macOS の WebKit と挙動が違う可能性があり、手元で通っても CI で落ちることがあるため
    - Tab で止まらない場合は、2-2 や 3-1 を WebKit での実行から外す。Option + Tab は macOS の Safari の操作で、Linux の WebKit で同じように効くとは限らない
    - 外した項目は、4 章のとおり Safari での手動確認に残す
- 最初に書くテスト（4 章の B）
  - `Modal`: 本物の `<dialog>` で、次を確かめる（2-2〜2-5、2-7）
    - Tab / Shift+Tab がモーダルの中だけを巡回する
    - Esc で閉じる
    - 閉じたあとのフォーカスが、開く前のボタン（無ければ `main`）に戻る
    - 背景を押しても閉じない
  - `Modal.behavior.test.tsx` の扱い: `showModal()` の偽の実装は、上のテストに置き換えて削除する。同じファイルの他のテストは、Browser Mode に移すときに落とさない
    - `close` イベントが届くまでの間に開き直したら、閉じたことを伝えない（61a6c36）
    - 閉じたときのフォーカスの戻り先（`main` に移す場合と、動かさない場合）
    - これらのテストは、jsdom の `close()` が `close` イベントを出さないことを前提に、テストの側で `close` イベントを送っている。実際のブラウザでは `dialog.close()` が本物の `close` イベントを出すので、そのまま移すと 2 回届き、たまに失敗するテストになる。テストの側からは送らず、本物の `close` イベントを待つ形に書き直す。届くタイミングを制御できず書き直せないテストは、jsdom と偽の実装のまま残す
  - `AttendanceForm` の出欠ラジオ: 矢印キーで 出席 → 欠席 → 遅刻 → 早退 → 未定 の順に選択が移る、Tab で同じ日付の他のラジオに止まらない（3-1〜3-3）
  - `AttendanceTable`
    - 備考: 押すと開き、もう一度押すと閉じる、Esc・外側のクリックで閉じる、同時に 1 つだけ開く、ボタンの近くに表示される（1-8、5-1〜5-5）。位置は `getBoundingClientRect()` でボタンとの距離を確かめる
    - 行のハイライト: 固定列のセルを含めて、行のすべてのセルの背景色が変わる（5-8）
    - モーダルとの重なり: 4 章の 2-14 の組み立て方で確かめる
  - `Loading`: `prefers-reduced-motion: reduce` で回転が止まらず遅くなる、`forced-colors: active` でも表示される（4-2、4-4）

### Step 4: Firestore のセキュリティルールをリポジトリで管理する

- 今のルールを Firebase のコンソール（Firestore → ルール）から写し、`firestore.rules` として置く。取り込んだ時点の本番のルールを、テストの基準にするため
- 取り込む前に穴を塞ぐ。このリポジトリは public なので、`firestore.rules` とテストを push した時点で、ルールの中身を誰でも読める。穴が残ったまま載せると、本番で悪用できる手順を公開することになる
  1. 写したルールを手元で読み、下の「確かめる内容」と食い違う箇所が無いかを確かめる。ルールのテストを手元のエミュレーターで実行して確かめてもよい。この時点ではブランチを push しない
  2. 食い違う箇所があれば、手元でルールを直し、`firebase deploy --only firestore:rules` で本番に反映する。コンソールで直接編集しない（下の「デプロイ」）
  3. 反映を確かめてから、直したルールとテストを 1 つの PR にする。PR の説明には、直した箇所と理由を書く。反映済みなので、取り込んだ時点でリポジトリのルールと本番のルールは一致する
  - 見つかった穴は、反映するまで Issue や PR などの公開の場所に書かない
  - テストは期待どおりの動きだけを書く。`it.fails` で穴を残すことはしない。`it.fails` は穴が残っていても通り、CI が緑のまま穴を見逃すため
- 追加: `firebase-tools`、`@firebase/rules-unit-testing`
- `firebase.json` に、ルールのファイルと、Firestore のエミュレーターの設定を書く。`.firebaserc` に本番のプロジェクト ID を書く（デプロイ用。ID は秘密の情報ではない）
- ルールのテストを `src/rules/__tests__/*.rules.test.ts` に書く
  - 設定は `vitest.config.mts` の `test.projects` に入れず、別のファイル `vitest.rules.config.mts` に書く。`test:rules` だけがこのファイルを読む
    - `include` は `src/rules/__tests__/**/*.rules.test.ts` だけにする。別のファイルの設定は `vitest.config.mts` の `include` を使わず、Vitest の既定の対象（すべての `*.test.*`）になる。指定しないと、`test:rules` が今のテストもすべて実行する
    - `test.projects` に入れない理由: `npm test`（`vitest run`）は `test.projects` のすべてのプロジェクトを実行する。エミュレーターの無い `npm test` で rules のテストが走り、手元でも CI でも毎回失敗する
    - `setupFiles` を持たせない理由: `src/setupTests.ts` は `firebase/app`・`firebase/auth`・`firebase/firestore` をモックに置き換える。引き継ぐと、書き込みがエミュレーターに届かないまま、テストが通ってしまうおそれがある。`vitest.config.mts` を読み込まないので、Step 3 の設定も引き継がない
  - ファイルの場所は `unit` の `include`（`src/**/__tests__/**`）にも一致するので、`unit` の `exclude` に `*.rules.test.ts` を足す
  - `npm run test:rules` で `firebase emulators:exec --only firestore --project demo-vc-attendance "vitest run --config vitest.rules.config.mts"` を実行する
  - プロジェクト ID は Step 5 と同じく `demo-` で始め、本番に接続しないことを保証する
- 確かめる内容は、取り込んだルールの中身を読んで決める。少なくとも、アプリの動きから期待される次の点を確かめる
  - ログインしていない人は、イベント・出欠を読み書きできない
  - 出欠（`attendances/{eventId}/attendance/{userId}`）を書き換えられるのは本人だけ
  - パート・役割など、イベントに付随するデータの書き込みの条件
  - 期待と違う箇所（例: 他人の出欠を書き換えられる）は、上の手順で、取り込む前に直して反映する
- CI に `rules` ジョブを足す。エミュレーターの実行に Java が要るので、`actions/setup-java` で入れる
- デプロイ
  - ルールの変更は、`master` にマージしたあとで `firebase deploy --only firestore:rules` を手元から実行して反映する。例外は、上の「取り込む前に穴を塞ぐ」場合だけで、PR より先に反映する
  - コンソールでルールを直接編集しない。リポジトリのルールが本番と食い違い、次のデプロイでコンソールの変更が消えるため
  - CI からの自動デプロイはこの計画では入れない（8 章）

### Step 5: Playwright E2E と Firebase Emulator を入れる

- 追加: `@playwright/test`
- `firebase.json` に Auth のエミュレーターの設定を足す。E2E のエミュレーターは Step 4 の `firestore.rules` を読み込むので、E2E も本番と同じルールで動く
- アプリ側: `initFirebase.ts` で、モジュールの最上位で `getAuth` / `getFirestore` を呼んだ直後に、`connectAuthEmulator` / `connectFirestoreEmulator` を呼ぶ
  - 接続する条件は、次の 2 つを両方満たすときだけにする
    - `NEXT_PUBLIC_USE_FIREBASE_EMULATOR` が `true`
    - `typeof window !== 'undefined' && location.hostname === 'localhost'`
  - `typeof window` の判定を外さない。`initFirebase.ts` は SSR や静的生成のときにサーバー側でも読み込まれ、サーバーには `location` が無い。外すと、`next build` の prerender で `ReferenceError` になる
  - `initFirebase()` は中身が空の関数で、初期化は `auth` と `db` を最上位で作るときに済んでいる。そのため、`initFirebase()` の中で接続しても間に合わない
  - Playwright の `baseURL` は `http://localhost:3000` にする。`127.0.0.1` で開くと上の条件を満たさず、エラーも出ないままエミュレーターに接続されない
- プロジェクト ID: E2E 用のビルドの `NEXT_PUBLIC_FIREBASE_PROJECT_ID` と、`firebase emulators:exec --project` に、同じ `demo-` で始まる ID（例: `demo-vc-attendance`）を渡す
  - Firebase は、`demo-` で始まるプロジェクト ID では実在のプロジェクトのリソースに一切接続しない。本番に繋がらないことを仕組みで保証でき、`localhost` の条件と二重の安全策になる
  - エミュレーターのプロジェクト ID とクライアントの設定がずれると、書き込んだデータが画面から見えなくなる。必ず揃える
- テストのデータ: テストの前に、エミュレーターの REST API でユーザーとイベントを作る。テストのあとで消す
  - Firestore の REST API（`/v1/projects/demo-vc-attendance/databases/(default)/documents/...`）にも `Authorization: Bearer owner` のヘッダーを付ける。エミュレーターは本番と同じルールで動くので、付けないとログインしていない書き込みとして拒否され（403）、すべての E2E がデータの準備で失敗する
  - 後片付けは `DELETE /emulator/v1/projects/demo-vc-attendance/databases/(default)/documents` で、Firestore のデータをまとめて消す。Auth のユーザーは `DELETE /emulator/v1/projects/demo-vc-attendance/accounts` で消す
- 権限ごとのテスト用ユーザー
  - イベントの作成: ログインしていれば誰でもできる（`Header.tsx` の「イベント作成」に条件は無い）。特別なユーザーは要らない
  - 既存イベントの日付の追加・削除: `user.id === adminuser` のときだけできる（`EventForm.tsx`）。`adminuser` は `NEXT_PUBLIC_ADMIN_USER_ID` から読む
  - 「イベント編集」ボタン: `isSuperuser` で表示を切り替えている。判定に使う UID は `src/config/superusers.ts` に直接書かれていて、環境変数では差し替えられない
  - 上の 2 つの操作を扱うために、Auth Emulator の `accounts:batchCreate` で `localId` を指定し、UID を固定したユーザーを作る。エミュレーターでも、このリクエストには `Authorization: Bearer owner` のヘッダーが要る
    - UID は `superusers.ts` の先頭の値を、E2E のコードから import して使う。E2E 用に `superusers.ts` を書き換えることはしない
    - `NEXT_PUBLIC_ADMIN_USER_ID` にも同じ UID を渡す
  - `NEXT_PUBLIC_*` はビルドの時点で値が埋め込まれる。E2E 用のビルドの前に、`NEXT_PUBLIC_ADMIN_USER_ID`・`NEXT_PUBLIC_USE_FIREBASE_EMULATOR`・`NEXT_PUBLIC_FIREBASE_PROJECT_ID`（`demo-` で始まる ID）を決めておく
- 起動の構成
  - `firebase emulators:exec --only auth,firestore --project demo-vc-attendance "playwright test"` のように、Playwright の実行全体を外側から包む。`emulators:exec` は、渡したコマンドが終わるまでエミュレーターを動かす仕組みのため
  - `playwright.config.ts` の `webServer` は `next start` だけを起動する。`next dev` はページの初回コンパイルが遅く、タイムアウトしやすいため使わない
- E2E 用のビルド
  - 環境変数を変えたビルドが要るので、CI では Step 1 の `npm run build` とは別に、もう一度ビルドする。実行時間の見積もりに入れる
  - `npm run build` は serwist の Service Worker も作る。キャッシュによって古い画面が出ないよう、Playwright で `serviceWorkers: 'block'` を指定する
- Playwright の `use` に `timezoneId: 'Asia/Tokyo'` を指定する（Step 2 の TZ の固定と同じ理由）
- テストは `e2e/` に置き、`npm run test:e2e` で実行する。Vitest の `include`（`src/**/__tests__/**`）とは重ならない
- 書く流れ（4 章の C）
  1. 新規登録 → ログアウト → ログイン → パスワードリセットのメールを送る（2-13）
     - Auth Emulator は実際にはメールを送らない
     - 送れたことは、`/emulator/v1/projects/{projectId}/oobCodes` で、入力したメールアドレス宛てのリセット用のコードが発行されていることで確かめる
  2. 出欠の作成 → 出欠表に選んだとおりの記号が出る → 自分の名前から編集して更新する → 削除する（3-7、3-8）
  3. 出欠表のパート絞り込み、列の非表示・全列表示（5-13）、export でダウンロードしたファイルの内容
  4. モーダルを開いたまま別のイベントへ移る・ブラウザの戻るで移動すると、モーダルが残っていない（2-12）
  5. ページの移動
     - ホーム、イベント詳細、設定のパートを開くと、読み込み中にスピナーが出て、読み込みが終わると消える（4-1）
     - ホームからイベント詳細に移ると、`main` にフォーカスが移り、`main` に枠線が出ない。枠線が出ないことは、`getComputedStyle(main)` の `outlineStyle` が `none`（または `outlineWidth` が `0px`）であることで確かめる。フォーカスが移ったことだけを確かめると、枠線が出るようになった回帰を見逃すため。`:focus-visible` に一致しないことでは確かめない。`:focus-visible` が表すのはブラウザがフォーカスを見せるべきかの判定で、`main:focus` に枠線を付ける CSS が入っても `false` のままになるため（6-1）
     - 続けて Tab を押すと、次の要素にフォーカスリングが出る（6-2）
     - 各ページのタイトルが「出欠さん」（7-1 のうちタイトルの確認）
  6. UID を固定したユーザーで、イベントを編集し、日付を追加・削除する
- E2E は Chromium だけで実行する。ブラウザごとの違いは Step 3 のテストで確かめているため
- E2E は毎 PR で実行し、`e2e` ジョブをブランチ保護の必須のチェックに加える。4 章の C の項目は PR の手動チェックリストから外すので、PR で実行しないと、回帰を誰も検出しないままマージされる
  - 実行時間が問題になったら、PR での実行をやめるのではなく、ジョブの分割か、E2E の本数の見直し（細かい分岐を Step 3 のテストに移す）で縮める
  - 1 つのジョブの中では `workers: 1` で実行する。テストのデータは 1 つのエミュレーターを共有し、後片付けで全件を消すので、並列にすると他のテストのデータを消し合う
  - ジョブを分けるときは、`--shard` で分けたジョブごとにエミュレーターを起動する。ジョブごとに CI のマシンが別なので、データは混ざらない。1 つのジョブの中で `workers` を増やすのは、テストごとにデータを分け（ID をテストごとに変える）、全件を消す後片付けをやめてからにする

### Step 6: 確認観点の運用を変える

2026-12-01 に実施した。結果は `docs/modern-web-improvement-plan.md` の 7 章の「確認」列にある。

- `docs/modern-web-improvement-plan.md` の 7 章に「自動 / 手動」の列を足し、自動化した項目にテストの名前を書く
- 今後の計画書でも、確認観点を書くときにこの列を設け、まず自動化できるかを検討する
- 手動確認の環境の表（同計画書の 6.2）を、手動確認が残る項目に必要な環境だけに縮める。残すのは次のとおり
  - E の項目に必要な環境（VO、自動入力、iOS / Android）
  - Safari（4 章の 17 項目）

## 6. 検証方法

| 種別 | 内容 |
|---|---|
| 自動（Step 1） | わざと失敗するテストを含めた PR で CI が失敗し、マージできないことを確かめる |
| 自動（Step 2） | カバレッジのレポートで、`redux/modules/domain` と `libs/dayjs` が計測の対象になっている |
| 手動（Step 2） | `isBefore` の `dayjs(date1).isBefore(dayjs(), 'day')` から `'day'` を一時的に外し、境界のテストが失敗することを確かめる。外すとミリ秒単位の比較になり、当日の日付が「過去」として扱われる |
| 手動（Step 2） | `TZ=UTC npm test` と `TZ=Asia/Tokyo npm test` の両方で、すべてのテストが通ることを確かめる（設定ファイルの TZ の固定が、実行環境の TZ より優先されていることの確認） |
| 自動（Step 3） | `browser` プロジェクトのテストが 2 つのブラウザの両方で通る |
| 手動（Step 3） | `Modal` の `showModal()` を `show()` に一時的に変え、フォーカスの閉じ込めのテストが失敗することを確かめる（モーダルとして開いていないことを検出できるか） |
| 手動（Step 1） | ブランチ保護の設定後、CI が失敗した PR の「Merge」ボタンが、管理者のアカウントでも押せないことを確かめる |
| 自動（Step 4） | `npm run test:rules` が CI で通る |
| 手動（Step 4） | `firestore.rules` の中身が、コンソールに表示されている今のルールと一致することを確かめる（写し間違いの確認） |
| 手動（Step 4） | ルールの条件を 1 つ一時的に `allow read, write: if true;` に変え、ルールのテストが失敗することを確かめる |
| 自動（Step 5） | `npm run test:e2e` が CI で通る |
| 自動（全 Step） | `lint:ci`、`npm run build` が通る。knip が追加した設定ファイルや依存を未使用として報告しない |

## 7. 未決事項

| 項目 | 選択肢 | 判断の時期 |
|---|---|---|
| スクリーンショットの比較（4 章の D） | Playwright の `toHaveScreenshot` で比較する。フォントの差で結果が変わらないよう、基準画像を CI と同じ Linux 環境（公式の Docker イメージ）で作る必要がある。見た目を変える PR では基準画像の更新も要る | Step 5 のあと。手動確認の残り具合を見て決める |

## 8. スコープ外

- hooks の単体テスト。Step 5 の E2E で、hooks を通った結果を確かめる
- `redux-mock-store`（非推奨）の置き換え
- jsdom の環境の作り方の最適化（`pool: 'vmThreads'` / `isolate: false`）
- Vercel Preview に向けた E2E。Preview は本番の Firebase プロジェクトに接続するため
- VoiceOver の読み上げ、ブラウザの自動入力、iOS / Android の実機での確認の自動化
- セキュリティルールの CI からの自動デプロイ。サービスアカウントの鍵を GitHub に置く必要があるため、手元からのデプロイで運用して必要になってから検討する

## 9. リスクと対策

| リスク | 対策 |
|---|---|
| Browser Mode や E2E のテストが、タイミングによってたまに失敗する | 待ち時間を固定で入れず、Playwright のロケーターの自動待機と `expect.poll` を使う。たまに失敗するテストを見つけたら、再実行で隠さずに原因を直す。直せない場合はそのテストを止めて Issue にする |
| コンソールでルールが直接編集され、リポジトリのルールと食い違う | コンソールで編集しない運用にする（Step 4）。デプロイの前に、コンソールのルールがリポジトリの最後のデプロイ時から変わっていないかを確かめる。変わっていたら、先にリポジトリに取り込む |
| CI の実行時間が延びる | npm をキャッシュし、`unit`・`browser`・`rules`・`e2e` を別のジョブにして並列に実行する。ブラウザ本体のキャッシュは、実行時間を測ってから決める（Step 3） |
| WebKit の Playwright 版と実際の Safari で挙動が違う | Playwright の WebKit は Safari と同じではないため、Safari に固有の不具合（#56 のフォーカスの戻り先など）は手動の確認観点に残す。自動テストで通った項目でも、Safari の挙動に依存するものは手動の確認を外さない |
| Firebase Emulator の実行に Java が要り、CI の準備が重くなる | `actions/setup-java` で入れる。エミュレーターの jar もキャッシュする |
| `NEXT_PUBLIC_USE_FIREBASE_EMULATOR` を本番で誤って有効にする | Vercel の環境変数に設定しない。加えて、コードで `localhost` のときだけ接続する（Step 5）。環境変数を誤って設定しても、本番のドメインではエミュレーターに接続しない |
| E2E が誤って本番の Firebase に接続する | E2E 用のビルドのプロジェクト ID を `demo-` で始める（Step 5）。`demo-` のプロジェクトは実在のリソースに接続しないため、エミュレーターへの接続に失敗しても本番のデータは変わらない |
| テストの書き方が増えて読みにくくなる | `renderToStaticMarkup`（静的な出力）、jsdom（React の状態と store の連携）、Browser Mode（ブラウザの挙動）、E2E（画面をまたぐ流れ）の使い分けを、この計画書の 2 章に従って守る |
