/* eslint-disable no-undefined */
import type { Attendance, AttendanceType } from '../app/attendance';
import reducer, {
  create,
  update,
  remove,
  selectAttendances,
  selectBreakdownAttendances,
  selectIsLoading,
  subscribeAtendances,
} from '../domain/attendances';
import type { RootState } from '../reducers';
import { initialState } from './_initialState';

const attendance = (
  name: string,
  part: string,
  items: { [dateId: string]: AttendanceType } = {},
): Attendance => ({
  userId: name,
  occupation: 'working',
  name,
  part,
  comment: '',
  attendances: Object.entries(items).map(([dateId, value]) => ({
    dateId,
    attendance: value,
    remark: '',
  })),
});

const stateWith = (
  attendances: Attendance[],
  { parts = initialState.domain.parts.parts, dateId = '' } = {},
): RootState => ({
  ...initialState,
  domain: {
    ...initialState.domain,
    attendances: { attendances, isLoading: false },
    parts: { ...initialState.domain.parts, parts },
    practice: { ...initialState.domain.practice, dateId },
  },
});

const names = (attendances: Attendance[]) => attendances.map(({ name }) => name);

describe('Reducer: attendances', () => {
  it('購読した出欠で置き換わる', () => {
    const payload = [attendance('user1', 'Fl')];
    const result = reducer(undefined, subscribeAtendances(payload));
    expect(result).toEqual({ attendances: payload, isLoading: false });
  });

  const params = { eventId: 'event1', attendance: attendance('user1', 'Fl') };
  it.each([
    ['作成', create],
    ['更新', update],
    ['削除', remove],
  ])('%sの開始で読み込み中になり、完了・失敗で読み込み中が終わる', (_, action) => {
    const started = reducer(undefined, action.async.started(params));
    expect(started.isLoading).toBe(true);

    expect(reducer(started, action.async.done({ params, result: undefined })).isLoading).toBe(
      false,
    );
    const error = Object.assign(new Error('failed'), { code: 'permission-denied' });
    expect(reducer(started, action.async.failed({ params, error })).isLoading).toBe(false);
  });
});

describe('Selector: attendances', () => {
  it('出欠がパートの並び順に並ぶ', () => {
    const state = stateWith(
      [attendance('Vc の人', 'Vc'), attendance('Fl の人', 'Fl'), attendance('Hr の人', 'Hr')],
      {
        parts: [
          { id: '1', name: 'Fl' },
          { id: '2', name: 'Hr' },
          { id: '3', name: 'Vc' },
        ],
      },
    );
    expect(names(selectAttendances(state))).toEqual(['Fl の人', 'Hr の人', 'Vc の人']);
  });
  it('同じパートの中では、購読した順を保つ', () => {
    const state = stateWith([attendance('Fl 2', 'Fl'), attendance('Fl 1', 'Fl')], {
      parts: [{ id: '1', name: 'Fl' }],
    });
    expect(names(selectAttendances(state))).toEqual(['Fl 2', 'Fl 1']);
  });
  it('どのパートにも属さない出欠は含まれない', () => {
    const state = stateWith([attendance('Fl の人', 'Fl'), attendance('消えたパートの人', 'Sax')], {
      parts: [{ id: '1', name: 'Fl' }],
    });
    expect(names(selectAttendances(state))).toEqual(['Fl の人']);
  });
  it('読み込み中かを返す', () => {
    expect(selectIsLoading(initialState)).toBe(false);
  });
});

describe('Selector: selectBreakdownAttendances', () => {
  const attendances = [
    attendance('出席', 'Fl', { day1: 'presence', day2: 'absence' }),
    attendance('遅刻', 'Fl', { day1: 'late', day2: 'presence' }),
    attendance('早退', 'Fl', { day1: 'leavingEarly', day2: 'presence' }),
    attendance('未定', 'Fl', { day1: 'undecided', day2: 'presence' }),
    attendance('欠席', 'Fl', { day1: 'absence', day2: 'presence' }),
    attendance('day1 の出欠が無い', 'Fl', { day2: 'presence' }),
  ];

  it('選んだ日付の出欠が、出席・遅刻・早退・未定・欠席に分かれる', () => {
    const result = selectBreakdownAttendances(stateWith(attendances, { dateId: 'day1' }));
    expect({
      presence: names(result.presence),
      late: names(result.late),
      leavingEarly: names(result.leavingEarly),
      undecided: names(result.undecided),
      absence: names(result.absence),
    }).toEqual({
      presence: ['出席'],
      late: ['遅刻'],
      leavingEarly: ['早退'],
      undecided: ['未定'],
      absence: ['欠席'],
    });
  });
  it('他の日付の出欠は数えない', () => {
    const result = selectBreakdownAttendances(stateWith(attendances, { dateId: 'day2' }));
    expect(names(result.presence)).toEqual(['遅刻', '早退', '未定', '欠席', 'day1 の出欠が無い']);
    expect(names(result.absence)).toEqual(['出席']);
  });
  it('日付を選んでいないときは、どれにも入らない', () => {
    const result = selectBreakdownAttendances(stateWith(attendances));
    expect(Object.values(result).flat()).toEqual([]);
  });
});
