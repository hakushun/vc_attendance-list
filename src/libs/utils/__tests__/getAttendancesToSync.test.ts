import type { Attendance } from '../../../redux/modules/app/attendance';
import { getAttendancesToSync } from '../getAttendancesToSync';

const date = (id: string) => ({ id, day: '2099-04-04', time: '13:00~17:00' });
const attendanceOf = (userId: string, dateIds: string[]): Attendance => ({
  userId,
  occupation: 'working',
  name: userId,
  part: 'Vn',
  comment: '',
  attendances: dateIds.map((dateId) => ({ dateId, attendance: 'late', remark: '遅れます' })),
});

describe('getAttendancesToSync', () => {
  it('日付が変わらないときは、どの出欠も書き直さない', () => {
    const attendances = [attendanceOf('u1', ['d1', 'd2']), attendanceOf('u2', ['d1', 'd2'])];
    expect(getAttendancesToSync([date('d1'), date('d2')], attendances)).toEqual([]);
  });

  it('日付を足すと、全員の出欠に新しい日付が「出席」で足され、既存の日付の回答は残る', () => {
    const result = getAttendancesToSync(
      [date('d1'), date('d2')],
      [attendanceOf('u1', ['d1']), attendanceOf('u2', ['d1'])],
    );
    expect(result.map(({ userId }) => userId)).toEqual(['u1', 'u2']);
    expect(result[0].attendances).toEqual([
      { dateId: 'd1', attendance: 'late', remark: '遅れます' },
      { dateId: 'd2', attendance: 'presence', remark: '' },
    ]);
  });

  it('日付を消すと、その日付の出欠が消える', () => {
    const result = getAttendancesToSync([date('d1')], [attendanceOf('u1', ['d1', 'd2'])]);
    expect(result).toHaveLength(1);
    expect(result[0].attendances.map(({ dateId }) => dateId)).toEqual(['d1']);
  });

  it('すでにイベントの日付と揃っている人の出欠は書き直さない', () => {
    const result = getAttendancesToSync(
      [date('d1'), date('d2')],
      [attendanceOf('u1', ['d1', 'd2']), attendanceOf('u2', ['d1'])],
    );
    expect(result.map(({ userId }) => userId)).toEqual(['u2']);
  });
});
