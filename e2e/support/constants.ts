import { superusers } from '../../src/config/superusers';

// firebase emulators:exec の --project と、E2E 用の build の NEXT_PUBLIC_FIREBASE_PROJECT_ID に同じ値を使う。
// ずれると、テストで用意したデータが画面から見えなくなる
export const PROJECT_ID = 'demo-vc-attendance';

// 管理者。superusers.ts の末尾（「管理者」）で、firestore.rules の isAdmin() と同じ UID。
// 「イベント編集」（isSuperuser）と、日付の追加・削除（NEXT_PUBLIC_ADMIN_USER_ID）と、日付を変えたときに
// 全員の出欠を書き直す処理（ルールの isAdmin()）の 3 つを通すため、この UID でユーザーを作る。
// E2E のために superusers.ts を書き換えない
export const ADMIN_UID = superusers[superusers.length - 1];

// 管理者ではない superuser。「イベント編集」は出るが、日付の追加・削除はできず、他人の出欠も書けない
export const SUPERUSER_UID = superusers[0];

export const AUTH_EMULATOR = 'http://localhost:9099';
export const FIRESTORE_EMULATOR = 'http://localhost:8080';
export const PASSWORD = 'password1234';
