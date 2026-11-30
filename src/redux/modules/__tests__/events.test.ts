/* eslint-disable no-undefined */
import type { Event } from '../app/event';
import reducer, {
  create,
  remove,
  selectEvents,
  selectIsLoading,
  subscribeEvents,
  update,
} from '../domain/events';
import { initialState } from './_initialState';

const event: Event = {
  id: 'event1',
  title: 'sample concert',
  detail: '',
  dates: [{ id: 'day1', day: '2026-12-01', time: '13:00~17:00' }],
};
const error = Object.assign(new Error('failed'), { code: 'permission-denied' });

describe('Reducer: events', () => {
  it('購読したイベントで置き換わる', () => {
    const result = reducer(undefined, subscribeEvents([event]));
    expect(result).toEqual({ events: [event], isLoading: false });
  });
  it('作成の開始で読み込み中になり、完了・失敗で読み込み中が終わる', () => {
    const params = { title: event.title, detail: event.detail, dates: event.dates };
    const started = reducer(undefined, create.async.started(params));
    expect(started.isLoading).toBe(true);
    expect(reducer(started, create.async.done({ params, result: event })).isLoading).toBe(false);
    expect(reducer(started, create.async.failed({ params, error })).isLoading).toBe(false);
  });
  it('更新の開始で読み込み中になり、完了・失敗で読み込み中が終わる', () => {
    const started = reducer(undefined, update.async.started(event));
    expect(started.isLoading).toBe(true);
    expect(reducer(started, update.async.done({ params: event, result: event })).isLoading).toBe(
      false,
    );
    expect(reducer(started, update.async.failed({ params: event, error })).isLoading).toBe(false);
  });
  it('削除の開始で読み込み中になり、完了・失敗で読み込み中が終わる', () => {
    const started = reducer(undefined, remove.async.started(event));
    expect(started.isLoading).toBe(true);
    expect(
      reducer(started, remove.async.done({ params: event, result: undefined })).isLoading,
    ).toBe(false);
    expect(reducer(started, remove.async.failed({ params: event, error })).isLoading).toBe(false);
  });
  it('読み込み中でも、購読したイベントは置き換わる', () => {
    const started = reducer(undefined, update.async.started(event));
    expect(reducer(started, subscribeEvents([event]))).toEqual({
      events: [event],
      isLoading: true,
    });
  });
});

describe('Selector: events', () => {
  it('イベントと読み込み中かを返す', () => {
    expect(selectEvents(initialState)).toBe(initialState.domain.events.events);
    expect(selectIsLoading(initialState)).toBe(false);
  });
});
