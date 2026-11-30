/* eslint-disable no-undefined */
import reducer, { selectIsLoading, selectRoles, subscribeRoles, update } from '../domain/roles';
import { initialState } from './_initialState';

const params = { eventId: 'event1', userId: 'user1', role: { userId: 'user1', program1: '1st' } };

describe('Reducer: roles', () => {
  it('ユーザー ID をキーにした購読結果を、乗り番の配列にする', () => {
    const result = reducer(
      undefined,
      subscribeRoles({
        user1: { userId: 'user1', program1: '1st' },
        user2: { userId: 'user2', program1: '2nd' },
      }),
    );
    expect(result).toEqual({
      roles: [
        { userId: 'user1', program1: '1st' },
        { userId: 'user2', program1: '2nd' },
      ],
      isLoading: false,
    });
  });
  it('更新の開始で読み込み中になり、完了・失敗で読み込み中が終わる', () => {
    const started = reducer(undefined, update.async.started(params));
    expect(started.isLoading).toBe(true);
    expect(reducer(started, update.async.done({ params, result: undefined })).isLoading).toBe(
      false,
    );
    const error = Object.assign(new Error('failed'), { code: 'permission-denied' });
    expect(reducer(started, update.async.failed({ params, error })).isLoading).toBe(false);
  });
});

describe('Selector: roles', () => {
  it('乗り番と読み込み中かを返す', () => {
    expect(selectRoles(initialState)).toBe(initialState.domain.roles.roles);
    expect(selectIsLoading(initialState)).toBe(false);
  });
});
