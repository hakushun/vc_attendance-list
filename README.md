# Attendance list on Vercel
This is an application to take attendance specialized in orchestra and brassband.

## Setup

Node.js 26 系（Active LTS）を使う。バージョンは `.nvmrc` と `package.json` の `engines` で指定しており、Vercel も `engines` に従って 26.x でビルドする。

```sh
npm ci
cp .env.example .env.local # Firebase の値と NEXT_PUBLIC_ADMIN_USER_ID を実際の値に置き換える
npm run dev
```

`.env.example` はダミー値のため、`next build` は通るが Firebase には接続できない。
`NEXT_PUBLIC_ADMIN_USER_ID` には管理者の Firebase Auth UID を設定する。設定しないと、既存イベントの日程の追加・削除ができない。

## テスト

```sh
npx playwright install chromium webkit # Browser Mode のテストが使うブラウザ本体を入れる。初回と、playwright を更新したあとに実行する
npm test               # すべてのテスト（unit と browser）
npm run test:unit      # node / jsdom のテストだけ。ブラウザを起動しないので速い
npm run test:browser   # 実ブラウザ（Chromium・WebKit）のテストだけ
npm run test:coverage  # カバレッジのレポートを coverage/ に出す
npm run test:rules     # Firestore のセキュリティルールのテスト。エミュレーターを動かすため Java（21 以上）が要る
npm run test:e2e       # Playwright の E2E。Firebase のエミュレーター（Auth・Firestore）に向けて build し直してから実行する。Java（21 以上）と `npx playwright install chromium` が要る
```

- 実ブラウザでしか確かめられない挙動（フォーカス、`<dialog>`、popover、キーボード操作）は、Vitest Browser Mode のテスト（`*.browser.test.tsx`）に書く
- 画面をまたぐ一連の操作（ログイン、出欠の登録、ページの移動など）は、E2E（`e2e/*.spec.ts`）に書く。本番の Firebase には接続せず、`demo-` で始まるプロジェクト ID のエミュレーターだけを使う
- 計画書（`docs/`）に動作確認観点を書くときは「確認」列（自動 / 自動 + 手動 / 手動 / 対象外）を設け、まず自動テストにできるかを検討する。自動にした項目にはテストの名前を書き、PR の手動チェックリストから外す（例: `docs/modern-web-improvement-plan.md` の 7 章）
- macOS の WebKit は Safari と同じく Tab でボタンやラジオに止まらないため、Tab の順を確かめるテストは Mac の WebKit では飛ばす。CI（Linux）の WebKit では実行される

## Firestore のセキュリティルール

ルールは `firestore.rules` で管理し、リポジトリの内容を正とする。Firebase のコンソールでは直接編集しない（次のデプロイでコンソールの変更が消えるため）。

変更は PR で `npm run test:rules` を通し、`master` にマージしたあとで手元から反映する。

```sh
npx firebase login
npx firebase deploy --only firestore:rules
```

デプロイの前に、コンソールのルールが前回のデプロイから変わっていないことを確かめる。変わっていたら、先にリポジトリに取り込む。

## PWA（Service Worker）

Service Worker は [Serwist](https://serwist.pages.dev/) で `src/sw.ts` からビルドする。
`npm run build` は `next build` の後に `serwist build` を実行し、`public/sw.js` を生成する（生成物のため git の管理対象外）。
`npm run dev` では Service Worker を登録しない。

## xlsx の更新

`xlsx`（SheetJS）は npm 上の配布が 0.18.5 で止まっており、修正版は SheetJS 公式 CDN でのみ配布されている。
そのため `package.json` では CDN の tarball の URL を直接指定している。
`npm update` や `npm audit fix`、Dependabot では新しいバージョンに追従しないので、次の手順で手動で更新する。

1. [SheetJS CDN](https://cdn.sheetjs.com/) とリリースノートで最新版とセキュリティ修正の有無を確認する
2. `npm install --save https://cdn.sheetjs.com/xlsx-<version>/xlsx-<version>.tgz` を実行する
3. イベント画面から Excel 出力ができることを確認する

`npm audit` は URL で指定した依存もバージョンで検査するため、`xlsx` に既知の脆弱性があれば警告が出る（0.20.3 は既知の脆弱性の修正版のため警告は出ない）。ただし新しいバージョンへの更新は自動では行われないため、SheetJS 側のリリースも定期的に確認する。
