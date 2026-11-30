/* eslint-disable no-undefined */
import type { Event } from '../app/event';
import reducer, {
  focusPractice,
  selectDateId,
  selectIsLoading,
  selectPractice,
  subscribePractice,
  update,
} from '../domain/practice';
import { initialState } from './_initialState';

const event: Event = { id: 'event1', title: '', detail: '', dates: [] };
const practice = {
  locations: [{ dateId: 'day1', name1: '練習場', name2: '', url: '' }],
  plans: [{ dateId: 'day1', category: '合奏', schedule: '13:00~' }],
  remarks: [{ dateId: 'day1', content: '譜面台を持参' }],
};
const params = { event, practice };

describe('Reducer: practice', () => {
  it('選んだ日付の ID を持つ', () => {
    expect(reducer(undefined, focusPractice('day1')).dateId).toBe('day1');
  });
  it('購読した練習の情報で置き換わり、選んだ日付は保たれる', () => {
    const focused = reducer(undefined, focusPractice('day1'));
    expect(reducer(focused, subscribePractice(practice))).toEqual({
      practice,
      dateId: 'day1',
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

describe('Selector: practice', () => {
  it('練習の情報・選んだ日付・読み込み中かを返す', () => {
    expect(selectPractice(initialState)).toBe(initialState.domain.practice.practice);
    expect(selectDateId(initialState)).toBe(initialState.domain.practice.dateId);
    expect(selectIsLoading(initialState)).toBe(false);
  });
});
