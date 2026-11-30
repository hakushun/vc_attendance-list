/* eslint-disable no-undefined */
import type { Event } from '../app/event';
import reducer, { selectIsLoading, selectParts, subscribePart, update } from '../domain/parts';
import { initialState } from './_initialState';

const event: Event = { id: 'event1', title: '', detail: '', dates: [] };
const params = { event, part: [{ id: '1', name: 'Fl' }] };

describe('Reducer: parts', () => {
  it('購読したパートで置き換わる', () => {
    const parts = [
      { id: '1', name: 'Fl' },
      { id: '2', name: 'Ob' },
    ];
    expect(reducer(undefined, subscribePart(parts))).toEqual({ parts, isLoading: false });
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

describe('Selector: parts', () => {
  it('パートと読み込み中かを返す', () => {
    expect(selectParts(initialState)).toBe(initialState.domain.parts.parts);
    expect(selectIsLoading(initialState)).toBe(false);
  });
});
