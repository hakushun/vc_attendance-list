# モダン Web 改善 実装計画書

作成日: 2026-11-30

## 1. 目的

- 支援技術・キーボードで使えない箇所（名前のない閉じるボタン、矢印キーで選び切れないラジオ、自前のモーダル）を解消する
- ブラウザ標準の機能（`<dialog>`、`<input type="radio">`、`popover`、`autocomplete`）に置き換え、自前で持っているフォーカス管理やキー操作のコードを減らす
- パスワードマネージャーや自動入力が正しく働くようにする

## 2. 決定事項

| 項目 | 方針 |
|---|---|
| ブラウザ対応 | Baseline Widely available を基準とする。Popover（Newly available）はパート絞り込みで既に採用済みのため可とする |
| モーダル | 自前の `role="dialog"` + ポータル + フォーカストラップを廃止し、`<dialog>` + `showModal()` に置き換える。開閉状態は今までどおり Redux で持つ |
| 外側クリックで閉じる（`closedby="any"`） | 採用しない。現状も外側クリックでは閉じないため挙動を変えない。Safari 未対応で fallback コードが要る点も理由 |
| 出欠ラジオ | `<span role="radio">` を `<input type="radio">` に置き換え、〇×の見た目は CSS で再現する |
| 備考の表示 | DOM を直接書き換える `toggleAttendanceRemark` を廃止し、`popover` に置き換える |
| 行ハイライト | 名前セルに `aria-pressed` 付きのトグルボタンを置き、状態を React の state で持つ（案 A。2026-11-30 決定）。行クリックでの切り替えはマウス用に残す |
| ローディング表示 | `<progress>` ベースのリング型スピナーに置き換える（見た目が変わる） |
| 列の非表示などの DOM 直接操作を state 管理に移すこと（行ハイライトを除く） | スコープ外。Web 標準の問題ではなく設計の問題のため、別途検討する |
| Temporal への移行 | スコープ外。Safari が未対応のため |

## 3. 現状（2026-11-30 時点）

### 3.1 モーダル

- `uiParts/Modal` を 3 箇所で使用: `uiParts/Dialog`（全体のメッセージ表示）、`SignIn/PasswordReset`、`Event/PracticeDetail`
- 関連コード: `uiParts/Overlay/indes.tsx`（ポータル）、`hooks/useModal.ts`、`hooks/useDialog.ts`、`libs/utils/handleTabDown.ts`（フォーカストラップ）、`_app.tsx` の `<div id="overlay" />`
- 問題
  - 背景が inert にならない。スクリーンリーダーの仮想カーソルで背景に出られる
  - フォーカストラップのセレクタが `[tabindex="0"]` と `[contenteditable]` しか拾わないため、対象から漏れる要素がある
  - `CloseButton` がアイコンだけのボタンで、アクセシブルな名前がない
  - モーダルに名前（`aria-labelledby`）がない

### 3.2 出欠ラジオ（`Event/AttendanceForm/AttendanceForm.tsx`、`hooks/useAttendance.ts`）

- `<span role="radio">` × 5 を `aria-checked`、roving tabindex、`handleKeyDownRadio` で手作りしている
- **既存の不具合（今回見つけたもの）**: `handleKeyDownRadio` は `parentElement`（`.radioRow`）の中だけを探すため、矢印キーで 1 行目（出席・欠席）と 2 行目（遅刻・早退・未定）の間を移動できない。キーボードだけでは、フォームを開いたときの初期値（出席 / 欠席）から遅刻・早退・未定を選べない
  - フォームを開くと各日付に初期値（今日以降は「出席」、過去は「欠席」）が入るため、5 つとも `tabIndex={-1}` になる状態はなく、Tab ではどの日付にも到達できる
- `fieldset` + `legend` が既にあるため、内側の `role="radiogroup"` は重複している

### 3.3 フォーム

| 箇所 | 現状 | あるべき値 |
|---|---|---|
| `SignUp.tsx` のパスワード | `autocomplete` なし | `new-password` |
| `SignIn.tsx` / `SignUp.tsx` / `PasswordReset` のメール | `autocomplete` なし | `username` + `spellCheck={false}` |
| `AttendanceForm.tsx` の名前 | `off` | `name` |

### 3.4 出欠表（`Event/AttendanceTable`）

- 備考の表示切替: CSS が `[data-is-shown='ture']`（タイポ）。`div` がもともと `display: block` なので偶然動いている
- 行ハイライト: `<tr onClick>` で `classList.toggle`。キーボードでは使えない

### 3.5 その他

- `uiParts/Loading`: `@keyframes load5` が 2 重に定義されている。`prefers-reduced-motion` に未対応。中身が空の `div` なので支援技術に読み込み中であることが伝わらない
- `outline: none`: `Layout`（`main`）、`Sectioning`、`Modal` で使用している。どれもプログラムからフォーカスを移すための要素
- `vh`: `Layout` の `100vh`、`Modal` の `85vh`、`AttendanceTable` の `80vh` / `60vh`
- `_document.tsx`
  - `<title>` を `_document` に書いている（Next.js が非推奨としている）
  - `shrink-to-fit=no` は今は効果がない
  - `msapplication-*` は不要。`msapplication-starturl` は存在しない `/mypage` を指している
  - `apple-touch-icon` が 9 サイズある（180×180 の 1 枚で足りる）

## 4. 実施ステップ

ステップごとに 1 PR とする。各 PR で「6. 検証方法」をすべて満たしてからマージする。順番は効果が大きく、影響範囲が小さいものから並べている。

### Step 1: すぐ直せるアクセシビリティ・自動入力の修正

- `CloseButton` に `aria-label="閉じる"` を付け、SVG に `aria-hidden="true"` を付ける
- 3.3 の表のとおり `autoComplete` と `spellCheck` を設定する
- `AttendanceTable/index.module.scss` の `'ture'` を `'true'` に直す（Step 5 で置き換えるまでのつなぎ）
- 完了条件: Sign Up 画面で Chrome・Safari がパスワードの自動生成を提案し、ログイン画面で保存済みの認証情報が入力候補に出ること
- 実施結果
  - `CloseButton` / `SignIn` / `SignUp` に、属性が付いていることを確かめるテストを追加した。React のサーバー描画は `autoComplete` をキャメルケースのまま出すため、大文字小文字を区別せずに照合している
  - `master` の時点で `exportToExcel.test.ts` が `document is not defined` で落ちている。テスト環境を node にした変更（a2a8301）と、DOM を使うテストを足したパート絞り込み（#53）が別々にマージされたため。Step 1 とは関係しないので別の PR（#55）で直した

### Step 2: モーダルを `<dialog>` に置き換える

- `uiParts/Modal` を `<dialog>` ベースに書き直す
  - `<dialog>` は常に描画し、Redux の開閉状態（`isOpen`）が変わったら `useEffect` で `showModal()` / `close()` を呼ぶ。中身は開いている間だけ描画する
    - 当初は「開いているときだけ描画し、マウント時に `showModal()` を呼ぶ」予定だった。しかしその形だと、閉じるときに dialog が DOM から外されるだけで `close()` が呼ばれず、ブラウザがフォーカスを元の要素へ戻さない
  - `onClose` で Redux の閉じるアクションを dispatch する。Esc と戻るジェスチャーによる閉じる操作はブラウザに任せる
    - `close` イベントは Redux から閉じたときにも発火するため、`useModal` / `useDialog` の閉じる処理は反転（toggle）ではなく閉じる専用（`false` を渡す）にする
  - Props に `labelledBy` を足し、呼び出し側の見出しの id（`useId()`）を `aria-labelledby` に渡す。`Dialog` はタイトルの `div` に id を振る
  - 削除するもの: `role="dialog"`、`aria-modal`、`tabIndex={-1}`、`onKeyDown`、`handleKeydown` の Props
- CSS
  - `.root` は `dialog` の既定スタイル（中央寄せ、最前面）を使い、背景は `::backdrop` に移す（`rgb(0 0 0 / 80%)`）
  - `dialog:modal` に `overscroll-behavior: contain`、`::backdrop` に `overflow: hidden; overscroll-behavior: contain` を付ける（背景のスクロール防止。`::backdrop` は既定ではスクロールコンテナではなく、`overflow: hidden` が無いと `overscroll-behavior` が効かない。未対応ブラウザでは効かないだけなので fallback はない）
  - `display` を `dialog` に直接指定しない（閉じた状態を上書きしてしまうため）
- 削除するもの: `uiParts/Overlay/`、`libs/utils/handleTabDown.ts`、`_app.tsx` の `<div id="overlay" />`、`useModal` / `useDialog` のキー処理とフォーカスを戻す処理、`$z_overlay` / `$z_modal`
- 注意点
  - `useDialog` は閉じたときに `#main` へフォーカスを移しているが、ネイティブの `<dialog>` は開く直前にフォーカスがあった要素へ戻す。全体メッセージは非同期処理のあとに開くので、戻り先のボタンが disabled になっていたり消えていたりする可能性がある。実機で確認し、必要なら `close` イベントで `#main` に移す処理だけ残す
  - jsdom は `showModal()` を実装していない可能性がある。モーダルを描画するテストを書く場合は `setupTests.ts` でスタブする（現状そのようなテストはない）
- コメント: `closedby="any"` を使わない理由（2. 決定事項）をコードに残す
- 完了条件: 3 つのモーダルすべてで、Esc で閉じる・Tab が中に留まる・閉じたら元の位置にフォーカスが戻る・背景が読み上げられない、を確認できること
- 実施結果
  - 注意点の 1 つ目（戻り先が無い場合）は、`close` イベントの時点でフォーカスが `body` にあるか dialog の中に残っていれば `#main` に移す形で対応した。戻り先がある場合はブラウザの既定のまま
    - 戻り先が無いとき、Chrome は `body` に落とすが、WebKit は dialog の中に残す（そのあと中身を消すと `body` に落ちる）。当初は `body` だけを見ていたため WebKit で効かず、手動確認（2-5）で見つかった
  - Safari はマウスでクリックしたボタンにフォーカスを移さないため、開く前のフォーカスが `body` になり、閉じたときに戻す先が無い。モーダルを開くボタン（パスワードリセット、出欠表の日付）がクリック時に自分にフォーカスするようにした（手動確認の 2-4 で見つかった）
  - 確認のため、`Modal` だけを使う検証ページを Vite で立て、Chrome と Playwright の WebKit で開閉後のフォーカスを測った（検証ページはコミットしていない）
  - モーダルを描画するテストは `renderToStaticMarkup` で書いたため、`showModal()` のスタブは不要だった（effect が動かない）
  - `Heading` に `id` を渡せるようにした

### Step 3: 出欠ラジオをネイティブの radio にする

- 各日付で ``<input type="radio" name={`attendance-${date.id}`} value="presence" …>`` を 5 つ並べ、`<label>` で包む
  - 〇・× は `aria-label` ではなく、視覚的にだけ隠したテキスト（「出席」「欠席」）を label に入れる
  - input は視覚的にだけ隠し、状態に応じた装飾で今の見た目を再現する
- `onChange` で `changeAttendanceItem({ dateId, attendance: e.target.value })` を dispatch する。`id.split('-')` で値を取り出す今の方法をやめる
- 削除するもの: `handleKeyDownRadio`、`role="radiogroup"` / `role="radio"` / `aria-checked` / `tabIndex` の計算
- これで 3.2 の不具合も解消する（ネイティブの radio は、行の分け方に関係なく同じ `name` のもの全体を矢印キーで移動できる）
- テスト: `useAttendance` の `handleChangeRadio`（仮称）について「選んだ値が該当する日付の出欠に反映されること」を追加する
- 完了条件: キーボードだけで、遅刻・早退・未定を含む任意の出欠を選んで新規の出欠登録を完了できること
- 実施結果
  - 状態の装飾は、隣の `<span>` ではなく `label` に `:has(:checked)` / `:has(:focus-visible)` で当てた。input と文字を同じ label に入れたまま装飾でき、マークアップが単純になるため（`:has()` は Baseline Widely available）
  - 変更は `handleChangeRadio(dateId, attendance)` として、`onChange` から日付と値を直接渡す形にした
  - テストは、hook ではなく出欠フォームを jsdom で描画して確かめた（同じ `name` のグループ、選択状態、読み上げ用の名前、押したときに日付と値が伝わること）
  - Vite で変更前後のフォームを並べた検証ページを作り、Chrome と Playwright の WebKit で確かめた（検証ページはコミットしていない）
    - Chrome: Tab で選択中のラジオに止まり、→ で 5 つ全体を移動できる。見た目は変更前と同じ
    - WebKit: 初期設定では Tab がラジオを飛ばす（Safari は Tab でテキスト欄以外に移動しない）。Option + Tab では止まり、→ で 5 つ全体を移動できる。変更前の `span` は `tabindex` 付きだったため初期設定でも Tab で止まっていたが、これは他のネイティブのフォーム部品と同じ Safari の挙動に揃う形になる
    - WebKit: 矢印キーで移動した先のラジオは `:focus-visible` にならず、フォーカスリングが消える（React を使わない素の HTML でも同じ。WebKit の挙動）。選択中の色は一緒に動くため位置は分かる。`:focus` に変えると Chrome でマウスで押したときにもリングが出て見た目が変わるため、`:focus-visible` のままにした

### Step 4: ローディング表示を作り直す

- `<progress aria-label="読み込み中" className={styles.root} />`（`value` なし = indeterminate）にする
- `conic-gradient` のリングを `rotate` でアニメーションさせる
- `@media (prefers-reduced-motion: reduce)` では止めずに回転を遅くする（6s 程度）
- `@media (forced-colors: active)` では `forced-color-adjust: none` を指定し、システムカラーで描く
- 中を抜いてリングにする（方法は実施結果を参照）
- 2 重の `@keyframes load5` は作り直す過程で消える
- 完了条件: OS の「視差効果を減らす」設定をオンにすると回転が遅くなること。VoiceOver で「読み込み中」と読まれること
- 実施結果
  - 色は計画から変えた。`$bgColor` はページの背景と同じ色で土台が見えず、`$primaryColor` の円弧は背景とのコントラストが約 1.7:1 で UI 部品の基準（3:1）に届かないため、円弧を `$quaternaryColor`（濃い茶色）、土台を `$primaryColor` にした。土台を明るくすると背景とほぼ同じ（約 1.1:1）になり見えなくなるため、明るくせずに使う（背景とは約 1.7:1、円弧とは約 4.2:1）
  - 中抜きは `background-clip: border-area` を使わず、どのブラウザでも `mask-image` で描くようにした。Firefox 向けに代替が要るため、最初から一本にして `@supports` の分岐をなくした
  - 円弧の長さを変える演出（`@property` で角度を動かすもの）は入れず、固定の円弧を回すだけにした
  - 検証ページで Chrome・WebKit・Firefox を確かめた。3 つとも同じ見た目で、reduced-motion では 6 秒、通常は 1 秒で回る。強制カラーモードでは変更前のスピナーは消えてしまうが、変更後は円弧が見える

### Step 5: 出欠表の操作を見直す

- 備考: `<button popoverTarget={id}>` と `<div id={id} popover="auto">` にする（id は `useId()` で振る）
  - 位置はパート絞り込みと同じく `position-area` で指定し、Anchor Positioning 未対応のときは既定の中央表示に任せる
  - Esc・外側クリックで閉じる動作と、同時に 1 つしか開かない動作がブラウザから得られる
  - `toggleAttendanceRemark.ts` と `data-is-shown` まわりの CSS を削除する
  - 備考の div が export（`table_to_book`）されるセルの文字列に混ざらないか確認する。混ざる場合はパート絞り込みと同じく table の外に置く → 実施結果を参照（変更前から混ざって出力されていたため、セルの中に残した）
- 行ハイライト（案 A で決定）
  - 状態: コンテナ（`AttendanceTable/index.tsx`）に `useState<Set<string>>`（ハイライト中の userId）を置く。パート絞り込みと同じく出欠表の中だけで使う一時的な状態なので、Redux や storage には置かない
  - トグルボタン: 名前セルの先頭に `<button type="button" aria-pressed={…} aria-label={`${name}の行を強調`}>` を置く
    - 自分の行は名前自体が編集用のボタンなので、それとは別のボタンにする
    - 印（☆ / ★）は CSS の `::before` で出し、ボタンの中身は空にする。export がセルの文字列を書き出すため、文字を入れると Excel に混ざる
  - 行クリック: マウスで行のどこを押しても切り替えられる今の操作を残し、同じ state を更新する。ボタン側は `stopPropagation` して二重に切り替わらないようにする
  - CSS: `tr` には CSS Modules のクラス（`.highlighted`）を付ける。`global.scss` の `.highlight` と、`tr[class~='highlight']` の回避策を削除する
  - DOM を直接書き換えなくなるので、パート絞り込みで行が `hidden` になってから再表示されてもハイライトは残る
- テスト: 出欠表のコンテナについて「トグルボタンを押すと `aria-pressed` が切り替わり、行にハイライトのクラスが付くこと」「パート絞り込みで非表示にして再表示してもハイライトが残ること」を追加する
- 完了条件: キーボードで備考の開閉と行ハイライトの切り替えができること。export の結果が変わらないこと
- 実施結果
  - 変更前の export を調べたところ、備考のあるセルは「遅刻30分遅れ」のように、出欠の記号に続けて備考の文字も出力していた。table の外に出すとこの内容が変わるため、popover はセルの中に置いた。popover は画面では最前面に出るが、DOM の位置はセルの中のままなので export は変わらない
  - 変更前の export の内容をそのまま期待値にしたテストを足し、ハイライトしても内容が変わらないことを確かめている
  - 備考の吹き出しの矢印（`::after`）はやめた。位置が反転したときに矢印の向きが合わなくなるため
  - `$z_remark` は popover が最前面に出るため不要になり、削除した
  - Vite の検証ページで Chrome・WebKit・Firefox を確かめた。3 つとも、備考はボタンのすぐ上に出て、Esc・外側のクリックで閉じ、同時に 1 つだけ開く。☆ はクリック・行のクリック・Enter・Space で切り替わる。今回確かめた Firefox（159）は Anchor Positioning に対応していて、画面中央ではなくボタンの近くに出た

### Step 6: CSS の細かい修正

- `outline: none` を `:focus:not(:focus-visible)` に限定する（3 箇所）
- `100vh` → `100dvh`、`85vh` / `80vh` / `60vh` → `dvh`（Baseline Widely available のため fallback はない）
- 完了条件: iOS Safari でアドレスバーが出ている状態でも、モーダルと出欠表が画面からはみ出さないこと

### Step 7: `_document.tsx` の整理（任意）

- `<title>` を `_app.tsx` の `next/head` に移す
- `shrink-to-fit=no`、`msapplication-*`、180×180 以外の `apple-touch-icon` を削除する（`public/pwa/` の画像は manifest から参照されているものを残す）
- 完了条件: ホーム画面に追加したときのアイコンとタイトルが変わらないこと（iOS・Android）

### スコープ外（記録のみ）

- 日付処理（`getDayOfTheWeek` / `getStringDate`）の `Intl.DateTimeFormat` / `padStart` 化。効果が小さいため、触るついでがあれば行う
- `hideColumns` / `showAllColumns` の DOM 直接操作を React の state に移すこと（行ハイライトは Step 5 で state に移す）
- 出欠登録後にイベントへ日付が追加されると、その出欠には新しい日付の項目が無く、編集フォームでその日付のラジオが未選択のまま保存できる（Step 3 の cubic のレビューで指摘）。保存ボタンの処理が `preventDefault()` するためブラウザの入力チェック（`required`）は働かず、`isAttendanceInvalid` も日付ごとの選択を見ていない。変更前（`aria-required`）から同じで、Step 3 で生まれたものではない。出欠表の列のずれなど、日付が足りない出欠の扱い全体にかかわるため、この計画の Step をすべて終えたら（任意の Step 7 を行わない場合は Step 6 のあと）別の PR で対応する（2026-11-30 決定）

## 5. ブランチ戦略

- `master` から Step ごとにブランチを切る（例: `fix/a11y-autofill`、`refactor/native-dialog`、`refactor/native-radio`）
- Step 2 と Step 3 は互いに独立しているので並行して進めてよい。Step 5 は Step 2 のあとに行う（CSS の z-index 定数を整理するため）

## 6. 検証方法

### 6.1 自動チェック（全 PR）

| チェック | 期待 |
|---|---|
| `npm run lint`（typecheck / oxlint / oxfmt / knip / stylelint） | 通過。削除したファイルが knip で未使用として検出されないこと |
| `npm test` | 通過 |
| `npm run build` | 通過 |

### 6.2 手動チェック（Vercel Preview）

各 PR で「7. 動作確認観点」の該当 Step の項目をすべて確認する。PR の説明に ID ごとのチェックリストを貼り、確認した環境を書く。

| 略称 | 環境 |
|---|---|
| Chrome / Safari / Firefox | macOS の各ブラウザ最新版 |
| VO | macOS VoiceOver + Safari（`Cmd + F5` で起動、`Ctrl + Option + →` で読み進める） |
| iOS | iPhone の Safari |
| Android | Android の Chrome |

## 7. 動作確認観点

- 「環境」列が空の項目は Chrome で確認すれば足りる
- キーボードの項目はマウスに触らずに行う
- 「回帰」は今回の変更で壊れていないことの確認

### 7.1 Step 1: すぐ直せる修正

| ID | 手順 | 期待結果 | 環境 |
|---|---|---|---|
| 1-1 | VO を起動し、パスワードリセットのモーダルで閉じるボタン（×）にフォーカスする | 「閉じる、ボタン」と読まれる | VO |
| 1-2 | `/signup` でパスワード欄にフォーカスする | ブラウザが強いパスワードを提案する | Chrome, Safari |
| 1-3 | `/signup` で登録し、ブラウザの「パスワードを保存」に応じる | メールアドレスがユーザー名として保存される | Chrome, Safari |
| 1-4 | ログアウトして `/login` を開く | 1-3 で保存した認証情報がメール欄の候補に出て、選ぶとパスワードも入力される | Chrome, Safari |
| 1-5 | パスワードリセットのモーダルのメール欄にフォーカスする | 保存済みのメールアドレスが候補に出る | Chrome |
| 1-6 | メール欄に英字を入力する | スペルチェックの赤線が出ない。先頭が勝手に大文字にならない | Safari, iOS |
| 1-7 | 出欠登録フォームの名前欄にフォーカスする | ブラウザに登録した氏名が候補に出る | Chrome |
| 1-8 | 出欠表で、備考がある出欠（下線付き）を押し、もう一度押す | 1 回目で備考の吹き出しが出て、2 回目で消える | |

### 7.2 Step 2: モーダルの `<dialog>` 化

対象は 3 つのモーダル。開き方は次のとおり。

- **M1 パスワードリセット**: `/login` で「パスワードリセット」を押す
- **M2 練習詳細**: 出欠表で日付のボタンを押す
- **M3 全体メッセージ**: `/login` で誤ったパスワードでログインする（エラーメッセージが出る）

Safari は初期設定では Tab でボタンに移動しない。キーボードの項目は「設定 → 詳細 → Tab キーを押したときに Web ページ上の各項目を強調表示」をオンにするか、Option + Tab で移動して確認する。

| ID | 手順 | 期待結果 | 環境 |
|---|---|---|---|
| 2-1 | M1〜M3 をそれぞれ開く | 画面中央に表示され、背景が暗くなる。見た目が変更前と同じ | Chrome, Safari, Firefox |
| 2-2 | M1〜M3 をキーボードで開き、Tab と Shift+Tab を繰り返す | フォーカスがモーダルの中だけを巡回し、背景の要素に移らない | Chrome, Safari, Firefox |
| 2-3 | M1〜M3 を開いて Esc を押す | モーダルが閉じる | Chrome, Safari, Firefox |
| 2-4a | キーボードで M1・M2 を開閉する（Tab で移動して Enter で開き、Esc で閉じる）。閉じた直後のフォーカスを見る | 開く前のボタン（「パスワードリセット」/ 日付ボタン）にフォーカスリングが出ている | Chrome, Safari |
| 2-4b | マウスで M1・M2 を開閉し（クリックで開き、×で閉じる）、そのあと Tab を 1 回押す | 開く前のボタンの次の要素にフォーカスが移る（閉じた直後にリングが出ないのはブラウザの仕様） | Chrome, Safari |
| 2-5 | M3 を閉じ、そのまま Tab を 1 回押す | `main` の先頭（画面の上の方）にある最初の操作できる要素にフォーカスが移る。ヘッダーより前や画面の一番下に飛ばない | Chrome, Safari |
| 2-6 | M1〜M3 の閉じるボタン（×）、「閉じる」「キャンセル」で閉じる | どれでも閉じる。閉じたあと Redux の状態も閉じている（もう一度開くボタンを 1 回押すだけで開く） | |
| 2-7 | M1〜M3 を開いて背景（暗い部分）をクリックする | 閉じない（変更前と同じ） | |
| 2-8 | VO で M1 を開く | モーダルの見出し（「パスワードリセットフォーム」）が読まれる。`Ctrl + Option + →` で読み進めても背景の内容が読まれない | VO |
| 2-9 | VO で M3 を開く | エラーのタイトルが読まれる | VO |
| 2-10 | M2 の内容が画面より長い状態で、モーダル内をスクロールする | モーダルの中だけがスクロールし、端まで行っても背景のページがスクロールしない（Safari は背景も動いてよい） | Chrome, iOS |
| 2-11 | M1 を開いて、端末の戻るジェスチャー / 戻るボタンを使う | モーダルが閉じる（ページは戻らない） | Android |
| 2-12 | M2 を開いたまま別のイベントへのリンクをたどる / ブラウザの戻るで移動する | 移動後にモーダルが残っていない | |
| 2-13 | M1 でメールアドレスを入れて「リセットメールの送信」を押す | 送信が成功し、結果のメッセージ（M3）が表示される（回帰） | |
| 2-14 | 出欠表の sticky ヘッダー・固定列の上に M2 を開く | モーダルがヘッダーや固定列より手前に表示される（z-index の回帰） | |

### 7.3 Step 3: 出欠ラジオのネイティブ化

事前準備: 出欠を未登録のユーザーでイベントを開き、「出欠作成」を押す。

Safari は初期設定では Tab でラジオに移動しない。キーボードの項目は、7.2 と同じく「Tab キーを押したときに Web ページ上の各項目を強調表示」をオンにするか、Option + Tab で移動して確認する。

| ID | 手順 | 期待結果 | 環境 |
|---|---|---|---|
| 3-1 | キーボードだけで区分・パート・名前を入力し、Tab で進む | 各日付で選択中のラジオ（初期値は「出席」）にだけフォーカスが止まる（変更前と同じ） | Chrome, Safari, Firefox |
| 3-2 | 3-1 の状態で矢印キー（→ / ↓）を押し続ける | 出席 → 欠席 → 遅刻 → 早退 → 未定の順に選択が移る（**変更前は「欠席」から「遅刻」へ移れなかった**） | Chrome, Safari, Firefox |
| 3-3 | 3-2 で選択した状態から Tab を押す | 同じ日付の他のラジオには止まらず、次の入力欄（遅刻・早退・未定詳細）に進む | |
| 3-4 | マウスで 〇 / × / 遅刻 / 早退 / 未定 をそれぞれ押す | 押したものが選択状態の見た目になり、他は選択が外れる | Chrome, Safari, iOS |
| 3-5 | キーボードでラジオにフォーカスする | フォーカスリングが見える。マウスで押したときは出ない（Safari は、矢印キーで移動したあとはリングが消え、選択中の色だけが動く。WebKit の挙動） | Chrome, Safari |
| 3-6 | 日付ごとに異なる出欠を選ぶ | 日付をまたいで選択が干渉しない | |
| 3-7 | 全日付を選んで「出欠の作成」を押す | 出欠表に選んだとおりの記号（〇 / × / 遅刻など）が表示される | |
| 3-8 | 自分の名前を押して編集フォームを開く | 登録済みの出欠が選択された状態で表示される。変更して「出欠の更新」を押すと反映される | |
| 3-9 | 「出欠作成」を押してフォームを開いた直後の選択状態を見る | 今日以降の日付は「出席」、過去の日付は「欠席」が選択されている（変更前と同じ） | |
| 3-10 | VO でラジオにフォーカスする | 「出席、ラジオボタン、1/5」のように、名前・種類・位置と、どの日付のグループかが読まれる | VO |
| 3-11 | 画面幅を狭くする（スマホ幅） | 〇×と遅刻・早退・未定のレイアウトが変更前と同じ | iOS |

### 7.4 Step 4: ローディング表示

事前準備: DevTools の Network で「Slow 4G」にすると表示を確認しやすい。

| ID | 手順 | 期待結果 | 環境 |
|---|---|---|---|
| 4-1 | ホーム、イベント詳細、設定のパートを開く | 読み込み中にリング型のスピナーが回転して表示され、読み込みが終わると消える | Chrome, Safari, Firefox |
| 4-2 | OS の「視差効果を減らす」（macOS: アクセシビリティ → ディスプレイ → 視差効果を減らす）をオンにして 4-1 を行う | スピナーは止まらず、ゆっくり回る | Chrome, Safari |
| 4-3 | VO を起動して 4-1 を行う | 「読み込み中」と読まれる | VO |
| 4-4 | DevTools の Rendering で「Emulate CSS media feature forced-colors: active」を指定する | スピナーが消えずに見える | Chrome |
| 4-5 | Firefox で 4-1 を行う | 中が抜けたリングとして、Chrome・Safari と同じ見た目で表示される | Firefox |

### 7.5 Step 5: 出欠表の操作

| ID | 手順 | 期待結果 | 環境 |
|---|---|---|---|
| 5-1 | 備考がある出欠を押す | 備考がセルのすぐ上に表示される | Chrome, Safari |
| 5-2 | 5-1 の状態で Esc を押す / 備考の外をクリックする | 備考が閉じる | Chrome, Safari |
| 5-3 | 5-1 の状態で別の備考を押す | 先に開いていた備考が閉じ、新しい備考だけが開く | |
| 5-4 | キーボードで備考のボタンにフォーカスして Enter を押す | 備考が開く。もう一度 Enter で閉じる | |
| 5-5 | 出欠表を横・縦にスクロールした状態で備考を開く | セルの近くに表示され、画面外にはみ出す場合は向きが反転する | Chrome, Safari |
| 5-6 | Firefox で備考を開く | ボタンの近くに表示される（Anchor Positioning 未対応の古い版では画面中央に表示される。どちらでも内容は読める） | Firefox |
| 5-7 | 備考を開いても、その行のハイライトは切り替わらない | 行のハイライト状態が変わらない | |
| 5-8 | 名前セルの ☆ を押す | ★ に変わり、行全体（固定列を含む）がハイライト色になる。もう一度押すと元に戻る | Chrome, Safari, iOS |
| 5-9 | 行の ☆ 以外の場所（コメント欄など）をクリックする | 変更前と同じくハイライトが切り替わり、☆ / ★ も連動する | |
| 5-10 | ☆ を押す | 行クリックの処理と二重に動かない（1 回押すと 1 回だけ切り替わる） | |
| 5-11 | キーボードで ☆ にフォーカスし、Enter / Space を押す | ハイライトが切り替わる | |
| 5-12 | VO で ☆ にフォーカスする | 「（名前）の行を強調、切り替えボタン、オフ」と読まれ、押すと「オン」になる | VO |
| 5-13 | 自分の行で、名前（編集用ボタン）を押す | 編集フォームが開き、ハイライトは切り替わらない（回帰） | |
| 5-14 | 行をハイライトしたあと、パート絞り込みでその行を非表示にし、「すべて表示」で戻す | ハイライトが残っている | |
| 5-15 | 行をハイライトし、備考を開いた状態で「export」を押す | Excel にハイライトの印（☆ / ★）が含まれず、内容が変更前と同じ（備考は変更前と同じく「遅刻30分遅れ」のように出欠の記号に続けて出力される） | Chrome |
| 5-16 | 列の非表示・全列表示を使う | 変更前と同じく動く（回帰） | |

### 7.6 Step 6: CSS の細かい修正

| ID | 手順 | 期待結果 | 環境 |
|---|---|---|---|
| 6-1 | ページを移動する（ホーム → イベント詳細） | `main` にフォーカスが移っても枠線が出ない | Chrome, Safari |
| 6-2 | 6-1 のあと Tab を押す | 次の要素にフォーカスリングが出る | Chrome, Safari |
| 6-3 | アドレスバーが表示された状態で M2（練習詳細）を開く | モーダルの上下が画面からはみ出さず、閉じるボタンが押せる | iOS, Android |
| 6-4 | アドレスバーが表示された状態で出欠表を縦にスクロールする | 表の下端が画面内に収まり、表の中だけでスクロールできる | iOS, Android |
| 6-5 | 内容が少ないページ（ログイン画面）を開く | フッターが画面の下端にあり、余計なスクロールが出ない | iOS, Chrome |

### 7.7 Step 7: `_document.tsx` の整理

| ID | 手順 | 期待結果 | 環境 |
|---|---|---|---|
| 7-1 | 各ページを開く | タブのタイトルが「出欠さん」。開発サーバーのコンソールに `<title>` の警告が出ない | Chrome |
| 7-2 | ホーム画面に追加する | アイコンと名前（出欠さん）が変更前と同じ。開くとブラウザの UI なしで起動する | iOS, Android |
| 7-3 | ブラウザのタブのファビコンを見る | 変更前と同じアイコンが出る | Chrome, Safari |
