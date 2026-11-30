/* eslint-disable no-undefined */
import type { Event } from '../app/event';
import reducer, {
  selectIsLoading,
  selectPrograms,
  subscribeProgram,
  update,
} from '../domain/programs';
import { initialState } from './_initialState';

const event: Event = { id: 'event1', title: '', detail: '', dates: [] };
const params = { event, program: [{ id: '1', name: '第 1 楽章' }] };

describe('Reducer: programs', () => {
  it('購読した曲目で置き換わる', () => {
    const programs = [
      { id: '1', name: '第 1 楽章' },
      { id: '2', name: '第 2 楽章' },
    ];
    expect(reducer(undefined, subscribeProgram(programs))).toEqual({
      programs,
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

describe('Selector: programs', () => {
  it('曲目と読み込み中かを返す', () => {
    expect(selectPrograms(initialState)).toBe(initialState.domain.programs.programs);
    expect(selectIsLoading(initialState)).toBe(false);
  });
});
