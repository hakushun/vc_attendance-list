import { createSelector } from 'reselect';
import actionCreatorFactory from 'typescript-fsa';
import { reducerWithInitialState } from 'typescript-fsa-reducers';
import type { RootState } from '../reducers';
import type { Date as typeDate, Event } from './event';

export type AttendanceType = 'presence' | 'late' | 'leavingEarly' | 'undecided' | 'absence';
export type AttendanceItem = {
  dateId: string;
  attendance: AttendanceType;
  remark: string;
};
export type Occupation = '' | 'student' | 'working';
export type Attendance = {
  userId: string;
  occupation: Occupation;
  name: string;
  part: string;
  attendances: AttendanceItem[];
  comment: string;
};
type ChangeAttendancePayload = {
  userId: string;
} & Partial<Attendance>;
type ChangeAttendanceItemPayload = {
  dateId: string;
} & Partial<AttendanceItem>;
// action
const actionCreator = actionCreatorFactory();

export const initiateAttendance = actionCreator<Event>('INITIATE_ATTENDANCE');
export const changeAttendance = actionCreator<ChangeAttendancePayload>('CHANGE_ATTENDANCE');
export const changeAttendanceItem =
  actionCreator<ChangeAttendanceItemPayload>('CHANGE_ATTENDANCE_ITEM');
export const focusAttendance = actionCreator<Attendance>('FOCUS_ATTENDANCE');

// initial state
const INITIAL_STATE: Attendance = {
  userId: '',
  occupation: '',
  name: '',
  part: '',
  attendances: [],
  comment: '',
};

const getInitialAttendance = (date: typeDate): AttendanceType => {
  if (new Date(date.day) < new Date()) return 'absence';
  return 'presence';
};
// reducer
const reducer = reducerWithInitialState(INITIAL_STATE)
  .case(initiateAttendance, (_state, payload) => ({
    ...INITIAL_STATE,
    attendances: payload.dates.map((date) => ({
      dateId: date.id,
      attendance: getInitialAttendance(date),
      remark: '',
    })),
  }))
  .case(changeAttendance, (state, payload) => ({
    ...state,
    ...payload,
  }))
  .case(changeAttendanceItem, (state, payload) => ({
    ...state,
    // 保存済みの出欠に日付が欠けていても、選んだ出欠が反映されるよう、項目が無ければ足す
    attendances: state.attendances.some((attend) => attend.dateId === payload.dateId)
      ? state.attendances.map((attend) =>
          attend.dateId === payload.dateId ? { ...attend, ...payload } : attend,
        )
      : [
          ...state.attendances,
          { attendance: 'presence', remark: '', ...payload } satisfies AttendanceItem,
        ],
  }))
  .case(focusAttendance, (_state, payload) => ({
    ...payload,
  }));
export default reducer;

// selector
export const selectAttendance = createSelector(
  [(state: RootState) => state.app.attendance],
  (attendance) => attendance,
);
