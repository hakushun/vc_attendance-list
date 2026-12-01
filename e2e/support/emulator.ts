import { AUTH_EMULATOR, FIRESTORE_EMULATOR, PASSWORD, PROJECT_ID } from './constants';

// エミュレーターも本番と同じ firestore.rules で動くため、データの準備はルールを通らない owner として行う。
// 付けないとログインしていない書き込みとして拒否される（403）
const OWNER = { Authorization: 'Bearer owner', 'Content-Type': 'application/json' };

const request = async (url: string, init: RequestInit) => {
  const response = await fetch(url, { ...init, headers: { ...OWNER, ...init.headers } });
  if (!response.ok) {
    throw new Error(`${init.method} ${url} failed: ${response.status} ${await response.text()}`);
  }
  return response.json() as Promise<Record<string, unknown>>;
};

export const clearEmulators = async (): Promise<void> => {
  await request(
    `${FIRESTORE_EMULATOR}/emulator/v1/projects/${PROJECT_ID}/databases/(default)/documents`,
    { method: 'DELETE' },
  );
  await request(`${AUTH_EMULATOR}/emulator/v1/projects/${PROJECT_ID}/accounts`, {
    method: 'DELETE',
  });
};

// UID を指定してユーザーを作る。owner の権限があるとき、エミュレーターは localId の指定を受け付ける
export const createUser = async (uid: string, email: string): Promise<void> => {
  await request(
    `${AUTH_EMULATOR}/identitytoolkit.googleapis.com/v1/projects/${PROJECT_ID}/accounts`,
    {
      method: 'POST',
      body: JSON.stringify({ localId: uid, email, password: PASSWORD }),
    },
  );
};

// パスワードリセットのメールは実際には送られず、発行されたコードがエミュレーターに残る
export const getOobCodes = async (): Promise<{ email: string; requestType: string }[]> => {
  const body = await request(`${AUTH_EMULATOR}/emulator/v1/projects/${PROJECT_ID}/oobCodes`, {
    method: 'GET',
  });
  return body.oobCodes as { email: string; requestType: string }[];
};

type FirestoreValue =
  | { nullValue: null }
  | { booleanValue: boolean }
  | { integerValue: string }
  | { doubleValue: number }
  | { stringValue: string }
  | { arrayValue: { values: FirestoreValue[] } }
  | { mapValue: { fields: Record<string, FirestoreValue> } };

// アプリが書くデータと違う形で黙って置かないよう、変換できない値はエラーにする
// （Firestore の SDK も、既定では undefined を書き込むとエラーにする）
const toValue = (value: unknown): FirestoreValue => {
  if (value === null) return { nullValue: null };
  if (typeof value === 'boolean') return { booleanValue: value };
  if (typeof value === 'number') {
    return Number.isInteger(value) ? { integerValue: String(value) } : { doubleValue: value };
  }
  if (typeof value === 'string') return { stringValue: value };
  if (Array.isArray(value)) return { arrayValue: { values: value.map(toValue) } };
  if (typeof value === 'object' && Object.getPrototypeOf(value) === Object.prototype) {
    return { mapValue: { fields: toFields(value as Record<string, unknown>) } };
  }
  throw new Error(`Firestore の値に変換できません: ${String(value)}`);
};
const toFields = (data: Record<string, unknown>) =>
  Object.fromEntries(Object.entries(data).map(([key, value]) => [key, toValue(value)]));

export const setDocument = async (path: string, data: Record<string, unknown>): Promise<void> => {
  await request(
    `${FIRESTORE_EMULATOR}/v1/projects/${PROJECT_ID}/databases/(default)/documents/${path}`,
    { method: 'PATCH', body: JSON.stringify({ fields: toFields(data) }) },
  );
};
